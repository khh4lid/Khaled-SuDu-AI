import type { DatabaseSync, SQLInputValue, SQLOutputValue } from 'node:sqlite';
import type { OrderEvent, OrderSort, OrderStatus } from '../../../shared/contracts.ts';
import { inTransaction } from '../database/database.ts';
import { invalidInput } from '../errors.ts';
import { toDayNumber } from '../plantCalendar.ts';
import {
  orderReference,
  type OrderCounts,
  type OrderQuery,
  type OrderRepository,
  type StoredOrder,
} from './orderRepository.ts';

type Row = Record<string, SQLOutputValue>;

/** The same rules as assessRisk() in orderPriority.ts, in SQL. */
const IS_OVERDUE = 'is_completed = 0 AND due_date < :today';
const IS_AT_RISK = `status = 'Pending' AND start_by_day < :todayNumber AND due_date >= :today`;

const SORTS: Record<OrderSort, { columns: string[]; direction: 'ASC' | 'DESC' }> = {
  priority: { columns: ['is_completed', 'start_by_day', 'id'], direction: 'ASC' },
  dueDate: { columns: ['due_date', 'id'], direction: 'ASC' },
  '-dueDate': { columns: ['due_date', 'id'], direction: 'DESC' },
  quantity: { columns: ['quantity', 'id'], direction: 'ASC' },
  '-quantity': { columns: ['quantity', 'id'], direction: 'DESC' },
  '-updatedAt': { columns: ['updated_at', 'id'], direction: 'DESC' },
};

export function createSqliteOrderRepository(db: DatabaseSync, now = () => new Date()): OrderRepository {
  function appendEvent(type: OrderEvent['type'], order: StoredOrder, actor: string): OrderEvent {
    const row = db
      .prepare(
        `INSERT INTO order_events (order_id, type, status, actor, created_at)
         VALUES (:orderId, :type, :status, :actor, :at) RETURNING *`,
      )
      .get({ orderId: order.id, type, status: order.status, actor, at: order.updatedAt });
    return toEvent(row!);
  }

  return {
    async list(query) {
      const { conditions, params } = filterBy(query);
      const { columns, direction } = SORTS[query.sort];

      const { total } = db.prepare(`SELECT count(*) AS total FROM orders WHERE ${allOf(conditions)}`).get(params) as {
        total: number;
      };

      // Continue after the last row seen, rather than with OFFSET, which has to walk past every
      // earlier row and can skip or repeat orders when the list changes between pages.
      if (query.cursor) {
        const keys = decodeCursor(query.cursor, columns.length);
        keys.forEach((key, index) => (params[`key${index}`] = key));
        const placeholders = keys.map((_, index) => `:key${index}`).join(', ');
        conditions.push(`(${columns.join(', ')}) ${direction === 'ASC' ? '>' : '<'} (${placeholders})`);
      }

      // One extra row tells us whether there is a next page.
      const rows = db
        .prepare(
          `SELECT * FROM orders WHERE ${allOf(conditions)}
           ORDER BY ${columns.map((column) => `${column} ${direction}`).join(', ')}
           LIMIT :limit`,
        )
        .all({ ...params, limit: query.limit + 1 });
      const page = rows.slice(0, query.limit);
      const last = page.at(-1);

      return {
        orders: page.map(toOrder),
        total,
        nextCursor: last && rows.length > page.length ? encodeCursor(columns.map((c) => last[c]!)) : null,
      };
    },

    async count(today) {
      const counts = db
        .prepare(
          `SELECT (SELECT count(*) FROM orders WHERE status = 'Pending')     AS pending,
                  (SELECT count(*) FROM orders WHERE status = 'In Progress') AS inProgress,
                  (SELECT count(*) FROM orders WHERE status = 'Completed')   AS completed,
                  (SELECT count(*) FROM orders WHERE ${IS_OVERDUE})          AS overdue,
                  (SELECT count(*) FROM orders WHERE ${IS_AT_RISK})          AS atRisk`,
        )
        .get({ today, todayNumber: toDayNumber(today) }) as unknown as Omit<OrderCounts, 'open'>;
      return { ...counts, open: counts.pending + counts.inProgress };
    },

    async findById(id) {
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      return row ? toOrder(row) : null;
    },

    async findNextUp() {
      const row = db.prepare(`SELECT * FROM orders WHERE status = 'Pending' ORDER BY start_by_day, id LIMIT 1`).get();
      return row ? toOrder(row) : null;
    },

    async insert({ productName, quantity, dueDate, startByDay }, actor) {
      return inTransaction(db, () => {
        const row = db
          .prepare(
            `INSERT INTO orders (product_name, quantity, due_date, start_by_day, created_at, updated_at)
             VALUES (:productName, :quantity, :dueDate, :startByDay, :at, :at) RETURNING *`,
          )
          .get({ productName, quantity, dueDate, startByDay, at: now().toISOString() });
        const order = toOrder(row!);
        return { order, event: appendEvent('order.created', order, actor) };
      });
    },

    async changeStatus(id, from, to, actor) {
      return inTransaction(db, () => {
        const row = db
          .prepare(
            `UPDATE orders SET status = :to, updated_at = :at
             WHERE id = :id AND status = :from RETURNING *`,
          )
          .get({ id, from, to, at: now().toISOString() });
        if (!row) return null;
        const order = toOrder(row);
        return { order, event: appendEvent('order.status_changed', order, actor) };
      });
    },

    async eventsAfter(eventId) {
      return db.prepare('SELECT * FROM order_events WHERE id > ? ORDER BY id LIMIT 500').all(eventId).map(toEvent);
    },
  };
}

function filterBy({ today, statuses, risk, search }: OrderQuery) {
  const conditions: string[] = [];
  const params: Record<string, SQLInputValue> = {};

  if (statuses) {
    const includesCompleted = statuses.includes('Completed');
    const isEveryOpenStatus = !includesCompleted && statuses.length === 2;

    // Stating is_completed outright lets the indexes that start with it serve these views.
    if (!includesCompleted) conditions.push('is_completed = 0');
    else if (statuses.length === 1) conditions.push('is_completed = 1');

    if (!isEveryOpenStatus) {
      statuses.forEach((status, index) => (params[`status${index}`] = status));
      conditions.push(`status IN (${statuses.map((_, index) => `:status${index}`).join(', ')})`);
    }
  }
  if (risk === 'overdue') {
    conditions.push(IS_OVERDUE);
    params.today = today;
  }
  if (risk === 'at-risk') {
    conditions.push(IS_AT_RISK);
    params.today = today;
    params.todayNumber = toDayNumber(today);
  }
  if (search) {
    params.search = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    const orderNumber = /^(?:mo-?)?(\d+)$/i.exec(search)?.[1];
    if (orderNumber) params.orderNumber = Number(orderNumber);
    conditions.push(`(product_name LIKE :search ESCAPE '\\'${orderNumber ? ' OR id = :orderNumber' : ''})`);
  }

  return { conditions, params };
}

const allOf = (conditions: string[]) => (conditions.length > 0 ? conditions.join(' AND ') : 'TRUE');

/** A cursor is the sort key of the last row on the page. Clients treat it as opaque. */
function encodeCursor(keys: SQLOutputValue[]): string {
  return Buffer.from(JSON.stringify(keys)).toString('base64url');
}

function decodeCursor(cursor: string, expectedKeys: number): (string | number)[] {
  try {
    const keys: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString());
    const isKey = (key: unknown) => typeof key === 'string' || typeof key === 'number';
    if (Array.isArray(keys) && keys.length === expectedKeys && keys.every(isKey)) return keys;
  } catch {
    // Not JSON: fall through to the same answer as any other cursor we did not issue.
  }
  throw invalidInput({ cursor: 'This cursor is not valid for this sort order. Start again from the first page.' });
}

function toOrder(row: Row): StoredOrder {
  return {
    id: row.id as number,
    productName: row.product_name as string,
    quantity: row.quantity as number,
    dueDate: row.due_date as string,
    status: row.status as OrderStatus,
    startByDay: row.start_by_day as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function toEvent(row: Row): OrderEvent {
  return {
    id: row.id as number,
    type: row.type as OrderEvent['type'],
    orderId: row.order_id as number,
    reference: orderReference(row.order_id as number),
    status: row.status as OrderStatus,
    actor: row.actor as string,
    createdAt: row.created_at as string,
  };
}

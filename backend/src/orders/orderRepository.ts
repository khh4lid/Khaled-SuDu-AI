import type { OrderEvent, OrderSort, OrderStatus } from '../../../shared/contracts.ts';

/** An order as it is stored, before anything that depends on today's date is worked out. */
export interface StoredOrder {
  id: number;
  productName: string;
  quantity: number;
  dueDate: string;
  status: OrderStatus;
  startByDay: number;
  createdAt: string;
  updatedAt: string;
}

export type OrderToInsert = Pick<StoredOrder, 'productName' | 'quantity' | 'dueDate' | 'startByDay'>;

export interface OrderQuery {
  /** The plant's current day, which decides what counts as overdue or at risk. */
  today: string;
  statuses?: OrderStatus[] | undefined;
  risk?: 'overdue' | 'at-risk' | undefined;
  search?: string | undefined;
  sort: OrderSort;
  limit: number;
  cursor?: string | undefined;
}

export interface OrderCounts {
  open: number;
  overdue: number;
  atRisk: number;
  pending: number;
  inProgress: number;
  completed: number;
}

/** A saved change, and the event that was stored with it in the same transaction. */
export interface OrderChange {
  order: StoredOrder;
  event: OrderEvent;
}

/**
 * Everything the order service needs from storage. SQLite is synchronous, but this is not, so that
 * a networked database such as PostgreSQL can take its place without any change to the service.
 */
export interface OrderRepository {
  list(query: OrderQuery): Promise<{ orders: StoredOrder[]; total: number; nextCursor: string | null }>;
  count(today: string): Promise<OrderCounts>;
  findById(id: number): Promise<StoredOrder | null>;
  /** The pending order with the least slack. */
  findNextUp(): Promise<StoredOrder | null>;
  insert(order: OrderToInsert, actor: string): Promise<OrderChange>;
  /** Changes the status only if it is still `from`. Null means someone else got there first. */
  changeStatus(id: number, from: OrderStatus, to: OrderStatus, actor: string): Promise<OrderChange | null>;
  eventsAfter(eventId: number): Promise<OrderEvent[]>;
}

/** MO is for manufacturing order. PO already means purchase order in an ERP. */
export const orderReference = (id: number): string => `MO-${id}`;

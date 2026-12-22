import type { DatabaseSync } from 'node:sqlite';
import type { OrderStatus } from '../../../shared/contracts.ts';
import { hashPassword } from '../auth/passwords.ts';
import { startByDayNumber } from '../orders/orderPriority.ts';
import { addDays } from '../plantCalendar.ts';
import { inTransaction } from './database.ts';

export const DEMO_PASSWORD = 'takt-demo';

const DEMO_USERS = [
  { name: 'Aisha Rahman', email: 'aisha@takt.demo' },
  { name: 'Daniel Tan', email: 'daniel@takt.demo' },
];

/**
 * Product, quantity, days until due and status, oldest order first. Due dates are relative to the
 * day the data is loaded, so the dashboard always opens on a believable mix: a few orders running
 * late, a few that must start now, and plenty that can wait.
 */
const DEMO_ORDERS: [product: string, quantity: number, dueInDays: number, status: OrderStatus][] = [
  ['Hex standoff, M4', 3200, -9, 'Completed'],
  ['Rubber gasket set, 25 mm', 900, -8, 'Completed'],
  ['Pump impeller, bronze', 140, -8, 'Completed'],
  ['Pallet corner guard', 5600, 30, 'Pending'],
  ['Carton sealing blade', 480, -6, 'Completed'],
  ['Nitrile glove former, size S', 1600, -1, 'In Progress'],
  ['Conveyor roller, 450 mm', 260, -5, 'Completed'],
  ['Spring clip, 12 mm', 6400, 34, 'Pending'],
  ['Aluminium heat sink', 1200, -4, 'Completed'],
  ['Copper busbar', 700, -2, 'In Progress'],
  ['Control panel door', 75, 20, 'Pending'],
  ['Stainless hinge pin', 2600, -3, 'Completed'],
  ['Injection-moulded housing', 4200, 17, 'Pending'],
  ['Welded support frame', 60, -1, 'In Progress'],
  ['Air filter element', 880, -2, 'Completed'],
  ['LED driver module', 1900, 31, 'Pending'],
  ['Stamped terminal lug', 2600, 8, 'In Progress'],
  ['Drive shaft, 0.8 m', 110, -1, 'Completed'],
  ['Cable gland, M20', 3000, 15, 'Pending'],
  ['Palm oil filter cartridge', 650, 0, 'Completed'],
  ['Gearbox housing', 130, 24, 'Pending'],
  ['Hydraulic cylinder seal', 600, 1, 'In Progress'],
  ['Silicone tubing, 8 mm', 2800, 19, 'Pending'],
  ['Motor end cap', 540, 1, 'Completed'],
  ['Ball bearing, 25 mm', 2000, 13, 'Pending'],
  ['Machined spacer, 15 mm', 1250, 5, 'In Progress'],
  ['Stainless hinge pin', 5000, 12, 'Pending'],
  ['Steel mounting bracket', 1800, 2, 'Completed'],
  ['Nitrile glove former, size L', 2200, 38, 'Pending'],
  ['Carton sealing blade', 640, 12, 'Pending'],
  ['Fan blade, 5-wing', 480, 4, 'In Progress'],
  ['Nitrile glove former, size M', 3600, 6, 'Pending'],
  ['Motor end cap', 760, 16, 'Pending'],
  ['Latex dipping tank liner', 24, 2, 'In Progress'],
  ['Steel mounting bracket', 2400, 9, 'Pending'],
  ['Air filter element', 1100, 13, 'Pending'],
  ['PCB controller board', 2600, 5, 'Pending'],
  ['Drive shaft, 1.2 m', 90, 9, 'Pending'],
  ['Conveyor roller, 600 mm', 320, 4, 'Pending'],
  ['Hydraulic valve body', 1200, 2, 'Pending'],
  ['Pump impeller, cast iron', 180, 6, 'Pending'],
  ['Rubber gasket set, 40 mm', 1500, 6, 'Pending'],
  ['Aluminium heat sink', 950, 7, 'Pending'],
  ['Palm oil filter cartridge', 800, 3, 'Pending'],
];

interface SeedOptions {
  today: string;
  unitsPerDay: number;
}

export function hasOrders(db: DatabaseSync): boolean {
  return db.prepare('SELECT 1 FROM orders LIMIT 1').get() !== undefined;
}

/** Replaces everything in the database with the demo users and orders. */
export async function loadDemoData(db: DatabaseSync, { today, unitsPerDay }: SeedOptions): Promise<void> {
  const users = await Promise.all(
    DEMO_USERS.map(async (user) => ({ ...user, passwordHash: await hashPassword(DEMO_PASSWORD) })),
  );

  inTransaction(db, () => {
    db.exec(`
      DELETE FROM order_events;
      DELETE FROM orders;
      DELETE FROM users;
      UPDATE sqlite_sequence SET seq = 1000 WHERE name = 'orders';
    `);

    const insertUser = db.prepare(
      'INSERT INTO users (email, name, password_hash) VALUES (:email, :name, :passwordHash)',
    );
    for (const user of users) insertUser.run(user);

    const insertOrder = db.prepare(`
      INSERT INTO orders (product_name, quantity, due_date, status, start_by_day, created_at, updated_at)
      VALUES (:product, :quantity, :dueDate, :status, :startByDay, :createdAt, :updatedAt)
    `);
    DEMO_ORDERS.forEach(([product, quantity, dueInDays, status], index) => {
      const dueDate = addDays(today, dueInDays);
      const age = DEMO_ORDERS.length - index;
      insertOrder.run({
        product,
        quantity,
        dueDate,
        status,
        startByDay: startByDayNumber(dueDate, quantity, unitsPerDay),
        createdAt: hoursAgo(age * 9),
        updatedAt: hoursAgo(status === 'Pending' ? age * 9 : age * 3),
      });
    });

    db.exec(`
      INSERT INTO order_events (order_id, type, status, actor, created_at)
        SELECT id, 'order.created', 'Pending', 'Aisha Rahman', created_at FROM orders
        UNION ALL
        SELECT id, 'order.status_changed', status, 'Daniel Tan', updated_at FROM orders WHERE status <> 'Pending'
        ORDER BY created_at;
    `);
  });
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

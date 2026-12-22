import { expect, it, vi } from 'vitest';
import type { OrderSort, OrderStatus } from '../../shared/contracts.ts';
import { openDatabase } from '../src/database/database.ts';
import { createSqliteOrderRepository } from '../src/orders/sqliteOrderRepository.ts';

const OPEN: OrderStatus[] = ['Pending', 'In Progress'];

// The promise that the list stays fast with thousands of orders rests on this. If a change to a
// query or an index makes a view sort the whole table, this test fails long before users notice.
it.each<[string, OrderStatus[], OrderSort[]]>([
  ['open', OPEN, ['priority', 'dueDate', '-dueDate', 'quantity', '-quantity']],
  ['pending', ['Pending'], ['priority', 'dueDate', '-dueDate', 'quantity', '-quantity']],
  ['in progress', ['In Progress'], ['priority', 'dueDate', '-dueDate', 'quantity', '-quantity']],
  ['completed', ['Completed'], ['-updatedAt', 'dueDate', '-dueDate', 'quantity', '-quantity']],
])('reads %s orders straight from an index, in every sort order', async (_name, statuses, sorts) => {
  const db = openDatabase(':memory:');
  const repository = createSqliteOrderRepository(db);
  const prepare = vi.spyOn(db, 'prepare');

  for (const sort of sorts) {
    await repository.list({ today: '2026-12-22', statuses, sort, limit: 50 });
    const pageQuery = prepare.mock.lastCall![0];
    const plan = db
      .prepare(`EXPLAIN QUERY PLAN ${pageQuery}`)
      .all()
      .map((step) => step.detail);

    expect(plan, sort).toEqual([expect.stringMatching(/^SEARCH orders USING INDEX/)]);
  }
  db.close();
});

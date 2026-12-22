import { describe, expect, it } from 'vitest';
import type { OrderStatus } from '../../shared/contracts.ts';
import { assessRisk, describePriority, startByDayNumber } from '../src/orders/orderPriority.ts';
import { addDays } from '../src/plantCalendar.ts';

const TODAY = '2026-12-22';
const UNITS_PER_DAY = 400;

function order(quantity: number, dueInDays: number, status: OrderStatus = 'Pending') {
  const dueDate = addDays(TODAY, dueInDays);
  return { status, dueDate, startByDay: startByDayNumber(dueDate, quantity, UNITS_PER_DAY) };
}
const score = (quantity: number, dueInDays: number) => describePriority(order(quantity, dueInDays), TODAY)!.score;

describe('priority score', () => {
  it('rises as the due date gets closer', () => {
    const scores = [30, 14, 7, 3, 0, -2].map((dueInDays) => score(400, dueInDays));
    expect(scores).toEqual(scores.toSorted((a, b) => a - b));
    expect(new Set(scores).size).toBe(scores.length);
  });

  it('rises with quantity', () => {
    const scores = [10, 1000, 2000, 4000, 8000].map((quantity) => score(quantity, 14));
    expect(scores).toEqual(scores.toSorted((a, b) => a - b));
    expect(new Set(scores).size).toBe(scores.length);
  });

  it('ranks a large order due next week above a small one due tomorrow', () => {
    expect(score(4000, 7)).toBeGreaterThan(score(20, 1));
  });

  it('reaches 80 on the last day an order can start and still finish on time', () => {
    expect(score(1200, 3)).toBe(80);
  });

  it('stays between 0 and 100, however extreme the order', () => {
    expect(score(1_000_000, -365)).toBe(100);
    expect(score(1, 3650)).toBe(0);
  });

  it('explains itself in terms a planner can check', () => {
    expect(describePriority(order(3600, 6), TODAY)).toEqual({
      score: 88,
      startBy: '2026-12-19',
      workDays: 9,
      daysUntilDue: 6,
    });
  });

  it('is not given to completed orders', () => {
    expect(describePriority(order(100, 5, 'Completed'), TODAY)).toBeNull();
  });

  // This is what makes the score cheap to sort by: the stored day never has to be recalculated.
  it('gives the same order as the stored start-by day, today and on any later day', () => {
    const orders = Array.from({ length: 200 }, (_, i) => order(((i * 7919) % 9000) + 1, ((i * 31) % 60) - 10));
    const byStartDay = orders.toSorted((a, b) => a.startByDay - b.startByDay);

    for (const day of [TODAY, addDays(TODAY, 1), addDays(TODAY, 45)]) {
      const scores = byStartDay.map((item) => describePriority(item, day)!.score);
      expect(scores).toEqual(scores.toSorted((a, b) => b - a));
    }
  });
});

describe('risk', () => {
  it.each([
    ['a pending order with days to spare', order(400, 5), 'on-track'],
    ['a pending order that must start today', order(1200, 3), 'on-track'],
    ['a pending order that can no longer finish on time', order(1200, 2), 'at-risk'],
    ['the same order once it is in progress', order(1200, 2, 'In Progress'), 'on-track'],
    ['an order due today', order(100, 0, 'In Progress'), 'on-track'],
    ['an order that was due yesterday', order(100, -1, 'In Progress'), 'overdue'],
    ['a completed order that was due yesterday', order(100, -1, 'Completed'), null],
  ])('%s', (_name, item, expected) => {
    expect(assessRisk(item, TODAY)).toBe(expected);
  });
});

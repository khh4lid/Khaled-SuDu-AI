import { describe, expect, it } from 'vitest';
import { describeDueIn, explainPriority } from '@/lib/format';
import { makeOrder } from './fixtures';

describe('describeDueIn', () => {
  it.each([
    [-2, '2 days late'],
    [-1, '1 day late'],
    [0, 'today'],
    [1, 'tomorrow'],
    [6, 'in 6 days'],
  ])('%i → %s', (days, text) => expect(describeDueIn(days)).toBe(text));
});

describe('explainPriority', () => {
  const today = '2026-12-22';

  it('says when an order should already have started', () => {
    expect(explainPriority(makeOrder(), today)).toBe(
      '3,600 units take about 9 days and the order is due in 6 days, so it should have started by Sat 19 Dec.',
    );
  });

  it('says how long an order can wait', () => {
    const priority = { score: 57, startBy: '2026-12-27', workDays: 0.5, daysUntilDue: 6 };
    expect(explainPriority(makeOrder({ quantity: 180, priority }), today)).toBe(
      '180 units take less than a day and the order is due in 6 days, so it can start as late as Sun 27 Dec.',
    );
  });

  it('says when today is the last day to start', () => {
    const priority = { score: 80, startBy: today, workDays: 3, daysUntilDue: 3 };
    expect(explainPriority(makeOrder({ quantity: 1200, priority }), today)).toContain(
      'so today is the last day to start it.',
    );
  });
});

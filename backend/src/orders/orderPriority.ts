import type { OrderPriority, OrderRisk, OrderStatus } from '../../../shared/contracts.ts';
import { fromDayNumber, toDayNumber } from '../plantCalendar.ts';

/**
 * The priority score is the least-slack rule that production planners already use, shown as 0-100:
 *
 *     slack = days until due - days of work
 *
 * A bigger quantity needs more days of work and a closer due date leaves fewer days, so both raise
 * the score. It also catches what sorting by due date misses: a large order due next week can be
 * more urgent than a small one due tomorrow.
 *
 * The score changes every day, which would normally mean re-scoring every row every night. But
 * "due date - days of work" (the latest day to start) never changes, and sorting by it gives
 * exactly the same order. So that is what the database stores and indexes.
 */
export function startByDayNumber(dueDate: string, quantity: number, unitsPerDay: number): number {
  return toDayNumber(dueDate) - quantity / unitsPerDay;
}

/** An order with this much slack scores 50. */
const COMFORTABLE_SLACK_DAYS = 7;
/** How gently the score moves as slack is won or lost. Together these give 80 at zero slack. */
const SCORE_SPREAD_DAYS = 5;

export function scoreFromSlack(slackDays: number): number {
  return Math.round(100 / (1 + Math.exp((slackDays - COMFORTABLE_SLACK_DAYS) / SCORE_SPREAD_DAYS)));
}

interface ScheduledOrder {
  status: OrderStatus;
  dueDate: string;
  startByDay: number;
}

export function describePriority(order: ScheduledOrder, today: string): OrderPriority | null {
  if (order.status === 'Completed') return null;

  const todayNumber = toDayNumber(today);
  const dueNumber = toDayNumber(order.dueDate);
  return {
    score: scoreFromSlack(order.startByDay - todayNumber),
    startBy: fromDayNumber(order.startByDay),
    workDays: Math.round((dueNumber - order.startByDay) * 10) / 10,
    daysUntilDue: dueNumber - todayNumber,
  };
}

/** The repository filters by the same rules in SQL. A test keeps the two in step. */
export function assessRisk(order: ScheduledOrder, today: string): OrderRisk | null {
  if (order.status === 'Completed') return null;
  if (order.dueDate < today) return 'overdue';
  if (order.status === 'Pending' && order.startByDay < toDayNumber(today)) return 'at-risk';
  return 'on-track';
}

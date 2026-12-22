import type { Order } from '@shared/contracts';

/** Dates from the API are calendar days, so they are formatted in UTC to keep them from shifting. */
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const shortDayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' });
const numberFormat = new Intl.NumberFormat('en-GB');

export const formatDay = (date: string) => dayFormat.format(new Date(date)).replace(',', '');
export const formatShortDay = (date: string) => shortDayFormat.format(new Date(date));
export const formatLongDay = (date: string) => longDayFormat.format(new Date(date)).replace(',', '');
export const formatNumber = (value: number) => numberFormat.format(value);

const days = (count: number) => (count === 1 ? '1 day' : `${count} days`);

/** "today", "in 6 days" or "2 days late". */
export function describeDueIn(daysUntilDue: number): string {
  if (daysUntilDue < 0) return `${days(-daysUntilDue)} late`;
  if (daysUntilDue === 0) return 'today';
  if (daysUntilDue === 1) return 'tomorrow';
  return `in ${days(daysUntilDue)}`;
}

/** "it can start as late as Sun 27 Dec", or that it is already late to start. */
export function explainStart(startBy: string, today: string): string {
  if (startBy < today) return `it should have started by ${formatDay(startBy)}`;
  if (startBy === today) return 'today is the last day to start it';
  return `it can start as late as ${formatDay(startBy)}`;
}

/** Says in one sentence where an order's priority comes from. */
export function explainPriority(order: Order, today: string): string {
  if (!order.priority) return '';
  const { workDays, daysUntilDue, startBy } = order.priority;

  const units = order.quantity === 1 ? '1 unit takes' : `${formatNumber(order.quantity)} units take`;
  const work = workDays < 1 ? 'less than a day' : `about ${days(Math.round(workDays))}`;
  const due =
    daysUntilDue < 0
      ? `the due date passed ${days(-daysUntilDue)} ago`
      : `the order is due ${describeDueIn(daysUntilDue)}`;

  return `${units} ${work} and ${due}, so ${explainStart(startBy, today)}.`;
}

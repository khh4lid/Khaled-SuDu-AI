/**
 * Due dates are calendar days ("YYYY-MM-DD") in the plant's own time zone. Keeping one definition
 * of "today" on the server means an order is overdue for everyone at the same moment, wherever
 * their browser is.
 */
export interface PlantCalendar {
  today(): string;
  /** The day it was at the plant at a given moment. */
  dayOf(moment: Date): string;
}

export function createPlantCalendar(timeZone: string, now = () => new Date()): PlantCalendar {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dayOf = (moment: Date) => format.format(moment);
  return { dayOf, today: () => dayOf(now()) };
}

const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01. Turns date arithmetic into plain addition. */
export function toDayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / MS_PER_DAY;
}

export function fromDayNumber(day: number): string {
  return new Date(Math.floor(day) * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

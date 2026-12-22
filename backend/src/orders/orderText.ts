import * as chrono from 'chrono-node';
import type { OrderDraft } from '../../../shared/contracts.ts';
import { addDays } from '../plantCalendar.ts';

/**
 * Reads a draft order out of a sentence such as "1,200 valve bodies by Friday".
 *
 * This version is rule-based on purpose: it is free, instant, works offline and can be tested.
 * The service only depends on the OrderTextReader type, so a language model can replace it without
 * any change to the API or the dashboard. Either way, a person checks the draft before it is saved.
 */
export type OrderTextReader = (text: string, today: string) => OrderDraft | Promise<OrderDraft>;

export const readOrderText: OrderTextReader = (text, today) => {
  const due = findDueDate(text, today);
  const amount = findQuantity(`${due.before} ${due.after}`);
  return {
    dueDate: due.value,
    quantity: amount.value,
    productName: cleanProductName(amount.before, amount.after),
  };
};

/** A value found in the text, with the text on either side of it. */
interface Found<T> {
  value: T | null;
  before: string;
  after: string;
}

const MONTH_END = /\b(?:the\s+)?(?:end\s+of|month[\s-]end)(?:\s+(?:the\s+|this\s+)?(\w+))?/i;
const MONTH_THEN_DAY = /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\.?\s+(\d{1,2})\b/gi;

function findDueDate(text: string, today: string): Found<string> {
  const monthEnd = MONTH_END.exec(text);
  const lastDay = monthEnd && lastDayOfMonth(monthEnd[1], today);
  if (lastDay) return split(text, monthEnd.index, monthEnd[0].length, lastDay);

  // en.GB reads 5/1 as 5 January, but takes "Jan 30" for January 2030 unless the day comes first.
  // Noon UTC keeps the reference on the right calendar day.
  const dayFirst = text.replace(MONTH_THEN_DAY, '$2 $1');
  const reference = { instant: new Date(`${today}T12:00:00Z`), timezone: 0 };
  const [match] = chrono.en.GB.parse(dayFirst, reference, { forwardDate: true });
  if (!match) return { value: null, before: text, after: '' };

  const date = toIsoDate(match.start.get('year')!, match.start.get('month')!, match.start.get('day')!);
  return split(dayFirst, match.index, match.text.length, date);
}

/** `name` is a month name, or "month" (or nothing) for the current one. */
function lastDayOfMonth(name: string | undefined, today: string): string | null {
  const [thisYear, thisMonth] = today.split('-').map(Number) as [number, number];
  if (!name || /^month$/i.test(name)) return addDays(toIsoDate(thisYear, thisMonth + 1, 1), -1);

  const month = new Date(`1 ${name} 2000 UTC`).getUTCMonth() + 1;
  if (Number.isNaN(month)) return null;
  const year = month < thisMonth ? thisYear + 1 : thisYear;
  return addDays(toIsoDate(year, month + 1, 1), -1);
}

// Numbers glued to a letter or a dash belong to the product: M8, 3-inch, SKU001.
const NUMBER = String.raw`(?<![\w.-])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(k|\s+dozen)?(?![\w-])`;
const ANY_NUMBER = new RegExp(NUMBER, 'i');
const COUNTED_NUMBER = new RegExp(String.raw`${NUMBER}\s*(?:units?|pieces?|pcs|nos)\b`, 'i');

function findQuantity(text: string): Found<number> {
  // "500 pcs" wins over a bare number, so "12 mm bolts, 500 pcs" is an order for 500.
  const match = COUNTED_NUMBER.exec(text) ?? ANY_NUMBER.exec(text);
  if (!match) return { value: null, before: text, after: '' };

  const [whole, digits, suffix] = match;
  const multiplier = !suffix ? 1 : suffix.toLowerCase() === 'k' ? 1000 : 12;
  const quantity = Math.round(Number(digits!.replaceAll(',', '')) * multiplier);
  return split(text, match.index, whole.length, quantity > 0 ? quantity : null);
}

const REQUEST_WORDS =
  /^(?:please|can you|we|i|need(?: to)?|want(?: to)?|make|produce|create|add|order|an?|\s)+(?=\s|$)/i;
const JOINING_WORDS_BEFORE = /^(?:of|x|[\s,.:;-])+(?=\s|$)/i;
const JOINING_WORDS_AFTER =
  /(?:\b(?:by|before|due|on|for|from|until|deliver(?:y|ed)?|needed|required|ready|the|x)|[\s,.:;-])+$/i;

function cleanProductName(beforeQuantity: string, afterQuantity: string): string | null {
  const start = beforeQuantity.trim().replace(REQUEST_WORDS, '').replace(JOINING_WORDS_AFTER, '');
  const end = afterQuantity.replace(JOINING_WORDS_BEFORE, '').replace(JOINING_WORDS_AFTER, '');
  const name = `${start} ${end}`.replace(/\s+/g, ' ').trim();
  return name.length < 2 ? null : name.charAt(0).toUpperCase() + name.slice(1);
}

function split<T>(text: string, index: number, length: number, value: T | null): Found<T> {
  return { value, before: text.slice(0, index), after: text.slice(index + length) };
}

/** Month 13 rolls over to January, which keeps "first of next month" simple. */
function toIsoDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

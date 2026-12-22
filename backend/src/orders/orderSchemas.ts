import { z } from 'zod';
import type { OrderSort } from '../../../shared/contracts.ts';
import { ORDER_STATUSES } from './orderStatus.ts';

const status = z.enum(ORDER_STATUSES, `Status must be one of: ${ORDER_STATUSES.join(', ')}.`);

export const createOrderSchema = z.strictObject({
  productName: z
    .string('Enter a product name.')
    .trim()
    .min(1, 'Enter a product name.')
    .min(2, 'Use at least 2 characters.')
    .max(120, 'Use 120 characters or fewer.')
    .regex(/^\P{Cc}*$/u, 'Use letters, numbers and punctuation only.'),
  quantity: z
    .number('Enter a quantity as a number.')
    .int('Quantity must be a whole number.')
    .positive('Quantity must be at least 1.')
    .max(1_000_000, 'Quantity must be 1,000,000 or less.'),
  dueDate: z.iso.date({
    error: ({ input }) => (input ? 'Enter a real date, such as 2026-12-31.' : 'Enter a due date.'),
  }),
});

export const changeStatusSchema = z.strictObject({ status });

export const orderTextSchema = z.strictObject({
  text: z.string('Describe the order.').trim().min(1, 'Describe the order.').max(200, 'Use 200 characters or fewer.'),
});

export const orderIdSchema = z.strictObject({
  id: z.coerce.number('An order id is a number.').int('An order id is a number.').positive('An order id is a number.'),
});

const SORTS = ['priority', 'dueDate', '-dueDate', 'quantity', '-quantity', '-updatedAt'] as const satisfies OrderSort[];

const LIMIT = 'Limit must be a whole number from 1 to 100.';

export const listOrdersSchema = z.strictObject({
  /** One status, or several separated by commas. */
  status: z
    .string()
    .transform((list) => [...new Set(list.split(','))])
    .pipe(z.array(status))
    .optional(),
  risk: z.enum(['overdue', 'at-risk'], 'Risk must be overdue or at-risk.').optional(),
  search: z.string().trim().max(100, 'Use 100 characters or fewer.').optional(),
  sort: z.enum(SORTS, `Sort must be one of: ${SORTS.join(', ')}.`).default('priority'),
  limit: z.coerce.number(LIMIT).int(LIMIT).min(1, LIMIT).max(100, LIMIT).default(50),
  cursor: z.string().max(500).optional(),
});

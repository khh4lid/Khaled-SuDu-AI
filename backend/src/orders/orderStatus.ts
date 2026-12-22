import type { OrderStatus } from '../../../shared/contracts.ts';

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const satisfies OrderStatus[];

/**
 * Work can start, pause and finish. Completed is final: in a full ERP it triggers stock and
 * accounting entries, so undoing it is a correction, not a toggle.
 */
const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: [],
};

export function nextStatuses(status: OrderStatus): OrderStatus[] {
  return NEXT_STATUSES[status];
}

export function canChangeStatus(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}

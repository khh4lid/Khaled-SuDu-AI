import type { Order, OrderSummary, OrdersPage } from '@shared/contracts';

export function makeOrder(overrides: Partial<Order> = {}): Order {
  const id = overrides.id ?? 1032;
  return {
    id,
    reference: `MO-${id}`,
    productName: 'Nitrile glove former, size M',
    quantity: 3600,
    status: 'Pending',
    dueDate: '2026-12-28',
    completedOn: null,
    risk: 'at-risk',
    priority: { score: 88, startBy: '2026-12-19', workDays: 9, daysUntilDue: 6 },
    nextStatuses: ['In Progress'],
    createdAt: '2026-12-20T04:00:00.000Z',
    updatedAt: '2026-12-20T04:00:00.000Z',
    ...overrides,
  };
}

export function makePage(orders: Order[], nextCursor: string | null = null): OrdersPage {
  return { data: orders, page: { total: orders.length, limit: 50, nextCursor } };
}

export function makeSummary(overrides: Partial<OrderSummary> = {}): OrderSummary {
  return {
    today: '2026-12-22',
    counts: { open: 2, overdue: 0, atRisk: 1, pending: 1, inProgress: 1, completed: 0 },
    nextUp: null,
    ...overrides,
  };
}

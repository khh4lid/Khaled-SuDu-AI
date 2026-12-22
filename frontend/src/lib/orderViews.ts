import type { OrderSort, OrderSummary } from '@shared/contracts';
import type { OrderListQuery } from '@/api/client';

export type OrderViewId = 'open' | 'overdue' | 'at-risk' | 'pending' | 'in-progress' | 'completed';

export interface OrderView {
  id: OrderViewId;
  label: string;
  filter: Pick<OrderListQuery, 'status' | 'risk'>;
  count: (counts: OrderSummary['counts']) => number;
  /** Shown when the view has no orders. */
  whenEmpty: string;
  defaultSort: OrderSort;
}

export const ORDER_VIEWS: OrderView[] = [
  {
    id: 'open',
    label: 'Open',
    filter: { status: ['Pending', 'In Progress'] },
    count: (counts) => counts.open,
    whenEmpty: 'There are no open orders. Create one above to get started.',
    defaultSort: 'priority',
  },
  {
    id: 'overdue',
    label: 'Overdue',
    filter: { risk: 'overdue' },
    count: (counts) => counts.overdue,
    whenEmpty: 'Nothing is overdue.',
    defaultSort: 'priority',
  },
  {
    id: 'at-risk',
    label: 'At risk',
    filter: { risk: 'at-risk' },
    count: (counts) => counts.atRisk,
    whenEmpty: 'Every pending order can still finish on time.',
    defaultSort: 'priority',
  },
  {
    id: 'pending',
    label: 'Pending',
    filter: { status: ['Pending'] },
    count: (counts) => counts.pending,
    whenEmpty: 'No orders are waiting to start.',
    defaultSort: 'priority',
  },
  {
    id: 'in-progress',
    label: 'In progress',
    filter: { status: ['In Progress'] },
    count: (counts) => counts.inProgress,
    whenEmpty: 'Nothing is in production. Start an order to see it here.',
    defaultSort: 'priority',
  },
  {
    id: 'completed',
    label: 'Completed',
    filter: { status: ['Completed'] },
    count: (counts) => counts.completed,
    whenEmpty: 'No orders have been completed yet.',
    defaultSort: '-updatedAt',
  },
];

export const findView = (id: string | null): OrderView => ORDER_VIEWS.find((view) => view.id === id) ?? ORDER_VIEWS[0]!;

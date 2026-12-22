/**
 * The shapes that travel between the API and the dashboard.
 * Types only: both sides import this file with `import type`, so nothing here exists at run time.
 */

export type OrderStatus = 'Pending' | 'In Progress' | 'Completed';

/** `at-risk` means the order has not started and can no longer finish on time at the normal rate. */
export type OrderRisk = 'on-track' | 'at-risk' | 'overdue';

export interface OrderPriority {
  /** 0 to 100. At 80 or more, the order should already be running. */
  score: number;
  /** The last day the order can start and still finish on time (YYYY-MM-DD). */
  startBy: string;
  /** Days of production the quantity needs at the plant's average rate. */
  workDays: number;
  /** Negative once the due date has passed. */
  daysUntilDue: number;
}

export interface Order {
  id: number;
  /** What people call the order, e.g. "MO-1042". */
  reference: string;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** A calendar day in the plant's time zone (YYYY-MM-DD). */
  dueDate: string;
  /** The day the order was completed, at the plant (YYYY-MM-DD). Null until then. */
  completedOn: string | null;
  /** Null once the order is completed. */
  risk: OrderRisk | null;
  /** Null once the order is completed. */
  priority: OrderPriority | null;
  /** The statuses this order may move to, so the dashboard never has to guess the rules. */
  nextStatuses: OrderStatus[];
  createdAt: string;
  updatedAt: string;
}

export type OrderSort = 'priority' | 'dueDate' | '-dueDate' | 'quantity' | '-quantity' | '-updatedAt';

export interface OrdersPage {
  data: Order[];
  page: {
    /** Orders that match the filters, on every page. */
    total: number;
    limit: number;
    /** Pass this back as `cursor` to get the next page. Null on the last page. */
    nextCursor: string | null;
  };
}

export interface OrderSummary {
  /** The plant's current day. The dashboard uses this, never the browser's own date. */
  today: string;
  counts: {
    open: number;
    overdue: number;
    atRisk: number;
    pending: number;
    inProgress: number;
    completed: number;
  };
  /** The pending order with the least slack: the one to start next. */
  nextUp: Order | null;
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

/** What could be read from a sentence such as "1,200 valve bodies by Friday". */
export interface OrderDraft {
  productName: string | null;
  quantity: number | null;
  dueDate: string | null;
}

export interface OrderEvent {
  id: number;
  type: 'order.created' | 'order.status_changed';
  orderId: number;
  reference: string;
  status: OrderStatus;
  /** The name of the person who made the change. */
  actor: string;
  createdAt: string;
}

export interface User {
  name: string;
  email: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** One message per invalid field, keyed by field name. */
    fields?: Record<string, string>;
    requestId?: string;
  };
}

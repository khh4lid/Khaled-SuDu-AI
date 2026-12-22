import type {
  ApiErrorBody,
  NewOrder,
  Order,
  OrderDraft,
  OrderSort,
  OrdersPage,
  OrderStatus,
  OrderSummary,
  User,
} from '@shared/contracts';

/** A failed request, with a message that can be shown to the user as it is. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** One message per invalid field, keyed by field name. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface OrderListQuery {
  status?: OrderStatus[];
  risk?: 'overdue' | 'at-risk';
  search?: string;
  sort: OrderSort;
  limit: number;
  cursor?: string;
}

/** The session travels in an HttpOnly cookie, so no code here ever handles a token. */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }).catch(() => null);

  if (response?.status === 204) return undefined as T;

  const payload: unknown = await response?.json().catch(() => null);
  if (response?.ok && payload) return payload as T;

  // No answer at all, or one that is not ours, such as a proxy's error page.
  const error = (payload as ApiErrorBody | null)?.error;
  if (!response || !error) throw new ApiError(0, "Can't reach the server. Check that it is running, then try again.");
  throw new ApiError(response.status, error.message, error.fields);
}

function toQueryString(query: OrderListQuery): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value) params.set(name, String(value));
  }
  return params.toString();
}

export const api = {
  signIn: (email: string, password: string) => request<{ user: User }>('POST', '/auth/login', { email, password }),
  signOut: () => request<undefined>('POST', '/auth/logout'),
  currentUser: () => request<{ user: User | null }>('GET', '/auth/session'),

  listOrders: (query: OrderListQuery) => request<OrdersPage>('GET', `/orders?${toQueryString(query)}`),
  summary: () => request<OrderSummary>('GET', '/orders/summary'),
  createOrder: (order: NewOrder) => request<Order>('POST', '/orders', order),
  changeStatus: (id: number, status: OrderStatus) => request<Order>('PATCH', `/orders/${id}`, { status }),
  draftOrder: (text: string) => request<OrderDraft>('POST', '/orders/draft', { text }),

  /** The browser reopens this stream by itself after a dropped connection. */
  openEventStream: () => new EventSource('/api/events'),
};

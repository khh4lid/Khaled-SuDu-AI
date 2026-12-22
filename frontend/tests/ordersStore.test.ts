import type { OrdersPage } from '@shared/contracts';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/api/client';
import { useNotices } from '@/stores/notices';
import { useOrders } from '@/stores/orders';
import { useSession } from '@/stores/session';
import { makeOrder, makePage, makeSummary } from './fixtures';

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(api, 'summary').mockResolvedValue(makeSummary());
});

it('ignores a slow answer for a view the user has already left', async () => {
  const slow = Promise.withResolvers<OrdersPage>();
  vi.spyOn(api, 'listOrders')
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce(makePage([makeOrder({ id: 2 })]));
  const orders = useOrders();

  const first = orders.show('open');
  await orders.show('overdue');
  slow.resolve(makePage([makeOrder({ id: 1 })]));
  await first;

  expect(orders.orders.map((order) => order.id)).toEqual([2]);
});

it('shows more orders on request, and keeps showing them after a refresh', async () => {
  const everything = Array.from({ length: 230 }, (_, index) => makeOrder({ id: index + 1 }));
  vi.spyOn(api, 'listOrders').mockImplementation(async ({ limit, cursor }) => {
    const start = Number(cursor ?? 0);
    const end = start + limit;
    return makePage(everything.slice(start, end), end < everything.length ? String(end) : null);
  });
  const orders = useOrders();

  await orders.load();
  expect(orders.orders).toHaveLength(50);
  await orders.loadMore();
  await orders.loadMore();
  await orders.load();

  expect(orders.orders.map((order) => order.id)).toEqual(everything.slice(0, 150).map((order) => order.id));
  await orders.show('pending');
  expect(orders.orders).toHaveLength(50);
});

describe('when changes arrive', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refreshes once after a burst', async () => {
    const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue(makePage([makeOrder()]));
    const orders = useOrders();

    for (let change = 0; change < 20; change++) orders.refreshSoon();
    await vi.runAllTimersAsync();

    expect(listOrders).toHaveBeenCalledOnce();
  });

  it('still refreshes while they never stop', async () => {
    const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue(makePage([makeOrder()]));
    const orders = useOrders();

    for (let change = 0; change < 20; change++) {
      orders.refreshSoon();
      await vi.advanceTimersByTimeAsync(50);
    }

    expect(listOrders.mock.calls.length).toBeGreaterThan(3);
  });

  it('shows no more than three notices at a time', () => {
    const notices = useNotices();
    for (let change = 1; change <= 40; change++) notices.show(`Change ${change}`);
    expect(notices.notices.map((notice) => notice.text)).toEqual(['Change 38', 'Change 39', 'Change 40']);
  });
});

it('explains why a status change was refused, and shows the real status', async () => {
  vi.useFakeTimers();
  const order = makeOrder();
  vi.spyOn(api, 'changeStatus').mockRejectedValue(new ApiError(409, 'MO-1032 is already In Progress.'));
  const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue(makePage([{ ...order, status: 'In Progress' }]));
  const orders = useOrders();

  await orders.changeStatus(order, 'In Progress');
  expect(useNotices().notices).toMatchObject([{ text: 'MO-1032 is already In Progress.', tone: 'problem' }]);

  await vi.advanceTimersByTimeAsync(200);
  expect(listOrders).toHaveBeenCalledOnce();
  expect(orders.orders[0]!.status).toBe('In Progress');
  vi.useRealTimers();
});

it('returns to the sign-in page when the session has expired', async () => {
  vi.spyOn(api, 'listOrders').mockRejectedValue(new ApiError(401, 'Sign in to continue.'));
  const session = useSession();
  session.user = { name: 'Aisha Rahman', email: 'aisha@takt.demo' };

  await useOrders().load();

  expect(session.user).toBeNull();
});

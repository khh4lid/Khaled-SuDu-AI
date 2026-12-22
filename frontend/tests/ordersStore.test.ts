import type { OrdersPage } from '@shared/contracts';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, it, vi } from 'vitest';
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

it('adds the next page below the orders already shown', async () => {
  const listOrders = vi
    .spyOn(api, 'listOrders')
    .mockResolvedValueOnce(makePage([makeOrder({ id: 1 })], 'after-1'))
    .mockResolvedValueOnce(makePage([makeOrder({ id: 2 })]));
  const orders = useOrders();

  await orders.load();
  await orders.loadMore();

  expect(listOrders).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'after-1' }));
  expect(orders.orders.map((order) => order.id)).toEqual([1, 2]);
  expect(orders.nextCursor).toBeNull();
});

it('refreshes once after a burst of changes', async () => {
  vi.useFakeTimers();
  const listOrders = vi.spyOn(api, 'listOrders').mockResolvedValue(makePage([makeOrder()]));
  const orders = useOrders();

  for (let change = 0; change < 20; change++) orders.refreshSoon();
  await vi.runAllTimersAsync();

  expect(listOrders).toHaveBeenCalledOnce();
  vi.useRealTimers();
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

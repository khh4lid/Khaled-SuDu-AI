import type { NewOrder, Order, OrderSort, OrdersPage, OrderStatus, OrderSummary } from '@shared/contracts';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { api, ApiError, type OrderListQuery } from '@/api/client';
import { findView, type OrderViewId } from '@/lib/orderViews';
import { useNotices } from './notices';
import { useSession } from './session';

const PAGE_SIZE = 50;
const LARGEST_PAGE = 100;
/** Several changes in quick succession cause one refresh, not one each. */
const REFRESH_DELAY_MS = 120;

export const useOrders = defineStore('orders', () => {
  const session = useSession();
  const notices = useNotices();

  const viewId = ref<OrderViewId>('open');
  const sort = ref<OrderSort>('priority');
  const search = ref('');

  const orders = shallowRef<Order[]>([]);
  const total = ref(0);
  const nextCursor = ref<string | null>(null);
  const summary = shallowRef<OrderSummary | null>(null);
  const isLoading = ref(true);
  /** Why the list could not be loaded, if it could not. */
  const problem = ref<string | null>(null);
  /** Orders whose status is being changed right now. */
  const busyIds = ref(new Set<number>());
  /** The order created last, so that the list can point it out. */
  const newestId = ref<number | null>(null);

  const view = computed(() => findView(viewId.value));

  // Only the latest request may fill the list. Otherwise a slow answer for one view could arrive
  // after a fast one for the next, and replace it.
  let latestRequest = 0;

  function currentQuery(limit: number): OrderListQuery {
    return { ...view.value.filter, search: search.value.trim(), sort: sort.value, limit };
  }

  /** Loads the current view from the top. A refresh asks for as many rows as are on screen. */
  async function load(rows = PAGE_SIZE) {
    const request = ++latestRequest;
    isLoading.value = true;
    try {
      const [list, newSummary] = await Promise.all([fetchRows(rows), api.summary()]);
      if (request !== latestRequest) return;
      orders.value = list.data;
      total.value = list.page.total;
      nextCursor.value = list.page.nextCursor;
      summary.value = newSummary;
      problem.value = null;
    } catch (error) {
      if (request === latestRequest && !session.endIfExpired(error)) problem.value = (error as Error).message;
    } finally {
      if (request === latestRequest) isLoading.value = false;
    }
  }

  async function fetchRows(count: number): Promise<OrdersPage> {
    const query = currentQuery(Math.min(Math.max(count, PAGE_SIZE), LARGEST_PAGE));
    let list = await api.listOrders(query);
    while (list.data.length < count && list.page.nextCursor) {
      const next = await api.listOrders({ ...query, cursor: list.page.nextCursor });
      list = { data: [...list.data, ...next.data], page: next.page };
    }
    return list;
  }

  async function loadMore() {
    if (!nextCursor.value) return;
    const request = ++latestRequest;
    try {
      const list = await api.listOrders({ ...currentQuery(PAGE_SIZE), cursor: nextCursor.value });
      if (request !== latestRequest) return;
      orders.value = [...orders.value, ...list.data];
      nextCursor.value = list.page.nextCursor;
    } catch (error) {
      if (!session.endIfExpired(error)) notices.show((error as Error).message, 'problem');
    }
  }

  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  function refreshSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => load(orders.value.length), REFRESH_DELAY_MS);
  }

  function show(id: OrderViewId) {
    viewId.value = id;
    sort.value = view.value.defaultSort;
    return load();
  }

  function sortBy(newSort: OrderSort) {
    sort.value = newSort;
    return load();
  }

  function searchFor(text: string) {
    search.value = text;
    return load();
  }

  /** Throws an ApiError when the server refuses, so that the form can show why. */
  async function create(input: NewOrder): Promise<Order> {
    const order = await api.createOrder(input);
    newestId.value = order.id;
    refreshSoon();
    return order;
  }

  async function changeStatus(order: Order, status: OrderStatus) {
    if (busyIds.value.has(order.id)) return;
    busyIds.value.add(order.id);
    try {
      const changed = await api.changeStatus(order.id, status);
      // Show the new status at once. The refresh then updates the ranking, filters and counts.
      orders.value = orders.value.map((item) => (item.id === changed.id ? changed : item));
    } catch (error) {
      if (session.endIfExpired(error)) return;
      notices.show((error as ApiError).message, 'problem');
    } finally {
      busyIds.value.delete(order.id);
    }
    refreshSoon();
  }

  return {
    viewId,
    view,
    sort,
    search,
    orders,
    total,
    nextCursor,
    summary,
    isLoading,
    problem,
    busyIds,
    newestId,
    load,
    loadMore,
    refreshSoon,
    show,
    sortBy,
    searchFor,
    create,
    changeStatus,
  };
});

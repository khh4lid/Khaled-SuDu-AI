import type { NewOrder, Order, OrderSort, OrdersPage, OrderStatus, OrderSummary } from '@shared/contracts';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { api, ApiError, type OrderListQuery } from '@/api/client';
import { findView, type OrderViewId } from '@/lib/orderViews';
import { useNotices } from './notices';
import { useSession } from './session';

const PAGE_SIZE = 50;
const LARGEST_PAGE = 100;
/** Changes that arrive within this time share one refresh. */
const REFRESH_DELAY_MS = 150;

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
  /** "Show more" raises this, and every refresh respects it. */
  let wantedRows = PAGE_SIZE;

  function currentQuery(limit: number): OrderListQuery {
    return { ...view.value.filter, search: search.value.trim(), sort: sort.value, limit };
  }

  /** Loads the current view, with as many rows as the list should show. */
  async function load() {
    const request = ++latestRequest;
    isLoading.value = true;
    try {
      const [list, newSummary] = await Promise.all([fetchRows(wantedRows), api.summary()]);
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
    let list = await api.listOrders(currentQuery(Math.min(count, LARGEST_PAGE)));
    while (list.data.length < count && list.page.nextCursor) {
      const limit = Math.min(count - list.data.length, LARGEST_PAGE);
      const next = await api.listOrders({ ...currentQuery(limit), cursor: list.page.nextCursor });
      list = { data: [...list.data, ...next.data], page: next.page };
    }
    return list;
  }

  /** Asking again for the rows on screen is cheap, and keeps them right if the list has changed. */
  function loadMore() {
    wantedRows += PAGE_SIZE;
    return load();
  }

  function startOver() {
    wantedRows = PAGE_SIZE;
    return load();
  }

  // The first change starts the timer and later ones join it. Restarting the timer each time would
  // mean that a plant with constant changes never sees a refresh.
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  function refreshSoon() {
    refreshTimer ??= setTimeout(() => {
      refreshTimer = undefined;
      void load();
    }, REFRESH_DELAY_MS);
  }

  function show(id: OrderViewId) {
    viewId.value = id;
    sort.value = view.value.defaultSort;
    return startOver();
  }

  function sortBy(newSort: OrderSort) {
    sort.value = newSort;
    return startOver();
  }

  function searchFor(text: string) {
    search.value = text;
    return startOver();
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

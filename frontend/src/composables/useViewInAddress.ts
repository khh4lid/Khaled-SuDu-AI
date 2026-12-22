import { watch } from 'vue';
import { findView } from '@/lib/orderViews';
import { useOrders } from '@/stores/orders';

/** Keeps the current view and search in the address, so a reload or a shared link opens the same list. */
export function useViewInAddress() {
  const orders = useOrders();

  const params = new URLSearchParams(location.search);
  const view = findView(params.get('view'));
  orders.viewId = view.id;
  orders.sort = view.defaultSort;
  orders.search = params.get('search') ?? '';

  watch([() => orders.viewId, () => orders.search], ([viewId, search]) => {
    const next = new URLSearchParams();
    if (viewId !== 'open') next.set('view', viewId);
    if (search) next.set('search', search);
    history.replaceState(null, '', next.size > 0 ? `?${next}` : location.pathname);
  });
}

import type { OrderEvent } from '@shared/contracts';
import { onMounted, onUnmounted, ref } from 'vue';
import { api } from '@/api/client';
import { useNotices } from '@/stores/notices';
import { useOrders } from '@/stores/orders';
import { useSession } from '@/stores/session';

const VERBS: Record<OrderEvent['status'], string> = {
  Pending: 'paused',
  'In Progress': 'started',
  Completed: 'completed',
};

/** Keeps the dashboard in step with changes made by other people. */
export function useLiveUpdates() {
  const session = useSession();
  const orders = useOrders();
  const notices = useNotices();
  const isLive = ref(false);
  let stream: EventSource | undefined;
  let hasDropped = false;

  onMounted(() => {
    stream = api.openEventStream();
    stream.onopen = () => {
      isLive.value = true;
      // Catch up after a break even if no event was missed, because a refresh may have failed.
      if (hasDropped) orders.refreshSoon();
      hasDropped = false;
    };
    stream.onmessage = ({ data }) => receive(JSON.parse(data) as OrderEvent);
    stream.onerror = () => {
      isLive.value = false;
      hasDropped = true;
      // The browser reconnects by itself, except after a refusal: then the session is over.
      if (stream?.readyState === EventSource.CLOSED) void session.restore();
    };
  });
  onUnmounted(() => stream?.close());

  /** An event is only a hint. The refresh asks the server for the truth, in the right order. */
  function receive(event: OrderEvent) {
    orders.refreshSoon();
    if (event.actor === session.user?.name) return;
    const verb = event.type === 'order.created' ? 'added' : VERBS[event.status];
    notices.show(`${event.actor} ${verb} ${event.reference}.`);
  }

  return { isLive };
}

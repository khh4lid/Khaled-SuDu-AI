import type { OrderEvent } from '../../../shared/contracts.ts';

type Listener = (event: OrderEvent) => void;

/**
 * Tells every open dashboard that something changed. One process needs no more than this.
 * With several API instances, the same two methods would sit on top of Redis or NATS, fed from the
 * order_events table, so that a change made on one instance reaches people connected to another.
 */
export interface EventBus {
  publish(event: OrderEvent): void;
  /** Returns a function that stops the subscription. */
  subscribe(listener: Listener): () => void;
}

export function createInProcessEventBus(): EventBus {
  const listeners = new Set<Listener>();
  return {
    publish: (event) => listeners.forEach((listener) => listener(event)),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

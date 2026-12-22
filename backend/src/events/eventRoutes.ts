import { Router } from 'express';
import type { OrderEvent } from '../../../shared/contracts.ts';
import { currentSession } from '../auth/requireSession.ts';
import type { EventBus } from './eventBus.ts';

/** Keeps proxies from closing a quiet connection. */
const HEARTBEAT_MS = 25_000;

interface Dependencies {
  events: EventBus;
  eventsAfter: (eventId: number) => Promise<OrderEvent[]>;
  now: () => Date;
}

/**
 * Live updates over server-sent events: one long response that the browser reopens by itself.
 * After a dropped connection it says which event it saw last, and gets the ones it missed.
 */
export function eventRoutes({ events, eventsAfter, now }: Dependencies): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.set({
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
    });
    res.write('retry: 2000\n\n');

    const send = (event: OrderEvent) => res.write(`id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`);
    const unsubscribe = events.subscribe(send);
    const heartbeat = setInterval(() => res.write(': still here\n\n'), HEARTBEAT_MS);
    const sessionEndsIn = currentSession(res).expiresAt.getTime() - now().getTime();
    const endOfSession = setTimeout(() => res.end(), sessionEndsIn);

    res.on('close', () => {
      unsubscribe();
      clearInterval(heartbeat);
      clearTimeout(endOfSession);
    });

    // We subscribed first, so nothing is lost in between. An event may arrive twice, which is
    // harmless: the dashboard treats each one as a hint to refresh.
    const lastSeen = Number(req.get('last-event-id'));
    if (lastSeen > 0) (await eventsAfter(lastSeen)).forEach(send);
  });

  return router;
}

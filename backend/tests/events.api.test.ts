import { expect, it } from 'vitest';
import type { OrderEvent } from '../../shared/contracts.ts';
import { startTestApi } from './testApi.ts';

/** Reads events from the stream until `count` have arrived. */
async function readEvents(body: ReadableStream<Uint8Array>, count: number): Promise<OrderEvent[]> {
  const events: OrderEvent[] = [];
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const messages = buffer.split('\n\n');
    buffer = messages.pop()!;
    for (const message of messages) {
      const data = /^data: (.*)$/m.exec(message)?.[1];
      if (data) events.push(JSON.parse(data));
    }
    if (events.length >= count) break;
  }
  return events;
}

it('tells everyone who is connected about each change, and who made it', async () => {
  const api = await startTestApi();
  const headers = { authorization: `Bearer ${api.token}` };
  const streams = await Promise.all([1, 2].map(() => fetch(`${api.url}/api/events`, { headers })));
  expect(streams[0]!.headers.get('content-type')).toContain('text/event-stream');

  await api.createOrder();
  await api.patch('/api/orders/1001', { status: 'In Progress' });

  for (const stream of streams) {
    expect(await readEvents(stream.body!, 2)).toMatchObject([
      { type: 'order.created', reference: 'MO-1001', status: 'Pending', actor: 'Aisha Rahman' },
      { type: 'order.status_changed', reference: 'MO-1001', status: 'In Progress', actor: 'Aisha Rahman' },
    ]);
  }
});

it('sends the events that were missed while the connection was down', async () => {
  const api = await startTestApi();
  await api.createOrder();
  await api.createOrder();
  await api.createOrder();

  const stream = await fetch(`${api.url}/api/events`, {
    headers: { authorization: `Bearer ${api.token}`, 'last-event-id': '1' },
  });

  const events = await readEvents(stream.body!, 2);
  expect(events.map((event) => event.reference)).toEqual(['MO-1002', 'MO-1003']);
});

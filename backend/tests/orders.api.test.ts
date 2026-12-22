import { describe, expect, it } from 'vitest';
import type { Order, OrderSort } from '../../shared/contracts.ts';
import { startTestApi, USER, VALID_ORDER } from './testApi.ts';

const references = (orders: Order[]) => orders.map((order) => order.reference);

describe('POST /api/orders', () => {
  it('creates a pending order and says where to find it', async () => {
    const api = await startTestApi();

    const created = await api.post('/api/orders', { ...VALID_ORDER, productName: '  Hydraulic valve body ' });

    expect(created.status).toBe(201);
    expect(created.headers.get('location')).toBe('/api/orders/1001');
    expect(created.body).toMatchObject({
      ...VALID_ORDER,
      id: 1001,
      reference: 'MO-1001',
      status: 'Pending',
      priority: { score: 80 },
      nextStatuses: ['In Progress'],
    });
    expect((await api.get('/api/orders/1001')).body).toEqual(created.body);
  });

  it.each([
    ['productName', '', 'Enter a product name.'],
    ['productName', '   ', 'Enter a product name.'],
    ['productName', undefined, 'Enter a product name.'],
    ['productName', 'x'.repeat(121), 'Use 120 characters or fewer.'],
    ['productName', 'Valve\u0000body', 'Use letters, numbers and punctuation only.'],
    ['quantity', 0, 'Quantity must be at least 1.'],
    ['quantity', -5, 'Quantity must be at least 1.'],
    ['quantity', 2.5, 'Quantity must be a whole number.'],
    ['quantity', '12', 'Enter a quantity as a number.'],
    ['quantity', 1_000_001, 'Quantity must be 1,000,000 or less.'],
    ['dueDate', '', 'Enter a due date.'],
    ['dueDate', undefined, 'Enter a due date.'],
    ['dueDate', 'soon', 'Enter a real date, such as 2026-12-31.'],
    ['dueDate', '2027-02-30', 'Enter a real date, such as 2026-12-31.'],
    ['dueDate', '2026-12-21', 'The due date has already passed. Pick today or later.'],
  ])('rejects %s = %j', async (field, value, message) => {
    const api = await startTestApi();

    const response = await api.post('/api/orders', { ...VALID_ORDER, [field]: value });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'INVALID_INPUT', fields: { [field]: message } });
    expect((await api.get('/api/orders')).body.page.total).toBe(0);
  });

  it('accepts product names in any script', async () => {
    const api = await startTestApi();
    for (const productName of ['صمام هيدروليكي', '液压阀体', 'Bolt 🔩']) {
      expect((await api.createOrder({ productName })).productName).toBe(productName);
    }
  });

  it('accepts an order due today', async () => {
    const api = await startTestApi();
    expect((await api.post('/api/orders', { ...VALID_ORDER, dueDate: '2026-12-22' })).status).toBe(201);
  });

  it('reports every invalid field at once', async () => {
    const api = await startTestApi();
    const { body } = await api.post('/api/orders', { quantity: 0, dueDate: 'x', colour: 'red' });
    expect(Object.keys(body.error.fields).toSorted()).toEqual(['colour', 'dueDate', 'productName', 'quantity']);
  });

  it('answers malformed JSON with a clear 400', async () => {
    const api = await startTestApi();
    const response = await fetch(`${api.url}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${api.token}` },
      body: '{oops',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_JSON' } });
  });
});

describe('GET /api/orders', () => {
  it('puts the most urgent order first and completed orders last', async () => {
    const api = await startTestApi();
    await api.createOrder({ productName: 'Can wait', quantity: 10, dueDate: '2027-02-01' });
    await api.createOrder({ productName: 'Done', quantity: 9000, dueDate: '2026-12-23' });
    await api.createOrder({ productName: 'Large, next week', quantity: 4000, dueDate: '2026-12-29' });
    await api.createOrder({ productName: 'Small, tomorrow', quantity: 20, dueDate: '2026-12-23' });
    await api.patch('/api/orders/1002', { status: 'In Progress' });
    await api.patch('/api/orders/1002', { status: 'Completed' });

    const { body } = await api.get('/api/orders');

    expect(body.data.map((order: Order) => order.productName)).toEqual([
      'Large, next week',
      'Small, tomorrow',
      'Can wait',
      'Done',
    ]);
    expect(body.data.at(-1)).toMatchObject({ priority: null, risk: null, nextStatuses: [] });
  });

  it('filters by status, by risk and by search text', async () => {
    const api = await startTestApi();
    await api.createOrder({ productName: 'Copper busbar', quantity: 10 });
    await api.createOrder({ productName: 'Copper pipe', quantity: 5000 });
    await api.createOrder({ productName: '100% cotton glove', quantity: 10 });
    await api.patch('/api/orders/1001', { status: 'In Progress' });
    const find = async (query: string) => references((await api.get(`/api/orders?${query}`)).body.data);

    expect(await find('status=In%20Progress')).toEqual(['MO-1001']);
    expect(await find('status=Pending,Pending')).toEqual(['MO-1002', 'MO-1003']);
    expect(await find('status=Pending,In%20Progress')).toHaveLength(3);
    expect(await find('status=Completed')).toEqual([]);
    expect(await find('risk=at-risk')).toEqual(['MO-1002']);
    expect(await find('search=COPPER')).toEqual(['MO-1002', 'MO-1001']);
    expect(await find('search=mo-1003')).toEqual(['MO-1003']);
    expect(await find('search=1003')).toEqual(['MO-1003']);
    expect(await find('search=100%25')).toEqual(['MO-1003']);
    expect(await find('search=%25')).toEqual(['MO-1003']);
  });

  it.each(['priority', 'dueDate', '-dueDate', 'quantity', '-quantity', '-updatedAt'] satisfies OrderSort[])(
    'pages through every order exactly once when sorted by %s',
    async (sort) => {
      const api = await startTestApi();
      for (let i = 0; i < 23; i++) {
        // Repeated values make sure that ties do not lose or repeat an order between pages.
        await api.createOrder({ quantity: (i % 4) * 100 + 1, dueDate: `2027-01-0${(i % 3) + 1}` });
      }
      const everything = references((await api.get(`/api/orders?sort=${sort}`)).body.data);

      const seen: string[] = [];
      let cursor: string | null = '';
      while (cursor !== null) {
        const { body } = await api.get(`/api/orders?sort=${sort}&limit=5${cursor && `&cursor=${cursor}`}`);
        seen.push(...references(body.data));
        expect(body.page.total).toBe(23);
        cursor = body.page.nextCursor;
      }

      expect(new Set(seen).size).toBe(23);
      expect(seen).toEqual(everything);
    },
  );

  it('does not skip an order when a new one arrives between two pages', async () => {
    const api = await startTestApi();
    for (const day of ['24', '26', '28', '30']) await api.createOrder({ quantity: 1, dueDate: `2026-12-${day}` });

    const first = (await api.get('/api/orders?limit=2')).body;
    await api.createOrder({ productName: 'Rush order', quantity: 1, dueDate: '2026-12-22' });
    const second = (await api.get(`/api/orders?limit=2&cursor=${first.page.nextCursor}`)).body;

    expect(references([...first.data, ...second.data])).toEqual(['MO-1001', 'MO-1002', 'MO-1003', 'MO-1004']);
  });

  it.each(['status=Lost', 'risk=high', 'sort=colour', 'limit=0', 'limit=500', 'cursor=nonsense', 'page=2'])(
    'rejects ?%s',
    async (query) => {
      const api = await startTestApi();
      const response = await api.get(`/api/orders?${query}`);
      expect(response.status).toBe(400);
      expect(response.body.error.fields).toHaveProperty(query.split('=')[0]!);
    },
  );
});

describe('PATCH /api/orders/:id', () => {
  it('starts, pauses and completes an order', async () => {
    const api = await startTestApi();
    await api.createOrder();

    for (const status of ['In Progress', 'Pending', 'In Progress', 'Completed']) {
      const response = await api.patch('/api/orders/1001', { status });
      expect(response.status).toBe(200);
      expect(response.body.status).toBe(status);
    }
  });

  it('dates a finished order by the day at the plant', async () => {
    const api = await startTestApi();
    await api.createOrder();
    expect((await api.patch('/api/orders/1001', { status: 'In Progress' })).body.completedOn).toBeNull();

    await api.travelTo('2026-12-22T17:30:00Z'); // already 01:30 on the 23rd in Kuala Lumpur
    expect((await api.patch('/api/orders/1001', { status: 'Completed' })).body.completedOn).toBe('2026-12-23');
  });

  it('refuses steps that make no sense, and changes nothing', async () => {
    const api = await startTestApi();
    await api.createOrder();

    const skipped = await api.patch('/api/orders/1001', { status: 'Completed' });
    expect(skipped.status).toBe(409);
    expect(skipped.body.error.message).toBe("MO-1001 is Pending, so it can't move to Completed.");
    expect((await api.get('/api/orders/1001')).body.status).toBe('Pending');
  });

  it('lets only one of two managers start the same order', async () => {
    const api = await startTestApi();
    await api.createOrder();

    const responses = await Promise.all([
      api.patch('/api/orders/1001', { status: 'In Progress' }),
      api.patch('/api/orders/1001', { status: 'In Progress' }),
    ]);

    expect(responses.map((response) => response.status).toSorted()).toEqual([200, 409]);
  });

  it('records who made each change', async () => {
    const api = await startTestApi();
    await api.createOrder();
    await api.patch('/api/orders/1001', { status: 'In Progress' });

    const events = api.db.prepare('SELECT type, status, actor FROM order_events ORDER BY id').all();
    expect(events.map((event) => ({ ...event }))).toEqual([
      { type: 'order.created', status: 'Pending', actor: USER.name },
      { type: 'order.status_changed', status: 'In Progress', actor: USER.name },
    ]);
  });

  it.each([
    ['an unknown order', '/api/orders/9999', { status: 'In Progress' }, 404],
    ['an unknown status', '/api/orders/1001', { status: 'Paused' }, 400],
    ['an empty body', '/api/orders/1001', {}, 400],
    ['another field', '/api/orders/1001', { status: 'In Progress', quantity: 5 }, 400],
    ['an id that is not a number', '/api/orders/abc', { status: 'In Progress' }, 400],
  ])('rejects %s', async (_name, path, body, status) => {
    const api = await startTestApi();
    await api.createOrder();
    expect((await api.patch(path, body)).status).toBe(status);
  });
});

describe('GET /api/orders/summary', () => {
  it('counts each group and names the order to start next', async () => {
    const api = await startTestApi();
    await api.createOrder({ quantity: 10, dueDate: '2026-12-22' }); // overdue tomorrow
    await api.createOrder({ quantity: 4000, dueDate: '2026-12-30' }); // too large to finish on time
    await api.createOrder({ quantity: 10, dueDate: '2027-01-30' });
    await api.patch('/api/orders/1001', { status: 'In Progress' });
    await api.travelTo('2026-12-23T04:00:00Z');

    const { body } = await api.get('/api/orders/summary');

    expect(body.today).toBe('2026-12-23');
    expect(body.counts).toEqual({ open: 3, overdue: 1, atRisk: 1, pending: 2, inProgress: 1, completed: 0 });
    expect(body.nextUp.reference).toBe('MO-1002');
  });

  // The rules exist in SQL for filtering and in TypeScript for display. They must not drift apart.
  it('agrees with the risk shown on each order', async () => {
    const api = await startTestApi();
    for (let i = 0; i < 40; i++) {
      const day = String(22 + (i % 10)).padStart(2, '0');
      await api.createOrder({ quantity: ((i * 7919) % 5000) + 1, dueDate: `2026-12-${day}` });
      if (i % 3 === 0) await api.patch(`/api/orders/${1001 + i}`, { status: 'In Progress' });
      if (i % 6 === 0) await api.patch(`/api/orders/${1001 + i}`, { status: 'Completed' });
    }
    await api.travelTo('2026-12-25T04:00:00Z');
    const { data } = (await api.get('/api/orders?limit=100')).body as { data: Order[] };
    const { counts } = (await api.get('/api/orders/summary')).body;

    for (const [risk, count] of [
      ['overdue', counts.overdue],
      ['at-risk', counts.atRisk],
    ]) {
      const expected = references(data.filter((order) => order.risk === risk));
      expect(expected.length).toBeGreaterThan(0);
      expect(references((await api.get(`/api/orders?limit=100&risk=${risk}`)).body.data)).toEqual(expected);
      expect(count).toBe(expected.length);
    }
  });
});

describe('POST /api/orders/draft', () => {
  it('reads a sentence without saving anything', async () => {
    const api = await startTestApi();
    const response = await api.post('/api/orders/draft', { text: '500 ergonomic chairs by end of June' });
    expect(response.body).toEqual({ productName: 'Ergonomic chairs', quantity: 500, dueDate: '2027-06-30' });
    expect((await api.get('/api/orders')).body.page.total).toBe(0);
  });
});

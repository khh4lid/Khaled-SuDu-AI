// Measures the API with 100,000 orders: npm run bench
// Requests go over real HTTP to a temporary database, so the times include sign-in checks and JSON.
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import type { OrdersPage } from '../../shared/contracts.ts';
import { createApplication } from '../src/application.ts';
import { createSessions } from '../src/auth/sessions.ts';
import { loadConfig } from '../src/config.ts';
import { inTransaction } from '../src/database/database.ts';
import { startByDayNumber } from '../src/orders/orderPriority.ts';
import { addDays } from '../src/plantCalendar.ts';

const ORDERS = Number(process.argv[2] ?? 100_000);
const OPEN_SHARE = 0.2;
const REQUESTS = 300;

const directory = mkdtempSync(join(tmpdir(), 'takt-bench-'));
const config = { ...loadConfig({}), databaseFile: join(directory, 'bench.db') };
const { app, db, calendar } = createApplication(config, { log: () => {} });
const today = calendar.today();
fillDatabase();

const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const api = `http://localhost:${(server.address() as AddressInfo).port}/api/orders`;
const token = await createSessions(config.jwtSecret).issue({ name: 'Bench', email: 'bench@takt.demo' });

const OPEN = 'status=Pending,In%20Progress';
const deepCursor = await cursorAfter(10_000);
const pending = (await get<OrdersPage>('?status=Pending&limit=100')).data;

console.log(
  `\n${ORDERS.toLocaleString('en')} orders, ${REQUESTS} requests each, Node ${process.versions.node}, ${cpus()[0]?.model.trim()}\n`,
);
console.log('| Request | Median | 95% are faster than | 99% are faster than |\n|---|---:|---:|---:|');
await measure('Open orders, most urgent first (first page)', () => get(`?${OPEN}`));
await measure('The same list, 10,000 orders further down', () => get(`?${OPEN}&cursor=${deepCursor}`));
await measure('Overdue orders', () => get(`?${OPEN}&risk=overdue`));
await measure('Search by product name', () => get(`?${OPEN}&search=valve%2042`));
await measure('Counts and the next order to start', () => get('/summary'));
await measure('Create an order', () => send('POST', '', { productName: 'Bench order', quantity: 100, dueDate: today }));
await measure('Start and pause an order', async (i) => {
  const { id } = pending[i % pending.length]!;
  await send('PATCH', `/${id}`, { status: 'In Progress' });
  await send('PATCH', `/${id}`, { status: 'Pending' });
});

console.log('\nWhy the list is built this way (SQL only):\n\n| Approach | Time |\n|---|---:|');
const page = 'FROM orders WHERE is_completed = 0 ORDER BY';
compare('Sort by the stored start-by day (used)', `SELECT * ${page} start_by_day, id LIMIT 50`);
compare(
  'Work out the priority of every row, then sort',
  `SELECT * ${page} julianday(due_date) - quantity / 400.0, id LIMIT 50`,
);
const [, startByDay, id] = JSON.parse(Buffer.from(deepCursor, 'base64url').toString());
compare(
  'Jump to order 10,000 with a cursor (used)',
  `SELECT * FROM orders WHERE is_completed = 0 AND (start_by_day, id) > (${startByDay}, ${id}) ORDER BY start_by_day, id LIMIT 50`,
);
compare('Walk to order 10,000 with OFFSET', `SELECT * ${page} start_by_day, id LIMIT 50 OFFSET 10000`);

server.close();
server.closeAllConnections();
db.close();
rmSync(directory, { recursive: true });

function fillDatabase() {
  const insert = db.prepare(`
    INSERT INTO orders (product_name, quantity, due_date, status, start_by_day, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const products = ['Hydraulic valve', 'Steel bracket', 'Gasket set', 'Pump impeller', 'Cable gland', 'Glove former'];
  inTransaction(db, () => {
    for (let i = 0; i < ORDERS; i++) {
      const isOpen = i % (1 / OPEN_SHARE) === 0;
      const quantity = ((i * 7919) % 6000) + 1;
      const dueDate = addDays(today, isOpen ? ((i * 31) % 90) - 3 : -((i * 17) % 700));
      const status = !isOpen ? 'Completed' : i % 4 === 0 ? 'In Progress' : 'Pending';
      const at = new Date(Date.now() - (ORDERS - i) * 60_000).toISOString();
      const product = `${products[i % products.length]} ${i % 500}`;
      insert.run(product, quantity, dueDate, status, startByDayNumber(dueDate, quantity, config.unitsPerDay), at, at);
    }
  });
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(api + path, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

async function send(method: string, path: string, body: unknown): Promise<void> {
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const response = await fetch(api + path, { method, headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  await response.arrayBuffer();
}

async function cursorAfter(count: number): Promise<string> {
  let cursor = '';
  for (let seen = 0; seen < Math.min(count, ORDERS * OPEN_SHARE - 100); seen += 100) {
    cursor = (await get<OrdersPage>(`?${OPEN}&limit=100${cursor && `&cursor=${cursor}`}`)).page.nextCursor!;
  }
  return cursor;
}

async function measure(name: string, request: (index: number) => Promise<unknown>) {
  for (let i = 0; i < 30; i++) await request(i); // warm up
  const times: number[] = [];
  for (let i = 0; i < REQUESTS; i++) {
    const startedAt = performance.now();
    await request(i);
    times.push(performance.now() - startedAt);
  }
  times.sort((a, b) => a - b);
  const at = (share: number) => `${times[Math.floor(REQUESTS * share)]!.toFixed(1)} ms`;
  console.log(`| ${name} | ${at(0.5)} | ${at(0.95)} | ${at(0.99)} |`);
}

function compare(name: string, sql: string) {
  const statement = db.prepare(sql);
  const times = Array.from({ length: 50 }, () => {
    const startedAt = performance.now();
    statement.all();
    return performance.now() - startedAt;
  });
  console.log(`| ${name} | ${times.toSorted((a, b) => a - b)[25]!.toFixed(2)} ms |`);
}

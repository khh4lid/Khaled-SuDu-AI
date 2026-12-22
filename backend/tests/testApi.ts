import type { AddressInfo } from 'node:net';
import { onTestFinished } from 'vitest';
import type { NewOrder, Order } from '../../shared/contracts.ts';
import { hashPassword } from '../src/auth/passwords.ts';
import { createApplication } from '../src/application.ts';
import { loadConfig } from '../src/config.ts';

/** Every test runs on this Tuesday, so none of them depend on the real date. */
export const TODAY = '2026-12-22';
export const USER = { name: 'Aisha Rahman', email: 'aisha@takt.demo', password: 'correct horse' };

/**
 * The real API on a real port, with a new in-memory database and a fixed clock. Nothing is mocked:
 * an in-memory SQLite takes milliseconds to create and catches mistakes in the SQL that a fake
 * repository would hide.
 */
export async function startTestApi({ signedIn = true } = {}) {
  const clock = { now: new Date(`${TODAY}T04:00:00Z`) }; // noon in Kuala Lumpur
  const config = { ...loadConfig({}), databaseFile: ':memory:' };
  const { app, db } = createApplication(config, { now: () => clock.now, log: () => {} });
  db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)').run(
    USER.email,
    USER.name,
    await hashPassword(USER.password),
  );

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
    db.close();
  });

  let token = '';
  async function request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(url + path, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
  }

  async function signIn() {
    const login = await request('POST', '/api/auth/login', { email: USER.email, password: USER.password });
    token = login.body.token;
  }
  if (signedIn) await signIn();

  return {
    url,
    db,
    clock,
    get token() {
      return token;
    },
    /** Moves the clock and signs in again, because the old session has ended by then. */
    async travelTo(moment: string) {
      clock.now = new Date(moment);
      await signIn();
    },
    get: (path: string, headers?: Record<string, string>) => request('GET', path, undefined, headers),
    post: (path: string, body?: unknown) => request('POST', path, body),
    patch: (path: string, body?: unknown) => request('PATCH', path, body),
    async createOrder(order: Partial<NewOrder> = {}): Promise<Order> {
      const response = await request('POST', '/api/orders', { ...VALID_ORDER, ...order });
      if (response.status !== 201) throw new Error(JSON.stringify(response.body));
      return response.body;
    },
  };
}

export const VALID_ORDER: NewOrder = { productName: 'Hydraulic valve body', quantity: 1200, dueDate: '2026-12-25' };

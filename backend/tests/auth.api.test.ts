import { describe, expect, it } from 'vitest';
import { startTestApi, USER } from './testApi.ts';

const credentials = { email: USER.email, password: USER.password };

describe('signing in', () => {
  it('sets a cookie that page scripts cannot read', async () => {
    const api = await startTestApi({ signedIn: false });

    const response = await api.post('/api/auth/login', credentials);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ name: USER.name, email: USER.email });
    const cookie = response.headers.get('set-cookie')!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const session = await api.get('/api/auth/session', { cookie: cookie.split(';')[0]! });
    expect(session.body.user).toEqual({ name: USER.name, email: USER.email });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const api = await startTestApi({ signedIn: false });
    const wrongPassword = await api.post('/api/auth/login', { ...credentials, password: 'nope' });
    const unknownEmail = await api.post('/api/auth/login', { ...credentials, email: 'nobody@takt.demo' });

    expect([wrongPassword.status, unknownEmail.status]).toEqual([401, 401]);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('blocks further attempts after ten failures', async () => {
    const api = await startTestApi({ signedIn: false });
    for (let i = 0; i < 10; i++) await api.post('/api/auth/login', { ...credentials, password: 'guess' });
    expect((await api.post('/api/auth/login', credentials)).status).toBe(429);
  });
});

describe('protected endpoints', () => {
  it.each(['/api/orders', '/api/orders/summary', '/api/events'])('%s needs a session', async (path) => {
    const api = await startTestApi({ signedIn: false });
    expect((await api.get(path)).status).toBe(401);
  });

  it('refuses a token that was altered', async () => {
    const api = await startTestApi();
    const [header, , signature] = api.token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'boss@takt.demo', iss: 'takt', exp: 4e9 })).toString('base64url');
    const response = await api.get('/api/orders', { authorization: `Bearer ${header}.${forged}.${signature}` });
    expect(response.status).toBe(401);
  });

  it('ends the session after one eight-hour shift', async () => {
    const api = await startTestApi();
    const signedInAt = api.clock.now.getTime();

    api.clock.now = new Date(signedInAt + 7.9 * 3_600_000);
    expect((await api.get('/api/orders')).status).toBe(200);
    api.clock.now = new Date(signedInAt + 8.1 * 3_600_000);
    expect((await api.get('/api/orders')).status).toBe(401);
  });
});

it('says that nobody is signed in, without treating it as an error', async () => {
  const api = await startTestApi({ signedIn: false });
  expect(await api.get('/api/auth/session')).toMatchObject({ status: 200, body: { user: null } });
});

it('treats an address it cannot read as a bad request, not as a server error', async () => {
  const api = await startTestApi();
  expect((await api.get('/api/orders/%E0%A4%A')).status).toBe(400);
});

it('answers unknown endpoints with the same error shape', async () => {
  const api = await startTestApi();
  const response = await api.get('/api/nothing-here');
  expect(response.status).toBe(404);
  expect(response.body.error).toMatchObject({ code: 'NOT_FOUND', requestId: response.headers.get('x-request-id') });
});

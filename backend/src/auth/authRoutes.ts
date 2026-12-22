import { Router, type CookieOptions, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { AppError, unauthorized } from '../errors.ts';
import { parse } from '../http/parse.ts';
import { hashPassword, verifyPassword } from './passwords.ts';
import { readToken, SESSION_COOKIE } from './requireSession.ts';
import { SESSION_SECONDS, type Sessions } from './sessions.ts';
import type { UserRepository } from './userRepository.ts';

const loginSchema = z.strictObject({
  email: z.email('Enter your email address.'),
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(200, 'That password is too long.'),
});

/** Slows down password guessing. Only failed attempts count. */
const loginLimit = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Wait 15 minutes, then try again.');
    },
  });

/**
 * JavaScript cannot read an HttpOnly cookie, so a script injected into the page cannot steal the
 * session. SameSite=Strict stops other sites from sending requests with it.
 */
const cookieOptions = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: req.secure,
  path: '/api',
});

export function authRoutes(users: UserRepository, sessions: Sessions): Router {
  const router = Router();
  // Checked when the email is unknown, so that the answer takes just as long either way and does
  // not reveal which accounts exist.
  const decoyHash = hashPassword('nobody has this password');

  router.post('/login', loginLimit(), async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await users.findByEmail(email);
    const passwordMatches = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
    if (!user || !passwordMatches) throw unauthorized('That email and password do not match an account.');

    const token = await sessions.issue(user);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_SECONDS * 1000 });
    // The token is here for scripts and API clients. The dashboard relies on the cookie alone.
    res.json({ user: { name: user.name, email: user.email }, token });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie(SESSION_COOKIE, cookieOptions(req));
    res.status(204).end();
  });

  /** Answers with null, not with an error, because a visitor who has not signed in yet is normal. */
  router.get('/session', async (req, res) => {
    const session = await sessions.read(readToken(req));
    res.json({ user: session?.user ?? null });
  });

  return router;
}

import type { Request, RequestHandler, Response } from 'express';
import { unauthorized } from '../errors.ts';
import type { Session, Sessions } from './sessions.ts';

export const SESSION_COOKIE = 'takt_session';

/** The dashboard sends the session cookie. Scripts and other services send a bearer token. */
export function readToken(req: Request): string | undefined {
  const bearer = /^Bearer (.+)$/i.exec(req.get('authorization') ?? '')?.[1];
  const cookie = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(req.get('cookie') ?? '')?.[1];
  return bearer ?? cookie;
}

export function requireSession(sessions: Sessions): RequestHandler {
  return async (req, res, next) => {
    const session = await sessions.read(readToken(req));
    if (!session) throw unauthorized();
    res.locals.session = session;
    next();
  };
}

/** Only call this behind requireSession(). */
export function currentSession(res: Response): Session {
  return res.locals.session as Session;
}

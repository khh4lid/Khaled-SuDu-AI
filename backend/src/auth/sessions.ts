import { jwtVerify, SignJWT } from 'jose';
import type { User } from '../../../shared/contracts.ts';

/** One shift. Long enough not to interrupt work, short enough that a lost token soon expires. */
export const SESSION_SECONDS = 8 * 60 * 60;
const ISSUER = 'takt';

export interface Session {
  user: User;
  expiresAt: Date;
}

export type Sessions = ReturnType<typeof createSessions>;

/** Sessions are signed JWTs, so any API instance can check one without shared state. */
export function createSessions(secret: string, now = () => new Date()) {
  const key = new TextEncoder().encode(secret);

  return {
    async issue(user: User): Promise<string> {
      const issuedAt = Math.floor(now().getTime() / 1000);
      return new SignJWT({ name: user.name })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuer(ISSUER)
        .setSubject(user.email)
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + SESSION_SECONDS)
        .sign(key);
    },

    /** Returns null for a token that is missing, expired, altered or signed by someone else. */
    async read(token: string | undefined): Promise<Session | null> {
      if (!token) return null;
      try {
        const { payload } = await jwtVerify<{ name: string }>(token, key, {
          issuer: ISSUER,
          algorithms: ['HS256'],
          requiredClaims: ['sub', 'exp'],
          currentDate: now(),
        });
        return {
          user: { email: payload.sub!, name: payload.name },
          expiresAt: new Date(payload.exp! * 1000),
        };
      } catch {
        return null;
      }
    },
  };
}

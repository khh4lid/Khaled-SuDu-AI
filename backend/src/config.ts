import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const BACKEND = join(import.meta.dirname, '..');

const isTimeZone = (name: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: name }));
  } catch {
    return false;
  }
};

/** Every setting has a default that works on a laptop. .env.example describes them all. */
const environmentSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(4100),
  DATABASE_FILE: z.string().default(join(BACKEND, 'data/takt.db')),
  JWT_SECRET: z.string().min(32, 'Use at least 32 characters.').optional(),
  PLANT_TIME_ZONE: z.string().refine(isTimeZone, 'Use a name such as Asia/Kuala_Lumpur.').default('Asia/Kuala_Lumpur'),
  UNITS_PER_DAY: z.coerce.number().positive().default(400),
  SEED_DEMO_DATA: z.stringbool().default(true),
  TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
});

/**
 * The environment, plus backend/.env if there is one. Node's own --env-file-if-exists would do this
 * too, but together with --watch it crashes when the file is missing.
 */
export function readEnvironment(): NodeJS.ProcessEnv {
  const file = join(BACKEND, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  return process.env;
}

export type Config = ReturnType<typeof loadConfig>;

/** Reads the settings once, at start-up, and refuses to start if one is wrong. */
export function loadConfig(environment: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`These settings need fixing:\n${problems.join('\n')}`);
  }

  const settings = result.data;
  if (settings.NODE_ENV === 'production' && !settings.JWT_SECRET) {
    throw new Error('Set JWT_SECRET (32 characters or more) before running in production.');
  }

  return {
    port: settings.PORT,
    databaseFile: settings.DATABASE_FILE,
    // Without a fixed secret, a new one is made on each start and everyone signs in again.
    jwtSecret: settings.JWT_SECRET ?? randomBytes(32).toString('hex'),
    plantTimeZone: settings.PLANT_TIME_ZONE,
    unitsPerDay: settings.UNITS_PER_DAY,
    seedDemoData: settings.SEED_DEMO_DATA,
    trustedProxies: settings.TRUSTED_PROXIES,
    dashboardDirectory: join(BACKEND, '../frontend/dist'),
  };
}

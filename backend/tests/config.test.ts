import { expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';

it('works without any settings on a laptop', () => {
  expect(loadConfig({})).toMatchObject({ port: 4100, plantTimeZone: 'Asia/Kuala_Lumpur', unitsPerDay: 400 });
});

it('refuses to run in production without a fixed secret', () => {
  expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow('Set JWT_SECRET');
  expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) })).not.toThrow();
});

it('names every setting that is wrong', () => {
  expect(() => loadConfig({ PORT: 'abc', PLANT_TIME_ZONE: 'Mars/Olympus' })).toThrow(/PORT[\s\S]*PLANT_TIME_ZONE/);
});

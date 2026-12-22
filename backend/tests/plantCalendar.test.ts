import { expect, it } from 'vitest';
import { addDays, createPlantCalendar } from '../src/plantCalendar.ts';

it('uses the date at the plant, not the date where the server runs', () => {
  const lateEveningInLondon = () => new Date('2026-12-22T20:00:00Z');
  expect(createPlantCalendar('Europe/London', lateEveningInLondon).today()).toBe('2026-12-22');
  expect(createPlantCalendar('Asia/Kuala_Lumpur', lateEveningInLondon).today()).toBe('2026-12-23');
});

it('adds days across months, years and leap days', () => {
  expect(addDays('2026-12-30', 5)).toBe('2027-01-04');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
});

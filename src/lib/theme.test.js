import { describe, expect, test } from 'vitest';
import { sunTimes, isNight, resolveTheme } from './theme.js';

const ny = s => Date.parse(s);
const nyClock = ms => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(ms);

describe('theme', () => {
  test('New York sunset is about right in winter and summer', () => {
    // Published: about 4:29 PM on 4 Dec, about 8:31 PM on 21 Jun (within a few minutes).
    const dec = sunTimes(ny('2026-12-04T21:00:00Z')).sunset;
    expect(Math.abs(dec - ny('2026-12-04T16:29:00-05:00'))).toBeLessThan(6 * 60000);
    const jun = sunTimes(ny('2026-06-21T23:00:00Z')).sunset;
    expect(Math.abs(jun - ny('2026-06-21T20:31:00-04:00'))).toBeLessThan(6 * 60000);
    expect(nyClock(sunTimes(ny('2026-12-04T12:00:00Z')).sunrise)).toMatch(/^7:0\d AM$/);
  });

  test('night is after sunset and before sunrise, in New York time', () => {
    expect(isNight(ny('2026-12-04T12:00:00-05:00'))).toBe(false);
    expect(isNight(ny('2026-12-04T18:30:00-05:00'))).toBe(true);
    expect(isNight(ny('2026-12-04T22:30:00-05:00'))).toBe(true); // already the next day in UTC
    expect(isNight(ny('2026-12-05T05:30:00-05:00'))).toBe(true);
    // Summer: 8:15 PM is still before sunset (about 8:31 PM), though it is already the next day in UTC.
    expect(isNight(ny('2026-06-21T20:15:00-04:00'))).toBe(false);
    expect(isNight(ny('2026-06-21T20:45:00-04:00'))).toBe(true);
  });

  test('a chosen theme wins; auto follows the phone and the sun', () => {
    const noon = ny('2026-12-04T12:00:00-05:00');
    expect(resolveTheme('light', { now: ny('2026-12-04T23:00:00-05:00') })).toBe('light');
    expect(resolveTheme('dark', { now: noon })).toBe('dark');
    expect(resolveTheme('auto', { now: noon })).toBe('light');
    expect(resolveTheme('auto', { now: noon, systemDark: true })).toBe('dark');
    expect(resolveTheme('auto', { now: ny('2026-12-04T19:00:00-05:00') })).toBe('dark');
  });
});

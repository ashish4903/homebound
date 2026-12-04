import { describe, expect, test } from 'vitest';
import { skyPhase, greetingPart } from './sky.js';

const at = s => Date.parse(s);

describe('sky', () => {
  test('winter day in New York (sunrise ~7:05, sunset ~4:29)', () => {
    expect(skyPhase(at('2026-12-04T06:00:00-05:00'))).toBe('night');
    expect(skyPhase(at('2026-12-04T07:30:00-05:00'))).toBe('morning');
    expect(skyPhase(at('2026-12-04T12:00:00-05:00'))).toBe('day');
    expect(skyPhase(at('2026-12-04T16:00:00-05:00'))).toBe('dusk');
    expect(skyPhase(at('2026-12-04T17:30:00-05:00'))).toBe('night');
  });

  test('summer evening stays dusk until after sunset (~8:31 PM)', () => {
    expect(skyPhase(at('2026-06-21T14:00:00-04:00'))).toBe('day');
    expect(skyPhase(at('2026-06-21T20:15:00-04:00'))).toBe('dusk');
    expect(skyPhase(at('2026-06-21T21:30:00-04:00'))).toBe('night');
  });

  test('greeting follows the New York clock', () => {
    expect(greetingPart(at('2026-12-04T08:00:00-05:00'))).toBe('morning');
    expect(greetingPart(at('2026-12-04T13:00:00-05:00'))).toBe('afternoon');
    expect(greetingPart(at('2026-12-04T19:00:00-05:00'))).toBe('evening');
    expect(greetingPart(at('2026-12-04T23:30:00-05:00'))).toBe('night');
    expect(greetingPart(at('2026-12-05T02:00:00-05:00'))).toBe('night');
  });
});

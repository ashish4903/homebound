import { describe, expect, test } from 'vitest';
import { journeyStops, journeyState, journeyProgress } from './progress.js';

const MIN = 60000;
const T = Date.parse('2026-12-04T18:00:00-05:00');
// Pattern 4: JSQ 0, GRV 4, NEW 8, CHR 16, 09S 17, 14S 19, 23S 20, 33S 23 (GRV -> 33S is 19 min).
const j = { from: 'GRV', to: '33S', via: null, pattern: 4, depart: T, arrive: T + 19 * MIN };

describe('tracking progress', () => {
  test('stops come from the timetable, ending at the arrival time', () => {
    const stops = journeyStops(j);
    expect(stops.map(s => s.code)).toEqual(['GRV', 'NEW', 'CHR', '09S', '14S', '23S', '33S']);
    expect(stops[0].at).toBe(T);
    expect(stops[1].at).toBe(T + 4 * MIN);
    expect(stops.at(-1).at).toBe(j.arrive);
  });

  test('a late train stretches the stop times', () => {
    const late = journeyStops({ ...j, arrive: T + 38 * MIN });
    expect(late[1].at).toBe(T + 8 * MIN);
    expect(late.at(-1).at).toBe(T + 38 * MIN);
  });

  test('a change of train shows the change station', () => {
    const stops = journeyStops({ from: 'NWK', to: '33S', via: 'JSQ', pattern: 0, depart: T, arrive: T + 40 * MIN });
    expect(stops.map(s => s.code)).toEqual(['NWK', 'JSQ', '33S']);
    expect(stops[1].at).toBe(T + 13 * MIN);
  });

  test('states through the trip', () => {
    expect(journeyState(j, T - MIN)).toBe('waiting');
    expect(journeyState(j, T + 5 * MIN)).toBe('riding');
    expect(journeyState(j, T + 18 * MIN)).toBe('arriving');
    expect(journeyState(j, T + 20 * MIN)).toBe('arrived');
    expect(journeyState(j, T + 5 * 60 * MIN)).toBe('over');
  });

  test('progress is between 0 and 1', () => {
    expect(journeyProgress(j, T - MIN)).toBe(0);
    expect(journeyProgress(j, T + 9.5 * MIN)).toBeCloseTo(0.5);
    expect(journeyProgress(j, T + 60 * MIN)).toBe(1);
  });
});

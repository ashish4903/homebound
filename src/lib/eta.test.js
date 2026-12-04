import { describe, expect, test } from 'vitest';
import feed from '../../test/fixtures/feed.json';
import { trainsAt } from './feed.js';
import { network, typicalRide, usualMinutes, bestTransfer } from './network.js';
import { estimateJourney, patternForTrain, refineArrival } from './eta.js';

// The snapshot was taken at 10:58 PM New York time (night, via-Hoboken service).
const NOW = Date.parse('2026-12-03T22:58:20-05:00');
const MIN = 60000;

describe('network (from the official timetable)', () => {
  test('has all 13 stations with coordinates', () => {
    expect(network.stations).toHaveLength(13);
    for (const s of network.stations) {
      expect(s.code).toMatch(/^[0-9A-Z]{3}$/);
      expect(s.lat).toBeGreaterThan(40.6);
      expect(s.lon).toBeLessThan(-73.9);
    }
  });

  test('typical rides match the published timetable', () => {
    expect(typicalRide('NWK', 'WTC')).toBe(25);
    expect(typicalRide('GRV', 'EXP')).toBe(3);
    expect(typicalRide('HOB', '33S')).toBe(15); // fastest pattern (the main one takes 16)
    expect(typicalRide('WTC', 'NWK')).toBe(25);
  });

  test('no direct train means a change of train', () => {
    expect(typicalRide('NWK', 'HOB')).toBeNull();
    const t = bestTransfer('NWK', '33S');
    expect(['JSQ', 'GRV']).toContain(t.via);
    expect(usualMinutes('NWK', '33S').via).toBe(t.via);
  });
});

describe('live trains', () => {
  test('reads every train at a station with absolute times', () => {
    const grove = trainsAt(feed, 'GRV', NOW);
    expect(grove.length).toBeGreaterThan(0);
    for (const t of grove) {
      expect(t.depart).toBeGreaterThan(NOW - 10 * MIN);
      expect(t.colors[0]).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  test('ignores data older than five minutes', () => {
    expect(trainsAt(feed, 'GRV', NOW + 30 * MIN)).toEqual([]);
  });

  test('unknown station gives no trains', () => {
    expect(trainsAt(feed, 'XXX', NOW)).toEqual([]);
    expect(trainsAt(null, 'GRV', NOW)).toEqual([]);
  });

  test('a via-Hoboken train is matched to the via-Hoboken route', () => {
    const train = { target: '33S', headSign: '33rd Street via Hoboken', colors: ['#4D92FB', '#FF9900'] };
    const match = patternForTrain(train, 'GRV', '33S');
    expect(match.pattern.route).toMatch(/via Hoboken/);
    expect(match.ride).toBeGreaterThan(typicalRide('GRV', '33S'));
  });

  test('a train that does not go to her stop is ignored', () => {
    const toWtc = { target: 'WTC', headSign: 'World Trade Center', colors: ['#D93A30'] };
    expect(patternForTrain(toWtc, 'GRV', '33S')).toBeNull();
  });
});

describe('estimateJourney', () => {
  test('Grove St to 33rd St at night uses the next via-Hoboken train', () => {
    const j = estimateJourney(feed, 'GRV', '33S', { now: NOW });
    expect(j.live).toBe(true);
    expect(j.via).toBeNull();
    expect(j.headSign).toMatch(/33rd Street/);
    const grove33 = trainsAt(feed, 'GRV', NOW).find(t => t.target === '33S');
    expect(j.depart).toBe(grove33.depart);
    expect(j.arrive - j.depart).toBe(28 * MIN); // GRV 4 -> 33S 32 on the via-Hoboken timetable
  });

  test('skip=1 ("I missed it") gives a later live train', () => {
    const first = estimateJourney(feed, 'HOB', '33S', { now: NOW });
    const next = estimateJourney(feed, 'HOB', '33S', { now: NOW, skip: 1 });
    expect(next.live).toBe(true);
    expect(next.depart).toBeGreaterThan(first.depart);
  });

  test('skip=1 with no later train listed returns null instead of guessing', () => {
    const listed = trainsAt(feed, 'GRV', NOW).filter(t => t.target === 'WTC').length;
    expect(listed).toBe(1);
    expect(estimateJourney(feed, 'GRV', 'WTC', { now: NOW, skip: 1 })).toBeNull();
  });

  test('without a feed it falls back to the usual ride time', () => {
    const j = estimateJourney(null, 'NWK', 'WTC', { now: NOW });
    expect(j).toMatchObject({ live: false, depart: NOW, arrive: NOW + 25 * MIN, via: null });
  });

  test('a trip that needs a change names the change station', () => {
    const j = estimateJourney(feed, 'NWK', '33S', { now: NOW });
    expect(j.via).toBeTruthy();
    expect(j.arrive).toBeGreaterThan(j.depart);
  });

  test('same station or unknown trip gives null', () => {
    expect(estimateJourney(feed, 'GRV', 'GRV', { now: NOW })).toBeNull();
  });
});

describe('refineArrival', () => {
  test('keeps the same train and arrival when nothing changed', () => {
    const j = estimateJourney(feed, 'GRV', '33S', { now: NOW });
    const r = refineArrival(feed, j, NOW);
    expect(r.arrive).toBe(j.arrive);
  });

  test('moves the arrival when the train runs late', () => {
    const j = estimateJourney(feed, 'GRV', '33S', { now: NOW });
    const early = { ...j, depart: j.depart - 3 * MIN, arrive: j.arrive - 3 * MIN };
    const r = refineArrival(feed, early, NOW);
    expect(r.arrive).toBe(j.arrive);
  });

  test('journeys with a change are left alone', () => {
    const j = { from: 'NWK', to: '33S', via: 'JSQ', depart: NOW, arrive: NOW + 40 * MIN, pattern: 0 };
    expect(refineArrival(feed, j, NOW)).toBe(j);
  });
});

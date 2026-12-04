import { describe, expect, test } from 'vitest';
import feed from '../../test/fixtures/feed.json';
import { trainsAt } from './feed.js';
import { network, typicalRide, usualMinutes, bestTransfer } from './network.js';
import { estimateJourney, patternForTrain, refineArrival, directTrains, departuresAt, withWalk, doorTime } from './eta.js';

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

  test('a daytime Journal Square train is not taken for the via-Hoboken one', () => {
    // 33rd St -> Journal Square runs via Hoboken only at night and weekends.
    const day = { target: 'JSQ', headSign: 'Journal Square', colors: ['#FF9900'] };
    expect(patternForTrain(day, '33S', 'HOB')).toBeNull();
    expect(patternForTrain(day, '33S', 'GRV').pattern.route).not.toMatch(/via Hoboken/);
    const night = { target: 'JSQ', headSign: 'Journal Square via Hoboken', colors: ['#4D92FB', '#FF9900'] };
    expect(patternForTrain(night, '33S', 'HOB').pattern.route).toMatch(/via Hoboken/);
  });

  test('a daytime board and ETA never send her to Hoboken on a Newport train', () => {
    const at = new Date(NOW).toISOString();
    const msg = (target, headSign, lineColor, s) => ({ target, headSign, lineColor, secondsToArrival: String(s), lastUpdated: at });
    const dayFeed = { results: [
      { consideredStation: '33S', destinations: [{ label: 'ToNJ', messages: [msg('JSQ', 'Journal Square', 'FF9900', 120), msg('HOB', 'Hoboken', '4D92FB', 300)] }] },
      { consideredStation: 'HOB', destinations: [{ label: 'ToNY', messages: [] }] },
    ] };
    expect(departuresAt(dayFeed, 'HOB', NOW).filter(t => t.target === 'JSQ')).toEqual([]);
    const j = estimateJourney(dayFeed, '33S', 'HOB', { now: NOW });
    expect(j.headSign).toBe('Hoboken');
    expect(j.depart).toBe(NOW + 300000);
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

  test('skip=1 finds the next train from earlier stations when hers lists only one', () => {
    const listed = trainsAt(feed, 'GRV', NOW).filter(t => t.target === 'WTC');
    expect(listed).toHaveLength(1);
    const next = estimateJourney(feed, 'GRV', 'WTC', { now: NOW, skip: 1 });
    expect(next.live).toBe(true);
    expect(next.depart).toBeGreaterThan(listed[0].depart + 3 * MIN);
  });

  test('skip=1 with no later train anywhere returns null instead of guessing', () => {
    const only = {
      results: [{
        consideredStation: 'GRV',
        destinations: [{ label: 'ToNY', messages: [{ target: 'WTC', secondsToArrival: '120', lineColor: 'D93A30', headSign: 'World Trade Center', lastUpdated: new Date(NOW).toISOString() }] }],
      }],
    };
    expect(estimateJourney(only, 'GRV', 'WTC', { now: NOW }).live).toBe(true);
    expect(estimateJourney(only, 'GRV', 'WTC', { now: NOW, skip: 1 })).toBeNull();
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

describe('trains not yet listed at her station', () => {
  // Snapshot at 11:31 PM: Grove St lists no 33rd St train, but Journal Square
  // (4 min earlier on the route) lists one in ~10 min and Newport in ~17 min.
  const GAP_NOW = Date.parse('2026-12-03T23:30:55-05:00');

  test('the train is projected forward from an earlier station', async () => {
    const gap = (await import('../../test/fixtures/feed-gap.json')).default;
    expect(trainsAt(gap, 'GRV', GAP_NOW).some(t => t.target === '33S')).toBe(false);

    const j = estimateJourney(gap, 'GRV', '33S', { now: GAP_NOW });
    expect(j.live).toBe(true);
    expect(j.projected).toBe(true);
    const jsq = trainsAt(gap, 'JSQ', GAP_NOW).find(t => t.target === '33S');
    // Same train as at Journal Square, 4 min later at Grove St (timetable gap).
    expect(j.depart).toBe(jsq.depart + 4 * MIN);
    const mins = (j.depart - GAP_NOW) / MIN;
    expect(mins).toBeGreaterThan(12);
    expect(mins).toBeLessThan(16);
  });

  test('a train listed at several stations is counted once', async () => {
    const gap = (await import('../../test/fixtures/feed-gap.json')).default;
    const trains = directTrains(gap, 'NEW', '33S', GAP_NOW);
    for (let i = 1; i < trains.length; i++) {
      const same = trains[i].headSign === trains[i - 1].headSign;
      expect(same && trains[i].depart - trains[i - 1].depart <= 3 * MIN).toBe(false);
    }
  });

  test('a train listed at her own station is preferred over a projection', () => {
    const j = estimateJourney(feed, 'GRV', '33S', { now: NOW });
    expect(j.projected).toBe(false);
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

describe('leave-by and door-to-door', () => {
  test('trains she cannot walk to in time are skipped', () => {
    const all = directTrains(feed, 'HOB', '33S', NOW);
    expect(all.length).toBeGreaterThan(1);
    const walk = Math.ceil((all[0].depart - NOW) / MIN) + 1; // just misses the first one
    const j = estimateJourney(feed, 'HOB', '33S', { now: NOW, earliest: NOW + walk * MIN });
    expect(j.live).toBe(true);
    expect(j.depart).toBe(all[1].depart);
  });

  test('without live data the walk delays the start', () => {
    const j = estimateJourney(null, 'NWK', 'WTC', { now: NOW, earliest: NOW + 10 * MIN });
    expect(j).toMatchObject({ live: false, depart: NOW + 10 * MIN, arrive: NOW + 35 * MIN });
  });

  test('door time adds the walk at the far end', () => {
    const j = withWalk({ arrive: NOW }, { id: 'work', walkFrom: 7 });
    expect(j.kind).toBe('work');
    expect(doorTime(j)).toBe(NOW + 7 * MIN);
    expect(doorTime(withWalk({ arrive: NOW }, { id: 'home' }))).toBeNull();
    expect(withWalk(null, { id: 'home' })).toBeNull();
  });
});

describe('departures board', () => {
  test('lists both directions at a station, soonest first', () => {
    const list = departuresAt(feed, 'GRV', NOW);
    expect(new Set(list.map(t => t.direction))).toEqual(new Set(['ToNY', 'ToNJ']));
    for (let i = 1; i < list.length; i++) expect(list[i].depart).toBeGreaterThanOrEqual(list[i - 1].depart);
  });

  test('adds trains seen at earlier stations, once each', async () => {
    const gap = (await import('../../test/fixtures/feed-gap.json')).default;
    const GAP_NOW = Date.parse('2026-12-03T23:30:55-05:00');
    const list = departuresAt(gap, 'GRV', GAP_NOW);
    const to33 = list.filter(t => t.target === '33S');
    expect(to33.length).toBeGreaterThan(0);
    expect(to33.every(t => t.projected)).toBe(true);
    expect(to33[0].direction).toBe('ToNY');
    for (let i = 1; i < list.length; i++) {
      const same = list[i].headSign === list[i - 1].headSign;
      expect(same && list[i].depart - list[i - 1].depart <= 3 * MIN).toBe(false);
    }
  });

  test('a terminal station shows only trains leaving it', () => {
    expect(departuresAt(feed, 'WTC', NOW).every(t => t.target !== 'WTC')).toBe(true);
  });
});

describe('trains PATH marks as delayed', () => {
  // The same snapshot, with every Grove St train flagged the way the feed does it.
  const flagged = code => ({
    ...feed,
    results: feed.results.map(r => r.consideredStation !== code ? r : {
      ...r,
      destinations: r.destinations.map(d => ({ ...d, messages: d.messages.map(m => ({ ...m, arrivalTimeMessage: 'Delayed' })) })),
    }),
  });

  test('the feed snapshot\'s own "Delayed" train is read as delayed', () => {
    const newport = trainsAt(feed, 'NEW', NOW);
    expect(newport.some(t => t.delayed)).toBe(true);
    expect(newport.filter(t => !t.delayed).every(t => t.delayed === false)).toBe(true);
  });

  test('a normal "5 min" train is not delayed', () => {
    expect(trainsAt(feed, 'GRV', NOW).every(t => t.delayed === false)).toBe(true);
  });

  test('the board and the journey carry the flag', () => {
    const f = flagged('GRV');
    const listed = departuresAt(f, 'GRV', NOW).filter(t => !t.projected);
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every(t => t.delayed)).toBe(true);
    const j = estimateJourney(f, 'GRV', '33S', { now: NOW });
    expect(j.live).toBe(true);
    expect(j.delayed).toBe(true);
    expect(estimateJourney(feed, 'GRV', '33S', { now: NOW }).delayed).toBe(false);
  });

  test('a train seen delayed at an earlier station stays delayed when projected', () => {
    const projected = departuresAt(flagged('JSQ'), 'GRV', NOW).filter(t => t.projected);
    expect(projected.length).toBeGreaterThan(0);
    expect(projected.some(t => t.delayed)).toBe(true);
    expect(departuresAt(feed, 'GRV', NOW).filter(t => t.projected).some(t => t.delayed)).toBe(false);
  });

  test('refineArrival picks up a delay flagged after the message was sent', () => {
    const j = estimateJourney(feed, 'GRV', '33S', { now: NOW });
    expect(refineArrival(flagged('GRV'), j, NOW).delayed).toBe(true);
    expect(refineArrival(feed, { ...j, delayed: true }, NOW).delayed).toBe(false);
  });
});

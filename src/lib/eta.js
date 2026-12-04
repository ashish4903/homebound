import { network, patternsBetween, bestTransfer, usualMinutes, TRANSFER_WAIT_MIN } from './network.js';
import { trainsAt } from './feed.js';

const MIN = 60 * 1000;
// A train due this long ago may still be at the platform.
const GRACE_MS = 30 * 1000;

const viaHoboken = s => /via hoboken/i.test(s);

// Which route pattern a live train runs on, if it goes from `from` to `to`.
export function patternForTrain(train, from, to, net = network) {
  const options = patternsBetween(from, to, net).filter(p => p.target === train.target);
  if (!options.length) return null;
  // The feed marks via-Hoboken trains in the headsign (and with two line colours).
  const wantVia = viaHoboken(train.headSign) || train.colors.length > 1;
  // Never fall back to the other kind: a daytime Journal Square train runs via
  // Newport and doesn't stop at Hoboken, even though the night one does.
  const pool = options.filter(p => viaHoboken(p.pattern.route) === wantVia);
  if (!pool.length) return null;
  // Prefer the most common pattern, i.e. the usual stopping pattern.
  return pool.reduce((a, b) => (b.pattern.trips > a.pattern.trips ? b : a));
}

// Two sightings of the same train (listed at different stations) land within this of each other.
const SAME_TRAIN_MS = 3 * MIN;

const toJourneyTrain = (t, match, depart, projected) => ({
  depart,
  arrive: depart + match.ride * MIN,
  headSign: t.headSign,
  color: t.colors[t.colors.length - 1] ?? match.pattern.color,
  pattern: match.index,
  projected,
  delayed: Boolean(t.delayed),
});

/**
 * Live trains from `from` that reach `to` without changing.
 *
 * The feed only lists the next one or two trains per direction at each
 * station, so a train can be missing at her station while it already shows
 * at earlier stations on its route. Those are projected forward using the
 * timetable gap between the two stations.
 */
export function directTrains(feed, from, to, now = Date.now(), net = network) {
  const listed = [];
  for (const t of trainsAt(feed, from, now)) {
    if (t.depart < now - GRACE_MS) continue;
    const match = patternForTrain(t, from, to, net);
    if (match) listed.push(toJourneyTrain(t, match, t.depart, false));
  }

  const projected = [];
  for (const p of patternsBetween(from, to, net)) {
    const codes = p.pattern.stops.map(s => s[0]);
    const i = codes.indexOf(from);
    for (let k = 0; k < i; k++) {
      const gap = (p.pattern.stops[i][1] - p.pattern.stops[k][1]) * MIN;
      for (const t of trainsAt(feed, codes[k], now)) {
        const match = patternForTrain(t, from, to, net);
        if (!match || match.index !== p.index) continue;
        const depart = t.depart + gap;
        if (depart >= now - GRACE_MS) projected.push(toJourneyTrain(t, match, depart, true));
      }
    }
  }

  // Keep every train listed at her station; add a projected one only if it
  // isn't a train we already have (same destination, about the same time).
  const kept = [...listed];
  for (const t of projected.sort((a, b) => a.depart - b.depart)) {
    const dup = kept.some(k => k.headSign === t.headSign && Math.abs(k.depart - t.depart) <= SAME_TRAIN_MS);
    if (!dup) kept.push(t);
  }
  return kept.sort((a, b) => a.depart - b.depart);
}

/**
 * Best estimate of a journey right now.
 * `skip` = how many usable trains to skip (1 = "I missed that one").
 * `earliest` = she can't be on the platform before this (walking there).
 * Returns { from, to, via, depart, arrive, headSign, color, pattern, live }.
 */
export function estimateJourney(feed, from, to, { now = Date.now(), skip = 0, earliest = now, net = network } = {}) {
  if (!from || !to || from === to) return null;
  const catchable = t => t.depart >= earliest - GRACE_MS;
  const direct = feed ? directTrains(feed, from, to, now, net).filter(catchable) : [];
  if (direct[skip]) {
    return { from, to, via: null, live: true, ...direct[skip] };
  }

  const usual = usualMinutes(from, to, net);
  if (!usual) return null;

  if (usual.via && feed) {
    const t = bestTransfer(from, to, net);
    const legA = directTrains(feed, from, t.via, now, net).filter(catchable)[skip];
    if (legA) {
      // Next live train from the change station after we get there, if listed.
      const ready = legA.arrive + MIN;
      const legB = directTrains(feed, t.via, to, now, net).find(x => x.depart >= ready);
      return {
        from, to, via: t.via, live: true,
        depart: legA.depart,
        arrive: legB ? legB.arrive : legA.arrive + (TRANSFER_WAIT_MIN + t.legB) * MIN,
        headSign: legA.headSign,
        color: legA.color,
        pattern: legA.pattern,
        delayed: Boolean(legA.delayed || legB?.delayed),
      };
    }
  }

  // "I missed it" but no later train is listed yet: don't guess.
  if (skip > 0) return null;

  // No live data: assume leaving now (or once at the station) with the usual ride time.
  const start = Math.max(now, earliest);
  return {
    from, to, via: usual.via, live: false,
    depart: start,
    arrive: start + usual.minutes * MIN,
    headSign: null, color: null, pattern: null,
  };
}

/**
 * Re-estimate the arrival of a journey that is already under way, by finding
 * the same train at the next station it hasn't reached yet.
 */
export function refineArrival(feed, journey, now = Date.now(), net = network) {
  const pattern = net.patterns[journey.pattern];
  if (!feed || !pattern || journey.via) return journey;

  const codes = pattern.stops.map(s => s[0]);
  const target = codes[codes.length - 1];
  const i = codes.indexOf(journey.from);
  const j = codes.indexOf(journey.to);
  if (i < 0 || j <= i) return journey;
  const offset = k => pattern.stops[k][1];

  // Check from the origin up to the stop before the destination.
  for (let k = i; k < j; k++) {
    const expected = journey.depart + (offset(k) - offset(i)) * MIN;
    if (expected < now - GRACE_MS) continue;
    const match = trainsAt(feed, codes[k], now)
      .filter(t => t.target === target && Math.abs(t.depart - expected) <= 4 * MIN)
      .sort((a, b) => Math.abs(a.depart - expected) - Math.abs(b.depart - expected))[0];
    if (!match) return journey;
    const arrive = match.depart + (offset(j) - offset(k)) * MIN;
    const depart = k === i ? match.depart : journey.depart;
    return { ...journey, depart, arrive, live: true, delayed: match.delayed };
  }
  return journey;
}

/**
 * Every upcoming train at a station (both directions), for the departures
 * board. Like directTrains, trains not yet listed here are projected forward
 * from earlier stations on their route.
 */
export function departuresAt(feed, code, now = Date.now(), net = network) {
  const listed = trainsAt(feed, code, now)
    .filter(t => t.depart >= now - GRACE_MS)
    .map(t => ({ ...t, projected: false }));

  const projected = [];
  net.patterns.forEach((pattern, index) => {
    const codes = pattern.stops.map(s => s[0]);
    const i = codes.indexOf(code);
    if (i <= 0 || i === codes.length - 1) return; // starts or ends here
    for (let k = 0; k < i; k++) {
      const gap = (pattern.stops[i][1] - pattern.stops[k][1]) * MIN;
      for (const t of trainsAt(feed, codes[k], now)) {
        const match = patternForTrain(t, codes[k], code, net);
        if (!match || match.index !== index) continue;
        const depart = t.depart + gap;
        if (depart >= now - GRACE_MS) projected.push({ ...t, depart, projected: true });
      }
    }
  });

  const kept = [...listed];
  for (const t of projected.sort((a, b) => a.depart - b.depart)) {
    const dup = kept.some(k => k.headSign === t.headSign && Math.abs(k.depart - t.depart) <= SAME_TRAIN_MS);
    if (!dup) kept.push(t);
  }
  return kept.sort((a, b) => a.depart - b.depart);
}

// Walking at the far end: when she gets home (or to work), if she set it.
export const withWalk = (journey, trip) =>
  journey && { ...journey, walkFrom: Number(trip?.walkFrom) || 0, kind: trip?.id === 'work' ? 'work' : 'home' };

export const doorTime = journey => (journey?.walkFrom ? journey.arrive + journey.walkFrom * MIN : null);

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
  const sameKind = options.filter(p => viaHoboken(p.pattern.route) === wantVia);
  const pool = sameKind.length ? sameKind : options;
  // Prefer the most common pattern, i.e. the usual stopping pattern.
  return pool.reduce((a, b) => (b.pattern.trips > a.pattern.trips ? b : a));
}

// Live trains from `from` that reach `to` without changing.
export function directTrains(feed, from, to, now = Date.now(), net = network) {
  return trainsAt(feed, from, now)
    .filter(t => t.depart >= now - GRACE_MS)
    .map(t => {
      const match = patternForTrain(t, from, to, net);
      return match && {
        depart: t.depart,
        arrive: t.depart + match.ride * MIN,
        headSign: t.headSign,
        color: t.colors[t.colors.length - 1] ?? match.pattern.color,
        pattern: match.index,
      };
    })
    .filter(Boolean);
}

/**
 * Best estimate of a journey right now.
 * `skip` = how many usable trains to skip (1 = "I missed that one").
 * Returns { from, to, via, depart, arrive, headSign, color, pattern, live }.
 */
export function estimateJourney(feed, from, to, { now = Date.now(), skip = 0, net = network } = {}) {
  if (!from || !to || from === to) return null;
  const direct = feed ? directTrains(feed, from, to, now, net) : [];
  if (direct[skip]) {
    return { from, to, via: null, live: true, ...direct[skip] };
  }

  const usual = usualMinutes(from, to, net);
  if (!usual) return null;

  if (usual.via && feed) {
    const t = bestTransfer(from, to, net);
    const legA = directTrains(feed, from, t.via, now, net)[skip];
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
      };
    }
  }

  // "I missed it" but no later train is listed yet: don't guess.
  if (skip > 0) return null;

  // No live data: assume leaving now with the usual ride time.
  return {
    from, to, via: usual.via, live: false,
    depart: now,
    arrive: now + usual.minutes * MIN,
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
    return { ...journey, depart, arrive, live: true };
  }
  return journey;
}

import network from '../data/network.json';

export { network };

export const stations = network.stations;
export const stationByCode = Object.fromEntries(stations.map(s => [s.code, s]));
export const shortName = code => stationByCode[code]?.short ?? code;

// Patterns where `from` comes before `to`, with ride minutes between them.
export function patternsBetween(from, to, net = network) {
  const out = [];
  net.patterns.forEach((pattern, index) => {
    const codes = pattern.stops.map(s => s[0]);
    const i = codes.indexOf(from);
    const j = codes.indexOf(to);
    if (i >= 0 && j > i) {
      out.push({
        index,
        pattern,
        target: codes[codes.length - 1],
        ride: pattern.stops[j][1] - pattern.stops[i][1],
      });
    }
  });
  return out;
}

// Typical ride time with no change of train, or null if none exists.
export function typicalRide(from, to, net = network) {
  const rides = patternsBetween(from, to, net).map(p => p.ride);
  return rides.length ? Math.min(...rides) : null;
}

// Average wait assumed when changing trains and the live feed has nothing yet.
export const TRANSFER_WAIT_MIN = 6;

// Best station to change trains at, for trips with no direct train.
export function bestTransfer(from, to, net = network) {
  let best = null;
  for (const { code } of net.stations) {
    if (code === from || code === to) continue;
    const a = typicalRide(from, code, net);
    const b = typicalRide(code, to, net);
    if (a == null || b == null) continue;
    const total = a + TRANSFER_WAIT_MIN + b;
    if (!best || total < best.total) best = { via: code, total, legA: a, legB: b };
  }
  return best;
}

// Usual door-to-door minutes on the train, with or without a change.
export function usualMinutes(from, to, net = network) {
  const direct = typicalRide(from, to, net);
  if (direct != null) return { minutes: direct, via: null };
  const t = bestTransfer(from, to, net);
  return t ? { minutes: t.total, via: t.via } : null;
}

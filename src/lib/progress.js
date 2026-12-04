// Where a tracked journey is right now: the stops on the way, which ones the
// train has passed, and what to tell the person waiting.
import { network, typicalRide, shortName } from './network.js';

const MIN = 60000;
export const MAX_AGE_MS = 4 * 60 * 60 * 1000;
const ARRIVING_MS = 2 * MIN;

// Stops from origin to destination with an estimated time at each.
export function journeyStops(journey, net = network) {
  const { from, to, via, depart, arrive } = journey;
  const pattern = via ? null : net.patterns[journey.pattern];
  const codes = pattern?.stops.map(s => s[0]) ?? [];
  const i = codes.indexOf(from);
  const j = codes.indexOf(to);
  if (pattern && i >= 0 && j > i) {
    const planned = pattern.stops[j][1] - pattern.stops[i][1];
    // Stretch the timetable to the (possibly refined) live arrival.
    return pattern.stops.slice(i, j + 1).map(([code, min]) => ({
      code,
      at: depart + ((min - pattern.stops[i][1]) / planned) * (arrive - depart),
    }));
  }
  const stops = [{ code: from, at: depart }];
  if (via) {
    const legA = typicalRide(from, via, net);
    stops.push({ code: via, at: legA != null ? depart + legA * MIN : (depart + arrive) / 2 });
  }
  stops.push({ code: to, at: arrive });
  return stops;
}

export function journeyState(journey, now) {
  if (now - journey.depart > MAX_AGE_MS) return 'over';
  if (now < journey.depart) return 'waiting';
  if (now >= journey.arrive) return 'arrived';
  if (journey.arrive - now <= ARRIVING_MS) return 'arriving';
  return 'riding';
}

// 0..1 share of the ride done.
export const journeyProgress = (journey, now) =>
  Math.min(1, Math.max(0, (now - journey.depart) / Math.max(1, journey.arrive - journey.depart)));

export const stopName = shortName;

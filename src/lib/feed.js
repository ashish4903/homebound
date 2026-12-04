// Live trains from the Port Authority feed, fetched through our own /api/feed
// relay (the feed itself doesn't allow browser access from other sites).

export const FEED_URL = '/api/feed';

// Trains older than this are not trusted as "live".
const STALE_MS = 5 * 60 * 1000;

export async function fetchFeed({ signal, fetchImpl = fetch } = {}) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchImpl(FEED_URL, { signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`Feed returned ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data?.results)) throw new Error('Unexpected feed format');
      return data;
    } catch (e) {
      if (signal?.aborted) throw e;
      lastError = e;
    }
  }
  throw lastError;
}

// All upcoming trains at a station, as plain objects with absolute times.
export function trainsAt(feed, code, now = Date.now()) {
  const station = feed?.results?.find(r => r.consideredStation === code);
  if (!station) return [];
  const trains = [];
  for (const dest of station.destinations ?? []) {
    for (const m of dest.messages ?? []) {
      const updated = Date.parse(m.lastUpdated);
      const seconds = Number(m.secondsToArrival);
      if (!Number.isFinite(updated) || !Number.isFinite(seconds)) continue;
      if (now - updated > STALE_MS) continue;
      trains.push({
        target: m.target,
        headSign: m.headSign,
        colors: String(m.lineColor || '').split(',').filter(Boolean).map(c => `#${c.toUpperCase()}`),
        direction: dest.label,
        depart: updated + seconds * 1000,
        // The feed says "Delayed" instead of "5 min" when PATH flags a train.
        delayed: /delay/i.test(m.arrivalTimeMessage || ''),
      });
    }
  }
  return trains.sort((a, b) => a.depart - b.depart);
}

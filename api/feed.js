// Vercel function: relays live PATH train times to the Homebound app on the
// same origin. Fixed upstream URLs only (not an open proxy), cached on Vercel's
// CDN so everyone shares one upstream request per ~15 s.
//
// Primary source: the Port Authority's public RidePATH feed.
// Backup: the community path-api (path.api.andrewl.dev), converted to the same
// format, used only when the official feed refuses or fails (its Cloudflare
// protection can block cloud servers).

export const UPSTREAM = 'https://www.panynj.gov/bin/portauthority/ridepath.json';
export const BACKUP = 'https://path.api.andrewl.dev/realtime';

const HEADERS = { Accept: 'application/json', 'User-Agent': 'Homebound (open-source PATH ETA app)' };

// path-api station names -> Port Authority feed codes.
const CODE = {
  newark: 'NWK', harrison: 'HAR', journal_square: 'JSQ', grove_street: 'GRV', newport: 'NEW',
  exchange_place: 'EXP', hoboken: 'HOB', world_trade_center: 'WTC', christopher_street: 'CHR',
  ninth_street: '09S', fourteenth_street: '14S', twenty_third_street: '23S', thirty_third_street: '33S',
};

// Final stop of a train, from its headsign.
export function targetFromHeadsign(headsign = '') {
  const h = headsign.toLowerCase();
  if (h.startsWith('33rd')) return '33S';
  if (h.startsWith('world trade')) return 'WTC';
  if (h.startsWith('journal')) return 'JSQ';
  if (h.startsWith('hoboken')) return 'HOB';
  if (h.startsWith('newark')) return 'NWK';
  if (h.startsWith('harrison')) return 'HAR';
  if (h.startsWith('grove')) return 'GRV';
  return null;
}

// Convert a path-api /realtime response to the Port Authority feed format.
export function fromPathApi(json) {
  const stations = json?.success && json.message;
  if (!stations || typeof stations !== 'object') return null;
  const results = [];
  for (const [name, dirs] of Object.entries(stations)) {
    if (!CODE[name]) continue;
    const destinations = [];
    for (const [dir, label] of [['to_nj', 'ToNJ'], ['to_ny', 'ToNY']]) {
      const messages = (dirs?.[dir] ?? [])
        .map(t => ({
          target: targetFromHeadsign(t.headsign),
          secondsToArrival: String(t.seconds_until_arrival),
          arrivalTimeMessage: t.arrival_time_message,
          lineColor: (t.line_colors ?? []).map(c => String(c).replace('#', '').toUpperCase()).join(','),
          headSign: t.headsign,
          lastUpdated: t.last_updated,
        }))
        .filter(m => m.target);
      if (messages.length) destinations.push({ label, messages });
    }
    results.push({ consideredStation: CODE[name], destinations });
  }
  return results.length ? { results } : null;
}

async function getJson(fetchImpl, url) {
  const res = await fetchImpl(url, { headers: HEADERS });
  if (!res.ok) throw Object.assign(new Error('upstream status'), { upstream: res.status });
  try { return await res.json(); } catch { throw Object.assign(new Error('not json'), { upstream: 'not_json' }); }
}

const json = (body, status, cache) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
});

const CACHED = 'public, max-age=0, s-maxage=15, stale-while-revalidate=30';

export async function handler(request, { fetchImpl = fetch } = {}) {
  if (request?.method && request.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
  }

  let official;
  try {
    const data = await getJson(fetchImpl, UPSTREAM);
    if (!Array.isArray(data?.results)) throw Object.assign(new Error('bad format'), { upstream: 'bad_format' });
    return json({ source: 'panynj', results: data.results }, 200, CACHED);
  } catch (e) {
    official = e.upstream ?? 'network';
  }

  try {
    const data = fromPathApi(await getJson(fetchImpl, BACKUP));
    if (!data) throw Object.assign(new Error('bad format'), { upstream: 'bad_format' });
    return json({ source: 'path-api', official, ...data }, 200, CACHED);
  } catch (e) {
    return json({ error: 'feed_unavailable', upstream: official, backup: e.upstream ?? 'network' }, 502, 'no-store');
  }
}

// Vercel Node.js runtime entry point (web-standard handler).
export function GET(request) {
  return handler(request);
}

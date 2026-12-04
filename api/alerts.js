// Vercel function: relays the Port Authority's public PATH service alerts
// (the feed behind panynj.gov/path/en/alerts.html) to the Homebound app.
// Fixed upstream URL only (not an open proxy), cached on Vercel's CDN for 60 s
// like the source. Only the fields the app shows are passed on: the name of
// the staff member who posted each alert is dropped here and never sent out.

export const UPSTREAM = 'https://www.panynj.gov/bin/portauthority/alerts?agency=PATH';

const HEADERS = { Accept: 'application/json', 'User-Agent': 'Homebound (open-source PATH ETA app)' };
const MAX_ALERTS = 30;

// "/Date(1796393992100)/" -> 1796393992100
const msFromDate = v => {
  const m = /\d{10,}/.exec(String(v ?? ''));
  return m ? Number(m[0]) : null;
};

/** The official alert list, reduced to what the app needs. */
export function normalize(list) {
  if (!Array.isArray(list)) return null;
  return list
    .map(a => ({
      id: String(a?.messageid ?? ''),
      thread: String(a?.ebid ?? a?.messageid ?? ''),
      at: msFromDate(a?.sentdate2),
      subject: String(a?.Subject ?? ''),
      text: String(a?.SentMessage ?? '').trim(),
      closed: /^closed$/i.test(String(a?.state ?? '')),
    }))
    .filter(a => a.id && a.at && a.text)
    .sort((x, y) => y.at - x.at)
    .slice(0, MAX_ALERTS);
}

const json = (body, status, cache) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
});

export async function handler(request, { fetchImpl = fetch } = {}) {
  if (request?.method && request.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
  }
  try {
    const res = await fetchImpl(UPSTREAM, { headers: HEADERS });
    if (!res.ok) return json({ error: 'alerts_unavailable', upstream: res.status }, 502, 'no-store');
    const alerts = normalize(await res.json());
    if (!alerts) return json({ error: 'alerts_unavailable', upstream: 'bad_format' }, 502, 'no-store');
    return json({ alerts }, 200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
  } catch {
    return json({ error: 'alerts_unavailable', upstream: 'network' }, 502, 'no-store');
  }
}

// Vercel Node.js runtime entry point (web-standard handler).
export function GET(request) {
  return handler(request);
}

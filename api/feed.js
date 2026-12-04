// Vercel function: relays the Port Authority's public PATH real-time feed to
// the Homebound app on the same origin. Fixed upstream URL (not an open proxy),
// cached on Vercel's CDN so everyone shares one upstream request per ~15 s.

export const config = { runtime: 'edge' };

export const UPSTREAM = 'https://www.panynj.gov/bin/portauthority/ridepath.json';

export default async function handler(request, { fetchImpl = fetch } = {}) {
  if (request && request.method && request.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
  }
  try {
    const res = await fetchImpl(UPSTREAM, {
      headers: { Accept: 'application/json', 'User-Agent': 'Homebound (open-source PATH ETA app)' },
    });
    if (!res.ok) throw Object.assign(new Error('upstream status'), { upstream: res.status });
    const body = await res.text();
    let data;
    try { data = JSON.parse(body); } catch { throw Object.assign(new Error('not json'), { upstream: 'not_json' }); }
    if (!Array.isArray(data?.results)) throw Object.assign(new Error('bad format'), { upstream: 'bad_format' });
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=0, s-maxage=15, stale-while-revalidate=30',
      },
    });
  } catch (e) {
    // Report why (status code or format problem only) so outages are easy to diagnose.
    return new Response(JSON.stringify({ error: 'feed_unavailable', upstream: e.upstream ?? 'network' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
}

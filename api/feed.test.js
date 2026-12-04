import { describe, expect, test } from 'vitest';
import { handler, GET, UPSTREAM, BACKUP, fromPathApi, targetFromHeadsign } from './feed.js';
import feed from '../test/fixtures/feed.json';
import pathApi from '../test/fixtures/path-api-realtime.json';
import { trainsAt } from '../src/lib/feed.js';
import { estimateJourney } from '../src/lib/eta.js';

const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const routes = map => async url => {
  const r = map[url];
  if (r instanceof Error) throw r;
  return r ? reply(...r) : reply(404, 'no');
};
const call = fetchImpl => handler(new Request('https://x/api/feed'), { fetchImpl });

describe('/api/feed relay', () => {
  test('uses the official feed when it answers, with a 15 s CDN cache', async () => {
    const res = await call(routes({ [UPSTREAM]: [200, feed] }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
    const body = await res.json();
    expect(body.source).toBe('panynj');
    expect(body.results).toHaveLength(13);
  });

  test('falls back to path-api when the official feed is blocked (403)', async () => {
    const res = await call(routes({ [UPSTREAM]: [403, 'blocked'], [BACKUP]: [200, pathApi] }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ source: 'path-api', official: 403 });
    expect(body.results).toHaveLength(13);
  });

  test('both sources down: clean 502, not cached, says why', async () => {
    const res = await call(routes({ [UPSTREAM]: [403, 'blocked'], [BACKUP]: new TypeError('fetch failed') }));
    expect(res.status).toBe(502);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'feed_unavailable', upstream: 403, backup: 'network' });
  });

  test('garbage from the official feed is not passed on', async () => {
    const res = await call(routes({ [UPSTREAM]: [200, '<html>challenge</html>'], [BACKUP]: [200, pathApi] }));
    expect((await res.json())).toMatchObject({ source: 'path-api', official: 'not_json' });
  });

  test('only GET is allowed, and GET is the runtime entry point', async () => {
    const res = await handler(new Request('https://x/api/feed', { method: 'POST' }), { fetchImpl: routes({}) });
    expect(res.status).toBe(405);
    expect(typeof GET).toBe('function');
  });
});

describe('path-api conversion', () => {
  test('headsigns map to final stops', () => {
    expect(targetFromHeadsign('33rd Street via Hoboken')).toBe('33S');
    expect(targetFromHeadsign('Journal Square via Hoboken')).toBe('JSQ');
    expect(targetFromHeadsign('World Trade Center')).toBe('WTC');
    expect(targetFromHeadsign('Somewhere new')).toBeNull();
  });

  test('converted data works with the app exactly like the official feed', () => {
    const converted = fromPathApi(pathApi);
    const grove = converted.results.find(r => r.consideredStation === 'GRV');
    const msg = grove.destinations[0].messages[0];
    expect(msg.lineColor).toMatch(/^[0-9A-F]{6}(,[0-9A-F]{6})?$/);
    const now = Math.max(...converted.results.flatMap(r => r.destinations.flatMap(d => d.messages.map(m => Date.parse(m.lastUpdated)))));
    expect(trainsAt(converted, 'GRV', now).length).toBeGreaterThan(0);
    const j = estimateJourney(converted, 'GRV', '33S', { now });
    expect(j.live).toBe(true);
    expect(j.arrive).toBeGreaterThan(j.depart);
  });

  test('rejects a failed or empty response', () => {
    expect(fromPathApi({ success: false })).toBeNull();
    expect(fromPathApi(null)).toBeNull();
  });
});

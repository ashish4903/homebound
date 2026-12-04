import { describe, expect, test } from 'vitest';
import handler, { UPSTREAM } from './feed.js';
import feed from '../test/fixtures/feed.json';

const ok = body => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 200 });

describe('/api/feed relay', () => {
  test('passes the feed through with a 15 s CDN cache', async () => {
    let calledWith;
    const fetchImpl = async url => { calledWith = url; return ok(feed)(); };
    const res = await handler(new Request('https://x/api/feed'), { fetchImpl });
    expect(calledWith).toBe(UPSTREAM);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
    expect((await res.json()).results).toHaveLength(13);
  });

  test('upstream error becomes a clean 502 that is not cached', async () => {
    const res = await handler(new Request('https://x/api/feed'), { fetchImpl: async () => new Response('down', { status: 503 }) });
    expect(res.status).toBe(502);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'feed_unavailable', upstream: 503 });
  });

  test('garbage from upstream is not passed on', async () => {
    const res = await handler(new Request('https://x/api/feed'), { fetchImpl: ok('<html>oops</html>') });
    expect(res.status).toBe(502);
    expect((await res.json()).upstream).toBe('not_json');
  });

  test('network failure is reported as such', async () => {
    const res = await handler(new Request('https://x/api/feed'), { fetchImpl: async () => { throw new TypeError('fetch failed'); } });
    expect((await res.json()).upstream).toBe('network');
  });

  test('only GET is allowed', async () => {
    const res = await handler(new Request('https://x/api/feed', { method: 'POST' }), { fetchImpl: ok(feed) });
    expect(res.status).toBe(405);
  });
});

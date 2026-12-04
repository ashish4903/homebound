import { describe, expect, test } from 'vitest';
import { handler, normalize, UPSTREAM } from './alerts.js';
import raw from '../test/fixtures/alerts.json';

const call = fetchImpl => handler(new Request('https://x/api/alerts'), { fetchImpl });
const reply = (status, body) => async url => {
  expect(url).toBe(UPSTREAM);
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
};

describe('/api/alerts relay', () => {
  test('passes on only the fields the app shows, newest first, cached 60 s', async () => {
    // A staff name as the real feed has it: it must never leave the relay.
    const withName = raw.map(a => ({ ...a, SentBy: 'Jane Example' }));
    const res = await call(reply(200, withName));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=60');
    const text = await res.text();
    expect(text).not.toContain('Jane Example');
    const { alerts } = JSON.parse(text);
    expect(alerts).toHaveLength(raw.length);
    for (const a of alerts) expect(Object.keys(a).sort()).toEqual(['at', 'closed', 'id', 'subject', 'text', 'thread']);
    expect(alerts[0].at).toBeGreaterThanOrEqual(alerts[1].at);
  });

  test('reads PATH\'s date format and closed state', () => {
    const [a] = normalize([{ messageid: 1, ebid: 9, sentdate2: '/Date(1796393992100)/', Subject: 's', SentMessage: ' t ', state: 'Closed' }]);
    expect(a).toEqual({ id: '1', thread: '9', at: 1796393992100, subject: 's', text: 't', closed: true });
    expect(normalize([{ messageid: 2, ebid: 9, sentdate2: '/Date(1796393992100)/', SentMessage: 'x', state: 'Open' }])[0].closed).toBe(false);
  });

  test('drops entries without a time or text', () => {
    expect(normalize([{ messageid: 1, SentMessage: 'x' }, { messageid: 2, sentdate2: '/Date(1796393992100)/' }])).toEqual([]);
  });

  test('upstream errors give 502 and are not cached', async () => {
    for (const fetchImpl of [reply(403, 'blocked'), reply(200, 'not json'), reply(200, { a: 1 }), async () => { throw new Error('down'); }]) {
      const res = await call(fetchImpl);
      expect(res.status).toBe(502);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    }
  });

  test('only GET', async () => {
    const res = await handler(new Request('https://x/api/alerts', { method: 'POST' }));
    expect(res.status).toBe(405);
  });
});

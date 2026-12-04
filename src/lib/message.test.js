import { describe, expect, test } from 'vitest';
import { clock, etaMessage, missedMessage, statusMessage, sendLink, trackUrl, parseTrack, digitsOnly } from './message.js';

const depart = Date.parse('2026-12-03T18:19:00-05:00');
const arrive = Date.parse('2026-12-03T18:43:00-05:00');
const now = Date.parse('2026-12-03T18:16:00-05:00');
const live = { from: 'GRV', to: '33S', via: null, depart, arrive, live: true, pattern: 2 };

describe('etaMessage', () => {
  test('live train: departure and arrival in New York time', () => {
    expect(etaMessage(live, { now })).toBe(
      'On my way 🚆 My train from Grove St leaves at 6:19 PM (in 3 min). I should reach 33rd St around 6:43 PM.',
    );
  });

  test('includes the track link on a new line', () => {
    const text = etaMessage(live, { now, trackUrl: 'https://x.app/#/track?f=GRV' });
    expect(text.split('\n')[1]).toBe('Track it: https://x.app/#/track?f=GRV');
  });

  test('a projected train time is marked as approximate', () => {
    expect(etaMessage({ ...live, projected: true }, { now })).toContain('leaves around 6:19 PM (in 3 min)');
  });

  test('door-to-door time when she set her walk', () => {
    expect(etaMessage({ ...live, walkFrom: 8, kind: 'home' }, { now })).toBe(
      'On my way 🚆 My train from Grove St leaves at 6:19 PM (in 3 min). I should reach 33rd St around 6:43 PM (home around 6:51 PM).',
    );
    expect(etaMessage({ ...live, live: false, depart: now, arrive: now + 20 * 60000, walkFrom: 5, kind: 'work' }, { now }))
      .toMatch(/so around 6:36 PM \(at work around 6:41 PM\)\.$/);
  });

  test('Spanish message with Spanish times', () => {
    expect(etaMessage({ ...live, walkFrom: 8, kind: 'home' }, { now, lang: 'es', trackUrl: 'https://x.app/#/track' })).toBe(
      'Voy en camino 🚆 Mi tren sale de Grove St a las 6:19 p.m. (en 3 min). Debería llegar a 33rd St cerca de las 6:43 p.m. (en casa cerca de las 6:51 p.m.).\nSígueme aquí: https://x.app/#/track',
    );
    expect(missedMessage(live, { now, lang: 'es' })).toMatch(/^Perdí ese 😅 Tomo el siguiente\. Mi tren/);
    expect(statusMessage('arrived', live, 'es')).toBe('Ya llegué a 33rd St 🙌');
  });

  test('train due now', () => {
    expect(etaMessage(live, { now: depart })).toContain('leaves now');
  });

  test('change of train is mentioned', () => {
    expect(etaMessage({ ...live, from: 'NWK', via: 'JSQ' }, { now })).toContain('(changing at Journal Sq)');
  });

  test('no live data: usual ride time', () => {
    const j = { from: 'NWK', to: 'WTC', via: null, depart: now, arrive: now + 25 * 60000, live: false };
    expect(etaMessage(j, { now })).toBe(
      'On my way 🚆 Heading from Newark to WTC now. It usually takes about 25 min, so around 6:41 PM.',
    );
  });

  test('missed train and status messages', () => {
    expect(missedMessage(live, { now })).toMatch(/^Missed that one 😅 Taking the next train\. My train from Grove St/);
    expect(statusMessage('station', live)).toBe('Reached Grove St, getting on the next train.');
    expect(statusMessage('arrived', live)).toBe('Reached 33rd St 🙌');
  });

  test('clock is always New York time', () => {
    expect(clock(Date.parse('2026-12-04T05:05:00Z'))).toBe('12:05 AM');
  });
});

describe('sendLink', () => {
  test('WhatsApp link with digits only and encoded text', () => {
    expect(sendLink('whatsapp', '+1 (201) 555-0123', 'On my way & soon')).toBe(
      'https://wa.me/12015550123?text=On%20my%20way%20%26%20soon',
    );
  });

  test('SMS link works on iOS and Android', () => {
    expect(sendLink('sms', '+1 201 555 0123', 'Hi there')).toBe('sms:+12015550123?&body=Hi%20there');
  });

  test('digitsOnly strips formatting', () => {
    expect(digitsOnly(' +1-201.555 0123 ')).toBe('12015550123');
    expect(digitsOnly(undefined)).toBe('');
  });
});

describe('track link', () => {
  test('round-trips through the URL', () => {
    const url = trackUrl('https://homebound.app/', { ...live, via: 'JSQ' });
    const back = parseTrack(url.split('#/track?')[1]);
    expect(back).toEqual({ from: 'GRV', to: '33S', via: 'JSQ', depart, arrive, pattern: 2, live: true, delayed: false, walkFrom: 0, kind: 'home' });
  });

  test('carries the walk at the far end', () => {
    const url = trackUrl('https://homebound.app/', { ...live, walkFrom: 8, kind: 'work' });
    expect(parseTrack(url.split('#/track?')[1])).toMatchObject({ walkFrom: 8, kind: 'work' });
  });

  test('rejects broken or hostile input', () => {
    expect(parseTrack('f=GRV')).toBeNull();
    expect(parseTrack('f=<script>&t=33S&d=1&a=2')).toBeNull();
    expect(parseTrack('f=GRV&t=33S&d=abc&a=2')).toBeNull();
  });
});

describe('delayed trains', () => {
  const delayed = { ...live, delayed: true };

  test('the message says PATH shows the train as delayed', () => {
    expect(etaMessage(delayed, { now })).toBe(
      'On my way 🚆 My train from Grove St leaves at 6:19 PM (in 3 min). I should reach 33rd St around 6:43 PM. PATH shows my train as delayed, so this may change.',
    );
    expect(etaMessage(delayed, { now, lang: 'es' })).toContain('PATH marca mi tren como retrasado');
  });

  test('the note comes before the track link', () => {
    const lines = etaMessage(delayed, { now, trackUrl: 'https://x.app/#/track?f=GRV' }).split('\n');
    expect(lines[0]).toMatch(/delayed, so this may change\.$/);
    expect(lines[1]).toBe('Track it: https://x.app/#/track?f=GRV');
  });

  test('the track link carries the flag', () => {
    const q = trackUrl('https://x.app/', delayed).split('?')[1];
    expect(parseTrack(q).delayed).toBe(true);
    expect(parseTrack(trackUrl('https://x.app/', live).split('?')[1]).delayed).toBe(false);
  });
});

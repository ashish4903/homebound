import { shortName } from './network.js';

const TZ = 'America/New_York';
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ });

export const clock = ms => timeFmt.format(new Date(ms));
export const minutesUntil = (ms, now = Date.now()) => Math.max(0, Math.round((ms - now) / 60000));

// ----- Message text -----

export function etaMessage(journey, { now = Date.now(), trackUrl } = {}) {
  const from = shortName(journey.from);
  const to = shortName(journey.to);
  const change = journey.via ? ` (changing at ${shortName(journey.via)})` : '';
  let text;

  if (journey.live) {
    const wait = minutesUntil(journey.depart, now);
    const at = journey.projected ? 'around' : 'at';
    const when = wait <= 0 ? 'now' : `${at} ${clock(journey.depart)} (in ${wait} min)`;
    text = `On my way 🚆 My train from ${from} leaves ${when}. I should reach ${to} around ${clock(journey.arrive)}${change}.`;
  } else {
    const ride = minutesUntil(journey.arrive, journey.depart);
    text = `On my way 🚆 Heading from ${from} to ${to} now${change}. It usually takes about ${ride} min, so around ${clock(journey.arrive)}.`;
  }

  return trackUrl ? `${text}\nTrack it: ${trackUrl}` : text;
}

export const STATUS = {
  delayed: () => 'My train is delayed 😕 I will send a new time soon.',
  station: journey => `Reached ${shortName(journey.from)}, getting on the next train.`,
  late: () => 'Running about 10 min late, sorry!',
  arrived: journey => `Reached ${shortName(journey.to)} 🙌`,
};

export function missedMessage(journey, opts) {
  return etaMessage(journey, opts).replace(/^On my way 🚆/, 'Missed that one 😅 Taking the next train.');
}

// ----- Links -----

export const digitsOnly = phone => String(phone || '').replace(/\D/g, '');

export function sendLink(channel, phone, text) {
  const number = digitsOnly(phone);
  if (channel === 'sms') {
    // "?&body=" is understood by both iOS and Android messaging apps.
    return `sms:${number ? `+${number}` : ''}?&body=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// ----- Track link: everything the receiver needs is in the URL, nothing is stored -----

export function trackUrl(base, journey) {
  const p = new URLSearchParams({
    f: journey.from,
    t: journey.to,
    d: String(Math.round(journey.depart / 1000)),
    a: String(Math.round(journey.arrive / 1000)),
  });
  if (journey.via) p.set('v', journey.via);
  if (journey.pattern != null) p.set('p', String(journey.pattern));
  if (journey.live) p.set('l', '1');
  return `${base}#/track?${p}`;
}

export function parseTrack(query) {
  const p = new URLSearchParams(query);
  const num = k => (p.has(k) && /^\d+$/.test(p.get(k)) ? Number(p.get(k)) : null);
  const code = k => (/^[0-9A-Z]{3}$/.test(p.get(k) || '') ? p.get(k) : null);
  const from = code('f');
  const to = code('t');
  const depart = num('d');
  const arrive = num('a');
  if (!from || !to || depart == null || arrive == null) return null;
  return {
    from, to,
    via: code('v'),
    depart: depart * 1000,
    arrive: arrive * 1000,
    pattern: num('p'),
    live: p.get('l') === '1',
  };
}

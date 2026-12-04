import { shortName } from './network.js';
import { translate, LOCALES } from './i18n.js';

const TZ = 'America/New_York';
const formats = {};
const timeFmt = lang => (formats[lang] ??= new Intl.DateTimeFormat(LOCALES[lang] ?? 'en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }));

// Times are always shown in New York time, whatever the phone's time zone.
export const clock = (ms, lang = 'en') => timeFmt(lang).format(new Date(ms));
export const minutesUntil = (ms, now = Date.now()) => Math.max(0, Math.round((ms - now) / 60000));

// ----- Message text -----

export function etaMessage(journey, { now = Date.now(), trackUrl, lang = 'en', missed = false } = {}) {
  const t = (key, vars) => translate(lang, key, vars);
  const from = shortName(journey.from);
  const to = shortName(journey.to);
  const change = journey.via ? t('msg.change', { station: shortName(journey.via) }) : '';
  const lead = t(missed ? 'msg.leadMissed' : 'msg.lead');
  const door = journey.walkFrom ? t(`msg.door${journey.kind === 'work' ? 'Work' : 'Home'}`, { time: clock(journey.arrive + journey.walkFrom * 60000, lang) }) : '';
  let text;

  if (journey.live) {
    const n = minutesUntil(journey.depart, now);
    const when = n <= 0 ? t('msg.whenNow') : t(journey.projected ? 'msg.whenAround' : 'msg.whenAt', { time: clock(journey.depart, lang), n });
    text = t('msg.live', { lead, from, to, when, arrive: clock(journey.arrive, lang), change, door });
    if (journey.delayed) text += t('msg.delayed');
  } else {
    const n = minutesUntil(journey.arrive, journey.depart);
    text = t('msg.usual', { lead, from, to, change, n, arrive: clock(journey.arrive, lang), door });
  }

  return trackUrl ? `${text}\n${t('msg.track', { url: trackUrl })}` : text;
}

export const missedMessage = (journey, opts = {}) => etaMessage(journey, { ...opts, missed: true });

export function statusMessage(kind, trip, lang = 'en') {
  return translate(lang, `status.${kind}`, { from: shortName(trip.from), to: shortName(trip.to) });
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
  if (journey.delayed) p.set('x', '1');
  if (journey.walkFrom) { p.set('w', String(journey.walkFrom)); p.set('k', journey.kind === 'work' ? 'w' : 'h'); }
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
    delayed: p.get('x') === '1',
    walkFrom: Math.min(num('w') ?? 0, 120),
    kind: p.get('k') === 'w' ? 'work' : 'home',
  };
}

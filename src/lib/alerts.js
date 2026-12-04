// Official PATH service alerts (delays, signal problems, track changes), fetched
// through our own /api/alerts relay. The text is shown exactly as PATH wrote it.
import { network } from './network.js';

export const ALERTS_URL = '/api/alerts';

const HOUR = 3600000;
// An alert PATH never closed is not shown after this long.
const MAX_OPEN_MS = 12 * HOUR;

export async function fetchAlerts({ signal, fetchImpl = fetch } = {}) {
  const res = await fetchImpl(ALERTS_URL, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`Alerts returned ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.alerts)) throw new Error('Unexpected alerts format');
  return data.alerts;
}

/**
 * Alerts still in force: the latest update of each incident, unless PATH has
 * closed it or posted its "Final Update". Newest first.
 */
export function activeAlerts(alerts, now = Date.now()) {
  const latest = new Map();
  for (const a of alerts ?? []) {
    const seen = latest.get(a.thread);
    if (!seen || a.at > seen.at) latest.set(a.thread, a);
  }
  return [...latest.values()]
    .filter(a => !a.closed && !/final update/i.test(a.subject) && now - a.at < MAX_OPEN_MS && a.at <= now + HOUR)
    .sort((x, y) => y.at - x.at);
}

// ----- Which stations an alert is about -----

// Codes PATH uses for line ends in alerts ("NWK-WTC", "JSQ-33", "HOB-33 via ...").
const END = { NWK: 'Newark', HAR: 'Harrison', JSQ: 'Journal Square', HOB: 'Hoboken', WTC: 'World Trade Center', 33: '33rd Street' };

// How each station is written in alerts.
const NAMES = {
  NWK: /\bNWK\b|\bNewark\b/i,
  HAR: /\bHAR\b|\bHarrison\b/i,
  JSQ: /\bJSQ\b|\bJournal Sq(uare)?\b/i,
  GRV: /\bGRV\b|\bGrove\b/i,
  EXP: /\bEXP\b|\bExchange Pl(ace)?\b/i,
  WTC: /\bWTC\b|\bWorld Trade\b/i,
  NEW: /\bNEW\b|\bNewport\b/, // upper-case code only: "new" is a common word
  HOB: /\bHOB\b|\bHoboken\b/i,
  CHR: /\bCHR\b|\bChristopher\b/i,
  '09S': /\b9(th)? St(reet)?\b/i,
  '14S': /\b14(th)? St(reet)?\b/i,
  '23S': /\b23(rd)? St(reet)?\b/i,
  '33S': /\b33(rd)? St(reet)?\b/i,
};

// Every station served by a named line, from the official timetable.
function lineStops(a, b, net) {
  const names = [END[a], END[b]];
  const stops = new Set();
  for (const p of net.patterns) {
    const ends = p.route.replace(/\s*\(.*\)\s*/, '').split(' - ');
    if (names.every(n => ends.includes(n))) p.stops.forEach(s => stops.add(s[0]));
  }
  return stops;
}

/**
 * What an alert is about: the lines it names (each as the set of stations it
 * serves) and the stations it names directly.
 */
export function stationsIn(text, net = network) {
  const lines = [];
  for (const m of String(text).matchAll(/\b(NWK|HAR|JSQ|HOB|WTC|33)\s*[-–]\s*(NWK|HAR|JSQ|HOB|WTC|33)\b/g)) {
    lines.push(lineStops(m[1], m[2], net));
  }
  // Line names like "NWK-WTC" aren't station mentions on their own.
  const rest = String(text).replace(/\b(NWK|HAR|JSQ|HOB|WTC|33)\s*[-–]\s*(NWK|HAR|JSQ|HOB|WTC|33)\b/g, ' ');
  const stations = new Set(Object.entries(NAMES).filter(([, re]) => re.test(rest)).map(([code]) => code));
  return { lines, stations };
}

/**
 * True when an alert concerns this trip ({ from, to, via }) or station ({ from }):
 * it names a line that serves the trip (or that station), or names one of its
 * stations. An alert that names neither (e.g. "PATH service suspended")
 * concerns everyone.
 */
export function concerns(alert, { from, to, via } = {}) {
  const { lines, stations } = stationsIn(`${alert.subject} ${alert.text}`);
  if (!lines.length && !stations.size) return true;
  const legs = to ? (via ? [[from, via], [via, to]] : [[from, to]]) : [[from]];
  if (lines.some(line => legs.some(leg => leg.every(c => line.has(c))))) return true;
  return [from, to, via].some(c => c && stations.has(c));
}

// Builds src/data/network.json from PATH's official GTFS timetable.
//
//   npm run network -- [path-or-url-to-gtfs.zip]
//
// Output: the 13 stations (feed code, name, coordinates) and every route
// pattern (ordered stops with typical minutes from the first stop). Only
// travel times come from here; live train times come from the real-time feed.

import { readFile, writeFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';

const DEFAULT_SOURCE = 'http://data.trilliumtransit.com/gtfs/path-nj-us/path-nj-us.zip';
const OUT = new URL('../src/data/network.json', import.meta.url);

// GTFS stop names -> the codes the Port Authority real-time feed uses.
const CODES = {
  'Newark': 'NWK',
  'Harrison': 'HAR',
  'Journal Square': 'JSQ',
  'Grove Street': 'GRV',
  'Newport': 'NEW',
  'Exchange Place': 'EXP',
  'Hoboken': 'HOB',
  'World Trade Center': 'WTC',
  'Christopher Street': 'CHR',
  '9th Street': '09S',
  '14th Street': '14S',
  '23rd Street': '23S',
  '33rd Street': '33S',
};

// Short names for messages ("Grove St" reads better in a text than "Grove Street").
const SHORT = {
  NWK: 'Newark', HAR: 'Harrison', JSQ: 'Journal Sq', GRV: 'Grove St', NEW: 'Newport',
  EXP: 'Exchange Pl', HOB: 'Hoboken', WTC: 'WTC', CHR: 'Christopher St',
  '09S': '9th St', '14S': '14th St', '23S': '23rd St', '33S': '33rd St',
};

function parseCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
  const split = line => {
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  };
  const head = split(lines[0]);
  return lines.slice(1).map(l => Object.fromEntries(split(l).map((v, i) => [head[i], v])));
}

const seconds = t => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

async function load(source) {
  if (/^https?:/.test(source)) {
    const res = await fetch(source);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  return new Uint8Array(await readFile(source));
}

const source = process.argv[2] || DEFAULT_SOURCE;
const files = unzipSync(await load(source), {
  filter: f => ['stops.txt', 'routes.txt', 'trips.txt', 'stop_times.txt', 'feed_info.txt'].includes(f.name),
});
const read = name => parseCsv(strFromU8(files[name]));

const feedInfo = read('feed_info.txt')[0] ?? {};
const stops = read('stops.txt');
const routes = Object.fromEntries(read('routes.txt').map(r => [r.route_id, r]));
const trips = Object.fromEntries(read('trips.txt').map(t => [t.trip_id, t]));

// Map every stop / platform id to its station code.
const parentName = Object.fromEntries(stops.filter(s => s.location_type === '1').map(s => [s.stop_id, s.stop_name]));
const codeOf = {};
for (const s of stops) {
  const name = s.location_type === '1' ? s.stop_name : parentName[s.parent_station] ?? s.stop_name;
  if (CODES[name]) codeOf[s.stop_id] = CODES[name];
}

const stations = stops
  .filter(s => s.location_type === '1' && CODES[s.stop_name])
  .map(s => ({ code: CODES[s.stop_name], name: s.stop_name, short: SHORT[CODES[s.stop_name]], lat: +s.stop_lat, lon: +s.stop_lon }));
if (stations.length !== 13) throw new Error(`Expected 13 stations, found ${stations.length}`);

// Group stop_times by trip.
const byTrip = {};
for (const st of read('stop_times.txt')) {
  (byTrip[st.trip_id] ??= []).push(st);
}

// Group trips into patterns: same route + same ordered station list.
const patterns = new Map();
for (const [tripId, list] of Object.entries(byTrip)) {
  const trip = trips[tripId];
  if (!trip) continue;
  list.sort((a, b) => +a.stop_sequence - +b.stop_sequence);
  const codes = list.map(st => codeOf[st.stop_id]);
  if (codes.some(c => !c)) continue;
  const t0 = seconds(list[0].departure_time || list[0].arrival_time);
  const offsets = list.map(st => seconds(st.arrival_time || st.departure_time) - t0);
  const key = `${trip.route_id}|${codes.join('-')}`;
  if (!patterns.has(key)) patterns.set(key, { route: routes[trip.route_id], codes, headsigns: new Set(), samples: [] });
  const p = patterns.get(key);
  p.headsigns.add(trip.trip_headsign);
  p.samples.push(offsets);
}

const out = [...patterns.values()]
  .filter(p => p.samples.length >= 5) // skip one-off special trips
  .map(p => ({
    route: p.route.route_long_name.replace(/^PATH\s+/, ''),
    color: `#${p.route.route_color.toUpperCase()}`,
    headsigns: [...p.headsigns].sort(),
    trips: p.samples.length,
    stops: p.codes.map((code, i) => [code, Math.round(median(p.samples.map(s => s[i])) / 60)]),
  }))
  .sort((a, b) => b.trips - a.trips);

await writeFile(OUT, JSON.stringify({
  source: 'PATH GTFS timetable (Port Authority Trans-Hudson, published by Trillium Transit)',
  version: feedInfo.feed_version ?? null,
  validUntil: feedInfo.feed_end_date ?? null,
  stations,
  patterns: out,
}, null, 1) + '\n');

console.log(`Wrote ${stations.length} stations and ${out.length} patterns (timetable ${feedInfo.feed_version}).`);

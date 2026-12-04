// Nearest-station logic. The position never leaves the phone.

import { stations } from './network.js';

const R = 6371; // km
const rad = d => (d * Math.PI) / 180;

export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestStation(pos, maxKm = 1.5) {
  let best = null;
  for (const s of stations) {
    const d = distanceKm(pos, s);
    if (d <= maxKm && (!best || d < best.km)) best = { code: s.code, km: d };
  }
  return best;
}

// Pick the saved trip that starts at the station she's standing near,
// otherwise the trip she used last.
export function pickTrip(trips, lastTrip, pos) {
  const usable = trips.filter(t => t.from && t.to && t.from !== t.to);
  if (!usable.length) return null;
  const near = pos && nearestStation(pos);
  const atStart = near && usable.find(t => t.from === near.code);
  return atStart ?? usable.find(t => t.id === lastTrip) ?? usable[0];
}

export function currentPosition({ timeout = 4000 } = {}) {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout },
    );
  });
}

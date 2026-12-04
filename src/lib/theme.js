// Light by day, dark at night (New York sunset) or when the phone is in dark mode.
import { useEffect } from 'react';

const NY = { lat: 40.73, lon: -74.03 };
const RAD = Math.PI / 180;

// Sunrise and sunset (ms) for the local solar day containing `ms`. NOAA's short
// formula, accurate to a few minutes, which is plenty for picking colours.
export function sunTimes(ms, { lat, lon } = NY) {
  // Use the local day, not the UTC one: a summer evening in New York is
  // already tomorrow in UTC, and would otherwise get tomorrow's sunset.
  const d = new Date(ms + lon * 4 * 60000);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const day = Math.round((midnight - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5);
  const g = ((2 * Math.PI) / 365) * day;
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl)) / RAD;
  const noon = 720 - 4 * lon - eqTime; // minutes after UTC midnight
  return { sunrise: midnight + (noon - 4 * ha) * 60000, sunset: midnight + (noon + 4 * ha) * 60000 };
}

export function isNight(ms = Date.now()) {
  const { sunrise, sunset } = sunTimes(ms);
  return ms < sunrise || ms > sunset;
}

export function resolveTheme(pref, { now = Date.now(), systemDark = false } = {}) {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark || isNight(now) ? 'dark' : 'light';
}

const BAR = { light: '#f6f3ee', dark: '#0f1428' };

export function useTheme(pref) {
  useEffect(() => {
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const theme = resolveTheme(pref, { systemDark: !!media?.matches });
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme]);
    };
    apply();
    const id = setInterval(apply, 60000);
    media?.addEventListener?.('change', apply);
    return () => { clearInterval(id); media?.removeEventListener?.('change', apply); };
  }, [pref]);
}

import { useEffect, useState } from 'react';
import { fetchAlerts } from './alerts.js';

const REFRESH_MS = 60000; // PATH's own feed is cached for 60 s

// Official PATH service alerts, refreshed every minute while the app is visible.
// A failed refresh keeps the last list instead of hiding a delay.
export function useAlerts(enabled = true) {
  const [alerts, setAlerts] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      fetchAlerts().then(list => alive && setAlerts(list)).catch(() => {});
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', load);
    };
  }, [enabled]);

  return alerts;
}

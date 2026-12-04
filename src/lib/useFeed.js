import { useEffect, useState } from 'react';
import { fetchFeed } from './feed.js';

const REFRESH_MS = 30000;
const TICK_MS = 10000;

// Live feed shared by every screen: refreshed every 30 s while the app is
// visible, and straight away when it comes back to the foreground.
export function useFeed(enabled = true) {
  const [state, setState] = useState({ data: null, failed: false, loading: true, updated: null });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      setNow(Date.now());
      fetchFeed()
        .then(data => alive && setState({ data, failed: false, loading: false, updated: Date.now() }))
        .catch(() => alive && setState(s => ({ ...s, failed: true, loading: false })));
    };
    load();
    const refresh = setInterval(load, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      clearInterval(refresh);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', load);
    };
  }, [enabled]);

  return { ...state, now };
}

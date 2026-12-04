import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFeed } from '../lib/feed.js';
import { estimateJourney } from '../lib/eta.js';
import { shortName } from '../lib/network.js';
import { clock, etaMessage, missedMessage, minutesUntil, sendLink, trackUrl, STATUS } from '../lib/message.js';
import { currentPosition, pickTrip } from '../lib/nearest.js';

const REFRESH_MS = 30000;
const CHANNEL_NAME = { whatsapp: 'WhatsApp', sms: 'text message' };

const usableTrips = s => s.trips.filter(t => t.from && t.to && t.from !== t.to);

// Fresh feed for the moment she taps, but never make her wait more than ~4 s.
async function freshFeed() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try { return await fetchFeed({ signal: ctrl.signal }); } catch { return null; } finally { clearTimeout(timer); }
}

function buildText(kind, trip, feed, now) {
  const base = `${location.origin}${location.pathname}`;
  const withTrack = j => ({ now, trackUrl: j.via ? undefined : trackUrl(base, j) });

  if (kind === 'missed') {
    const j = estimateJourney(feed, trip.from, trip.to, { now, skip: 1 });
    return j ? missedMessage(j, withTrack(j)) : 'Missed my train 😅 I will send a new time once the next one shows up.';
  }
  if (kind === 'eta') {
    const j = estimateJourney(feed, trip.from, trip.to, { now });
    return etaMessage(j, withTrack(j));
  }
  return STATUS[kind](trip);
}

export default function Home({ settings, onChange }) {
  const trips = usableTrips(settings);
  const autoSend = useRef(new URLSearchParams(location.search).get('send'));
  const [tripId, setTripId] = useState(() => (trips.find(t => t.id === autoSend.current) ?? trips.find(t => t.id === settings.lastTrip) ?? trips[0]).id);
  const [feed, setFeed] = useState({ data: null, failed: false, loading: true });
  const [now, setNow] = useState(Date.now());
  const [sending, setSending] = useState('');

  const trip = trips.find(t => t.id === tripId) ?? trips[0];
  const who = settings.recipient.name || 'them';

  // Live data for the preview, refreshed while the app is open.
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      fetchFeed()
        .then(data => alive && setFeed({ data, failed: false, loading: false }))
        .catch(() => alive && setFeed(f => ({ ...f, failed: true, loading: false })));
      setNow(Date.now());
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 10000);
    document.addEventListener('visibilitychange', load);
    return () => { alive = false; clearInterval(id); clearInterval(tick); document.removeEventListener('visibilitychange', load); };
  }, []);

  // Pick the trip from the nearest station, only if she turned that on and allowed it.
  useEffect(() => {
    if (!settings.useLocation || autoSend.current || !navigator.permissions) return;
    navigator.permissions.query({ name: 'geolocation' }).then(p => {
      if (p.state !== 'granted') return;
      currentPosition({ timeout: 3000 }).then(pos => {
        const t = pickTrip(trips, settings.lastTrip, pos);
        if (t) setTripId(t.id);
      });
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async (kind, forTrip = trip) => {
    setSending(kind);
    // Fresh data for the moment she taps; if that fails, the data on screen.
    const data = kind === 'eta' || kind === 'missed' ? (await freshFeed()) ?? feed.data : null;
    const text = buildText(kind, forTrip, data, Date.now());
    if (settings.lastTrip !== forTrip.id) onChange({ ...settings, lastTrip: forTrip.id });
    location.href = sendLink(settings.channel, settings.recipient.phone, text);
    setTimeout(() => setSending(''), 2500);
  }, [trip, settings, onChange, feed.data]);

  // Home-screen shortcut (?send=home): send straight away.
  useEffect(() => {
    if (!autoSend.current) return;
    history.replaceState(null, '', location.pathname + location.hash);
    send('eta', trip);
    autoSend.current = null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const journey = trip && estimateJourney(feed.data, trip.from, trip.to, { now });

  return (
    <section className="home">
      {trips.length > 1 && (
        <div className="tabs" role="tablist" aria-label="Trip">
          {trips.map(t => (
            <button key={t.id} role="tab" type="button" aria-selected={t.id === trip.id} onClick={() => setTripId(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="card preview" aria-live="polite">
        <p className="route">{shortName(trip.from)} <span aria-hidden="true">→</span><span className="sr-only">to</span> {shortName(trip.to)}</p>
        {feed.loading ? (
          <p className="muted">Checking live trains…</p>
        ) : journey?.live ? (
          <>
            <p className="next">
              <span className="dot" style={{ background: journey.color || 'currentColor' }} aria-hidden="true" />
              Next train {clock(journey.depart)}
              <span className="muted"> · {minutesUntil(journey.depart, now) === 0 ? 'now' : `in ${minutesUntil(journey.depart, now)} min`}</span>
            </p>
            <p className="arrive">Arrive around <strong>{clock(journey.arrive)}</strong></p>
            {journey.via && <p className="muted small">Change at {shortName(journey.via)}</p>}
          </>
        ) : journey ? (
          <p className="muted">No live train info right now. Your message will use the usual time (about {minutesUntil(journey.arrive, journey.depart)} min).</p>
        ) : (
          <p className="muted">No train goes between these stations.</p>
        )}
      </div>

      <button className="send" type="button" onClick={() => send('eta')} disabled={!!sending}>
        <span className="send-main">{sending === 'eta' ? 'Opening…' : 'Send my ETA'}</span>
        <span className="send-sub">to {who} by {CHANNEL_NAME[settings.channel]}</span>
      </button>

      <div className="chips" aria-label="Quick updates">
        <button type="button" onClick={() => send('missed')} disabled={!!sending}>Missed it</button>
        <button type="button" onClick={() => send('delayed')} disabled={!!sending}>Train delayed</button>
        <button type="button" onClick={() => send('station')} disabled={!!sending}>At the station</button>
        <button type="button" onClick={() => send('late')} disabled={!!sending}>10 min late</button>
        <button type="button" onClick={() => send('arrived')} disabled={!!sending}>I've arrived</button>
      </div>

      <p className="muted small center">Tip: add Homebound to your home screen, then long-press its icon for one-tap sending.</p>
    </section>
  );
}

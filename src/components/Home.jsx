import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFeed } from '../lib/feed.js';
import { estimateJourney, directTrains } from '../lib/eta.js';
import { shortName } from '../lib/network.js';
import { clock, etaMessage, missedMessage, statusMessage, minutesUntil, sendLink, trackUrl } from '../lib/message.js';
import { currentPosition, pickTrip } from '../lib/nearest.js';
import { useLang } from '../lib/i18n.js';
import Skeleton from './Skeleton.jsx';
import TrainRow from './TrainRow.jsx';

const CHIPS = ['missed', 'delayed', 'station', 'late', 'arrived'];
const usableTrips = s => s.trips.filter(t => t.from && t.to && t.from !== t.to);

// Fresh feed for the moment she taps, but never make her wait more than ~4 s.
async function freshFeed() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try { return await fetchFeed({ signal: ctrl.signal }); } catch { return null; } finally { clearTimeout(timer); }
}

function buildText(kind, trip, feed, now, lang) {
  const base = `${location.origin}${location.pathname}`;
  const opts = j => ({ now, lang, trackUrl: j.via ? undefined : trackUrl(base, j) });

  if (kind === 'missed') {
    const j = estimateJourney(feed, trip.from, trip.to, { now, skip: 1 });
    return j ? missedMessage(j, opts(j)) : statusMessage('missedNone', trip, lang);
  }
  if (kind === 'eta') {
    const j = estimateJourney(feed, trip.from, trip.to, { now });
    return etaMessage(j, opts(j));
  }
  return statusMessage(kind, trip, lang);
}

export default function Home({ settings, onChange, feed, notify }) {
  const { t, lang } = useLang();
  const trips = usableTrips(settings);
  const autoSend = useRef(new URLSearchParams(location.search).get('send'));
  const [tripId, setTripId] = useState(() => (trips.find(x => x.id === autoSend.current) ?? trips.find(x => x.id === settings.lastTrip) ?? trips[0]).id);
  const [sending, setSending] = useState('');

  const trip = trips.find(x => x.id === tripId) ?? trips[0];
  const who = settings.recipient.name || t('home.them');
  const channel = t(`channel.${settings.channel}`);
  const now = feed.now;

  // Pick the trip from the nearest station, only if she turned that on and allowed it.
  useEffect(() => {
    if (!settings.useLocation || autoSend.current || !navigator.permissions) return;
    navigator.permissions.query({ name: 'geolocation' }).then(p => {
      if (p.state !== 'granted') return;
      currentPosition({ timeout: 3000 }).then(pos => {
        const found = pickTrip(trips, settings.lastTrip, pos);
        if (found) setTripId(found.id);
      });
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async (kind, forTrip = trip) => {
    setSending(kind);
    navigator.vibrate?.(12);
    // Fresh data for the moment she taps; if that fails, the data on screen.
    const data = kind === 'eta' || kind === 'missed' ? (await freshFeed()) ?? feed.data : null;
    const text = buildText(kind, forTrip, data, Date.now(), lang);
    if (settings.lastTrip !== forTrip.id) onChange({ ...settings, lastTrip: forTrip.id });
    notify(t('toast.opening', { channel }));
    location.href = sendLink(settings.channel, settings.recipient.phone, text);
    setTimeout(() => setSending(''), 2500);
  }, [trip, settings, onChange, feed.data, lang, notify, t, channel]);

  // Home-screen shortcut (?send=home): send straight away.
  useEffect(() => {
    if (!autoSend.current) return;
    history.replaceState(null, '', location.pathname + location.hash);
    send('eta', trip);
    autoSend.current = null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const journey = trip && estimateJourney(feed.data, trip.from, trip.to, { now });
  const upcoming = trip && feed.data ? directTrains(feed.data, trip.from, trip.to, now).slice(0, 4) : [];
  const wait = journey?.live ? minutesUntil(journey.depart, now) : null;

  return (
    <section className="home">
      <div className="home-main">
        {trips.length > 1 && (
          <div className="tabs" role="tablist" aria-label={t('trip.label')}>
            {trips.map(x => (
              <button key={x.id} role="tab" type="button" aria-selected={x.id === trip.id} onClick={() => setTripId(x.id)}>
                {t(`trip.${x.id}`)}
              </button>
            ))}
          </div>
        )}

        <div className="card hero" aria-live="polite">
          <p className="route">
            {shortName(trip.from)} <span className="arrow" aria-hidden="true">→</span><span className="sr-only">{t('setup.to')}</span> {shortName(trip.to)}
          </p>
          {feed.loading ? (
            <><span className="sr-only">{t('home.checking')}</span><Skeleton lines={2} /></>
          ) : journey?.live ? (
            <div className="hero-live">
              <div>
                <p className="eyebrow">
                  <span className="dot" style={{ background: journey.color || 'currentColor' }} aria-hidden="true" />
                  {t('home.nextTrain')} {journey.projected ? '~' : ''}{clock(journey.depart, lang)}
                </p>
                <p className="arrive">{t('home.arrive')} <strong>{clock(journey.arrive, lang)}</strong></p>
                {journey.via && <p className="muted small">{t('home.change', { station: shortName(journey.via) })}</p>}
              </div>
              <p className="countdown" aria-label={wait === 0 ? t('home.now') : t('home.inMin', { n: wait })}>
                {wait === 0 ? <span className="countdown-now">{t('home.now')}</span> : <><span key={wait} className="mins-n">{wait}</span><span className="countdown-u">min</span></>}
              </p>
            </div>
          ) : journey ? (
            <p className="muted">{t('home.noLive', { n: minutesUntil(journey.arrive, journey.depart) })}</p>
          ) : (
            <p className="muted">{t('home.noRoute')}</p>
          )}
        </div>

        <button className="send" type="button" onClick={() => send('eta')} disabled={!!sending}>
          <span className="send-main">{sending === 'eta' ? t('home.opening') : t('home.send')}</span>
          <span className="send-sub">{t('home.to', { who, channel })}</span>
        </button>

        <div className="chips" role="group" aria-label={t('home.quick')}>
          {CHIPS.map(kind => (
            <button key={kind} type="button" onClick={() => send(kind)} disabled={!!sending}>{t(`chip.${kind}`)}</button>
          ))}
        </div>
      </div>

      <aside className="home-side">
        <div className="card">
          <h2 className="card-title">{t('home.nextTrains', { station: shortName(trip.to) })}</h2>
          {feed.loading ? <Skeleton lines={3} /> : upcoming.length ? (
            <ul className="trains">{upcoming.map(x => <TrainRow key={`${x.headSign}${x.depart}`} train={x} now={now} />)}</ul>
          ) : <p className="muted small">{t('home.noTrains')}</p>}
        </div>
        <p className="muted small center tip">{t('home.tip')}</p>
      </aside>
    </section>
  );
}

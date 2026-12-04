import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFeed } from '../lib/feed.js';
import { estimateJourney, directTrains, withWalk, doorTime } from '../lib/eta.js';
import { shortName } from '../lib/network.js';
import { clock, etaMessage, missedMessage, statusMessage, minutesUntil, trackUrl } from '../lib/message.js';
import { contactReady, defaultContact } from '../lib/storage.js';
import { deliver } from '../lib/share.js';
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

const MIN = 60000;
// She can't catch a train before she has walked to the station.
const earliestFor = (trip, atStation, now) => now + (atStation ? 0 : (Number(trip.walkTo) || 0) * MIN);

function buildText(kind, trip, feed, now, lang, atStation) {
  const base = `${location.origin}${location.pathname}`;
  const opts = j => ({ now, lang, trackUrl: j.via ? undefined : trackUrl(base, j) });
  const earliest = earliestFor(trip, atStation, now);

  if (kind === 'missed') {
    const j = withWalk(estimateJourney(feed, trip.from, trip.to, { now, skip: 1 }), trip);
    return j ? missedMessage(j, opts(j)) : statusMessage('missedNone', trip, lang);
  }
  if (kind === 'eta') {
    const j = withWalk(estimateJourney(feed, trip.from, trip.to, { now, earliest }), trip);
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
  const [atStation, setAtStation] = useState(false);
  const contacts = settings.contacts.filter(contactReady);
  const [toId, setToId] = useState(() => defaultContact(settings)?.id);

  const trip = trips.find(x => x.id === tripId) ?? trips[0];
  const to = contacts.find(c => c.id === toId) ?? contacts[0];
  const who = to.name || t('home.them');
  const channel = t(`channel.${to.channel}`);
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
    const live = kind === 'eta' || kind === 'missed';
    // Fresh data for the moment she taps; if that fails, the data on screen.
    // The share sheet must open straight from the tap, so it uses the data on screen.
    const data = live && to.channel !== 'share' ? (await freshFeed()) ?? feed.data : feed.data;
    // Each person can get messages in their own language.
    const text = buildText(kind, forTrip, data, Date.now(), to.lang || lang, atStation);
    if (settings.lastTrip !== forTrip.id) onChange({ ...settings, lastTrip: forTrip.id });
    if (to.channel !== 'share') notify(t('toast.opening', { channel }));
    const result = await deliver({ channel: to.channel, phone: to.phone, text });
    if (result === 'copied') notify(t('toast.copied'));
    if (result === 'failed') notify(t('toast.failed'));
    setTimeout(() => setSending(''), result === 'opened' ? 2500 : 0);
  }, [trip, settings, onChange, feed.data, lang, notify, t, channel, atStation, to]);

  // Home-screen shortcut (?send=home): send straight away. The share sheet
  // can't open without a tap, so for that channel she taps the button instead.
  useEffect(() => {
    if (!autoSend.current) return;
    history.replaceState(null, '', location.pathname + location.hash);
    if (to.channel === 'share') notify(t('toast.tapToShare'));
    else send('eta', trip);
    autoSend.current = null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const walkTo = atStation ? 0 : Number(trip.walkTo) || 0;
  const earliest = earliestFor(trip, atStation, now);
  const journey = withWalk(estimateJourney(feed.data, trip.from, trip.to, { now, earliest }), trip);
  const upcoming = trip && feed.data ? directTrains(feed.data, trip.from, trip.to, now).slice(0, 4) : [];
  const wait = journey?.live ? minutesUntil(journey.depart, now) : null;
  const leave = journey?.live && walkTo ? minutesUntil(journey.depart - walkTo * MIN, now) : null;
  const door = doorTime(journey);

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
                {door && <p className="door">{t(journey.kind === 'work' ? 'home.doorWork' : 'home.doorHome')} <strong>{clock(door, lang)}</strong></p>}
                {journey.via && <p className="muted small">{t('home.change', { station: shortName(journey.via) })}</p>}
              </div>
              {leave != null ? (
                <p className="countdown leave" aria-label={leave === 0 ? t('home.leaveNow') : t('home.leaveIn', { n: leave })}>
                  {leave === 0 ? <><span className="countdown-k">{t('home.leave')}</span><span className="countdown-now">{t('home.now')}</span></> : <><span className="countdown-k">{t('home.leaveLabel')}</span><span key={leave} className="mins-n">{leave}</span><span className="countdown-u">min</span></>}
                </p>
              ) : (
                <p className="countdown" aria-label={wait === 0 ? t('home.now') : t('home.inMin', { n: wait })}>
                  {wait === 0 ? <span className="countdown-now">{t('home.now')}</span> : <><span key={wait} className="mins-n">{wait}</span><span className="countdown-u">min</span></>}
                </p>
              )}
            </div>
          ) : journey ? (
            <>
              <p className="muted">{t('home.noLive', { n: minutesUntil(journey.arrive, journey.depart) })}</p>
              {door && <p className="door">{t(journey.kind === 'work' ? 'home.doorWork' : 'home.doorHome')} <strong>{clock(door, lang)}</strong></p>}
            </>
          ) : (
            <p className="muted">{t('home.noRoute')}</p>
          )}
          {Number(trip.walkTo) > 0 && (
            <label className="check at-station">
              <input type="checkbox" checked={atStation} onChange={e => setAtStation(e.target.checked)} />
              <span>{t('home.atStation', { station: shortName(trip.from) })}</span>
            </label>
          )}
        </div>

        <button className="send" type="button" onClick={() => send('eta')} disabled={!!sending}>
          <span className="send-main">{sending === 'eta' ? t('home.opening') : t('home.send')}</span>
          <span className="send-sub">{to.channel === 'share' ? t('home.toShare', { who }) : t('home.to', { who, channel })}</span>
        </button>

        {contacts.length > 1 && (
          <div className="to-pick" role="radiogroup" aria-label={t('home.sendTo')}>
            <span className="muted small" aria-hidden="true">{t('home.sendTo')}</span>
            {contacts.map(c => (
              <button key={c.id} type="button" role="radio" aria-checked={c.id === to.id} onClick={() => setToId(c.id)}>
                {c.name || c.phone}
              </button>
            ))}
          </div>
        )}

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
            <ul className="trains">{upcoming.map(x => <TrainRow key={`${x.headSign}${x.depart}`} train={x} now={now} dim={x.depart < earliest - 30000} />)}</ul>
          ) : <p className="muted small">{t('home.noTrains')}</p>}
        </div>
        <p className="muted small center tip">{t('home.tip')}</p>
      </aside>
    </section>
  );
}

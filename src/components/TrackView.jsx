import { useEffect, useMemo, useState } from 'react';
import { parseTrack, clock } from '../lib/message.js';
import { refineArrival, doorTime } from '../lib/eta.js';
import { shortName, network } from '../lib/network.js';
import { journeyStops, journeyState, journeyProgress, MAX_AGE_MS } from '../lib/progress.js';
import { useLang } from '../lib/i18n.js';
import RouteLine from './RouteLine.jsx';

const pad = n => String(n).padStart(2, '0');

function Countdown({ ms }) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  if (m >= 60) return <span className="num">{Math.round(total / 60)}<small> min</small></span>;
  return <span className="num" role="timer">{m}:{pad(total % 60)}</span>;
}

export default function TrackView({ query, feed }) {
  const { t, lang } = useLang();
  const initial = useMemo(() => parseTrack(query), [query]);
  const [journey, setJourney] = useState(initial);
  const [now, setNow] = useState(Date.now());

  useEffect(() => { setJourney(initial); }, [initial]);
  useEffect(() => {
    if (!initial || !feed.data || Date.now() - initial.depart > MAX_AGE_MS) return;
    setJourney(j => refineArrival(feed.data, j, Date.now()));
  }, [feed.data, initial]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!journey) {
    return (
      <div className="card center">
        <h1>{t('track.bad')}</h1>
        <p className="muted">{t('track.badNote')}</p>
      </div>
    );
  }

  const state = journeyState(journey, now);
  const from = shortName(journey.from);
  const to = shortName(journey.to);
  const door = doorTime(journey);
  const color = network.patterns[journey.pattern]?.color;

  if (state === 'over') {
    return (
      <section className="card track">
        <p className="route">{from} <span className="arrow" aria-hidden="true">→</span> {to}</p>
        <h1>{t('track.over')}</h1>
        <p className="muted">{t('track.overNote')}</p>
        <a className="button secondary" href={`#/board/${journey.to}`}>{t('track.board', { station: to })}</a>
      </section>
    );
  }

  return (
    <section className="track-wrap">
      <div className={`card track ${state}`} aria-live="polite">
        <p className="route">{from} <span className="arrow" aria-hidden="true">→</span> {to}</p>
        <p className="state">
          <span className="pulse" aria-hidden="true" />
          {t(state === 'arriving' ? 'track.arrivingState' : `track.${state}`, { station: from })}
        </p>
        {state === 'arrived' ? (
          <p className="big done"><span aria-hidden="true">✓</span> {t('track.done', { station: to })}</p>
        ) : (
          <p className="big">
            <Countdown ms={journey.arrive - now} />
            <span className="until muted">{t('track.until', { station: to })}</span>
          </p>
        )}
        <div className="bar" aria-hidden="true"><span style={{ width: `${journeyProgress(journey, now) * 100}%` }} /></div>
        <p>{t('track.arriving')} <strong>{clock(journey.arrive, lang)}</strong></p>
        <p className="muted">{t(state === 'waiting' ? 'track.leaves' : 'track.left', { station: from, time: clock(journey.depart, lang) })}</p>
        {door && <p>{t(journey.kind === 'work' ? 'track.doorWork' : 'track.doorHome')} <strong>{clock(door, lang)}</strong></p>}
        <p className="muted small">
          {t(journey.live ? 'track.live' : 'track.usual')}
          {feed.updated && ` · ${t('track.checked', { time: clock(feed.updated, lang) })}`}
        </p>
      </div>

      <div className="card">
        <h2 className="card-title">{t('track.stops')}</h2>
        <RouteLine stops={journeyStops(journey)} now={now} color={color} />
        {journey.via && <p className="muted small">{t('track.changeAt', { station: shortName(journey.via) })}</p>}
      </div>

      <p className="muted small center">
        {t('track.estimates')} <a href={`#/board/${journey.from}`}>{t('track.board', { station: from })}</a> · <a href="#/">{t('track.what')}</a>
      </p>
    </section>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { parseTrack, clock, minutesUntil } from '../lib/message.js';
import { refineArrival, doorTime } from '../lib/eta.js';
import { shortName } from '../lib/network.js';
import { useLang } from '../lib/i18n.js';

// Links stop updating a few hours after the trip (they are only for today's ride).
const MAX_AGE_MS = 4 * 60 * 60 * 1000;

export default function TrackView({ query, feed }) {
  const { t, lang } = useLang();
  const initial = useMemo(() => parseTrack(query), [query]);
  const [journey, setJourney] = useState(initial);
  const now = feed.now;

  useEffect(() => { setJourney(initial); }, [initial]);
  useEffect(() => {
    if (!initial || !feed.data || Date.now() - initial.depart > MAX_AGE_MS) return;
    setJourney(j => refineArrival(feed.data, j, Date.now()));
  }, [feed.data, initial]);

  if (!journey) {
    return (
      <div className="card center">
        <h1>{t('track.bad')}</h1>
        <p className="muted">{t('track.badNote')}</p>
      </div>
    );
  }

  const mins = minutesUntil(journey.arrive, now);
  const arrived = journey.arrive <= now;
  const departed = journey.depart <= now;
  const from = shortName(journey.from);

  return (
    <section className="card track" aria-live="polite">
      <p className="route">{from} <span className="arrow" aria-hidden="true">→</span> {shortName(journey.to)}</p>
      {arrived ? (
        <p className="big">{t('track.arrived')}</p>
      ) : (
        <p className="big"><span key={mins} className="num mins-n">{mins}</span> min</p>
      )}
      <p>{t('track.arriving')} <strong>{clock(journey.arrive, lang)}</strong></p>
      {doorTime(journey) && <p>{t(journey.kind === 'work' ? 'track.doorWork' : 'track.doorHome')} <strong>{clock(doorTime(journey), lang)}</strong></p>}
      <p className="muted">
        {t(departed ? 'track.left' : 'track.leaves', { station: from, time: clock(journey.depart, lang) })}
        {journey.via && ` · ${t('track.changeAt', { station: shortName(journey.via) })}`}
      </p>
      <p className="muted small">
        {t(journey.live ? 'track.live' : 'track.usual')}
        {feed.updated && ` · ${t('track.checked', { time: clock(feed.updated, lang) })}`}
      </p>
      <p className="muted small">{t('track.estimates')} <a href="#/">{t('track.what')}</a></p>
    </section>
  );
}

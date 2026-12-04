import { useEffect, useMemo, useState } from 'react';
import { parseTrack, clock, minutesUntil } from '../lib/message.js';
import { refineArrival } from '../lib/eta.js';
import { fetchFeed } from '../lib/feed.js';
import { shortName } from '../lib/network.js';

const REFRESH_MS = 30000;
// Links stop updating a few hours after the trip (they are only for today's ride).
const MAX_AGE_MS = 4 * 60 * 60 * 1000;

export default function TrackView({ query }) {
  const initial = useMemo(() => parseTrack(query), [query]);
  const [journey, setJourney] = useState(initial);
  const [now, setNow] = useState(Date.now());
  const [updated, setUpdated] = useState(null);

  useEffect(() => {
    if (!initial) return;
    let alive = true;
    const refresh = async () => {
      setNow(Date.now());
      if (Date.now() - initial.depart > MAX_AGE_MS) return;
      try {
        const feed = await fetchFeed();
        if (!alive) return;
        setJourney(j => refineArrival(feed, j, Date.now()));
        setUpdated(Date.now());
      } catch { /* keep the last estimate */ }
    };
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 5000);
    return () => { alive = false; clearInterval(id); clearInterval(tick); };
  }, [initial]);

  if (!journey) {
    return (
      <div className="card center">
        <h1>Link not recognised</h1>
        <p className="muted">This tracking link looks incomplete. Ask them to send it again.</p>
      </div>
    );
  }

  const mins = minutesUntil(journey.arrive, now);
  const arrived = journey.arrive <= now;
  const departed = journey.depart <= now;

  return (
    <section className="card track" aria-live="polite">
      <p className="route">{shortName(journey.from)} → {shortName(journey.to)}</p>
      {arrived ? (
        <p className="big">Should have arrived</p>
      ) : (
        <p className="big"><span className="num">{mins}</span> min</p>
      )}
      <p>Arriving around <strong>{clock(journey.arrive)}</strong></p>
      <p className="muted">
        {departed ? `Train left ${shortName(journey.from)} at ${clock(journey.depart)}` : `Train leaves ${shortName(journey.from)} at ${clock(journey.depart)}`}
        {journey.via && ` · change at ${shortName(journey.via)}`}
      </p>
      <p className="muted small">
        {journey.live ? 'Updated from live PATH data' : 'Estimated from the usual journey time'}
        {updated && ` · checked ${clock(updated)}`}
      </p>
      <p className="muted small">Times are estimates. <a href="#/">What is Homebound?</a></p>
    </section>
  );
}

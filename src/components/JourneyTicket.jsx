import { clock, minutesUntil } from '../lib/message.js';
import { shortName } from '../lib/network.js';
import { useLang } from '../lib/i18n.js';
import CountdownRing from './CountdownRing.jsx';
import Skeleton from './Skeleton.jsx';

// The main card on Home: where from, where to, and when.
export default function JourneyTicket({ trip, journey, now, loading, walkTo, door, atStation, onAtStation }) {
  const { t, lang } = useLang();
  const color = journey?.color || 'var(--glow-deep)';
  const live = journey?.live;
  const delayed = live && journey?.delayed;
  const wait = live ? minutesUntil(journey.depart, now) : null;
  const leave = live && walkTo ? minutesUntil(journey.depart - walkTo * 60000, now) : null;
  const ringMin = leave ?? wait;
  const usual = journey && !live ? minutesUntil(journey.arrive, journey.depart) : null;

  let ringLabel = '';
  let ring = null;
  if (delayed) {
    ringLabel = t('train.delayedNote');
    ring = <span className="ring-delayed">{t('train.delayed')}</span>;
  } else if (live) {
    const n = ringMin;
    ringLabel = leave != null ? (n === 0 ? t('home.leaveNow') : t('home.leaveIn', { n })) : (n === 0 ? t('home.now') : t('home.inMin', { n }));
    ring = (
      <>
        {leave != null && <span className="ring-k">{n === 0 ? t('home.leave') : t('home.leaveLabel')}</span>}
        {n === 0 ? <span className="ring-now">{t('home.now')}</span> : <><span key={n} className="ring-n mins-n">{n}</span><span className="ring-u">min</span></>}
      </>
    );
  } else if (usual != null) {
    ringLabel = t('home.usualRide', { n: usual });
    ring = <><span className="ring-n">{usual}</span><span className="ring-u">{t('home.usualShort')}</span></>;
  }

  return (
    <div className="card ticket" aria-live="polite">
      <div className="ticket-route" style={{ '--route-c': color }}>
        <span className="stop-label">{shortName(trip.from)}</span>
        <span className="ticket-rail" aria-hidden="true"><span /></span>
        <span className="stop-label end">{shortName(trip.to)}</span>
        <span className="sr-only">{t('setup.from')} {shortName(trip.from)} {t('setup.to')} {shortName(trip.to)}</span>
      </div>

      {loading ? (
        <><span className="sr-only">{t('home.checking')}</span><Skeleton lines={3} /></>
      ) : !journey ? (
        <p className="muted">{t('home.noRoute')}</p>
      ) : (
        <>
        <div className="ticket-body">
          <CountdownRing minutes={live && !delayed ? ringMin : null} label={ringLabel}>{ring}</CountdownRing>
          <dl className="ticket-facts">
            {live ? (
              <div>
                <dt><span className="dot" style={{ background: color }} aria-hidden="true" />{t('home.nextTrain')}</dt>
                <dd>{journey.projected || delayed ? '~' : ''}{clock(journey.depart, lang)}</dd>
              </div>
            ) : (
              <p className="muted small no-live">{t('home.noLiveShort')}</p>
            )}
            <div>
              <dt>{t('home.arrive')}</dt>
              <dd className="strong">{clock(journey.arrive, lang)}</dd>
            </div>
            {door && (
              <div>
                <dt>{t(journey.kind === 'work' ? 'home.doorWork' : 'home.doorHome')}</dt>
                <dd>{clock(door, lang)}</dd>
              </div>
            )}
            {journey.via && <p className="muted small">{t('home.change', { station: shortName(journey.via) })}</p>}
          </dl>
        </div>
        {delayed && <p className="delay-note" role="status">{t('train.delayedNote')}</p>}
        </>
      )}

      {Number(trip.walkTo) > 0 && (
        <label className="switch-row">
          <span>{t('home.atStation', { station: shortName(trip.from) })}</span>
          <input type="checkbox" role="switch" checked={atStation} onChange={e => onAtStation(e.target.checked)} />
        </label>
      )}
    </div>
  );
}

import { useEffect, useId, useState } from 'react';
import { departuresAt } from '../lib/eta.js';
import { stations, stationByCode, shortName } from '../lib/network.js';
import { currentPosition, nearestStation } from '../lib/nearest.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';
import AlertBanner from './AlertBanner.jsx';
import Skeleton from './Skeleton.jsx';
import TrainRow from './TrainRow.jsx';

const DIRECTIONS = ['ToNY', 'ToNJ'];
// Stations in Manhattan: most riders there are heading to New Jersey.
const IN_NY = new Set(['33S', '23S', '14S', '09S', 'CHR', 'WTC']);
const PER_DIRECTION = 5;

function Updated({ feed }) {
  const { t } = useLang();
  if (feed.failed && !feed.data) return <p className="muted small" role="status">{t('board.failed')}</p>;
  if (!feed.updated) return null;
  const s = Math.max(0, Math.round((feed.now - feed.updated) / 1000));
  return <p className="muted small">{s < 10 ? t('board.justNow') : s < 60 ? t('board.updated', { n: s }) : t('board.updatedMin', { n: Math.round(s / 60) })}</p>;
}

export default function Board({ code: routeCode, feed, alerts, prefs, onPrefs, showCta }) {
  const { t } = useLang();
  const pickId = useId();
  const code = stationByCode[routeCode] ? routeCode : stationByCode[prefs.station] ? prefs.station : prefs.favorites[0] ?? 'GRV';
  const favorite = prefs.favorites.includes(code);
  const [picked, setPicked] = useState(null);
  const dirShown = picked ?? (IN_NY.has(code) ? 'ToNJ' : 'ToNY');

  const choose = next => { setPicked(null); onPrefs({ station: next }); location.hash = `#/board/${next}`; };

  // First visit with location already allowed: start at the nearest station.
  useEffect(() => {
    if (routeCode || prefs.station || !navigator.permissions) return;
    navigator.permissions.query({ name: 'geolocation' }).then(p => {
      if (p.state !== 'granted') return;
      currentPosition({ timeout: 3000 }).then(pos => {
        const near = pos && nearestStation(pos);
        if (near) onPrefs({ station: near.code });
      });
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFavorite = () => onPrefs({
    favorites: favorite ? prefs.favorites.filter(c => c !== code) : [...prefs.favorites, code],
  });

  const trains = feed.data ? departuresAt(feed.data, code, feed.now) : [];

  return (
    <section className="board">
      <div className="board-head">
        <label className="field station-pick" htmlFor={pickId}>
          <span className="sr-only">{t('board.station')}</span>
          <select id={pickId} value={code} onChange={e => choose(e.target.value)}>
            {stations.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </label>
        <button type="button" className={`star${favorite ? ' on' : ''}`} aria-pressed={favorite} onClick={toggleFavorite}
          aria-label={t(favorite ? 'board.unstar' : 'board.star', { station: shortName(code) })}>
          <Icon name="star" filled={favorite} />
        </button>
      </div>

      {prefs.favorites.length > 0 && (
        <div className="favs" role="group" aria-label={t('board.favorites')}>
          {prefs.favorites.map(c => (
            <a key={c} href={`#/board/${c}`} aria-current={c === code ? 'true' : undefined} onClick={() => onPrefs({ station: c })}>{shortName(c)}</a>
          ))}
        </div>
      )}

      <AlertBanner alerts={alerts} about={{ from: code }} now={feed.now} />

      {/* Below the station controls, which are styled to sit on the sky band. */}
      {showCta && (
        <div className="card cta">
          <h2 className="card-title">{t('board.ctaTitle')}</h2>
          <p className="muted">{t('board.ctaText')}</p>
          <a className="button primary" href="#/setup">{t('board.ctaBtn')}</a>
        </div>
      )}

      {/* Phones show one direction at a time; wide screens show both side by side. */}
      <div className="segmented dir-toggle" role="tablist" aria-label={t('board.direction')}>
        {DIRECTIONS.map(dir => (
          <button key={dir} type="button" role="tab" aria-selected={dir === dirShown} aria-checked={dir === dirShown} onClick={() => setPicked(dir)}>
            {t(`board.${dir}`)}
            <span className="count">{trains.filter(x => x.direction === dir).length || ''}</span>
          </button>
        ))}
      </div>

      <div className="board-cols">
        {DIRECTIONS.map(dir => {
          const list = trains.filter(x => x.direction === dir).slice(0, PER_DIRECTION);
          return (
            <div key={dir} className={`card dir-card${dir === dirShown ? ' shown' : ''}`}>
              <h2 className="card-title">{t(`board.${dir}`)}</h2>
              {feed.loading ? <Skeleton lines={3} /> : list.length ? (
                <ul className="trains">{list.map((x, i) => <TrainRow key={`${x.headSign}${x.depart}`} train={x} now={feed.now} first={i === 0} />)}</ul>
              ) : <p className="muted small empty">{t('board.none')}</p>}
            </div>
          );
        })}
      </div>
      <div className="board-foot">
        <Updated feed={feed} />
        {trains.some(x => x.projected) && <p className="muted small">{t('board.approx')}</p>}
      </div>
    </section>
  );
}

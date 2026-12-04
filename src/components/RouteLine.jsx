import { clock } from '../lib/message.js';
import { shortName } from '../lib/network.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

// Vertical line of stops; passed ones filled, the next one pulsing.
export default function RouteLine({ stops, now, color }) {
  const { t, lang } = useLang();
  const next = stops.findIndex(s => s.at > now);
  return (
    <ol className="route-line" aria-label={t('track.stops')} style={color ? { '--route': color } : undefined}>
      {stops.map((s, i) => {
        const state = next === -1 || i < next ? 'passed' : i === next ? 'next' : 'later';
        return (
          <li key={s.code} className={state} aria-current={state === 'next' ? 'step' : undefined}>
            <span className="stop-dot" aria-hidden="true" />
            {state === 'next' && i > 0 && <span className="train-marker" aria-hidden="true"><Icon name="train" size={14} stroke={2.2} /></span>}
            <span className="stop-name">{shortName(s.code)}</span>
            <span className="stop-time muted">{clock(s.at, lang)}</span>
          </li>
        );
      })}
    </ol>
  );
}

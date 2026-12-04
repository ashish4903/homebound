import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

const TILES = [
  ['missed', 'undo'],
  ['delayed', 'clock'],
  ['station', 'pin'],
  ['late', 'hourglass'],
  ['arrived', 'home'],
];

export default function QuickTiles({ onSend, disabled, sent }) {
  const { t } = useLang();
  return (
    <div className="tiles" role="group" aria-label={t('home.quick')}>
      {TILES.map(([kind, icon]) => (
        <button key={kind} type="button" className={sent === kind ? 'tile sent' : 'tile'} onClick={() => onSend(kind)} disabled={disabled}>
          <span className="tile-icon"><Icon name={sent === kind ? 'check' : icon} size={22} /></span>
          <span className="tile-label">{t(`chip.${kind}`)}</span>
        </button>
      ))}
    </div>
  );
}

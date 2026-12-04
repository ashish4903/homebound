import { clock } from '../lib/message.js';
import { useLang } from '../lib/i18n.js';
import Minutes from './Minutes.jsx';

export default function TrainRow({ train, now, dim = false }) {
  const { t, lang } = useLang();
  const colors = train.colors?.length ? train.colors : [train.color].filter(Boolean);
  return (
    <li className={`train${dim ? ' dim' : ''}`}>
      <span className="line" aria-hidden="true">
        {colors.map(c => <span key={c} style={{ background: c }} />)}
      </span>
      <span className="train-main">
        <span className="headsign">{train.headSign}</span>
        <span className="muted small">
          {train.projected ? '~' : ''}{clock(train.depart, lang)}
          {train.projected && <span className="sr-only"> ({t('home.approx')})</span>}
        </span>
      </span>
      <Minutes at={train.depart} now={now} approx={train.projected} />
    </li>
  );
}

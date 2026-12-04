import { clock } from '../lib/message.js';
import { useLang } from '../lib/i18n.js';
import Minutes from './Minutes.jsx';

export default function TrainRow({ train, now, dim = false, first = false }) {
  const { t, lang } = useLang();
  const colors = train.colors?.length ? train.colors : [train.color].filter(Boolean);
  return (
    <li className={`train${dim ? ' dim' : ''}${first && !dim ? ' first' : ''}${train.delayed ? ' is-delayed' : ''}`}>
      <span className="line" aria-hidden="true">
        {colors.map(c => <span key={c} style={{ background: c }} />)}
      </span>
      <span className="train-main">
        <span className="headsign">{train.headSign}</span>
        <span className="train-meta">
          {clock(train.depart, lang)}
          {train.projected && <span className="tag" title={t('home.approx')}>{t('train.est')}<span className="sr-only"> ({t('home.approx')})</span></span>}
          {first && !dim && <span className="tag next">{t('train.next')}</span>}
        </span>
      </span>
      {/* Like the station screens: PATH's "Delayed" replaces the countdown. */}
      {train.delayed
        ? <span className="mins delayed" title={t('train.delayedNote')}>{t('train.delayed')}</span>
        : <Minutes at={train.depart} now={now} />}
    </li>
  );
}

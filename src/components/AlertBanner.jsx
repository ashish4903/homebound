import { activeAlerts, concerns } from '../lib/alerts.js';
import { clock } from '../lib/message.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

const MAX_SHOWN = 3;

// PATH's text as written, with its web links made tappable.
function AlertText({ text }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <p className="alert-text">
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const url = part.replace(/[).,;]+$/, '');
        return <a key={i} href={url} target="_blank" rel="noopener noreferrer">{url.replace(/^https?:\/\/(www\.)?/, '')}</a>;
      })}
    </p>
  );
}

function AlertItem({ alert }) {
  const { t, lang } = useLang();
  return (
    <li className="alert-item">
      <span className="alert-icon" aria-hidden="true"><Icon name="alert" size={20} stroke={2.2} /></span>
      <div>
        <p className="alert-head">{t('alerts.title')} <span>· {t('alerts.posted', { time: clock(alert.at, lang) })}</span></p>
        <AlertText text={alert.text} />
      </div>
    </li>
  );
}

/**
 * Official PATH alerts still in force. Ones about this trip or station (or the
 * whole system) are shown in full; the rest are folded away.
 */
export default function AlertBanner({ alerts, about = {}, now = Date.now() }) {
  const { t } = useLang();
  const active = activeAlerts(alerts, now);
  if (!active.length) return null;
  const mine = active.filter(a => concerns(a, about));
  const others = active.filter(a => !mine.includes(a));

  return (
    <section className="alerts" aria-label={t('alerts.label')}>
      {mine.length > 0 && (
        <ul className="card alert-card" role="status">
          {mine.slice(0, MAX_SHOWN).map(a => <AlertItem key={a.id} alert={a} />)}
          {mine.length > MAX_SHOWN && <li className="muted small">{t('alerts.more', { n: mine.length - MAX_SHOWN })}</li>}
        </ul>
      )}
      {others.length > 0 && (
        <details className="alerts-other">
          <summary>{t('alerts.other', { n: others.length })}</summary>
          <ul>{others.map(a => <AlertItem key={a.id} alert={a} />)}</ul>
        </details>
      )}
    </section>
  );
}

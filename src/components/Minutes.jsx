import { minutesUntil } from '../lib/message.js';
import { useLang } from '../lib/i18n.js';

// "3 min" with a gentle animation each time the number changes.
export default function Minutes({ at, now }) {
  const { t } = useLang();
  const n = minutesUntil(at, now);
  if (n === 0) return <span className="mins due">{t('due')}</span>;
  return (
    <span className="mins">
      <span key={n} className="mins-n">{n}</span>
      <span className="mins-u"> min</span>
    </span>
  );
}

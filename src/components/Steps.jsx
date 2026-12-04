import { useLang } from '../lib/i18n.js';

// Progress dots for the setup steps.
export default function Steps({ step, total }) {
  const { t } = useLang();
  return (
    <div className="steps">
      <span className="sr-only">{t('setup.step', { n: step + 1, total })}</span>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} aria-hidden="true" className={i < step ? 'done' : i === step ? 'on' : ''} />
      ))}
    </div>
  );
}

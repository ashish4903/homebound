import { useState } from 'react';
import { useLang } from '../lib/i18n.js';

export default function Privacy({ onClear }) {
  const { t } = useLang();
  const [cleared, setCleared] = useState(false);
  return (
    <article className="card prose">
      <h1>{t('privacy.title')}</h1>
      <p><strong>{t('privacy.short')}</strong></p>
      <ul>
        {['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].map(k => <li key={k}>{t(`privacy.${k}`)}</li>)}
      </ul>
      <h2>{t('privacy.delete')}</h2>
      <p>{t('privacy.deleteNote')}</p>
      <button type="button" className="danger" disabled={cleared} onClick={() => { onClear(); setCleared(true); }}>
        {cleared ? t('privacy.deleted') : t('privacy.deleteBtn')}
      </button>
      <h2>{t('privacy.about')}</h2>
      <p>{t('privacy.aboutText')}</p>
      <p><a href="https://path.api.andrewl.dev/docs" target="_blank" rel="noopener">{t('privacy.api')}</a></p>
    </article>
  );
}

import { useLang } from '../lib/i18n.js';

export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="foot">
      <p>{t('foot.disclaimer')}</p>
      <p>
        <a href="#/privacy">{t('foot.privacy')}</a>
        {' · '}
        <a href="https://github.com/ashish4903/homebound" target="_blank" rel="noopener">{t('foot.source')}</a>
      </p>
    </footer>
  );
}

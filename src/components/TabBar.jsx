import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

const TABS = [
  { href: '#/', key: 'nav.send', icon: 'send', match: p => p === '/' },
  { href: '#/settings', key: 'nav.settings', icon: 'settings', match: p => ['/settings', '/setup', '/privacy'].includes(p) },
];

export default function TabBar({ path, tabs = TABS }) {
  const { t } = useLang();
  return (
    <nav className="tabbar" aria-label={t('nav.label')}>
      {tabs.map(tab => (
        <a key={tab.href} href={tab.href} aria-current={tab.match(path) ? 'page' : undefined}>
          <Icon name={tab.icon} />
          <span>{t(tab.key)}</span>
        </a>
      ))}
    </nav>
  );
}

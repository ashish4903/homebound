import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

// Before setup, "Send" leads to setup and the home screen shows the board.
const tabsFor = ready => [
  { href: ready ? '#/' : '#/setup', key: 'nav.send', icon: 'send', match: p => (ready ? p === '/' : p === '/setup') },
  { href: '#/board', key: 'nav.board', icon: 'train', match: p => p.startsWith('/board') || (!ready && p === '/') },
  { href: '#/settings', key: 'nav.settings', icon: 'settings', match: p => ['/settings', '/privacy'].includes(p) || (ready && p === '/setup') },
];

export default function TabBar({ path, ready }) {
  const { t } = useLang();
  return (
    <nav className="tabbar" aria-label={t('nav.label')}>
      {tabsFor(ready).map(tab => (
        <a key={tab.key} href={tab.href} aria-current={tab.match(path) ? 'page' : undefined}>
          <Icon name={tab.icon} />
          <span>{t(tab.key)}</span>
        </a>
      ))}
    </nav>
  );
}

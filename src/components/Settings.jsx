import { useLang, LANGS } from '../lib/i18n.js';
import { isReady, contactReady } from '../lib/storage.js';
import { shortName } from '../lib/network.js';
import Icon from './Icon.jsx';

const THEMES = ['auto', 'light', 'dark'];

export default function Settings({ settings, prefs, onPrefs }) {
  const { t } = useLang();
  const ready = isReady(settings);
  const trips = ready ? settings.trips.filter(x => x.from && x.to) : [];

  return (
    <section className="settings">
      <h1>{t('settings.title')}</h1>

      <div className="card">
        <h2 className="card-title with-icon"><Icon name="send" size={18} />{t('settings.setup')}</h2>
        {ready ? (
          <>
            <ul className="plain">
              {settings.contacts.filter(contactReady).map(c => (
                <li key={c.id}>
                  {t('settings.summary', { who: c.name || c.phone, channel: t(`channel.${c.channel}`) })}
                  {settings.contacts.length > 1 && c.id === settings.defaultContact && <span className="badge">{t('settings.default')}</span>}
                </li>
              ))}
            </ul>
            <ul className="plain">
              {trips.map(x => <li key={x.id}><span className="muted">{t(`trip.${x.id}`)}:</span> {shortName(x.from)} → {shortName(x.to)}</li>)}
            </ul>
            <a className="button secondary" href="#/setup">{t('settings.edit')}</a>
          </>
        ) : (
          <>
            <p className="muted">{t('settings.notSet')}</p>
            <a className="button primary" href="#/setup">{t('settings.start')}</a>
          </>
        )}
      </div>

      <div className="card">
        <h2 className="card-title with-icon" id="theme-label"><Icon name="moon" size={18} />{t('settings.theme')}</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="theme-label">
          {THEMES.map(v => (
            <button key={v} type="button" role="radio" aria-checked={prefs.theme === v} onClick={() => onPrefs({ theme: v })}>
              {t(`settings.${v}`)}
            </button>
          ))}
        </div>
        <p className="muted small">{t('settings.autoNote')}</p>
      </div>

      <div className="card">
        <h2 className="card-title with-icon" id="lang-label"><Icon name="globe" size={18} />{t('settings.language')}</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="lang-label">
          {['', ...LANGS].map(v => (
            <button key={v || 'auto'} type="button" role="radio" aria-checked={(prefs.lang || '') === v} onClick={() => onPrefs({ lang: v })}
              lang={v || undefined}>
              {v ? t(`lang.${v}`) : t('settings.langAuto')}
            </button>
          ))}
        </div>
        {ready && <p className="muted small">{t('settings.langNote')}</p>}
      </div>

      <div className="card">
        <h2 className="card-title with-icon"><Icon name="shield" size={18} />{t('settings.about')}</h2>
        <ul className="plain links">
          <li><a className="row-link" href="#/privacy"><Icon name="shield" size={20} /><span>{t('foot.privacy')}</span><Icon name="chevronRight" size={18} /></a></li>
          <li><a className="row-link" href="https://github.com/ashish4903/homebound" target="_blank" rel="noopener"><Icon name="code" size={20} /><span>{t('foot.source')}</span><Icon name="chevronRight" size={18} /></a></li>
        </ul>
      </div>
    </section>
  );
}

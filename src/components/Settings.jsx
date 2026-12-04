import { useLang } from '../lib/i18n.js';
import { isReady } from '../lib/storage.js';
import { shortName } from '../lib/network.js';

const THEMES = ['auto', 'light', 'dark'];

export default function Settings({ settings, prefs, onPrefs }) {
  const { t } = useLang();
  const ready = isReady(settings);
  const trips = ready ? settings.trips.filter(x => x.from && x.to) : [];

  return (
    <section className="settings">
      <h1>{t('settings.title')}</h1>

      <div className="card">
        <h2 className="card-title">{t('settings.setup')}</h2>
        {ready ? (
          <>
            <p>{t('settings.summary', { who: settings.recipient.name || settings.recipient.phone, channel: t(`channel.${settings.channel}`) })}</p>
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
        <h2 className="card-title" id="theme-label">{t('settings.theme')}</h2>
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
        <h2 className="card-title">{t('settings.about')}</h2>
        <ul className="plain links">
          <li><a href="#/privacy">{t('foot.privacy')}</a></li>
          <li><a href="https://github.com/ashish4903/homebound" target="_blank" rel="noopener">{t('foot.source')}</a></li>
        </ul>
      </div>
    </section>
  );
}

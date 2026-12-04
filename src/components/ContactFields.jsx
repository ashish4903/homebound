import { useId } from 'react';
import { useLang, LANGS } from '../lib/i18n.js';
import Icon from './Icon.jsx';

const CHANNELS = ['whatsapp', 'sms', 'share'];
const CHANNEL_ICON = { whatsapp: 'chat', sms: 'sms', share: 'share' };

// One person (or group) who gets her updates.
export default function ContactFields({ contact, index, count, isDefault, onChange, onRemove, onDefault }) {
  const { t } = useLang();
  const langId = useId();
  const set = patch => onChange({ ...contact, ...patch });
  const title = count > 1 ? t('setup.person', { n: index + 1 }) : t('setup.who');
  return (
    <fieldset className={count > 1 ? 'contact boxed' : 'contact'}>
      <legend>{title}</legend>
      <label className="field">
        <span>{t(contact.channel === 'share' ? 'setup.label' : 'setup.name')}</span>
        <input value={contact.name} autoComplete="off" placeholder={t(contact.channel === 'share' ? 'setup.labelPh' : 'setup.namePh')}
          onChange={e => set({ name: e.target.value })} />
      </label>
      <div className="choice cards" role="radiogroup" aria-label={t('setup.sendWith')}>
        {CHANNELS.map(v => (
          <label key={v} className={contact.channel === v ? 'on' : ''}>
            <input type="radio" name={`channel-${contact.id}`} value={v} checked={contact.channel === v} onChange={() => set({ channel: v })} />
            <Icon name={CHANNEL_ICON[v]} size={20} />
            {t(`setup.${v}`)}
          </label>
        ))}
      </div>
      {contact.channel === 'share' ? (
        <p className="muted small">{t('setup.shareNote')}</p>
      ) : (
        <label className="field phone">
          <span>{t('setup.phone')}</span>
          <input type="tel" inputMode="tel" value={contact.phone} autoComplete="off" placeholder="+1 201 555 0123"
            onChange={e => set({ phone: e.target.value })} />
        </label>
      )}
      <label className="field" htmlFor={langId}>
        <span>{t('setup.msgLang')}</span>
        <select id={langId} value={contact.lang || ''} onChange={e => set({ lang: e.target.value })}>
          <option value="">{t('setup.msgLangSame')}</option>
          {LANGS.map(l => <option key={l} value={l} lang={l}>{t(`lang.${l}`)}</option>)}
        </select>
      </label>
      {count > 1 && (
        <div className="contact-actions">
          <label className="check inline">
            <input type="radio" name="default-contact" checked={isDefault} onChange={onDefault} />
            <span>{t('setup.default')}</span>
          </label>
          <button type="button" className="link" onClick={onRemove}>{t('setup.remove')}</button>
        </div>
      )}
    </fieldset>
  );
}

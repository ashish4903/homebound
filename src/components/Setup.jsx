import { useState } from 'react';
import { emptySettings, emptyContact, contactReady, MAX_CONTACTS } from '../lib/storage.js';
import ContactFields from './ContactFields.jsx';
import { digitsOnly } from '../lib/message.js';
import { currentPosition } from '../lib/nearest.js';
import { useLang } from '../lib/i18n.js';
import StationSelect from './StationSelect.jsx';
import Steps from './Steps.jsx';
import Icon from './Icon.jsx';

const STEP_ICON = { who: 'user', trips: 'train', walk: 'walk' };

import { shortName } from '../lib/network.js';

const STEPS = ['who', 'trips', 'walk'];
const clampMin = v => Math.max(0, Math.min(60, Math.round(Number(v) || 0)));

function MinutesField({ label, value, onChange }) {
  const { t } = useLang();
  return (
    <label className="field minutes-field">
      <span>{label}</span>
      <span className="with-unit">
        <input type="number" inputMode="numeric" min="0" max="60" step="1" value={value || ''} placeholder="0"
          onChange={e => onChange(clampMin(e.target.value))} />
        <span className="unit">{t('setup.minutes')}</span>
      </span>
    </label>
  );
}

export default function Setup({ initial, onSave }) {
  const { t } = useLang();
  const [s, setS] = useState(() => structuredClone(initial ?? emptySettings()));
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');

  const update = fn => setS(prev => { const next = structuredClone(prev); fn(next); return next; });

  // Returns an error message for the given step, or ''.
  const check = name => {
    if (name === 'who') {
      const bad = s.contacts.findIndex(c => !contactReady(c));
      if (bad >= 0) return s.contacts.length > 1 ? `${t('setup.person', { n: bad + 1 })}: ${t('setup.errPhone')}` : t('setup.errPhone');
    }
    if (name === 'trips') {
      const trips = s.trips.filter(x => x.from && x.to);
      if (!trips.length) return t('setup.errTrip');
      if (trips.some(x => x.from === x.to)) return t('setup.errSame');
    }
    return '';
  };

  const next = async e => {
    e.preventDefault();
    const problem = check(STEPS[step]);
    setError(problem);
    if (problem) return;
    if (step < STEPS.length - 1) { setStep(step + 1); window.scrollTo(0, 0); return; }
    if (s.useLocation) await currentPosition(); // asks for permission once, now
    const contacts = s.contacts.map(c => ({ ...c, phone: c.channel === 'share' ? '' : digitsOnly(c.phone) }));
    const defaultContact = contacts.some(c => c.id === s.defaultContact) ? s.defaultContact : contacts[0].id;
    onSave({ ...s, contacts, defaultContact });
  };

  const name = STEPS[step];

  return (
    <form className="card setup" onSubmit={next} noValidate>
      <Steps step={step} total={STEPS.length} />
      <div className="step-head">
        <span className="step-badge"><Icon name={STEP_ICON[name]} size={26} /></span>
        <div>
          <p className="step-count">{t('setup.step', { n: step + 1, total: STEPS.length })}</p>
          <h1>{t('setup.title')}</h1>
        </div>
      </div>
      <p className="muted">{t('setup.private')}</p>

      {name === 'who' && (
        <>
          {s.contacts.map((c, i) => (
            <ContactFields key={c.id} contact={c} index={i} count={s.contacts.length} isDefault={s.defaultContact === c.id}
              onChange={next => update(n => { n.contacts[i] = next; })}
              onDefault={() => update(n => { n.defaultContact = c.id; })}
              onRemove={() => update(n => {
                n.contacts.splice(i, 1);
                if (n.defaultContact === c.id) n.defaultContact = n.contacts[0].id;
              })} />
          ))}
          {s.contacts.length < MAX_CONTACTS && (
            <button type="button" className="ghost add" onClick={() => update(n => {
              const id = `c${Date.now().toString(36)}`;
              n.contacts.push(emptyContact(id));
            })}>
              + {t('setup.add')}
            </button>
          )}
        </>
      )}

      {name === 'trips' && (
        <>
          {s.trips.map((trip, i) => (
            <fieldset key={trip.id}>
              <legend>{t(`trip.${trip.id}`)}{i > 0 && <span className="muted"> {t('setup.optional')}</span>}</legend>
              <div className="pair">
                <StationSelect label={t('setup.from')} value={trip.from} onChange={v => update(n => { n.trips[i].from = v; })} />
                <StationSelect label={t('setup.to')} value={trip.to} onChange={v => update(n => { n.trips[i].to = v; })} />
              </div>
              {i === 0 && trip.from && trip.to && !s.trips[1].from && (
                <button type="button" className="link" onClick={() => update(n => { n.trips[1].from = trip.to; n.trips[1].to = trip.from; })}>
                  {t('setup.reverse', { label: t(`trip.${s.trips[1].id}`) })}
                </button>
              )}
            </fieldset>
          ))}
          <label className="check">
            <input type="checkbox" checked={!!s.useLocation} onChange={e => update(n => { n.useLocation = e.target.checked; })} />
            <span>{t('setup.location')} <span className="muted">{t('setup.locationNote')}</span></span>
          </label>
        </>
      )}

      {name === 'walk' && (
        <>
          <h2>{t('setup.walk')}</h2>
          <p className="muted small">{t('setup.walkNote')}</p>
          {s.trips.map((trip, i) => trip.from && trip.to && (
            <fieldset key={trip.id}>
              <legend>{t(`trip.${trip.id}`)}</legend>
              <div className="pair">
                <MinutesField label={t('setup.walkTo', { station: shortName(trip.from) })} value={trip.walkTo}
                  onChange={v => update(n => { n.trips[i].walkTo = v; })} />
                <MinutesField label={t('setup.walkFrom', { station: shortName(trip.to) })} value={trip.walkFrom}
                  onChange={v => update(n => { n.trips[i].walkFrom = v; })} />
              </div>
            </fieldset>
          ))}
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {step > 0 && <button type="button" className="ghost" onClick={() => { setError(''); setStep(step - 1); }}>{t('setup.back')}</button>}
        <button className="primary" type="submit">{step < STEPS.length - 1 ? t('setup.next') : t('setup.save')}</button>
      </div>
      <p className="muted small">{t('setup.later')}</p>
    </form>
  );
}

import { useState } from 'react';
import { emptySettings } from '../lib/storage.js';
import { digitsOnly } from '../lib/message.js';
import { currentPosition } from '../lib/nearest.js';
import { useLang } from '../lib/i18n.js';
import StationSelect from './StationSelect.jsx';
import Steps from './Steps.jsx';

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
    if (name === 'who' && digitsOnly(s.recipient.phone).length < 8) return t('setup.errPhone');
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
    onSave({ ...s, recipient: { ...s.recipient, phone: digitsOnly(s.recipient.phone) } });
  };

  const name = STEPS[step];

  return (
    <form className="card setup" onSubmit={next} noValidate>
      <Steps step={step} total={STEPS.length} />
      <h1>{t('setup.title')}</h1>
      <p className="muted">{t('setup.private')}</p>

      {name === 'who' && (
        <fieldset>
          <legend>{t('setup.who')}</legend>
          <label className="field">
            <span>{t('setup.name')}</span>
            <input value={s.recipient.name} autoComplete="off" placeholder={t('setup.namePh')}
              onChange={e => update(n => { n.recipient.name = e.target.value; })} />
          </label>
          <label className="field">
            <span>{t('setup.phone')}</span>
            <input type="tel" inputMode="tel" value={s.recipient.phone} autoComplete="off" placeholder="+1 201 555 0123"
              onChange={e => update(n => { n.recipient.phone = e.target.value; })} required />
          </label>
          <div className="choice" role="radiogroup" aria-label={t('setup.sendWith')}>
            {['whatsapp', 'sms'].map(v => (
              <label key={v} className={s.channel === v ? 'on' : ''}>
                <input type="radio" name="channel" value={v} checked={s.channel === v}
                  onChange={() => update(n => { n.channel = v; })} />
                {t(`setup.${v}`)}
              </label>
            ))}
          </div>
        </fieldset>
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

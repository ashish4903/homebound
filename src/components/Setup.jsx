import { useId, useState } from 'react';
import { emptySettings } from '../lib/storage.js';
import { stations } from '../lib/network.js';
import { digitsOnly } from '../lib/message.js';
import { currentPosition } from '../lib/nearest.js';

function StationSelect({ label, value, onChange }) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Station…</option>
        {stations.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
      </select>
    </label>
  );
}

export default function Setup({ initial, onSave }) {
  const [s, setS] = useState(() => structuredClone(initial ?? emptySettings()));
  const [error, setError] = useState('');

  const update = fn => setS(prev => { const next = structuredClone(prev); fn(next); return next; });

  const submit = async e => {
    e.preventDefault();
    const phone = digitsOnly(s.recipient.phone);
    if (phone.length < 8) return setError('Enter their phone number with the country code, for example +1 201 555 0123.');
    const trips = s.trips.filter(t => t.from && t.to);
    if (!trips.length) return setError('Choose the stations for at least one trip.');
    if (trips.some(t => t.from === t.to)) return setError('A trip needs two different stations.');
    if (s.useLocation) await currentPosition(); // asks for permission once, now
    onSave({ ...s, recipient: { ...s.recipient, phone } });
  };

  return (
    <form className="card setup" onSubmit={submit} noValidate>
      <h1>Set up in a minute</h1>
      <p className="muted">Everything you enter stays on this phone. Nothing is sent to us.</p>

      <fieldset>
        <legend>Who gets your updates?</legend>
        <label className="field">
          <span>Their name (optional)</span>
          <input value={s.recipient.name} autoComplete="off" placeholder="e.g. Ashish"
            onChange={e => update(n => { n.recipient.name = e.target.value; })} />
        </label>
        <label className="field">
          <span>Their phone number, with country code</span>
          <input type="tel" inputMode="tel" value={s.recipient.phone} autoComplete="off" placeholder="+1 201 555 0123"
            onChange={e => update(n => { n.recipient.phone = e.target.value; })} required />
        </label>
        <div className="choice" role="radiogroup" aria-label="Send with">
          {[['whatsapp', 'WhatsApp'], ['sms', 'Text message (SMS)']].map(([v, label]) => (
            <label key={v} className={s.channel === v ? 'on' : ''}>
              <input type="radio" name="channel" value={v} checked={s.channel === v}
                onChange={() => update(n => { n.channel = v; })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {s.trips.map((trip, i) => (
        <fieldset key={trip.id}>
          <legend>{trip.label}{i > 0 && <span className="muted"> (optional)</span>}</legend>
          <div className="pair">
            <StationSelect label="From" value={trip.from} onChange={v => update(n => { n.trips[i].from = v; })} />
            <StationSelect label="To" value={trip.to} onChange={v => update(n => { n.trips[i].to = v; })} />
          </div>
          {i === 0 && trip.from && trip.to && !s.trips[1].from && (
            <button type="button" className="link" onClick={() => update(n => { n.trips[1].from = trip.to; n.trips[1].to = trip.from; })}>
              Use the reverse for "{s.trips[1].label}"
            </button>
          )}
        </fieldset>
      ))}

      <label className="check">
        <input type="checkbox" checked={!!s.useLocation} onChange={e => update(n => { n.useLocation = e.target.checked; })} />
        <span>Pick the trip from the station I'm at <span className="muted">(location is checked on this phone only, never sent anywhere)</span></span>
      </label>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" type="submit">Save</button>
      <p className="muted small"><a href="#/privacy">Privacy</a> · You can change this any time in Settings.</p>
    </form>
  );
}

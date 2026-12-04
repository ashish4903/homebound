import { useId } from 'react';
import { stations } from '../lib/network.js';
import { useLang } from '../lib/i18n.js';

export default function StationSelect({ label, value, onChange }) {
  const id = useId();
  const { t } = useLang();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{t('setup.station')}</option>
        {stations.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
      </select>
    </label>
  );
}

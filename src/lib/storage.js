// Settings live only on this device (localStorage). Nothing is sent to a server.
import { digitsOnly } from './message.js';

const KEY = 'homebound.settings.v2';
const OLD_KEY = 'homebound.settings.v1';
export const MAX_CONTACTS = 5;

export const emptyContact = id => ({ id, name: '', phone: '', channel: 'whatsapp' });

export const emptySettings = () => ({
  contacts: [emptyContact('c1')],
  defaultContact: 'c1',
  trips: [
    { id: 'home', label: 'Going home', from: '', to: '', walkTo: 0, walkFrom: 0 },
    { id: 'work', label: 'Going to work', from: '', to: '', walkTo: 0, walkFrom: 0 },
  ],
  lastTrip: 'home',
  useLocation: false,
});

// Version 1 had a single recipient and one channel.
export function migrate(v1) {
  return {
    contacts: [{
      id: 'c1',
      name: v1.recipient?.name ?? '',
      phone: v1.recipient?.phone ?? '',
      channel: v1.channel === 'sms' ? 'sms' : 'whatsapp',
    }],
    defaultContact: 'c1',
    trips: v1.trips.map(t => ({ walkTo: 0, walkFrom: 0, ...t })),
    lastTrip: v1.lastTrip ?? 'home',
    useLocation: !!v1.useLocation,
  };
}

const valid = s => !!s && Array.isArray(s.trips) && Array.isArray(s.contacts) && s.contacts.length > 0;

export function loadSettings(store = globalThis.localStorage) {
  try {
    const current = JSON.parse(store?.getItem(KEY) || 'null');
    if (valid(current)) return current;
    const old = JSON.parse(store?.getItem(OLD_KEY) || 'null');
    if (old && Array.isArray(old.trips) && old.recipient) {
      const next = migrate(old);
      store.setItem(KEY, JSON.stringify(next));
      store.removeItem(OLD_KEY);
      return next;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSettings(settings, store = globalThis.localStorage) {
  store?.setItem(KEY, JSON.stringify(settings));
}

export function clearSettings(store = globalThis.localStorage) {
  store?.removeItem(KEY);
  store?.removeItem(OLD_KEY);
}

// A contact can be used if we have their number, or if she picks the app each time.
export const contactReady = c => !!c && (c.channel === 'share' || digitsOnly(c.phone).length >= 8);

export const defaultContact = s =>
  s?.contacts.find(c => c.id === s.defaultContact && contactReady(c)) ?? s?.contacts.find(contactReady) ?? null;

export const isReady = s =>
  valid(s) && s.contacts.some(contactReady) && s.trips.some(t => t.from && t.to && t.from !== t.to);

// Settings live only on this device (localStorage). Nothing is sent to a server.

const KEY = 'homebound.settings.v1';

export const emptySettings = () => ({
  recipient: { name: '', phone: '' },
  channel: 'whatsapp',
  trips: [
    { id: 'home', label: 'Going home', from: '', to: '', walkTo: 0, walkFrom: 0 },
    { id: 'work', label: 'Going to work', from: '', to: '', walkTo: 0, walkFrom: 0 },
  ],
  lastTrip: 'home',
});

export function loadSettings(store = globalThis.localStorage) {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && Array.isArray(s.trips) && s.recipient ? s : null;
  } catch {
    return null;
  }
}

export function saveSettings(settings, store = globalThis.localStorage) {
  store?.setItem(KEY, JSON.stringify(settings));
}

export function clearSettings(store = globalThis.localStorage) {
  store?.removeItem(KEY);
}

export const isReady = s =>
  !!s && !!s.recipient?.phone && s.trips.some(t => t.from && t.to && t.from !== t.to);

// Preferences that don't need setup (theme, language, favourite stations).
// Stored on this device only.

const KEY = 'homebound.prefs.v1';

export const defaultPrefs = () => ({ theme: 'auto', lang: '', favorites: [], station: '' });

export function loadPrefs(store = globalThis.localStorage) {
  try {
    const p = JSON.parse(store?.getItem(KEY) || 'null');
    return { ...defaultPrefs(), ...(p && typeof p === 'object' ? p : {}) };
  } catch {
    return defaultPrefs();
  }
}

export function savePrefs(prefs, store = globalThis.localStorage) {
  store?.setItem(KEY, JSON.stringify(prefs));
}

export function clearPrefs(store = globalThis.localStorage) {
  store?.removeItem(KEY);
}

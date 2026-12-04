import { describe, expect, test } from 'vitest';
import { loadSettings, saveSettings, clearSettings, isReady, defaultContact, emptySettings } from './storage.js';

const memory = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
};

const v1 = {
  recipient: { name: 'Alex', phone: '12015550123' },
  channel: 'sms',
  trips: [
    { id: 'home', label: 'Going home', from: '33S', to: 'GRV' },
    { id: 'work', label: 'Going to work', from: '', to: '' },
  ],
  lastTrip: 'home',
  useLocation: true,
};

describe('settings', () => {
  test('version 1 settings move to contacts and keep everything', () => {
    const store = memory({ 'homebound.settings.v1': JSON.stringify(v1) });
    const s = loadSettings(store);
    expect(s.contacts).toEqual([{ id: 'c1', name: 'Alex', phone: '12015550123', channel: 'sms' }]);
    expect(s.defaultContact).toBe('c1');
    expect(s.trips[0]).toMatchObject({ from: '33S', to: 'GRV', walkTo: 0, walkFrom: 0 });
    expect(s.useLocation).toBe(true);
    expect(isReady(s)).toBe(true);
    // Saved under the new key, old key removed.
    expect(store.m.has('homebound.settings.v1')).toBe(false);
    expect(JSON.parse(store.m.get('homebound.settings.v2'))).toEqual(s);
  });

  test('broken or missing data gives null', () => {
    expect(loadSettings(memory())).toBeNull();
    expect(loadSettings(memory({ 'homebound.settings.v2': '{oops' }))).toBeNull();
  });

  test('round trip and clear', () => {
    const store = memory();
    const s = emptySettings();
    saveSettings(s, store);
    expect(loadSettings(store)).toEqual(s);
    clearSettings(store);
    expect(loadSettings(store)).toBeNull();
  });

  test('a share-sheet contact needs no number; the default falls back to a usable one', () => {
    const s = emptySettings();
    s.trips[0].from = 'GRV'; s.trips[0].to = '33S';
    expect(isReady(s)).toBe(false);
    s.contacts.push({ id: 'c2', name: 'Family', phone: '', channel: 'share' });
    expect(isReady(s)).toBe(true);
    expect(defaultContact(s).id).toBe('c2');
  });
});

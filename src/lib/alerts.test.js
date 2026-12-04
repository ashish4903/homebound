import { describe, expect, test } from 'vitest';
import raw from '../../test/fixtures/alerts.json';
import { normalize } from '../../api/alerts.js';
import { activeAlerts, stationsIn, concerns } from './alerts.js';

const alerts = normalize(raw);
const HOUR = 3600000;
const at = Date.parse('2026-12-04T09:19:52-05:00');
// Today's real signal problem, as PATH posted it, before it was resolved.
const signal = { id: '1', thread: 't1', at, subject: 'PATHAlert: Signal Problem', closed: false,
  text: '09:19 AM: NWK-WTC delayed. Dispatch has reported signal problem between HAR, JSQ.\n\nAlternate Travel: https://www.panynj.gov/path_alt' };

describe('activeAlerts', () => {
  test('the real snapshot is all closed, so nothing shows', () => {
    expect(alerts.length).toBeGreaterThan(0);
    expect(activeAlerts(alerts, at + HOUR)).toEqual([]);
  });

  test('an open alert shows', () => {
    expect(activeAlerts([signal], at + 5 * 60000)).toEqual([signal]);
  });

  test('only the latest update of an incident counts', () => {
    const update = { ...signal, id: '2', at: at + 10 * 60000, text: '09:29 AM: NWK-WTC still delayed.' };
    expect(activeAlerts([signal, update], at + 15 * 60000)).toEqual([update]);
  });

  test('a "Final Update" ends the incident even if not yet closed', () => {
    const final = { ...signal, id: '2', at: at + 18 * 60000, subject: 'PATHAlert Final Update: Signal Problems', text: 'resuming normal service' };
    expect(activeAlerts([signal, final], at + 20 * 60000)).toEqual([]);
  });

  test('an alert PATH never closed stops showing after 12 hours', () => {
    expect(activeAlerts([signal], at + 13 * HOUR)).toEqual([]);
  });
});

describe('which trips an alert is about', () => {
  test('a named line covers every stop on it', () => {
    const [line] = stationsIn('NWK-WTC delayed').lines;
    for (const c of ['NWK', 'HAR', 'JSQ', 'GRV', 'EXP', 'WTC']) expect(line.has(c)).toBe(true);
    expect(line.has('33S')).toBe(false);
    expect(line.has('HOB')).toBe(false);
  });

  test('JSQ-33 and HOB-33 lines', () => {
    expect(stationsIn('JSQ-33 delayed').lines[0].has('23S')).toBe(true);
    expect(stationsIn('HOB-33 delayed').lines[0].has('HOB')).toBe(true);
    expect(stationsIn('HOB-33 delayed').lines[0].has('NWK')).toBe(false);
  });

  test('stations by code or name, but not line names', () => {
    expect([...stationsIn('Trains from 14 St are departing from track 2').stations]).toEqual(['14S']);
    expect(stationsIn('Trains at Newport are once again departing').stations.has('NEW')).toBe(true);
    expect(stationsIn('a new schedule').stations.has('NEW')).toBe(false);
    expect(stationsIn('NWK-WTC delayed').stations.size).toBe(0);
    expect([...stationsIn(signal.text).stations].sort()).toEqual(['HAR', 'JSQ']);
  });

  test('a line alert concerns trips that line serves', () => {
    expect(concerns(signal, { from: 'GRV', to: 'EXP' })).toBe(true);
    expect(concerns(signal, { from: 'GRV' })).toBe(true); // Grove St board
    expect(concerns(signal, { from: 'HOB', to: '33S' })).toBe(false);
  });

  test('a line that only shares one station with the trip is not hers', () => {
    const hob33 = { subject: 'PATHAlert', text: 'HOB-33 trains departing from Track 3.' };
    expect(concerns(hob33, { from: 'GRV', to: '33S' })).toBe(false);
    expect(concerns(hob33, { from: 'HOB', to: '33S' })).toBe(true);
    expect(concerns(hob33, { from: '33S' })).toBe(true);
  });

  test('a station alert concerns trips starting, ending or changing there', () => {
    expect(concerns(signal, { from: 'JSQ', to: '33S' })).toBe(true);
    const nwk = { subject: '', text: 'Elevator out of service at Newark.' };
    expect(concerns(nwk, { from: 'NWK', to: '33S', via: 'JSQ' })).toBe(true);
    expect(concerns(nwk, { from: 'GRV', to: '33S' })).toBe(false);
  });

  test('a trip with a change is covered on both legs', () => {
    const jsq33 = { subject: '', text: 'JSQ-33 delayed.' };
    expect(concerns(jsq33, { from: 'NWK', to: '33S', via: 'JSQ' })).toBe(true);
  });

  test('an alert naming no station concerns everyone', () => {
    expect(concerns({ subject: 'PATHAlert', text: 'PATH service is suspended.' }, { from: 'HOB' })).toBe(true);
  });
});

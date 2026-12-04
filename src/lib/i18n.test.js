import { describe, expect, test } from 'vitest';
import { dictionaries, translate, detectLang } from './i18n.js';

describe('translations', () => {
  test('every language has every English key', () => {
    const keys = Object.keys(dictionaries.en);
    for (const [lang, dict] of Object.entries(dictionaries)) {
      const missing = keys.filter(k => !(k in dict));
      expect(missing, `missing in ${lang}`).toEqual([]);
    }
  });

  test('no language has keys English lacks, and placeholders match', () => {
    for (const [lang, dict] of Object.entries(dictionaries)) {
      for (const [k, v] of Object.entries(dict)) {
        expect(k in dictionaries.en, `${lang} has extra key ${k}`).toBe(true);
        const names = str => [...str.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
        expect(names(v), `${lang} ${k}`).toEqual(names(dictionaries.en[k]));
      }
    }
  });

  test('placeholders are filled in', () => {
    expect(translate('en', 'home.inMin', { n: 4 })).toBe('in 4 min');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });

  test('language comes from the phone, falling back to English', () => {
    expect(detectLang(['fr-FR', 'en-US'])).toBe('en');
    expect(detectLang([])).toBe('en');
    expect(detectLang(['es-US', 'en-US'])).toBe('es');
    expect(detectLang(['fr-FR', 'ES'])).toBe('es');
  });
});

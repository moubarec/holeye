import { describe, expect, it } from 'vitest';
import { PHRASE_TRANSLATIONS } from './phrase-translations';

const LANGS = ['en', 'de', 'es', 'it', 'nl'] as const;
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}|\{\d+\}/g) ?? []).sort().join(',');

describe('phrase translations', () => {
  it('has every language for every phrase', () => {
    const incomplete = Object.entries(PHRASE_TRANSLATIONS)
      .filter(([, value]) => LANGS.some((lang) => !value[lang]?.trim()))
      .map(([key]) => key);
    expect(incomplete).toEqual([]);
  });

  it('keeps the same {{placeholders}} as the French text', () => {
    const broken = Object.entries(PHRASE_TRANSLATIONS)
      .filter(([key, value]) => LANGS.some((lang) => placeholders(value[lang] ?? '') !== placeholders(key)))
      .map(([key]) => key);
    expect(broken).toEqual([]);
  });

  it('translates the deferred bank-transfer checkout description', () => {
    const phrase = PHRASE_TRANSLATIONS['Coordonnées bancaires envoyées par e-mail et affichées dans votre commande, expédition à réception du paiement.'];
    expect(phrase?.en).toContain('Bank details sent by e-mail');
    expect(phrase?.de).toContain('Bankdaten');
    expect(phrase?.es).toContain('Datos bancarios');
    expect(phrase?.it).toContain('Dati bancari');
    expect(phrase?.nl).toContain('Bankgegevens');
  });

  it('translates the legal pages and the notice that the French version prevails', () => {
    const notice = 'Traduction fournie pour information. En cas de divergence, la version française fait foi.';
    expect(PHRASE_TRANSLATIONS[notice]?.en).toContain('French version prevails');
    expect(PHRASE_TRANSLATIONS['1. Prix']?.de).toBe('1. Preise');
  });
});

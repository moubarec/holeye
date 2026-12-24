import { computed } from '@angular/core';
import { afterEach, describe, expect, it } from 'vitest';
import { setPhraseTranslations, TranslationService, tr } from './translation.service';

describe('TranslationService', () => {
  const service = new TranslationService();

  afterEach(() => {
    service.setLanguage('fr');
    setPhraseTranslations({});
  });

  it('defaults to French and translates semantic keys', () => {
    expect(service.translate('shell.cart')).toBe('Panier');
  });

  it('switches semantic keys to the selected language', () => {
    service.setLanguage('en');
    expect(service.translate('shell.cart')).toBe('Cart');
    service.setLanguage('de');
    expect(service.translate('shell.cart')).toBe('Warenkorb');
  });

  it('translates phrase keys and falls back to English for other languages', () => {
    setPhraseTranslations({
      'Enregistrer': { en: 'Save', de: 'Speichern' }
    });

    service.setLanguage('fr');
    expect(tr('Enregistrer')).toBe('Enregistrer');
    service.setLanguage('en');
    expect(tr('Enregistrer')).toBe('Save');
    service.setLanguage('de');
    expect(tr('Enregistrer')).toBe('Speichern');
    service.setLanguage('es');
    expect(tr('Enregistrer')).toBe('Save');
  });

  it('decodes HTML entities in phrase keys and interpolates params', () => {
    setPhraseTranslations({
      'Accès & conditions': { en: 'Access & terms' },
      '{{count}} ligne(s)': { en: '{{count}} line(s)' }
    });
    service.setLanguage('en');
    expect(tr('Accès &amp; conditions')).toBe('Access & terms');
    expect(tr('{{count}} ligne(s)', { count: 3 })).toBe('3 line(s)');
  });

  it('refreshes reactive translations when the lazy phrase chunk loads', () => {
    service.setLanguage('en');
    const label = computed(() => tr('Enregistrer'));
    expect(label()).toBe('Enregistrer');

    setPhraseTranslations({ 'Enregistrer': { en: 'Save' } });
    expect(label()).toBe('Save');
  });
});

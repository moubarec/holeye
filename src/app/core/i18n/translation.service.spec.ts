import { computed } from '@angular/core';
import { afterEach, describe, expect, it } from 'vitest';
import { contentDefault, setContentOverrides, setPhraseTranslations, TranslationService, tr } from './translation.service';

describe('TranslationService', () => {
  const service = new TranslationService();

  afterEach(() => {
    service.setLanguage('fr');
    setPhraseTranslations({});
    setContentOverrides(null);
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

  it('applies content overrides over semantic keys and phrase keys, with language-specific wins', () => {
    setPhraseTranslations({ 'Enregistrer': { en: 'Save' } });
    service.setLanguage('en');
    setContentOverrides({
      'shell.cart': 'Basket',
      'shell.cart@fr': 'Panier pro',
      'Enregistrer': 'Save now'
    });
    expect(tr('shell.cart')).toBe('Basket');
    expect(tr('Enregistrer')).toBe('Save now');

    service.setLanguage('fr');
    expect(tr('shell.cart')).toBe('Panier pro');
    expect(tr('Enregistrer')).toBe('Save now');
  });

  it('falls back to the editable content default when no catalog entry exists', () => {
    service.setLanguage('fr');
    expect(tr('legal.cgv.prices')).toContain('Les prix sont indiqués');
    expect(tr('site.default_vat_rate')).toBe('20');

    service.setLanguage('en');
    expect(tr('legal.cgv.prices')).toContain('Prices are shown');
  });

  it('provides built-in translations for editable content in every language', () => {
    setPhraseTranslations({
      'Vos apprêts 316L et fournitures pro, à vos conditions.': {
        en: 'Your 316L findings and professional supplies, on your terms.'
      }
    });
    service.setLanguage('fr');
    expect(contentDefault('fr', 'cart.quote_submit')).toBe('Envoyer la demande');
    expect(contentDefault('en', 'cart.quote_submit')).toBe('Send request');
    expect(contentDefault('de', 'cart.quote_submit')).toBe('Anfrage senden');
    expect(contentDefault('es', 'legal.cgv.payment_delay_before')).toBe('Plazo de pago:');
    expect(contentDefault('it', 'legal.title.privacy')).toBe('Informativa sulla privacy');
    expect(contentDefault('nl', 'legal.title.cookies')).toBe('Cookies en trackers');
    // Keys whose translation comes from the legacy source-phrase catalog still resolve.
    expect(tr('login.headline')).toContain('Vos apprêts');
    service.setLanguage('en');
    expect(tr('login.headline')).toContain('Your 316L findings');
  });

  it('translates the deferred bank-transfer copy and payment instruction labels in every language', () => {
    service.setLanguage('fr');
    expect(tr('checkout.manual.wire_transfer.description')).toBe(
      'Coordonnées bancaires envoyées par e-mail et affichées dans votre commande, expédition à réception du paiement.');
    expect(tr('checkout.bank_transfer.title')).toBe('Virement bancaire');
    service.setLanguage('en');
    expect(contentDefault('en', 'checkout.bank_transfer.title')).toBe('Bank transfer');
    expect(contentDefault('en', 'checkout.bank_transfer.reference')).toBe('Reference to include');
    expect(contentDefault('de', 'checkout.bank_transfer.title')).toBe('Banküberweisung');
    expect(contentDefault('es', 'checkout.bank_transfer.title')).toBe('Transferencia bancaria');
    expect(contentDefault('it', 'checkout.bank_transfer.title')).toBe('Bonifico bancario');
    expect(contentDefault('nl', 'checkout.bank_transfer.title')).toBe('Bankoverschrijving');
  });

  it("n'applique une personnalisation qu'à la langue concernée", () => {
    setContentOverrides({ 'cart.quote_submit@fr': 'Demander un devis' });
    service.setLanguage('en');
    expect(tr('cart.quote_submit')).toBe('Send request');
    service.setLanguage('fr');
    expect(tr('cart.quote_submit')).toBe('Demander un devis');
    service.setLanguage('de');
    expect(tr('cart.quote_submit')).toBe('Anfrage senden');
  });

  it('interpolates params in overridden content and refreshes reactive readers', () => {
    service.setLanguage('fr');
    const label = computed(() => tr('shell.cart', { count: 2 }));
    expect(label()).toBe('Panier');

    setContentOverrides({ 'shell.cart': '{{count}} articles' });
    expect(label()).toBe('2 articles');

    setContentOverrides(null);
    expect(label()).toBe('Panier');
  });
});

import { describe, expect, it } from 'vitest';
import { browserCurrency, browserLanguage } from './browser-locale';

describe('browser locale defaults', () => {
  it('picks the first supported language', () => {
    expect(browserLanguage(['ja-JP', 'de-AT', 'en'])).toBe('de');
    expect(browserLanguage(['ja-JP'])).toBe('fr');
    expect(browserLanguage([])).toBe('fr');
  });

  it('derives the currency from the region', () => {
    expect(browserCurrency(['fr-FR'])).toBe('EUR');
    expect(browserCurrency(['fr-CH'])).toBe('CHF');
    expect(browserCurrency(['en-GB'])).toBe('GBP');
    expect(browserCurrency(['en-US', 'fr'])).toBe('USD');
    expect(browserCurrency(['fr'])).toBe('EUR');
  });
});

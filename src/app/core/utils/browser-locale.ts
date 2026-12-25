/** Langues et devises proposées par l’application. */
export const SUPPORTED_LANGUAGES = ['fr', 'en', 'de', 'es', 'it', 'nl'] as const;

const EURO_REGIONS = new Set([
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', 'PT', 'SI', 'SK'
]);

const REGION_CURRENCY: Record<string, string> = {
  GB: 'GBP', US: 'USD', CA: 'CAD', CH: 'CHF', AU: 'AUD', JP: 'JPY', SE: 'SEK', NO: 'NOK', DK: 'DKK',
  PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN', MX: 'MXN', BR: 'BRL', IN: 'INR', CN: 'CNY'
};

function parse(tag: string | undefined): { language?: string; region?: string } {
  const parts = (tag ?? '').replace('_', '-').split('-');
  const language = parts[0]?.toLowerCase() || undefined;
  const region = parts.slice(1).find((part) => /^[A-Za-z]{2}$/.test(part))?.toUpperCase();
  return { language, region };
}

/** Première langue du navigateur que l’application sait afficher (sinon français). */
export function browserLanguage(tags: readonly string[] = browserTags()): string {
  for (const tag of tags) {
    const { language } = parse(tag);
    if (language && (SUPPORTED_LANGUAGES as readonly string[]).includes(language)) return language;
  }
  return 'fr';
}

/** Devise déduite de la région du navigateur (fr-CH → CHF, en-GB → GBP), EUR par défaut. */
export function browserCurrency(tags: readonly string[] = browserTags()): string {
  for (const tag of tags) {
    const { region } = parse(tag);
    if (!region) continue;
    if (EURO_REGIONS.has(region)) return 'EUR';
    if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return 'EUR';
}

function browserTags(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];
}

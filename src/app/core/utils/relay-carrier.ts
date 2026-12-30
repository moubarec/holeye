/**
 * Boxtal returns carrier `network` codes (e.g. `MONDIAL_RELAY`, `RELAIS_COLIS`, `CHRONO`)
 * that are not readable for customers. Map them to human-friendly carrier names, and fall
 * back to a readable title-cased label for unknown codes or plain names.
 */
const CARRIER_LABELS: Record<string, string> = {
  MONDIAL: 'Mondial Relay',
  MONDIALRELAY: 'Mondial Relay',
  MR: 'Mondial Relay',
  RELAISCOLIS: 'Relais Colis',
  CHRONO: 'Chronopost',
  CHRONOPOST: 'Chronopost',
  CHRONOPOSTRELAIS: 'Chronopost',
  COLISSIMO: 'Colissimo',
  LAPOSTE: 'La Poste',
  POSTE: 'La Poste',
  PICKUP: 'Pickup',
  PICKUPSTATION: 'Pickup',
  DPD: 'DPD',
  GLS: 'GLS',
  DHL: 'DHL',
  DHLPARCEL: 'DHL',
  DHLEXPRESS: 'DHL Express',
  UPS: 'UPS',
  FEDEX: 'FedEx',
  TNT: 'TNT',
  COLISPRIVE: 'Colis Privé',
  HERMES: 'Hermes',
  EVRI: 'Evri',
  CORREOS: 'Correos',
  POSTNL: 'PostNL',
  BRT: 'BRT',
  SDA: 'SDA',
  BOXTAL: 'Boxtal',
  GENERIC: 'Transporteur partenaire'
};

/** Acronyms that must stay uppercase in the unknown-code fallback. */
const ACRONYMS = new Set(['DPD', 'GLS', 'DHL', 'UPS', 'TNT', 'BRT', 'SDA', 'MR', 'SNCF', 'RATP']);

function normalizeCode(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function humanize(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const upper = word.toUpperCase();
      if (ACRONYMS.has(upper)) return upper;
      // Already brand-cased (e.g. "PostNL", "FedEx"): keep the provider's casing.
      if (/[a-z]/.test(word) && /[A-Z]/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/** Readable carrier name from a Boxtal network code or a plain carrier name. */
export function relayCarrierLabel(provider: string | null | undefined): string {
  const value = (provider ?? '').trim();
  if (!value) return '';
  const mapped = CARRIER_LABELS[normalizeCode(value)];
  return mapped ?? humanize(value);
}

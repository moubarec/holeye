import { tr } from '../i18n/translation.service';

/** Placeholder values the checkout sends when the real carrier is chosen later by the server. */
const PLACEHOLDER_CARRIERS = new Set(['SERVER', 'SERVEUR']);

const METHOD_LABELS: Record<string, string> = {
  standard: 'Standard',
  express: 'Express',
  overnight: 'Overnight',
  relay: 'Point relais',
  pickup: 'Retrait',
  home: 'Domicile'
};

/** "standard" -> "Standard". Empty values give an empty string. */
export function shippingMethodLabel(method: string | null | undefined): string {
  const value = (method ?? '').trim();
  if (!value) return '';
  const key = value.toLowerCase();
  return tr(METHOD_LABELS[key] ?? (value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()));
}

/**
 * Carrier name for customers. A placeholder carrier ("SERVER") is not a real carrier name, so the
 * shipping method is shown instead.
 */
export function carrierLabel(carrier: string | null | undefined, method?: string | null): string {
  const value = (carrier ?? '').trim();
  if (value && !PLACEHOLDER_CARRIERS.has(value.toUpperCase())) return value;
  return shippingMethodLabel(method) || '—';
}

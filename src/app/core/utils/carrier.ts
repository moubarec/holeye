/** Placeholder values the checkout sends when the real carrier is chosen later by the server. */
const PLACEHOLDER_CARRIERS = new Set(['SERVER', 'SERVEUR']);

/** "standard" -> "Standard". Empty values give an empty string. */
export function shippingMethodLabel(method: string | null | undefined): string {
  const value = (method ?? '').trim();
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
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

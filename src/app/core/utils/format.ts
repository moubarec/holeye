import { tr } from '../i18n/translation.service';

const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();

let currentLocale = 'fr-FR';

export function setLocale(locale: string): void {
  currentLocale = locale;
}

function formatter(currency: string | null): Intl.NumberFormat {
  const key = currency || 'EUR';
  let found = numberFormatters.get(key);
  if (!found) {
    try {
      const fractionDigits =
        new Intl.NumberFormat(currentLocale, { style: 'currency', currency: key }).resolvedOptions().maximumFractionDigits ?? 2;
      found = new Intl.NumberFormat(currentLocale, {
        style: 'currency',
        currency: key,
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits
      });
    } catch {
      found = new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    numberFormatters.set(key, found);
  }
  return found;
}

export function money(value: number | null | undefined, currency: string | null = 'EUR'): string {
  if (value == null || Number.isNaN(value)) return '—';
  return formatter(currency).format(value);
}

export function minorToMajor(value: number | null | undefined, currency: string | null = 'EUR'): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  try {
    const fractionDigits = Intl.NumberFormat(currentLocale, {
      style: 'currency',
      currency: currency ?? 'EUR'
    }).resolvedOptions().maximumFractionDigits ?? 2;
    return value / Math.pow(10, fractionDigits);
  } catch {
    return value / 100;
  }
}

export function majorToMinor(value: number | null | undefined, currency: string | null = 'EUR'): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  try {
    const fractionDigits = Intl.NumberFormat(currentLocale, {
      style: 'currency',
      currency: currency ?? 'EUR'
    }).resolvedOptions().maximumFractionDigits ?? 2;
    return Math.round(value * Math.pow(10, fractionDigits));
  } catch {
    return Math.round(value * 100);
  }
}

export function moneyMinor(
  minorValue: number | null | undefined,
  currency: string | null = 'EUR',
  legacyMajorValue?: number | null
): string {
  const major = minorValue == null
    ? legacyMajorValue
    : minorToMajor(minorValue, currency);
  return money(major, currency);
}

export function numberFr(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(currentLocale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(currentLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  }).format(date);
}

export function formatDateLong(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(currentLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
}

export function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

export function initials(name: string | null | undefined): string {
  if (!name) return '??';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function truncate(value: string, length = 60): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

export function toIsoDate(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  CREATED: 'Créée',
  PENDING_PAYMENT: 'Attente paiement',
  MANUAL_REVIEW: 'Revue manuelle',
  FRAUD_REVIEW: 'Contrôle fraude',
  ON_HOLD: 'En attente',
  PAID: 'Payée',
  VALIDATED: 'Validée',
  PICKING: 'En préparation',
  PACKED: 'Colisée',
  PARTIALLY_SHIPPED: 'Expédiée partiellement',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  PARTIALLY_REFUNDED: 'Remboursée part.',
  CLOSED: 'Clôturée',
  RETURN_REQUESTED: 'Retour demandé',
  RETURNED: 'Retournée',
  EXCHANGE_PENDING: 'Échange en cours',
  EXCHANGED: 'Échangée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée'
};

const ORDER_STATUS_TONES: Record<string, string> = {
  CREATED: 'bg-ink-100 text-ink-700',
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  MANUAL_REVIEW: 'bg-amber-100 text-amber-800',
  FRAUD_REVIEW: 'bg-red-100 text-red-700',
  ON_HOLD: 'bg-ink-200 text-ink-700',
  PAID: 'bg-emerald-100 text-emerald-800',
  VALIDATED: 'bg-emerald-100 text-emerald-800',
  PICKING: 'bg-steel-100 text-steel-800',
  PACKED: 'bg-steel-100 text-steel-800',
  PARTIALLY_SHIPPED: 'bg-steel-100 text-steel-800',
  SHIPPED: 'bg-steel-100 text-steel-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  PARTIALLY_REFUNDED: 'bg-orange-100 text-orange-800',
  CLOSED: 'bg-ink-100 text-ink-600',
  RETURN_REQUESTED: 'bg-orange-100 text-orange-800',
  RETURNED: 'bg-orange-100 text-orange-800',
  EXCHANGE_PENDING: 'bg-brass-100 text-brass-800',
  EXCHANGED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-orange-100 text-orange-800'
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Paiement en attente',
  SUCCEEDED: 'Payé',
  FAILED: 'Échec paiement',
  CANCELLED: 'Paiement annulé',
  REFUNDED: 'Remboursé',
  PARTIALLY_REFUNDED: 'Remboursé partiellement',
  DISPUTED: 'Litige',
  CHARGEBACK_LOST: 'Chargeback perdu',
  CHARGEBACK_WON: 'Chargeback gagné'
};

const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  ALLOCATED: 'Alloué',
  LABEL_PURCHASED: 'Étiquette éditée',
  SHIPPED: 'Expédié',
  IN_TRANSIT: 'En transit',
  DELIVERED: 'Livré',
  EXCEPTION: 'Incident',
  VOIDED: 'Annulé',
  CANCELLED: 'Annulé'
};

const KYB_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  IN_REVIEW: 'En cours de vérification',
  VERIFIED: 'Vérifié',
  APPROVED: 'Approuvé',
  REJECTED: 'Refusé',
  NOT_STARTED: 'Non démarré'
};

const KYB_TONES: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  IN_REVIEW: 'bg-steel-100 text-steel-800',
  VERIFIED: 'bg-emerald-100 text-emerald-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  NOT_STARTED: 'bg-ink-100 text-ink-600'
};

const QUOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  REQUESTED: 'Demandé',
  PENDING: 'En attente',
  SENT: 'Envoyé',
  ACCEPTED: 'Accepté',
  DECLINED: 'Décliné',
  EXPIRED: 'Expiré',
  CONVERTED: 'Converti'
};

const QUOTE_STATUS_TONES: Record<string, string> = {
  DRAFT: 'bg-ink-100 text-ink-700',
  REQUESTED: 'bg-amber-100 text-amber-800',
  PENDING: 'bg-amber-100 text-amber-800',
  SENT: 'bg-steel-100 text-steel-800',
  ACCEPTED: 'bg-emerald-100 text-emerald-800',
  DECLINED: 'bg-red-100 text-red-700',
  EXPIRED: 'bg-ink-200 text-ink-600',
  CONVERTED: 'bg-brass-100 text-brass-800'
};

export function orderStatusLabel(status: string | undefined): string {
  if (!status) return tr('Inconnu');
  return tr(ORDER_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function orderStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return ORDER_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function paymentStatusLabel(status: string | undefined): string {
  if (!status) return '—';
  return tr(PAYMENT_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function shipmentStatusLabel(status: string | undefined): string {
  if (!status) return '—';
  return tr(SHIPMENT_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

const PAYMENT_STATUS_TONES: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  SUCCEEDED: 'bg-emerald-100 text-emerald-800',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-ink-200 text-ink-600',
  REFUNDED: 'bg-orange-100 text-orange-800',
  PARTIALLY_REFUNDED: 'bg-orange-100 text-orange-800',
  DISPUTED: 'bg-red-100 text-red-700',
  CHARGEBACK_LOST: 'bg-red-100 text-red-700',
  CHARGEBACK_WON: 'bg-emerald-100 text-emerald-800'
};

const SHIPMENT_STATUS_TONES: Record<string, string> = {
  ALLOCATED: 'bg-ink-100 text-ink-700',
  LABEL_PURCHASED: 'bg-steel-100 text-steel-800',
  SHIPPED: 'bg-steel-100 text-steel-800',
  IN_TRANSIT: 'bg-steel-100 text-steel-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  EXCEPTION: 'bg-red-100 text-red-700',
  VOIDED: 'bg-ink-200 text-ink-600',
  CANCELLED: 'bg-ink-200 text-ink-600'
};

export function paymentStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return PAYMENT_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function shipmentStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return SHIPMENT_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

/**
 * Customer-facing statuses intentionally collapse internal workflow steps (fraud review,
 * picking, packing, partial shipment, label purchase, ...) into generic milestones.
 * Admin/staff screens keep using the detailed mappings above.
 */
const CUSTOMER_ORDER_STATUS_LABELS: Record<string, string> = {
  CREATED: 'Attente paiement',
  PENDING_PAYMENT: 'Attente paiement',
  MANUAL_REVIEW: 'En cours',
  FRAUD_REVIEW: 'En cours',
  ON_HOLD: 'En cours',
  PAID: 'En préparation',
  VALIDATED: 'En préparation',
  PICKING: 'En préparation',
  PACKED: 'En préparation',
  PARTIALLY_SHIPPED: 'Expédiée',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  PARTIALLY_REFUNDED: 'Remboursée part.',
  CLOSED: 'Clôturée',
  RETURN_REQUESTED: 'Retour demandé',
  RETURNED: 'Retournée',
  EXCHANGE_PENDING: 'Échange en cours',
  EXCHANGED: 'Échangée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée'
};

const CUSTOMER_ORDER_STATUS_TONES: Record<string, string> = {
  CREATED: 'bg-amber-100 text-amber-800',
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  MANUAL_REVIEW: 'bg-amber-100 text-amber-800',
  FRAUD_REVIEW: 'bg-amber-100 text-amber-800',
  ON_HOLD: 'bg-amber-100 text-amber-800',
  PAID: 'bg-steel-100 text-steel-800',
  VALIDATED: 'bg-steel-100 text-steel-800',
  PICKING: 'bg-steel-100 text-steel-800',
  PACKED: 'bg-steel-100 text-steel-800',
  PARTIALLY_SHIPPED: 'bg-steel-100 text-steel-800',
  SHIPPED: 'bg-steel-100 text-steel-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  PARTIALLY_REFUNDED: 'bg-orange-100 text-orange-800',
  CLOSED: 'bg-ink-100 text-ink-600',
  RETURN_REQUESTED: 'bg-orange-100 text-orange-800',
  RETURNED: 'bg-orange-100 text-orange-800',
  EXCHANGE_PENDING: 'bg-brass-100 text-brass-800',
  EXCHANGED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-orange-100 text-orange-800'
};

const CUSTOMER_PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Paiement en attente',
  SUCCEEDED: 'Payé',
  FAILED: 'Échec paiement',
  CANCELLED: 'Paiement annulé',
  REFUNDED: 'Remboursé',
  PARTIALLY_REFUNDED: 'Remboursé partiellement',
  DISPUTED: 'En cours',
  CHARGEBACK_LOST: 'En cours',
  CHARGEBACK_WON: 'En cours'
};

const CUSTOMER_PAYMENT_STATUS_TONES: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  SUCCEEDED: 'bg-emerald-100 text-emerald-800',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-ink-200 text-ink-600',
  REFUNDED: 'bg-orange-100 text-orange-800',
  PARTIALLY_REFUNDED: 'bg-orange-100 text-orange-800',
  DISPUTED: 'bg-amber-100 text-amber-800',
  CHARGEBACK_LOST: 'bg-amber-100 text-amber-800',
  CHARGEBACK_WON: 'bg-amber-100 text-amber-800'
};

const CUSTOMER_SHIPMENT_STATUS_LABELS: Record<string, string> = {
  ALLOCATED: 'En préparation',
  LABEL_PURCHASED: 'En préparation',
  SHIPPED: 'Expédié',
  IN_TRANSIT: 'En transit',
  DELIVERED: 'Livré',
  EXCEPTION: 'Incident',
  VOIDED: 'Annulé',
  CANCELLED: 'Annulé'
};

const CUSTOMER_SHIPMENT_STATUS_TONES: Record<string, string> = {
  ALLOCATED: 'bg-steel-100 text-steel-800',
  LABEL_PURCHASED: 'bg-steel-100 text-steel-800',
  SHIPPED: 'bg-steel-100 text-steel-800',
  IN_TRANSIT: 'bg-steel-100 text-steel-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  EXCEPTION: 'bg-red-100 text-red-700',
  VOIDED: 'bg-ink-200 text-ink-600',
  CANCELLED: 'bg-ink-200 text-ink-600'
};

export function customerOrderStatusLabel(status: string | undefined): string {
  if (!status) return tr('Inconnu');
  return tr(CUSTOMER_ORDER_STATUS_LABELS[status] ?? 'En cours');
}

export function customerOrderStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return CUSTOMER_ORDER_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function customerPaymentStatusLabel(status: string | undefined): string {
  if (!status) return '—';
  return tr(CUSTOMER_PAYMENT_STATUS_LABELS[status] ?? 'En cours');
}

export function customerPaymentStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return CUSTOMER_PAYMENT_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function customerShipmentStatusLabel(status: string | undefined): string {
  if (!status) return '—';
  return tr(CUSTOMER_SHIPMENT_STATUS_LABELS[status] ?? 'En cours');
}

export function customerShipmentStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return CUSTOMER_SHIPMENT_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function kybStatusLabel(status: string | undefined): string {
  if (!status) return tr('Non démarré');
  return tr(KYB_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function kybStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return KYB_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function quoteStatusLabel(status: string | undefined): string {
  if (!status) return '—';
  return tr(QUOTE_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function quoteStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return QUOTE_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

const RETURN_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Demandé',
  APPROVED: 'Approuvé',
  RECEIVED: 'Reçu',
  REFUNDED: 'Remboursé',
  REJECTED: 'Refusé',
  CANCELLED: 'Annulé'
};

const RETURN_STATUS_TONES: Record<string, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-steel-100 text-steel-800',
  RECEIVED: 'bg-emerald-100 text-emerald-800',
  REFUNDED: 'bg-orange-100 text-orange-800',
  REJECTED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-ink-200 text-ink-600'
};

const EXCHANGE_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Demandé',
  APPROVED: 'Approuvé',
  PROCESSING: 'En cours',
  SHIPPED: 'Expédié',
  COMPLETED: 'Terminé',
  REJECTED: 'Refusé',
  CANCELLED: 'Annulé'
};

const EXCHANGE_STATUS_TONES: Record<string, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-steel-100 text-steel-800',
  PROCESSING: 'bg-brass-100 text-brass-800',
  SHIPPED: 'bg-steel-100 text-steel-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-ink-200 text-ink-600'
};

export function returnStatusLabel(status: string | undefined): string {
  if (!status) return '-';
  return tr(RETURN_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function returnStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return RETURN_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function exchangeStatusLabel(status: string | undefined): string {
  if (!status) return '-';
  return tr(EXCHANGE_STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase());
}

export function exchangeStatusTone(status: string | undefined): string {
  if (!status) return 'bg-ink-100 text-ink-600';
  return EXCHANGE_STATUS_TONES[status] ?? 'bg-ink-100 text-ink-600';
}

export function priceSourceLabel(source: string | undefined): { label: string; tone: string; key: string } {
  if (!source) return { label: 'Catalogue', tone: 'bg-ink-100 text-ink-600', key: 'price_source.catalog' };
  const normalized = source.toUpperCase();
  if (normalized.includes('NEGOTIATED')) {
    return normalized.includes('VARIANT')
      ? { label: 'Négocié variante', tone: 'bg-brass-100 text-brass-800', key: 'price_source.negotiated_variant' }
      : { label: 'Négocié', tone: 'bg-brass-100 text-brass-800', key: 'price_source.negotiated' };
  }
  if (normalized.includes('GROUP')) {
    return normalized.includes('VARIANT')
      ? { label: 'Prix groupe variante', tone: 'bg-steel-100 text-steel-800', key: 'price_source.group_variant' }
      : { label: 'Prix groupe', tone: 'bg-steel-100 text-steel-800', key: 'price_source.group' };
  }
  if (normalized.includes('VOLUME')) return { label: 'Prix dégressif', tone: 'bg-emerald-100 text-emerald-700', key: 'price_source.volume_tier' };
  if (normalized.includes('PROMO')) return { label: 'Promotion', tone: 'bg-red-100 text-red-700', key: 'price_source.promotion' };
  return { label: 'Catalogue', tone: 'bg-ink-100 text-ink-600', key: 'price_source.catalog' };
}

export function manualPaymentLabel(value: string | undefined): string {
  switch (value) {
    case 'WIRE_TRANSFER':
      return tr('Virement bancaire');
    case 'INVOICE':
      return tr('Facture à réception');
    case 'NET_30':
      return tr('Paiement à 30 jours');
    case 'NET_60':
      return tr('Paiement à 60 jours');
    case 'OTHER':
      return tr('Autre condition');
    default:
      return '—';
  }
}

export function paymentMethodLabel(value: string | undefined): string {
  switch (value) {
    case 'CREDIT_CARD':
      return tr('Carte bancaire');
    case 'MANUAL':
      return tr('Règlement manuel');
    case 'SEPA_DEBIT':
      return tr('Prélèvement SEPA');
    default:
      return '—';
  }
}

export function deliveryModeLabel(value: string | undefined): string {
  return value === 'RELAY_PICKUP' ? tr('Point relais') : tr('Livraison à domicile');
}

export function clampQuantity(value: number, minimum: number, step: number): number {
  const min = Math.max(1, Math.ceil(minimum || 1));
  const increment = Math.max(1, Math.floor(step || 1));
  if (!Number.isFinite(value) || value <= 0) return min;
  if (value <= min) return min;
  return min + Math.ceil((value - min) / increment) * increment;
}

function sanitizeDownloadFilename(value: string): string | null {
  let cleaned = value.replace(/[\r\n\t]/g, '').trim();
  while (/^(?:\.\.?[\\/]|[\\/])/.test(cleaned)) {
    cleaned = cleaned.replace(/^(?:\.\.?[\\/]|[\\/])/, '');
  }
  cleaned = cleaned.replace(/[\\/]/g, '_').replace(/^\.+/, '').trim();
  return cleaned || null;
}

/** Reads `filename`/`filename*` from a backend `Content-Disposition` header. */
export function filenameFromContentDisposition(header?: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return sanitizeDownloadFilename(decodeURIComponent(encoded.replace(/^['"]|['"]$/g, '')));
    } catch {
      // Fall through to the non-encoded filename below.
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
  return sanitizeDownloadFilename((plain?.[1] ?? plain?.[2] ?? '').trim());
}

/** Returns false instead of creating an empty/invalid download. */
export function downloadBlob(blob: Blob | null | undefined, filename: string): boolean {
  if (!(blob instanceof Blob) || blob.size === 0) return false;
  const safeName = sanitizeDownloadFilename(filename) ?? 'telechargement';
  let url: string | undefined;
  let anchor: HTMLAnchorElement | undefined;
  try {
    url = URL.createObjectURL(blob);
    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = safeName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    return true;
  } catch {
    return false;
  } finally {
    anchor?.remove();
    if (url) {
      const objectUrl = url;
      setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
    }
  }
}

/** Downloads a response body using the backend filename when present. */
export function downloadBlobResponse(
  response: { body?: Blob | null; headers?: { get(name: string): string | null } | null } | null | undefined,
  fallbackFilename: string
): boolean {
  const filename = filenameFromContentDisposition(response?.headers?.get('content-disposition')) ?? fallbackFilename;
  return downloadBlob(response?.body, filename);
}

export function slugifySku(value: string): string {
  return value
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function uniqueId(): string {
  return Math.random().toString(36).slice(2, 10);
}

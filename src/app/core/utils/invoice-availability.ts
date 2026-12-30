/**
 * Mirrors backend InvoiceService.isInvoiceable: an invoice is only downloadable once the
 * order has been paid (deferred unpaid orders have no invoice yet; they show bank-transfer
 * instructions instead).
 */
const INVOICE_AVAILABLE_STATUSES = new Set([
  'PAID', 'VALIDATED', 'PICKING', 'PACKED', 'PARTIALLY_SHIPPED', 'SHIPPED', 'DELIVERED',
  'PARTIALLY_REFUNDED', 'CLOSED', 'RETURN_REQUESTED', 'RETURNED', 'EXCHANGE_PENDING',
  'EXCHANGED', 'REFUNDED'
]);

export function isInvoiceAvailable(status?: string | null): boolean {
  return INVOICE_AVAILABLE_STATUSES.has((status ?? '').toUpperCase());
}

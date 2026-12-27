/** Short, readable order reference when there is no order number: "#1AC44323" instead of the UUID. */
export function orderRef(id: string | null | undefined): string {
  if (!id) return '—';
  const compact = id.replace(/-/g, '');
  return '#' + compact.slice(0, 8).toUpperCase();
}

interface OrderLike {
  id?: string | null;
  orderNumber?: string | null;
}

/** What the customer sees and quotes: the order number (KABO-4821), or a short id for old data. */
export function orderLabel(order: OrderLike | null | undefined): string {
  const number = order?.orderNumber?.trim();
  return number ? number : orderRef(order?.id);
}

/** Letters and digits only, upper case: "kabo 4821" and "KABO-4821" both give "KABO4821". */
export function normalizeOrderNumber(input: string | null | undefined): string {
  return (input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Does the typed search match the order number? Case, spaces and the dash are ignored. */
export function matchesOrderNumber(orderNumber: string | null | undefined, typed: string | null | undefined): boolean {
  const wanted = normalizeOrderNumber(typed);
  return wanted.length > 0 && normalizeOrderNumber(orderNumber).includes(wanted);
}

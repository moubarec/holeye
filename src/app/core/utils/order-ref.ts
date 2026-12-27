/** Short, readable order reference for customers: "#1AC44323" instead of the full UUID. */
export function orderRef(id: string | null | undefined): string {
  if (!id) return '—';
  const compact = id.replace(/-/g, '');
  return '#' + compact.slice(0, 8).toUpperCase();
}

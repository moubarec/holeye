/** "lastName firstName" (family name first), like the server. Null when both parts are empty. */
export function fullName(firstName?: string | null, lastName?: string | null): string | null {
  const full = `${lastName?.trim() ?? ''} ${firstName?.trim() ?? ''}`.trim();
  return full || null;
}

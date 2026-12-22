/**
 * Retourne une URL interne sûre pour une redirection post-connexion, ou null.
 * Rejette les URL absolues, protocol-relative ("//host") et les backslashes.
 */
export function safeReturnUrl(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/')) return null;
  if (value.startsWith('//') || value.includes('\\')) return null;
  if (/^\/auth\/(login|register)(?:[/?#]|$)/.test(value)) return null;
  return value;
}

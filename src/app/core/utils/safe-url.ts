/** Retourne l'URL si c'est une adresse http(s) absolue, sinon null (liens sortants saisis par un admin ou un transporteur). */
export function externalHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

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

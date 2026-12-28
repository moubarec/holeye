/** Pure helpers for the legal pages (kept free of HTTP services so specs can import them). */

export const LEGAL_PAGES = ['mentions', 'cgv', 'confidentialite', 'cookies', 'accessibilite'] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

export function isLegalPage(value: string | null | undefined): value is LegalPage {
  return !!value && (LEGAL_PAGES as readonly string[]).includes(value);
}

interface CompanyLike {
  legalForm?: string | null;
  shareCapital?: string | null;
  registeredAddress?: string | null;
  rcsNumber?: string | null;
  rcsCity?: string | null;
}

/** One footer line with the identification data that exists, for example "SAS · capital 10 000 € · RCS Paris 123 456 789". */
export function companyLine(info: CompanyLike | null | undefined): string {
  if (!info) return '';
  const parts: string[] = [];
  if (info.legalForm) parts.push(info.legalForm);
  if (info.shareCapital) parts.push(`capital ${info.shareCapital}`);
  if (info.registeredAddress) parts.push(info.registeredAddress);
  if (info.rcsNumber) parts.push(`RCS ${info.rcsCity ? info.rcsCity + ' ' : ''}${info.rcsNumber}`);
  return parts.join(' · ');
}

/** True when the mandatory legal-notice fields (LCEN art. 6) are all filled. */
export function legalNoticeComplete(info: (CompanyLike & Record<string, unknown>) | null | undefined): boolean {
  if (!info) return false;
  const required = ['legalForm', 'shareCapital', 'registeredAddress', 'phone', 'email', 'rcsNumber', 'rcsCity',
    'vatNumber', 'publicationDirector', 'hostName', 'hostAddress', 'hostPhone'];
  return required.every((key) => typeof info[key] === 'string' && (info[key] as string).trim().length > 0);
}

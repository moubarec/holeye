/** Formats nationaux d’immatriculation d’entreprise (SIRET en France, HRB en Allemagne, etc.). */
export interface CompanyIdFormat {
  /** Nom du registre ou de l’identifiant dans le pays. */
  name: string;
  pattern: RegExp;
  example: string;
  /** Aide de saisie (texte source français, traduit à l’affichage). */
  hint: string;
}

const FORMATS: Record<string, CompanyIdFormat> = {
  FR: { name: 'SIRET', pattern: /^\d{14}$/, example: '842 519 663 00027', hint: '14 chiffres — espaces tolérés.' },
  DE: { name: 'Handelsregister', pattern: /^(HR[AB]|GNR|VR|PR)\d{1,7}[A-Z]{0,3}$/, example: 'HRB 123456', hint: 'Numéro de registre du commerce allemand : HRA, HRB, GnR, VR ou PR suivi du numéro.' },
  IT: { name: 'Codice fiscale / REA', pattern: /^(\d{11}|[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]|[A-Z]{2}\d{5,8})$/, example: '12345678901', hint: 'Code fiscal (11 chiffres ou 16 caractères) ou numéro REA (ex. MI1234567).' },
  ES: { name: 'CIF', pattern: /^[A-Z]\d{7}[A-Z0-9]$/, example: 'A12345674', hint: 'CIF : une lettre, 7 chiffres, puis un chiffre ou une lettre.' },
  NL: { name: 'KvK', pattern: /^\d{8}$/, example: '12345678', hint: 'Numéro KvK : 8 chiffres.' },
  BE: { name: 'BCE / KBO', pattern: /^[01]\d{9}$/, example: '0123.456.789', hint: 'Numéro d’entreprise : 10 chiffres (points tolérés).' },
  LU: { name: 'RCS', pattern: /^[A-Z]\d{1,7}$/, example: 'B123456', hint: 'Numéro RCS : une lettre suivie de chiffres (ex. B123456).' },
  AT: { name: 'Firmenbuch', pattern: /^(FN)?\d{1,6}[A-Z]$/, example: 'FN 123456a', hint: 'Numéro du Firmenbuch : chiffres suivis d’une lettre (ex. FN 123456a).' },
  PT: { name: 'NIPC', pattern: /^\d{9}$/, example: '501234567', hint: 'NIPC : 9 chiffres.' },
  PL: { name: 'KRS / NIP', pattern: /^\d{10}$/, example: '0000123456', hint: 'KRS ou NIP : 10 chiffres.' },
  GB: { name: 'Companies House', pattern: /^([A-Z]{2}\d{6}|\d{8})$/, example: '01234567', hint: 'Numéro Companies House : 8 caractères (ex. 01234567 ou SC123456).' },
  CH: { name: 'IDE', pattern: /^(CHE)?\d{9}$/, example: 'CHE-123.456.789', hint: 'Numéro IDE : CHE suivi de 9 chiffres.' }
};

/** Format générique accepté lorsque le pays n’est pas connu ou n’a pas de règle propre. */
const GENERIC: CompanyIdFormat = {
  name: 'N° d’immatriculation',
  pattern: /^[A-Z0-9][A-Z0-9./-]{3,19}$/,
  example: '',
  hint: 'Numéro d’immatriculation de l’entreprise (4 à 20 caractères, espaces tolérés).'
};

/** Pays déduit du préfixe du numéro de TVA (« DE123… » → DE, « EL… » → GR). */
export function countryFromVat(vat: string | null | undefined): string | undefined {
  const prefix = (vat ?? '').replace(/\s/g, '').slice(0, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(prefix)) return undefined;
  return prefix === 'EL' ? 'GR' : prefix;
}

export function companyIdFormat(country: string | null | undefined): CompanyIdFormat {
  return (country && FORMATS[country.toUpperCase()]) || GENERIC;
}

/** Retire espaces, points et tirets, et met en majuscules, pour la comparaison avec le format. */
export function normalizeCompanyId(value: string): string {
  return value.replace(/[\s.-]/g, '').toUpperCase();
}

/** Valeur envoyée au serveur : sans espaces (la colonne est limitée à 20 caractères). */
export function companyIdForStorage(value: string): string {
  return value.replace(/\s/g, '').toUpperCase();
}

export function isValidCompanyId(value: string, country?: string | null): boolean {
  const normalized = normalizeCompanyId(value);
  if (!normalized) return true;
  const generic = companyIdFormat(country).pattern.test(normalized);
  // Un identifiant valide dans un autre pays reste accepté : l’adresse de facturation peut
  // différer du pays de la TVA.
  return generic || Object.values(FORMATS).some((format) => format.pattern.test(normalized));
}

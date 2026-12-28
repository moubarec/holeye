import { tr } from '../i18n/translation.service';
import { HttpErrorResponse } from '@angular/common/http';

interface SpringErrorPayload {
  message?: string;
  error?: string;
  code?: string;
  details?: string[] | string;
  errors?: Array<{ field?: string; defaultMessage?: string; message?: string }>;
  validationErrors?: Array<{ field?: string; message?: string }>;
  title?: string;
  status?: number;
}

const STATUS_FALLBACK: Record<number, string> = {
  0: tr("Le serveur est injoignable. Vérifiez votre connexion ou réessayez dans un instant."),
  400: tr("La requête est invalide. Vérifiez les informations saisies."),
  401: tr("Votre session a expiré. Veuillez vous reconnecter."),
  403: tr("Vous n’avez pas les droits nécessaires pour cette action."),
  404: tr("La ressource demandée est introuvable."),
  409: tr("Un conflit empêche la modification (doublon ou état incompatible)."),
  422: tr("Certaines informations sont invalides ou incomplètes."),
  429: tr("Trop de requêtes. Patientez quelques instants."),
  500: tr("Une erreur interne est survenue. Réessayez ou contactez le support."),
  502: tr("Le service est momentanément indisponible."),
  503: tr("Le service est en maintenance. Réessayez plus tard.")
};

/** Textes explicites pour les codes d'erreur métier des promotions. */
const PROMOTION_CODE_MESSAGES: Record<string, () => string> = {
  PROMOTION_CODE_EXISTS: () => tr("Ce code promotionnel existe déjà. Choisissez un autre code."),
  PROMOTION_INVALID_DATES: () => tr("Les dates de la promotion sont invalides : la fin doit suivre le début."),
  PROMOTION_INVALID_MAX_USES: () => tr("Le nombre d’utilisations maximum est invalide (entier supérieur ou égal à 1)."),
  PROMOTION_EXHAUSTED: () => tr("Ce code promotionnel a atteint son nombre maximum d’utilisations."),
  PROMOTION_CUSTOMER_LIMIT_REACHED: () => tr("Vous avez déjà utilisé ce code promotionnel le nombre de fois autorisé."),
  PROMOTION_NOT_ELIGIBLE: () => tr("Ce code promotionnel ne s’applique pas à votre commande.")
};

/** Libellés lisibles des champs renvoyés par la validation du serveur. */
const FIELD_LABELS: Record<string, () => string> = {
  email: () => tr("E-mail"),
  password: () => tr("Mot de passe"),
  newPassword: () => tr("Nouveau mot de passe"),
  oldPassword: () => tr("Ancien mot de passe"),
  firstName: () => tr("Prénom"),
  lastName: () => tr("Nom"),
  name: () => tr("Nom"),
  companyName: () => tr("Raison sociale"),
  siret: () => tr("SIRET"),
  vatNumber: () => tr("N° de TVA"),
  phone: () => tr("Téléphone"),
  phoneNumber: () => tr("Téléphone"),
  addressLine1: () => tr("Adresse"),
  addressLine2: () => tr("Complément d’adresse"),
  postalCode: () => tr("Code postal"),
  city: () => tr("Ville"),
  country: () => tr("Pays"),
  countryCode: () => tr("Pays"),
  sku: () => tr("Référence (SKU)"),
  slug: () => tr("Adresse web (slug)"),
  title: () => tr("Titre"),
  description: () => tr("Description"),
  price: () => tr("Prix"),
  basePrice: () => tr("Prix de base"),
  quantity: () => tr("Quantité"),
  currency: () => tr("Devise"),
  subject: () => tr("Objet"),
  message: () => tr("Message"),
  content: () => tr("Message"),
  code: () => tr("Code"),
  reason: () => tr("Motif")
};

/** "billingAddress.postalCode" → "Code postal" ; champ inconnu → "Postal code" humanisé. */
function fieldLabel(field: string | undefined): string | undefined {
  if (!field) return undefined;
  const leaf = field.split(/[.\[\]]/).filter((part) => part && !/^\d+$/.test(part)).pop() ?? field;
  const known = FIELD_LABELS[leaf];
  if (known) return known();
  const words = leaf.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : undefined;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => typeof value === "string" && value.trim().length > 0)?.trim();
}

/**
 * Extracts field-keyed validation errors from a Spring/OpenAPI error envelope so forms can
 * highlight the offending inputs instead of only showing a global message.
 */
export function apiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof HttpErrorResponse)) return {};
  let payload = error.error as SpringErrorPayload | string | null;
  if (typeof payload === "string" && /^\s*[{[]/.test(payload)) {
    try {
      payload = JSON.parse(payload) as SpringErrorPayload;
    } catch {
      return {};
    }
  }
  if (!payload || typeof payload !== "object" || payload instanceof Blob) return {};
  const result: Record<string, string> = {};
  const items = [
    ...(payload.errors ?? []).map((item) => ({ field: item.field, message: item.defaultMessage ?? item.message })),
    ...(payload.validationErrors ?? []).map((item) => ({ field: item.field, message: item.message }))
  ];
  for (const item of items) {
    const field = (item.field ?? '').trim();
    const message = (item.message ?? '').trim();
    if (field && message && !result[field]) result[field] = message;
  }
  return result;
}

export function apiErrorMessage(error: unknown, fallback = tr("Une erreur est survenue.")): string {
  if (!error) return fallback;

  if (error instanceof HttpErrorResponse) {
    let payload = error.error as SpringErrorPayload | string | null;

    // Certains appels du client généré lisent la réponse en texte : l’enveloppe JSON arrive alors
    // sous forme de chaîne. On la décode pour n’afficher que le message, jamais le JSON brut.
    if (typeof payload === "string" && /^\s*[{[]/.test(payload)) {
      try {
        payload = JSON.parse(payload) as SpringErrorPayload;
      } catch {
        // Pas du JSON valide : traité comme du texte ci-dessous.
      }
    }

    if (typeof payload === "string" && payload.trim().length > 0 && payload.length < 500 && !/^\s*[{[<]/.test(payload)) {
      return payload;
    }

    // Binary downloads use responseType: "blob", so Angular keeps even JSON
    // error envelopes as an unreadable Blob. Use apiErrorMessageAsync there.
    if (payload instanceof Blob) {
      return STATUS_FALLBACK[error.status] ?? fallback;
    }

    if (payload && typeof payload === "object") {
      const details = Array.isArray(payload.details) ? payload.details.join(' · ') : payload.details;
      const fieldErrors = payload.errors
        ?.map((item) => item.defaultMessage ?? item.message ?? item.field)
        .filter((value): value is string => Boolean(value))
        .join(' · ');
      const validationErrors = payload.validationErrors
        ?.map((item) => item.field && item.message ? `${fieldLabel(item.field)} : ${item.message}` : item.message)
        .filter((value): value is string => Boolean(value))
        .join(' · ');
      const labelledFieldErrors = payload.errors
        ?.map((item) => {
          const text = item.defaultMessage ?? item.message;
          const label = fieldLabel(item.field);
          return text && label ? `${label} : ${text}` : text;
        })
        .filter((value): value is string => Boolean(value))
        .join(' · ');

      const codeMessage = payload.code ? PROMOTION_CODE_MESSAGES[payload.code]?.() : undefined;
      const message = firstNonEmpty(
        codeMessage,
        payload.code === 'VALIDATION_ERROR' ? labelledFieldErrors : undefined,
        payload.message,
        labelledFieldErrors ?? fieldErrors,
        validationErrors,
        details,
        STATUS_FALLBACK[error.status]
      );
      if (message) return message;
    }

    if (error.status === 0) return STATUS_FALLBACK[0];
    if (error.status === 401) return STATUS_FALLBACK[401];
    if (error.status === 403) return STATUS_FALLBACK[403];
    if (STATUS_FALLBACK[error.status]) return STATUS_FALLBACK[error.status];

    // Le message technique d’Angular (« Http failure response … ») ne doit jamais être affiché.
    return fallback;
  }

  // Les erreurs levées par l’application portent un texte traduit ; les erreurs techniques
  // (TypeError, « Cannot read… ») restent dans la console, pas à l’écran.
  if (error instanceof Error) {
    const technical = error.name !== 'Error' || /^(cannot |undefined|null|http failure|unexpected token|failed to fetch)/i.test(error.message);
    return technical ? fallback : error.message || fallback;
  }

  return fallback;
}

/** Reads the JSON error envelope from a responseType "blob" download failure. */
export async function apiErrorMessageAsync(
  error: unknown,
  fallback = tr("Une erreur est survenue.")
): Promise<string> {
  if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
    try {
      const text = await error.error.text();
      const payload: unknown = JSON.parse(text);
      if (payload && typeof payload === "object") {
        return apiErrorMessage(
          new HttpErrorResponse({
            error: payload,
            status: error.status,
            statusText: error.statusText,
            url: error.url ?? undefined,
            headers: error.headers
          }),
          fallback
        );
      }
    } catch {
      // Not a JSON envelope — fall back to the generic status message.
    }
  }
  return apiErrorMessage(error, fallback);
}

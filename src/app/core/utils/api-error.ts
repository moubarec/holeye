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

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => typeof value === "string" && value.trim().length > 0)?.trim();
}

export function apiErrorMessage(error: unknown, fallback = tr("Une erreur est survenue.")): string {
  if (!error) return fallback;

  if (error instanceof HttpErrorResponse) {
    const payload = error.error as SpringErrorPayload | string | null;

    if (typeof payload === "string" && payload.trim().length > 0 && payload.length < 500) {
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
        ?.map((item) => item.field && item.message ? `${item.field}: ${item.message}` : item.message)
        .filter((value): value is string => Boolean(value))
        .join(' · ');

      const codeMessage = payload.code ? PROMOTION_CODE_MESSAGES[payload.code]?.() : undefined;
      const message = firstNonEmpty(
        codeMessage,
        payload.message,
        fieldErrors,
        validationErrors,
        details,
        payload.title,
        payload.error,
        STATUS_FALLBACK[error.status]
      );
      if (message) return message;
    }

    if (error.status === 0) return STATUS_FALLBACK[0];
    if (error.status === 401) return STATUS_FALLBACK[401];
    if (error.status === 403) return STATUS_FALLBACK[403];
    if (STATUS_FALLBACK[error.status]) return STATUS_FALLBACK[error.status];

    return error.message || fallback;
  }

  if (error instanceof Error) return error.message || fallback;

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

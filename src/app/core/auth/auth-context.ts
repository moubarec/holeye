import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Empêche ltr("intercepteur d")ajouter le jeton et de relancer un refresh. */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

/** Marque une requête déjà rejouée après un refresh, pour éviter les boucles. */
export const AUTH_RETRIED = new HttpContextToken<boolean>(() => false);

export function contextWithoutAuth(): HttpContext {
  return new HttpContext().set(SKIP_AUTH, true);
}

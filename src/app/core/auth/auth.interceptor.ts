import { tr } from '../i18n/translation.service';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, throwError } from "rxjs";
import { AuthService } from '../services/auth.service';
import { AUTH_RETRIED, SKIP_AUTH } from './auth-context';
import { safeReturnUrl } from '../utils/safe-url';
import { environment } from '../../../environments/environment';

/** Ne jamais envoyer le jeton à un domaine tiers (Stripe, CDN...). */
function isApiRequest(url: string): boolean {
  if (!/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) return true; // relative
  const base = environment.apiUrl;
  return Boolean(base) && url.startsWith(base);
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (request.context.get(SKIP_AUTH) || !isApiRequest(request.url)) {
    return next(request);
  }

  const token = auth.accessToken();
  const authenticatedRequest = token
    ? request.clone({ setHeaders: { Authorization: `${"Bearer"} ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      const isAuthEndpoint = request.url.includes('/api/v1/auth/');
      const canRefresh = Boolean(auth.refreshTokenValue());
      const alreadyRetried = request.context.get(AUTH_RETRIED);

      if (!isUnauthorized || isAuthEndpoint || !canRefresh || alreadyRetried) {
        return throwError(() => error);
      }

      // Une autre requête a déjà renouvelé le jeton : on rejoue simplement avec le jeton courant.
      const current = auth.accessToken();
      const newToken$ =
        current && current !== token
          ? of(current)
          : auth.refreshOnce().pipe(
              // Seul l'échec du refresh lui-même invalide la session (pas l'échec de la requête rejouée).
              catchError((refreshError: unknown) => {
                // Une panne réseau/serveur (status 0 ou 5xx) ne doit pas déconnecter l'utilisateur.
                const status = refreshError instanceof HttpErrorResponse ? refreshError.status : 401;
                if (status === 0 || status >= 500) {
                  return throwError(() => refreshError);
                }
                auth.clearSession();
                const returnUrl = safeReturnUrl(router.url);
                void router.navigate(['/auth/login'], {
                  queryParams: { ...(returnUrl ? { returnUrl } : {}), expired: '1' }
                });
                return throwError(() => refreshError);
              })
            );

      return newToken$.pipe(
        switchMap((newToken) =>
          next(
            request.clone({
              setHeaders: { Authorization: `${"Bearer"} ${newToken}` },
              context: request.context.set(AUTH_RETRIED, true)
            })
          )
        )
      );
    })
  );
};

import { tr } from '../i18n/translation.service';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from "rxjs";
import { AuthService } from '../services/auth.service';
import { AUTH_RETRIED, SKIP_AUTH } from './auth-context';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (request.context.get(SKIP_AUTH)) {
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

      return auth.refreshOnce().pipe(
        switchMap((newToken) =>
          next(
            request.clone({
              setHeaders: { Authorization: `${"Bearer"} ${newToken}` },
              context: request.context.set(AUTH_RETRIED, true)
            })
          )
        ),
        catchError((refreshError: unknown) => {
          auth.clearSession();
          void router.navigate(['/auth/login'], {
            queryParams: { returnUrl: router.url, expired: '1' }
          });
          return throwError(() => refreshError);
        })
      );
    })
  );
};

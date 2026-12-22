import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';

/**
 * Charge le back-end de démonstration à la demande (premier appel API en mode démo).
 * Le code de démo reste ainsi hors du bundle principal quand `environment.demoMode` est faux.
 */
export const lazyDemoBackendInterceptor: HttpInterceptorFn = (request, next) =>
  from(import('./demo-backend.interceptor')).pipe(
    switchMap((module) => module.demoBackendInterceptor(request, next))
  );

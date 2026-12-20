import { tr } from './core/i18n/translation.service';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig
} from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideApiConfiguration } from './api/api-configuration';
import { environment } from '../environments/environment';
import { authInterceptor } from './core/auth/auth.interceptor';
import { demoBackendInterceptor } from './core/demo/demo-backend.interceptor';
import { idempotencyInterceptor } from './core/http/idempotency.interceptor';
import { routes } from './app.routes';

// Ltr("intercepteur d")authentification doit s'exécuter en premier afin que le
// backend de démonstration reçoive le jeton Bearer et puisse résoudre le bon
// utilisateur (compte pro ou administrateur).
const interceptors = environment.demoMode
  ? [authInterceptor, idempotencyInterceptor, demoBackendInterceptor]
  : [authInterceptor, idempotencyInterceptor];

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: "top", anchorScrolling: "enabled" }),
      withRouterConfig({ paramsInheritanceStrategy: "always" })
    ),
    provideHttpClient(withInterceptors(interceptors)),
    provideApiConfiguration(environment.apiUrl)
  ]
};

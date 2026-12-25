import { tr } from './core/i18n/translation.service';
import { ApplicationConfig, ErrorHandler, provideZoneChangeDetection } from '@angular/core';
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
import { lazyDemoBackendInterceptor } from './core/demo/demo-backend.lazy';
import { idempotencyInterceptor } from './core/http/idempotency.interceptor';
import { GlobalErrorHandler } from './core/error/global-error-handler';
import { languageInterceptor } from './core/http/language.interceptor';
import { routes } from './app.routes';

// Ltr("intercepteur d")authentification doit s'exécuter en premier afin que le
// backend de démonstration reçoive le jeton Bearer et puisse résoudre le bon
// utilisateur (compte pro ou administrateur).
const interceptors = environment.demoMode
  ? [authInterceptor, languageInterceptor, idempotencyInterceptor, lazyDemoBackendInterceptor]
  : [authInterceptor, languageInterceptor, idempotencyInterceptor];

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
    provideApiConfiguration(environment.apiUrl),
    { provide: ErrorHandler, useClass: GlobalErrorHandler }
  ]
};

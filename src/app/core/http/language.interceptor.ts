import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TranslationService } from '../i18n/translation.service';

/**
 * Sends the language chosen in the app (not the browser one) so that the server answers
 * with error messages in the same language as the screen.
 */
export const languageInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.headers.has('Accept-Language')) return next(request);
  const language = inject(TranslationService).language();
  return next(request.clone({ setHeaders: { 'Accept-Language': language } }));
};

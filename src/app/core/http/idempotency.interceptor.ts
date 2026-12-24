import { tr } from '../i18n/translation.service';
import { HttpInterceptorFn } from '@angular/common/http';
import { randomUuid } from '../utils/uuid';

const IDEMPOTENT_POST_PATHS = [
  /\/api\/v1\/orders\/?$/,
  /\/api\/v1\/orders\/[^/]+\/pay$/,
  /\/api\/v1\/payments\/[^/]+\/intent$/,
  /\/api\/v1\/checkout\/session(\/[^/]+\/confirm)?$/,
  /\/api\/v1\/support\/orders\/[^/]+\/refund$/,
  /\/api\/v1\/admin\/orders\/[^/]+\/(?:refund|partial-refund)$/,
  /\/api\/v1\/inventory\/stock\/(?:reserve|adjust)$/,
  /\/api\/v1\/cart\/items$/,
  /\/api\/v1\/cart\/quick-order$/,
  /\/api\/v1\/quotes\/?$/,
  /\/api\/v1\/quotes\/[^/]+\/(add-to-cart|convert-to-order)$/,
  /\/api\/v1\/admin\/quotes\/?$/,
  /\/api\/v1\/admin\/quotes\/[^/]+\/send$/
];

export const idempotencyInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    request.method !== 'POST' ||
    !IDEMPOTENT_POST_PATHS.some((path) => path.test(new URL(request.url, 'http://localhost').pathname)) ||
    request.headers.has("Idempotency-Key")
  ) {
    return next(request);
  }

  return next(request.clone({
    setHeaders: { 'Idempotency-Key': randomUuid() }
  }));
};

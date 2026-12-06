import { HttpInterceptorFn } from '@angular/common/http';

const IDEMPOTENT_POST_PATHS = [
  /\/api\/v1\/orders\/?$/,
  /\/api\/v1\/orders\/[^/]+\/pay$/,
  /\/api\/v1\/payments\/[^/]+\/intent$/,
  /\/api\/v1\/checkout\/session\/[^/]+\/confirm$/,
  /\/api\/v1\/support\/orders\/[^/]+\/refund$/,
  /\/api\/v1\/admin\/orders\/[^/]+\/(?:refund|partial-refund)$/,
  /\/api\/v1\/inventory\/stock\/(?:reserve|adjust)$/
];

export const idempotencyInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    request.method !== 'POST' ||
    !IDEMPOTENT_POST_PATHS.some((path) => path.test(new URL(request.url, 'http://localhost').pathname)) ||
    request.headers.has('Idempotency-Key')
  ) {
    return next(request);
  }

  return next(request.clone({
    setHeaders: { 'Idempotency-Key': globalThis.crypto.randomUUID() }
  }));
};

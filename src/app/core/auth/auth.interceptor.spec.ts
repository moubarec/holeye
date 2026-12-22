import '@angular/compiler';
import { HttpErrorResponse, HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

function setup(opts: { token?: string | null; refresh?: string | null; refreshResult?: Observable<string> } = {}) {
  const accessToken = signal<string | null>(opts.token === undefined ? 'tok-1' : opts.token);
  const auth = {
    accessToken,
    refreshTokenValue: signal<string | null>(opts.refresh === undefined ? 'ref-1' : opts.refresh),
    refreshOnce: vi.fn(() => {
      const result = opts.refreshResult ?? of('tok-2');
      return result;
    }),
    clearSession: vi.fn()
  };
  const router = { url: '/account', navigate: vi.fn(() => Promise.resolve(true)) };
  const injector = Injector.create({
    providers: [
      { provide: AuthService, useValue: auth },
      { provide: Router, useValue: router }
    ]
  });
  const run = (request: HttpRequest<unknown>, next: HttpHandlerFn) =>
    runInInjectionContext(injector, () => authInterceptor(request, next));
  return { auth, router, run };
}

describe('authInterceptor', () => {
  it('adds the Bearer token to API requests only', () => {
    const { run } = setup();
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({ status: 200 })));

    run(new HttpRequest('GET', '/api/v1/cart'), next).subscribe();
    run(new HttpRequest('GET', 'https://js.stripe.com/v3'), next).subscribe();

    expect(next.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer tok-1');
    expect(next.mock.calls[1][0].headers.has('Authorization')).toBe(false);
  });

  it('does not log out when the replayed request fails with a 4xx after a refresh', () => {
    const { run, auth, router } = setup();
    let calls = 0;
    const next = vi.fn<HttpHandlerFn>(() => {
      calls += 1;
      return throwError(() => new HttpErrorResponse({ status: calls === 1 ? 401 : 403 }));
    });
    let caught: unknown;

    run(new HttpRequest('GET', '/api/v1/orders'), next).subscribe({ error: (e) => (caught = e) });

    expect(auth.refreshOnce).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledTimes(2);
    expect(next.mock.calls[1][0].headers.get('Authorization')).toBe('Bearer tok-2');
    expect((caught as HttpErrorResponse).status).toBe(403);
    expect(auth.clearSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('clears the session when the refresh itself is rejected', () => {
    const { run, auth } = setup({ refreshResult: throwError(() => new HttpErrorResponse({ status: 401 })) });
    const next = vi.fn<HttpHandlerFn>(() => throwError(() => new HttpErrorResponse({ status: 401 })));

    run(new HttpRequest('GET', '/api/v1/orders'), next).subscribe({ error: () => undefined });

    expect(auth.clearSession).toHaveBeenCalledOnce();
  });
});

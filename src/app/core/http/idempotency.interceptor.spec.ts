import '@angular/compiler';
import { HttpHandlerFn, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { idempotencyInterceptor } from './idempotency.interceptor';

describe('idempotencyInterceptor', () => {
  it('adds a UUID header to idempotent POST mutations', () => {
    vi.stubGlobal('crypto', {
      randomUUID: vi.fn(() => '00000000-0000-4000-8000-000000000001')
    });
    const request = new HttpRequest<Record<string, never>>('POST', '/api/v1/orders', {});
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({ status: 200 })));

    idempotencyInterceptor(request, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0][0].headers.get('Idempotency-Key'))
      .toBe('00000000-0000-4000-8000-000000000001');
  });

  it('preserves an explicitly supplied idempotency header', () => {
    const request = new HttpRequest('POST', '/api/v1/orders', null, {
      headers: new HttpHeaders({ 'Idempotency-Key': 'existing-key' })
    });
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({ status: 200 })));

    idempotencyInterceptor(request, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0][0].headers.get('Idempotency-Key')).toBe('existing-key');
  });
});

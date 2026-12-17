import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { PaymentService } from './payment.service';

function setup() {
  const calls: Array<{ path: string; params: any }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      return of({ clientSecret: 'pi_test_secret' });
    })
  };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new PaymentService());
  return { service, calls };
}

describe('PaymentService', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('reuses the idempotency key for the same logical intent attempt', () => {
    const { service, calls } = setup();

    service.createIntent('order-1').subscribe();
    service.createIntent('order-1').subscribe();

    expect(calls).toHaveLength(2);
    expect(calls[0].path).toBe('/api/v1/payments/{orderId}/intent');
    expect(calls[0].params.orderId).toBe('order-1');
    expect(calls[0].params['Idempotency-Key']).toBeTruthy();
    expect(calls[1].params['Idempotency-Key']).toBe(calls[0].params['Idempotency-Key']);
  });

  it('uses a fresh key when a retry is explicitly started', () => {
    const { service, calls } = setup();

    service.createIntent('order-1').subscribe();
    service.createIntent('order-1', { newAttempt: true }).subscribe();

    expect(calls[1].params['Idempotency-Key']).not.toBe(calls[0].params['Idempotency-Key']);
  });

  it('exposes explicit payment method availability', () => {
    const { service } = setup();

    expect(service.isMethodAvailable('CREDIT_CARD')).toBe(true);
    expect(service.isMethodAvailable('MANUAL')).toBe(true);
    expect(service.isMethodAvailable('SEPA_DEBIT')).toBe(true);
    expect(service.supportedMethods()).toContain('CREDIT_CARD');
  });
});

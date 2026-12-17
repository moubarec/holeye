import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { OrderDto } from '../../api/models';
import { orderControllerGetOrder as getOrderFn } from '../../api/fn/orders/order-controller-get-order';
import { PaymentService } from './payment.service';
import { PaymentFlowService } from './payment-flow.service';

function setup(order: OrderDto = { id: 'order-1', paymentStatus: 'PENDING', status: 'PENDING_PAYMENT', currency: 'EUR' } as OrderDto) {
  const calls: Array<{ path: string; params: any }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      return of(order);
    })
  };
  const payments = {
    createIntent: vi.fn(() => of({ clientSecret: 'pi_test_secret' })),
    isMethodAvailable: vi.fn(() => true),
    clearIntentKey: vi.fn()
  };
  const injector = Injector.create({
    providers: [
      { provide: Api, useValue: api },
      { provide: PaymentService, useValue: payments }
    ]
  });
  const service = runInInjectionContext(injector, () => new PaymentFlowService());
  return { service, api, payments, calls };
}

describe('PaymentFlowService', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    // Instances are stopped explicitly where polling starts; keep this as a guard.
    vi.clearAllMocks();
  });

  it('creates an intent and starts polling for an online payment', () => {
    const { service, payments } = setup();

    service.start('order-1', 'CREDIT_CARD');

    expect(payments.createIntent).toHaveBeenCalledWith('order-1');
    expect(service.clientSecret()).toBe('pi_test_secret');
    expect(service.status()).toBe('PENDING');
    expect(service.polling()).toBe(true);
    service.stop();
  });

  it('forces a fresh intent on retry', () => {
    const { service, payments } = setup();

    service.start('order-1', 'CREDIT_CARD');
    service.retry('order-1', 'CREDIT_CARD');

    expect(payments.clearIntentKey).toHaveBeenCalledWith('order-1');
    expect(payments.createIntent).toHaveBeenCalledTimes(2);
    service.stop();
  });

  it('surfaces a failed intent without starting polling', () => {
    const { service, payments } = setup();
    payments.createIntent.mockReturnValueOnce(throwError(() => ({ status: 409 })));

    service.start('order-1', 'CREDIT_CARD');

    expect(payments.createIntent).toHaveBeenCalledWith('order-1');
    expect(service.status()).toBe('FAILED');
    expect(service.error()).toBeTruthy();
    expect(service.polling()).toBe(false);
  });

  it('reconciles a provider return with a settled order', () => {
    const settled = {
      id: 'order-1',
      paymentStatus: 'SUCCEEDED',
      status: 'PAID',
      currency: 'EUR'
    } as OrderDto;
    const { service, calls } = setup(settled);

    service.reconcileReturn('order-1');

    expect(calls[0].path).toBe(getOrderFn.PATH);
    expect(service.returnReconciled()).toBe(true);
    expect(service.status()).toBe('SUCCEEDED');
    expect(service.clientSecret()).toBeNull();
    expect(service.polling()).toBe(false);
  });

  it('refuses an unsupported payment method before calling the backend', () => {
    const { service, payments } = setup();
    payments.isMethodAvailable.mockReturnValueOnce(false);

    service.start('order-1', 'SEPA_DEBIT');

    expect(payments.createIntent).not.toHaveBeenCalled();
    expect(service.error()).toContain('SEPA_DEBIT');
  });
});

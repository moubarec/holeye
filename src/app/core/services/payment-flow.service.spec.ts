import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { LocaleService } from './locale.service';
import { OrderDto } from '../../api/models';
import { orderControllerGetOrder as getOrderFn } from '../../api/fn/orders/order-controller-get-order';
import { PaymentService } from './payment.service';
import { StripeService } from './stripe.service';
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
  const stripe = {
    isConfigured: vi.fn(() => false),
    mount: vi.fn(async () => null),
    confirm: vi.fn(async () => ({ succeeded: false, error: 'Stripe non configuré.' }))
  };
  const injector = Injector.create({
    providers: [
      { provide: Api, useValue: api },
      { provide: PaymentService, useValue: payments },
      { provide: StripeService, useValue: stripe },
      { provide: LocaleService, useValue: { currency: () => 'EUR' } }
    ]
  });
  const service = runInInjectionContext(injector, () => new PaymentFlowService());
  return { service, api, payments, stripe, calls };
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

  it('shows a pending state without an error for asynchronous SEPA confirmation and clears it on success', async () => {
    const { service, stripe } = setup();
    const context = {
      elements: {} as any,
      element: {} as any,
      method: 'SEPA_DEBIT' as const,
      destroy: vi.fn()
    };
    stripe.isConfigured.mockReturnValue(true);
    stripe.mount.mockResolvedValue(context as any);
    stripe.confirm.mockResolvedValue({ succeeded: false, status: 'processing', pending: true } as any);

    service.start('order-1', 'SEPA_DEBIT', { name: 'Atelier Lumiere', email: 'pro@example.fr' });
    await service.mountStripeElement(document.createElement('div'));
    await service.confirmStripePayment();

    expect(service.status()).toBe('PROCESSING');
    expect(service.awaitingConfirmation()).toBe(true);
    expect(service.error()).toBeNull();

    (service as unknown as { applyOrder: (order: OrderDto) => void }).applyOrder({
      id: 'order-1', paymentStatus: 'SUCCEEDED', status: 'PAID', currency: 'EUR'
    } as OrderDto);
    expect(service.status()).toBe('SUCCEEDED');
    expect(service.awaitingConfirmation()).toBe(false);
    expect(service.error()).toBeNull();
    service.stop();
  });

  it('clears the Stripe tunnel and marks the attempt failed when confirmation is refused', async () => {
    const { service, stripe } = setup();
    const context = {
      elements: {} as any,
      element: {} as any,
      method: 'CREDIT_CARD' as const,
      destroy: vi.fn()
    };
    stripe.isConfigured.mockReturnValue(true);
    stripe.mount.mockResolvedValue(context as any);
    stripe.confirm.mockResolvedValue({ succeeded: false, error: 'Paiement refusé. Essayez une autre carte.' } as any);

    service.start('order-1', 'CREDIT_CARD');
    await service.mountStripeElement(document.createElement('div'));
    await service.confirmStripePayment();

    expect(service.status()).toBe('FAILED');
    expect(service.error()).toContain('Paiement refusé');
    expect(service.clientSecret()).toBeNull();
    expect(service.awaitingConfirmation()).toBe(false);
    expect(service.polling()).toBe(false);
    expect(context.destroy).toHaveBeenCalled();
    expect(service.orderId()).toBe('order-1');
    service.stop();
  });

  it('mounts Stripe Elements and forwards billing details on confirmation', async () => {
    const { service, stripe } = setup();
    const context = {
      elements: {} as any,
      element: {} as any,
      method: 'CREDIT_CARD' as const,
      destroy: vi.fn()
    };
    stripe.isConfigured.mockReturnValue(true);
    stripe.mount.mockResolvedValue(context as any);
    stripe.confirm.mockResolvedValue({ succeeded: true, status: 'succeeded' } as any);

    service.start('order-1', 'CREDIT_CARD', { name: 'Atelier Lumiere', email: 'pro@example.fr' });
    await service.mountStripeElement(document.createElement('div'));
    await service.confirmStripePayment();

    expect(stripe.mount).toHaveBeenCalled();
    expect(stripe.confirm).toHaveBeenCalledWith(
      context,
      'pi_test_secret',
      { name: 'Atelier Lumiere', email: 'pro@example.fr' },
      'order-1'
    );
    expect(service.status()).toBe('SUCCEEDED');
    service.stop();
    expect(context.destroy).toHaveBeenCalled();
  });
});

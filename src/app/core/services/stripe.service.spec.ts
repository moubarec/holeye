import '@angular/compiler';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StripeService } from './stripe.service';

type ConfirmData = {
  payment_method: {
    card?: unknown;
    sepa_debit?: unknown;
    billing_details?: Record<string, string>;
  };
  return_url: string;
};

describe('StripeService', () => {
  const stripeWindow = window as Window & { Stripe?: (key: string) => unknown };
  const originalStripe = stripeWindow.Stripe;

  afterEach(() => {
    stripeWindow.Stripe = originalStripe;
    vi.restoreAllMocks();
  });

  function installStripe(
    confirmCardPayment: (secret: string, data: ConfirmData) => Promise<unknown>,
    confirmSepaDebitPayment: (secret: string, data: ConfirmData) => Promise<unknown>
  ) {
    const element = { mount: vi.fn(), destroy: vi.fn() };
    const elements = { create: vi.fn(() => element) };
    stripeWindow.Stripe = vi.fn(() => ({
      elements: () => elements,
      confirmCardPayment,
      confirmSepaDebitPayment
    })) as unknown as (key: string) => unknown;
    return { element, elements };
  }

  const succeeded = { paymentIntent: { id: 'pi_1', status: 'succeeded' } };

  it('confirms cards with the mounted card Element instead of a Payment Element', async () => {
    const confirmCardPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    const confirmSepaDebitPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    const { element, elements } = installStripe(confirmCardPayment, confirmSepaDebitPayment);

    const service = new StripeService();
    const context = await service.mount(document.createElement('div'), 'CREDIT_CARD');
    expect(context).not.toBeNull();
    expect(elements.create).toHaveBeenCalledWith('cardNumber', expect.any(Object));
    expect(elements.create).toHaveBeenCalledWith('cardExpiry', expect.any(Object));
    expect(elements.create).toHaveBeenCalledWith('cardCvc', expect.any(Object));
    expect(element.mount).toHaveBeenCalled();

    const result = await service.confirm(
      context!,
      'pi_test_secret',
      { name: ' Claire Durand ', email: 'contact@atelier-lumiere.fr' },
      'order-1'
    );

    expect(result).toEqual({ succeeded: true, status: 'succeeded', pending: false });
    expect(confirmSepaDebitPayment).not.toHaveBeenCalled();
    expect(confirmCardPayment).toHaveBeenCalledWith('pi_test_secret', {
      payment_method: {
        card: element,
        billing_details: {
          name: 'Claire Durand',
          email: 'contact@atelier-lumiere.fr'
        }
      },
      return_url: expect.stringContaining('/checkout/payment-return')
    });
    expect(confirmCardPayment.mock.calls[0][1].return_url).toContain('orderId=order-1');
  });

  it('confirms SEPA debit with the mounted iban Element and required billing details', async () => {
    const confirmCardPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    const confirmSepaDebitPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    const { element, elements } = installStripe(confirmCardPayment, confirmSepaDebitPayment);

    const service = new StripeService();
    const context = await service.mount(document.createElement('div'), 'SEPA_DEBIT');
    expect(elements.create).toHaveBeenCalledWith('iban', expect.objectContaining({ supportedCountries: ['SEPA'] }));

    const result = await service.confirm(context!, 'pi_test_secret', {
      name: 'Atelier Lumiere',
      email: 'pro@example.fr'
    });

    expect(result.succeeded).toBe(true);
    expect(confirmCardPayment).not.toHaveBeenCalled();
    expect(confirmSepaDebitPayment).toHaveBeenCalledWith('pi_test_secret', {
      payment_method: {
        sepa_debit: element,
        billing_details: { name: 'Atelier Lumiere', email: 'pro@example.fr' }
      },
      return_url: expect.stringContaining('/checkout/payment-return')
    });
  });

  it('refuses SEPA debit when the account holder or email is missing', async () => {
    const confirmCardPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    const confirmSepaDebitPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    installStripe(confirmCardPayment, confirmSepaDebitPayment);

    const service = new StripeService();
    const context = await service.mount(document.createElement('div'), 'SEPA_DEBIT');
    const result = await service.confirm(context!, 'pi_test_secret', { name: 'Atelier Lumiere' });

    expect(result.succeeded).toBe(false);
    expect(result.error).toContain('email');
    expect(confirmCardPayment).not.toHaveBeenCalled();
    expect(confirmSepaDebitPayment).not.toHaveBeenCalled();
  });

  it('maps a Stripe Radar/risk block to a friendly declined message', async () => {
    const confirmCardPayment = vi.fn(async (_secret: string, _data: ConfirmData) => ({
      error: { message: 'Stripe blocked this payment as too risky.', code: 'card_declined', decline_code: 'fraudulent' }
    }));
    const confirmSepaDebitPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    installStripe(confirmCardPayment, confirmSepaDebitPayment);

    const service = new StripeService();
    const context = await service.mount(document.createElement('div'), 'CREDIT_CARD');
    const result = await service.confirm(context!, 'pi_test_secret', {});

    expect(result.succeeded).toBe(false);
    expect(result.error).toContain('Paiement refusé');
    expect(result.error).not.toContain('too risky');
  });

  it('omits billing details for cards when no customer details are available', async () => {
    const confirmCardPayment = vi.fn(async (_secret: string, _data: ConfirmData) => ({
      paymentIntent: { id: 'pi_2', status: 'processing' }
    }));
    const confirmSepaDebitPayment = vi.fn(async (_secret: string, _data: ConfirmData) => succeeded);
    installStripe(confirmCardPayment, confirmSepaDebitPayment);

    const service = new StripeService();
    const context = await service.mount(document.createElement('div'), 'CREDIT_CARD');
    const result = await service.confirm(context!, 'pi_test_secret', {});

    expect(result.succeeded).toBe(false);
    expect(result.pending).toBe(true);
    expect(result.status).toBe('processing');
    expect(result.error).toBeUndefined();
    expect(confirmCardPayment.mock.calls[0][1].payment_method.billing_details).toBeUndefined();
  });
});

import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CheckoutPaymentMethod } from './payment.service';

/** Minimal Stripe.js surface used by the payment flow (no npm dependency). */
interface StripeElement {
  mount(target: HTMLElement): void;
  destroy(): void;
}

interface StripeElements {
  create(
    type: 'card' | 'iban',
    options?: Record<string, unknown>
  ): StripeElement;
}

interface StripeConfirmResult {
  paymentIntent?: { id?: string; status?: string };
  error?: { message?: string };
}

interface StripeApi {
  elements(options?: Record<string, unknown>): StripeElements;
  confirmPayment(options: {
    elements: StripeElements;
    clientSecret: string;
    redirect: 'if_required';
    confirmParams: {
      return_url: string;
      payment_method?: { billing_details?: { name?: string; email?: string } };
    };
  }): Promise<StripeConfirmResult>;
}

type StripeWindow = Window & { Stripe?: (publishableKey: string) => StripeApi };

export interface StripePaymentContext {
  readonly elements: StripeElements;
  readonly element: StripeElement;
  readonly method: 'CREDIT_CARD' | 'SEPA_DEBIT';
  destroy(): void;
}

export interface StripeBillingDetails {
  name?: string;
  email?: string;
}

export interface StripeConfirmationResult {
  succeeded: boolean;
  status?: string;
  error?: string;
}

/**
 * Lazy Stripe.js loader and Elements wrapper.
 *
 * The backend only exposes payment-intent creation plus a webhook; browser-side
 * confirmation goes directly to Stripe with the client secret. No publishable
 * key or secret is hard-coded here — it comes from `environment`.
 */
@Injectable({ providedIn: 'root' })
export class StripeService {
  private readonly publishableKey = environment.stripePublishableKey?.trim() ?? '';
  private scriptPromise?: Promise<void>;
  private stripeApi?: StripeApi;

  isConfigured(): boolean {
    return /^pk_(test|live)_/.test(this.publishableKey);
  }

  async mount(
    container: HTMLElement,
    method: CheckoutPaymentMethod
  ): Promise<StripePaymentContext | null> {
    if (method !== 'CREDIT_CARD' && method !== 'SEPA_DEBIT') return null;
    const stripe = await this.load();
    if (!stripe) return null;

    const elements = stripe.elements();
    const element =
      method === 'SEPA_DEBIT'
        ? elements.create('iban', { supportedCountries: ['SEPA'] })
        : elements.create('card', {
            style: {
              base: {
                fontSize: '14px',
                color: '#1c1917',
                '::placeholder': { color: '#a8a29e' }
              }
            }
          });
    element.mount(container);
    return {
      elements,
      element,
      method,
      destroy: () => {
        try {
          element.destroy();
        } catch {
          // Stripe may already have torn the element down during navigation.
        }
      }
    };
  }

  async confirm(
    context: StripePaymentContext,
    clientSecret: string,
    billing: StripeBillingDetails,
    orderId?: string
  ): Promise<StripeConfirmationResult> {
    const stripe = await this.load();
    if (!stripe) return { succeeded: false, error: 'Stripe n’est pas configuré.' };

    try {
      const result = await stripe.confirmPayment({
        elements: context.elements,
        clientSecret,
        redirect: 'if_required',
        confirmParams: {
          return_url: this.returnUrl(orderId),
          payment_method: { billing_details: billing }
        }
      });
      if (result.error) {
        return { succeeded: false, error: result.error.message || 'Paiement refusé.' };
      }
      const status = result.paymentIntent?.status;
      return {
        succeeded: status === 'succeeded',
        status,
        error:
          status && status !== 'succeeded'
            ? `Paiement en cours (${status}). Le statut sera confirmé par le webhook.`
            : undefined
      };
    } catch (error) {
      return {
        succeeded: false,
        error: error instanceof Error ? error.message : 'Confirmation Stripe impossible.'
      };
    }
  }

  private returnUrl(orderId?: string): string {
    if (typeof window === 'undefined') return '/checkout/payment-return';
    const url = new URL('/checkout/payment-return', window.location.origin);
    if (orderId) url.searchParams.set('orderId', orderId);
    return url.toString();
  }

  private async load(): Promise<StripeApi | null> {
    if (!this.isConfigured() || typeof window === 'undefined') return null;
    if (this.stripeApi) return this.stripeApi;

    const stripeWindow = window as StripeWindow;
    const createInstance = (): StripeApi | null => {
      const ctor = (window as StripeWindow).Stripe;
      return typeof ctor === 'function' ? ctor(this.publishableKey) : null;
    };

    if (typeof stripeWindow.Stripe === 'function') {
      this.stripeApi = createInstance() ?? undefined;
      return this.stripeApi ?? null;
    }

    if (!this.scriptPromise) {
      this.scriptPromise = new Promise<void>((resolve, reject) => {
        let script = document.getElementById('holeye-stripe-js') as HTMLScriptElement | null;
        if (!script) {
          script = document.createElement('script');
          script.id = 'holeye-stripe-js';
          script.src = 'https://js.stripe.com/v3/';
          script.async = true;
          document.head.appendChild(script);
        }
        script.addEventListener('load', () => resolve(), { once: true });
        script.addEventListener(
          'error',
          () => reject(new Error('Chargement de Stripe.js impossible.')),
          { once: true }
        );
      }).catch((error: unknown) => {
        this.scriptPromise = undefined;
        throw error;
      });
    }

    try {
      await this.scriptPromise;
    } catch {
      return null;
    }
    this.stripeApi = createInstance() ?? undefined;
    return this.stripeApi ?? null;
  }
}

import { tr } from '../i18n/translation.service';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CheckoutPaymentMethod } from './payment.service';

/** Minimal Stripe.js surface used by the payment flow (no npm dependency). */
interface StripeElement {
  mount(target: HTMLElement): void;
  destroy(): void;
  on?(event: 'change', handler: (e: { error?: { message?: string }; complete?: boolean }) => void): void;
}

interface StripeElements {
  create(
    type: "card" | "iban",
    options?: Record<string, unknown>
  ): StripeElement;
}

interface StripeConfirmResult {
  paymentIntent?: { id?: string; status?: string };
  error?: { message?: string };
}

/**
 * Legacy "card"/"iban" Elements are confirmed with the method-specific APIs.
 * `confirmPayment({ elements })` only works with a Payment Element, which would
 * also ignore the payment method selected in checkout (the backend intent
 * enables both "card" and "sepa_debit").
 */
interface StripeApi {
  elements(options?: Record<string, unknown>): StripeElements;
  confirmCardPayment(
    clientSecret: string,
    data: {
      payment_method: {
        card: StripeElement;
        billing_details?: { name?: string; email?: string };
      };
      return_url: string;
    }
  ): Promise<StripeConfirmResult>;
  confirmSepaDebitPayment(
    clientSecret: string,
    data: {
      payment_method: {
        sepa_debit: StripeElement;
        billing_details: { name: string; email: string };
      };
      return_url: string;
    }
  ): Promise<StripeConfirmResult>;
}

type StripeWindow = Window & { Stripe?: (publishableKey: string) => StripeApi };

export interface StripeFieldState {
  /** Validation message shown by Stripe for the current input, or null. */
  readonly error: string | null;
  /** True once every required field is filled in and valid. */
  readonly complete: boolean;
}

export interface StripePaymentContext {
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
 * key or secret is hard-coded here — it comes from "environment".
 */
@Injectable({ providedIn: "root" })
export class StripeService {
  private readonly publishableKey = environment.stripePublishableKey?.trim() ?? '';
  private scriptPromise?: Promise<void>;
  private stripeApi?: StripeApi;

  isConfigured(): boolean {
    return /^pk_(test|live)_/.test(this.publishableKey);
  }

  async mount(
    container: HTMLElement,
    method: CheckoutPaymentMethod,
    onChange?: (state: StripeFieldState) => void
  ): Promise<StripePaymentContext | null> {
    if (method !== 'CREDIT_CARD' && method !== 'SEPA_DEBIT') return null;
    const stripe = await this.load();
    if (!stripe) return null;

    const elements = stripe.elements({
      locale: 'auto',
      fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap' }]
    });
    const style = {
      base: {
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        fontSize: '16px',
        fontSmoothing: 'antialiased',
        color: '#1c1917',
        iconColor: '#78716c',
        '::placeholder': { color: '#a8a29e' }
      },
      invalid: { color: '#b91c1c', iconColor: '#b91c1c' }
    };
    const element =
      method === 'SEPA_DEBIT'
        ? elements.create("iban", { supportedCountries: ['SEPA'], style })
        : elements.create("card", { style, hidePostalCode: true });
    element.mount(container);
    element.on?.('change', (e) => onChange?.({ error: e.error?.message ?? null, complete: Boolean(e.complete) }));
    return {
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
    if (!stripe) return { succeeded: false, error: tr("Stripe n’est pas configuré.") };

    const details = {
      ...(billing.name?.trim() ? { name: billing.name.trim() } : {}),
      ...(billing.email?.trim() ? { email: billing.email.trim() } : {})
    };
    const returnUrl = this.returnUrl(orderId);

    try {
      let result: StripeConfirmResult;
      if (context.method === 'SEPA_DEBIT') {
        // Stripe requires the account holder name and email for SEPA Direct Debit.
        if (!details.name || !details.email) {
          return { succeeded: false, error: tr("Le nom et l’email sont requis pour le prélèvement SEPA.") };
        }
        result = await stripe.confirmSepaDebitPayment(clientSecret, {
          payment_method: {
            sepa_debit: context.element,
            billing_details: { name: details.name, email: details.email }
          },
          return_url: returnUrl
        });
      } else {
        result = await stripe.confirmCardPayment(clientSecret, {
          payment_method: {
            card: context.element,
            ...(Object.keys(details).length ? { billing_details: details } : {})
          },
          return_url: returnUrl
        });
      }
      if (result.error) {
        return { succeeded: false, error: result.error.message || tr("Paiement refusé.") };
      }
      const status = result.paymentIntent?.status;
      return {
        succeeded: status === "succeeded",
        status,
        error:
          status && status !== "succeeded"
            ? `${tr("Paiement en cours (")}${status}${tr("). Le statut sera confirmé par le webhook.")}`
            : undefined
      };
    } catch (error) {
      return {
        succeeded: false,
        error: error instanceof Error ? error.message : tr("Confirmation Stripe impossible.")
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
        let script = document.getElementById("holeye-stripe-js") as HTMLScriptElement | null;
        if (!script) {
          script = document.createElement('script');
          script.id = "holeye-stripe-js";
          script.src = 'https://js.stripe.com/v3/';
          script.async = true;
          document.head.appendChild(script);
        }
        script.addEventListener("load", () => resolve(), { once: true });
        script.addEventListener(
          "error",
          () => reject(new Error(tr("Chargement de Stripe.js impossible."))),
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

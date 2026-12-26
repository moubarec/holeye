import { tr } from '../i18n/translation.service';
import { LocaleService } from './locale.service';
import { inject, Injectable, signal } from '@angular/core';
import { Subscription, finalize, interval, switchMap, take, takeWhile } from "rxjs";

const MAX_POLL_ATTEMPTS = 150;
import { Api } from '../../api/api';
import { OrderDto } from '../../api/models';
import { orderControllerGetOrder as getOrder } from '../../api/fn/orders/order-controller-get-order';
import { apiErrorMessage } from '../utils/api-error';
import { CheckoutPaymentMethod, PaymentService } from './payment.service';
import {
  StripeBillingDetails,
  StripePaymentContext,
  StripeService
} from './stripe.service';

/** Provider/backend terminal states. PENDING means the customer still has to confirm. */
const SETTLED_PAYMENT_STATUSES = new Set([
  'SUCCEEDED',
  'PAID',
  'FAILED',
  'CANCELLED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
  'DISPUTED',
  'CHARGEBACK_LOST',
  'CHARGEBACK_WON'
]);
const SUCCESSFUL_PAYMENT_STATUSES = new Set(['SUCCEEDED', 'PAID']);

export function isSettledPaymentStatus(status?: string | null): boolean {
  return SETTLED_PAYMENT_STATUSES.has((status ?? '').toUpperCase());
}

export function isSuccessfulPaymentStatus(status?: string | null): boolean {
  return SUCCESSFUL_PAYMENT_STATUSES.has((status ?? '').toUpperCase());
}

/**
 * Client-side orchestration for the online payment part of checkout.
 *
 * The backend owns provider confirmation and webhooks; this service owns the
 * browser-side state machine: intent creation, polling and return-url
 * reconciliation. No endpoint URL is hard-coded in components.
 */
@Injectable({ providedIn: "root" })
export class PaymentFlowService {
  private readonly api = inject(Api);
  private readonly payments = inject(PaymentService);
  private readonly stripe = inject(StripeService);
  private readonly locale = inject(LocaleService);
  private pollSubscription?: Subscription;
  private stripeContext?: StripePaymentContext;
  private billing: StripeBillingDetails = {};
  private stripeMounting = false;

  readonly orderId = signal<string | null>(null);
  readonly status = signal<string | null>(null);
  readonly clientSecret = signal<string | null>(null);
  readonly busy = signal(false);
  readonly polling = signal(false);
  readonly error = signal<string | null>(null);
  readonly returnReconciled = signal(false);
  readonly method = signal<CheckoutPaymentMethod | null>(null);
  readonly stripeConfigured = signal(this.stripe.isConfigured());
  readonly stripeMounted = signal(false);
  readonly stripeConfirming = signal(false);
  /** Payment was accepted by Stripe and awaits asynchronous settlement (SEPA, pending webhook). */
  readonly awaitingConfirmation = signal(false);
  /** Live validation message from the Stripe field (invalid number, expired card...). */
  readonly stripeFieldError = signal<string | null>(null);
  /** True once the Stripe field reports a complete and valid input. */
  readonly stripeComplete = signal(false);

  start(
    orderId: string | undefined,
    method?: CheckoutPaymentMethod,
    billing?: StripeBillingDetails
  ): void {
    if (!orderId) return;
    if (method && !this.payments.isMethodAvailable(method)) {
      this.error.set(`${tr("Le mode de paiement")} ${method} ${tr("n'est pas disponible.")}`);
      return;
    }

    this.stopPolling();
    this.destroyStripeElement();
    this.orderId.set(orderId);
    this.method.set(method ?? null);
    this.billing = billing ?? {};
    this.returnReconciled.set(false);
    this.error.set(null);
    this.awaitingConfirmation.set(false);
    this.status.set('PENDING');
    this.clientSecret.set(null);
    this.busy.set(true);
    this.createIntent(orderId);
  }

  /** A retry is a new logical attempt: force a fresh idempotency key. */
  retry(
    orderId: string | undefined,
    method?: CheckoutPaymentMethod,
    billing?: StripeBillingDetails
  ): void {
    if (!orderId) return;
    const effectiveBilling = billing ?? this.billing;
    this.payments.clearIntentKey(orderId);
    this.start(orderId, method ?? this.method() ?? undefined, effectiveBilling);
  }

  /** Reconcile a provider redirect (`/checkout/payment-return?orderId=…`). */
  reconcileReturn(
    orderId: string | null,
    method?: CheckoutPaymentMethod,
    billing?: StripeBillingDetails
  ): void {
    if (!orderId) {
      this.error.set(tr("Commande introuvable après le retour du fournisseur de paiement."));
      return;
    }

    this.stopPolling();
    this.destroyStripeElement();
    this.returnReconciled.set(true);
    this.orderId.set(orderId);
    this.method.set(method ?? null);
    this.billing = billing ?? {};
    this.busy.set(true);
    this.error.set(null);
    this.awaitingConfirmation.set(false);
    this.status.set('PENDING');

    this.fetchOrder(orderId).subscribe({
      next: (order) => {
        this.busy.set(false);
        this.applyOrder(order);
        if (isSettledPaymentStatus(this.status())) return;

        const effectiveMethod = method ?? order.paymentMethod ?? undefined;
        this.method.set(effectiveMethod ?? null);
        if (effectiveMethod && effectiveMethod !== 'MANUAL' && this.isMethodAvailable(effectiveMethod)) {
          // Reuse the stored idempotency key: the intent created before redirect is
          // returned again so the customer can finish confirmation on this device.
          this.createIntent(order.id ?? orderId);
          return;
        }
        this.pollUntilSettled(order.id ?? orderId, order.currency ?? undefined);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.status.set('UNKNOWN');
        this.error.set(apiErrorMessage(error, tr("Retour de paiement impossible à vérifier.")));
      }
    });
  }

  /** Mounts Stripe Elements once the backend returns a client secret. */
  async mountStripeElement(container: HTMLElement | null): Promise<void> {
    const secret = this.clientSecret();
    const method = this.method();
    if (!container || !secret || !method || method === 'MANUAL' || !this.stripe.isConfigured()) {
      return;
    }
    if (this.stripeContext || this.stripeMounting) return;

    this.stripeMounting = true;
    try {
      this.stripeContext = (await this.stripe.mount(container, method, (state) => {
        this.stripeFieldError.set(state.error);
        this.stripeComplete.set(state.complete);
      })) ?? undefined;
      this.stripeMounted.set(Boolean(this.stripeContext));
      if (!this.stripeContext) {
        this.error.set(tr("Le formulaire Stripe est indisponible pour ce moyen de paiement."));
      }
    } catch (error) {
      this.error.set(apiErrorMessage(error, tr("Impossible de charger le formulaire Stripe.")));
    } finally {
      this.stripeMounting = false;
    }
  }

  /** Confirms the PaymentIntent directly with Stripe; settlement still arrives via webhook. */
  async confirmStripePayment(): Promise<void> {
    const context = this.stripeContext;
    const secret = this.clientSecret();
    if (!context || !secret) {
      this.error.set(tr("Le formulaire de paiement n’est pas prêt."));
      return;
    }

    if (this.stripeConfirming()) return; // anti double-soumission du paiement
    this.stripeConfirming.set(true);
    this.error.set(null);
    const result = await this.stripe.confirm(context, secret, this.billing, this.orderId() ?? undefined);
    this.stripeConfirming.set(false);

    if (result.error) {
      // Failed attempt: clear the Stripe tunnel/session so the next retry starts clean.
      this.error.set(result.error);
      this.status.set('FAILED');
      this.awaitingConfirmation.set(false);
      this.stopPolling();
      this.clientSecret.set(null);
      this.destroyStripeElement();
    } else if (result.succeeded) {
      this.error.set(null);
      this.awaitingConfirmation.set(false);
    } else {
      // Accepted by Stripe but settled asynchronously (for example SEPA Direct Debit):
      // this is a normal processing state, not an error message.
      this.error.set(null);
      this.awaitingConfirmation.set(true);
    }
    if (result.status) this.status.set(result.status.toUpperCase());
    if (result.succeeded) {
      // Refresh immediately; if the webhook is late, polling keeps reconciling.
      const orderId = this.orderId();
      if (orderId) {
        this.fetchOrder(orderId).subscribe({ next: (order) => this.applyOrder(order) });
      }
    }
  }

  isMethodAvailable(method: CheckoutPaymentMethod): boolean {
    return this.payments.isMethodAvailable(method);
  }

  stop(): void {
    this.stopPolling();
    this.destroyStripeElement();
  }

  private destroyStripeElement(): void {
    this.stripeContext?.destroy();
    this.stripeContext = undefined;
    this.stripeMounted.set(false);
    this.stripeFieldError.set(null);
    this.stripeComplete.set(false);
  }

  private applyOrder(order: OrderDto): void {
    const status = (order.paymentStatus ?? order.status ?? 'UNKNOWN').toUpperCase();
    // A successful provider confirmation must not be regressed by a stale order
    // row read before the webhook lands.
    if (isSuccessfulPaymentStatus(this.status()) && !isSuccessfulPaymentStatus(status)) return;
    this.status.set(status);
    this.orderId.set(order.id ?? this.orderId());
    if (isSettledPaymentStatus(status)) {
      this.awaitingConfirmation.set(false);
      if (isSuccessfulPaymentStatus(status)) {
        this.error.set(null);
      } else if (!this.error() && ['FAILED', 'CANCELLED'].includes(status)) {
        this.error.set(tr("Le paiement a échoué. Vous pouvez réessayer avec un autre moyen de paiement."));
      }
      this.stopPolling();
      this.clientSecret.set(null);
      this.destroyStripeElement();
    }
  }

  private readStatus(order: OrderDto): string {
    return (order.paymentStatus ?? order.status ?? 'UNKNOWN').toUpperCase();
  }

  private createIntent(orderId: string): void {
    this.busy.set(true);
    this.payments.createIntent(orderId).subscribe({
      next: (intent) => {
        this.busy.set(false);
        this.clientSecret.set(intent.clientSecret ?? null);
        this.pollUntilSettled(orderId);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.status.set('FAILED');
        this.error.set(apiErrorMessage(error, tr("Impossible de créer l'intent de paiement.")));
      }
    });
  }

  private pollUntilSettled(orderId: string, currency?: string): void {
    this.stopPolling();
    this.polling.set(true);
    this.pollSubscription = interval(4000)
      .pipe(
        take(MAX_POLL_ATTEMPTS), // borne le polling (~10 min) pour éviter une boucle infinie
        switchMap(() => this.fetchOrder(orderId, currency)),
        takeWhile((order) => !isSettledPaymentStatus(this.readStatus(order)), true),
        finalize(() => this.polling.set(false))
      )
      .subscribe({
        next: (order) => this.applyOrder(order),
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, tr("Statut du paiement indisponible.")));
        }
      });
  }

  private fetchOrder(orderId: string, currency?: string) {
    return this.api.invoke(getOrder, { id: orderId, currency: currency ?? (this.locale.currency() || 'EUR') });
  }

  private stopPolling(): void {
    this.pollSubscription?.unsubscribe();
    this.pollSubscription = undefined;
    this.polling.set(false);
  }
}

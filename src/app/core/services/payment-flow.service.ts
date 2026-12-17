import { inject, Injectable, signal } from '@angular/core';
import { Subscription, finalize, interval, switchMap, takeWhile } from 'rxjs';
import { Api } from '../../api/api';
import { OrderDto } from '../../api/models';
import { orderControllerGetOrder as getOrder } from '../../api/fn/orders/order-controller-get-order';
import { apiErrorMessage } from '../utils/api-error';
import { CheckoutPaymentMethod, PaymentService } from './payment.service';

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
@Injectable({ providedIn: 'root' })
export class PaymentFlowService {
  private readonly api = inject(Api);
  private readonly payments = inject(PaymentService);
  private pollSubscription?: Subscription;

  readonly orderId = signal<string | null>(null);
  readonly status = signal<string | null>(null);
  readonly clientSecret = signal<string | null>(null);
  readonly busy = signal(false);
  readonly polling = signal(false);
  readonly error = signal<string | null>(null);
  readonly returnReconciled = signal(false);

  start(orderId: string | undefined, method?: CheckoutPaymentMethod): void {
    if (!orderId) return;
    if (method && !this.payments.isMethodAvailable(method)) {
      this.error.set(`Le mode de paiement ${method} n'est pas disponible.`);
      return;
    }

    this.stopPolling();
    this.orderId.set(orderId);
    this.returnReconciled.set(false);
    this.error.set(null);
    this.status.set('PENDING');
    this.clientSecret.set(null);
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
        this.error.set(apiErrorMessage(error, "Impossible de créer l'intent de paiement."));
      }
    });
  }

  /** A retry is a new logical attempt: force a fresh idempotency key. */
  retry(orderId: string | undefined, method?: CheckoutPaymentMethod): void {
    if (!orderId) return;
    this.payments.clearIntentKey(orderId);
    this.start(orderId, method);
  }

  /** Reconcile a provider redirect (`/checkout/payment-return?orderId=…`). */
  reconcileReturn(orderId: string | null): void {
    if (!orderId) {
      this.error.set('Commande introuvable après le retour du fournisseur de paiement.');
      return;
    }

    this.stopPolling();
    this.returnReconciled.set(true);
    this.orderId.set(orderId);
    this.busy.set(true);
    this.error.set(null);
    this.status.set('PENDING');

    this.fetchOrder(orderId).subscribe({
      next: (order) => {
        this.busy.set(false);
        this.applyOrder(order);
        if (!isSettledPaymentStatus(this.status())) {
          this.pollUntilSettled(order.id ?? orderId, order.currency ?? undefined);
        }
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.status.set('UNKNOWN');
        this.error.set(apiErrorMessage(error, 'Retour de paiement impossible à vérifier.'));
      }
    });
  }

  isMethodAvailable(method: CheckoutPaymentMethod): boolean {
    return this.payments.isMethodAvailable(method);
  }

  stop(): void {
    this.stopPolling();
  }

  private applyOrder(order: OrderDto): void {
    const status = (order.paymentStatus ?? order.status ?? 'UNKNOWN').toUpperCase();
    this.status.set(status);
    this.orderId.set(order.id ?? this.orderId());
    if (isSettledPaymentStatus(status)) {
      this.stopPolling();
      this.clientSecret.set(null);
    }
  }

  private readStatus(order: OrderDto): string {
    return (order.paymentStatus ?? order.status ?? 'UNKNOWN').toUpperCase();
  }

  private pollUntilSettled(orderId: string, currency?: string): void {
    this.stopPolling();
    this.polling.set(true);
    this.pollSubscription = interval(4000)
      .pipe(
        switchMap(() => this.fetchOrder(orderId, currency)),
        takeWhile((order) => !isSettledPaymentStatus(this.readStatus(order)), true),
        finalize(() => this.polling.set(false))
      )
      .subscribe({
        next: (order) => this.applyOrder(order),
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Statut du paiement indisponible.'));
        }
      });
  }

  private fetchOrder(orderId: string, currency?: string) {
    return this.api.invoke(getOrder, { id: orderId, currency: currency ?? 'EUR' });
  }

  private stopPolling(): void {
    this.pollSubscription?.unsubscribe();
    this.pollSubscription = undefined;
    this.polling.set(false);
  }
}

import { inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
import { CheckoutPricingPreviewDto,
  CheckoutRequest,
  CheckoutSessionView,
  OrderDto,
  PickupRelayDto,
  UpdatePaymentRequest,
  UpdateShippingRequest
} from '../../api/models';
import { previewPricing } from '../../api/fn/cart/preview-pricing';
import { confirm } from '../../api/fn/checkout-session/confirm';
import { createSession } from '../../api/fn/checkout-session/create-session';
import { getSession } from '../../api/fn/checkout-session/get-session';
import { review } from '../../api/fn/checkout-session/review';
import { updatePayment } from '../../api/fn/checkout-session/update-payment';
import { updateShipping } from '../../api/fn/checkout-session/update-shipping';
import { getRelays } from '../../api/fn/shipping/get-relays';
import { apiErrorMessage } from '../utils/api-error';

export type CheckoutStep = 1 | 2 | 3 | 4;

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly api = inject(Api);

  readonly session = signal<CheckoutSessionView | null>(null);
  readonly preview = signal<CheckoutPricingPreviewDto | null>(null);
  readonly confirmedOrder = signal<OrderDto | null>(null);
  readonly step = signal<CheckoutStep>(1);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly steps = [
    { index: 1 as CheckoutStep, label: 'Livraison', hint: 'Adresses & transporteur' },
    { index: 2 as CheckoutStep, label: 'Paiement', hint: 'Conditions B2B' },
    { index: 3 as CheckoutStep, label: 'Revue', hint: 'Contrôle HT / TVA' },
    { index: 4 as CheckoutStep, label: 'Confirmation', hint: 'Commande créée' }
  ];

  reset(): void {
    this.session.set(null);
    this.preview.set(null);
    this.confirmedOrder.set(null);
    this.step.set(1);
    this.error.set(null);
  }

  goTo(step: CheckoutStep): void {
    this.step.set(step);
  }

  start(request: CheckoutRequest & { email: string }): Observable<CheckoutSessionView> {
    this.busy.set(true);
    this.error.set(null);
    return this.api
      .invoke(createSession, {
        body: {
          email: request.email,
          currency: request.currency ?? 'EUR',
          shippingAddress: request.shippingAddress,
          billingAddress: request.billingAddress,
          shippingCarrier: request.shippingCarrier,
          shippingMethod: request.shippingMethod,
          shippingServiceCode: request.shippingServiceCode,
          deliveryMode: request.deliveryMode,
          pickupRelayId: request.pickupRelayId,
          pickupRelayCode: request.pickupRelayCode,
          customerPoNumber: request.customerPoNumber,
          paymentMethod: request.paymentMethod,
          manualPaymentMethod: request.manualPaymentMethod,
          couponCode: request.couponCode,
          notes: request.notes
        }
      })
      .pipe(
        tap((session) => {
          this.session.set(session);
          this.step.set(2);
        }),
        finalize(() => this.busy.set(false))
      );
  }

  saveShipping(sessionId: string, request: UpdateShippingRequest): Observable<CheckoutSessionView> {
    this.busy.set(true);
    return this.api.invoke(updateShipping, { sessionId, body: request }).pipe(
      tap((session) => {
        this.session.set(session);
        this.step.set(2);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  savePayment(sessionId: string, request: UpdatePaymentRequest): Observable<CheckoutSessionView> {
    this.busy.set(true);
    return this.api.invoke(updatePayment, { sessionId, body: request }).pipe(
      tap((session) => {
        this.session.set(session);
        this.step.set(3);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  loadReview(sessionId: string): void {
    this.api.invoke(review, { sessionId }).subscribe({
      next: (session) => this.session.set(session),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Impossible de charger la revue.'))
    });
  }

  findRelays(params: { countryCode?: string; postalCode?: string }): Observable<PickupRelayDto[]> {
    return this.api.invoke(getRelays, params);
  }

  fetchPreview(request: CheckoutRequest): void {
    this.api.invoke(previewPricing, { body: request }).subscribe({
      next: (preview) => this.preview.set(preview),
      error: () => this.preview.set(null)
    });
  }

  confirm(sessionId: string): Observable<OrderDto> {
    this.busy.set(true);
    this.error.set(null);
    return this.api.invoke(confirm, { sessionId }).pipe(
      tap((order) => {
        this.confirmedOrder.set(order);
        this.step.set(4);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  loadSession(sessionId: string): void {
    this.api.invoke(getSession, { sessionId }).subscribe({
      next: (session) => this.session.set(session),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Session de paiement introuvable.'))
    });
  }
}

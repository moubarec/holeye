import { tr } from '../i18n/translation.service';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, Subscription, finalize, forkJoin, of, tap, throwError } from "rxjs";
import { catchError, map, switchMap } from "rxjs/operators";
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  CheckoutPricingPreviewDto,
  CheckoutRequest,
  CheckoutSessionView,
  OrderDto,
  PickupRelayDto,
  UpdatePaymentRequest,
  UpdateShippingRequest
} from '../../api/models';
import { cartControllerPreviewPricing as previewPricing } from '../../api/fn/cart/cart-controller-preview-pricing';
import { checkoutSessionControllerConfirm as confirm } from '../../api/fn/checkout-session/checkout-session-controller-confirm';
import { checkoutSessionControllerCreateSession as createSession } from '../../api/fn/checkout-session/checkout-session-controller-create-session';
import { checkoutSessionControllerGetSession as getSession } from '../../api/fn/checkout-session/checkout-session-controller-get-session';
import { checkoutSessionControllerReview as review } from '../../api/fn/checkout-session/checkout-session-controller-review';
import { checkoutSessionControllerUpdatePayment as updatePayment } from '../../api/fn/checkout-session/checkout-session-controller-update-payment';
import { checkoutSessionControllerUpdateShipping as updateShipping } from '../../api/fn/checkout-session/checkout-session-controller-update-shipping';
import { shippingControllerGetRelays as getRelays } from '../../api/fn/shipping/shipping-controller-get-relays';
import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor } from '../utils/format';
import { ShippingOption } from '../models/ui.models';

export type CheckoutStep = 1 | 2 | 3 | 4;

const ACTIVE_CHECKOUT_SESSION_KEY = "holeye.checkout.sessionId.v1";

@Injectable({ providedIn: "root" })
export class CheckoutService {
  private readonly api = inject(Api);

  readonly session = signal<CheckoutSessionView | null>(null);
  readonly preview = signal<CheckoutPricingPreviewDto | null>(null);
  readonly confirmedOrder = signal<OrderDto | null>(null);
  readonly step = signal<CheckoutStep>(1);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly shippingOffers = signal<ShippingOption[]>([]);
  readonly shippingOffersLoading = signal(false);
  readonly shippingOffersError = signal<string | null>(null);

  readonly steps = computed(() => [
    { index: 1 as CheckoutStep, label: tr("checkout.step1.label"), hint: tr("checkout.step1.hint") },
    { index: 2 as CheckoutStep, label: tr("checkout.step2.label"), hint: tr("checkout.step2.hint") },
    { index: 3 as CheckoutStep, label: tr("checkout.step3.label"), hint: tr("checkout.step3.hint") },
    { index: 4 as CheckoutStep, label: tr("checkout.step4.label"), hint: tr("checkout.step4.hint") }
  ]);

  private offersSubscription?: Subscription;
  private lastOffersKey?: string;

  reset(clearPersisted = true): void {
    this.offersSubscription?.unsubscribe();
    this.lastOffersKey = undefined;
    this.session.set(null);
    this.preview.set(null);
    this.confirmedOrder.set(null);
    this.shippingOffers.set([]);
    this.shippingOffersError.set(null);
    this.shippingOffersLoading.set(false);
    this.step.set(1);
    this.error.set(null);
    if (clearPersisted) this.clearPersistedSessionId();
  }

  getPersistedSessionId(): string | null {
    try {
      return sessionStorage.getItem(ACTIVE_CHECKOUT_SESSION_KEY);
    } catch {
      return null;
    }
  }

  persistSessionId(sessionId: string): void {
    try {
      sessionStorage.setItem(ACTIVE_CHECKOUT_SESSION_KEY, sessionId);
    } catch {
      // ignore storage errors
    }
  }

  clearPersistedSessionId(): void {
    try {
      sessionStorage.removeItem(ACTIVE_CHECKOUT_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }

  isExpiredSessionError(error: unknown): boolean {
    const status = (error as { status?: number })?.status;
    return status === 404 || status === 410;
  }

  goTo(step: CheckoutStep): void {
    this.step.set(step);
  }

  start(request: CheckoutRequest & { email: string }): Observable<CheckoutSessionView> {
    this.busy.set(true);
    this.error.set(null);
    const shipping: UpdateShippingRequest = {
      shippingAddress: request.shippingAddress,
      billingAddress: request.billingAddress,
      shippingCarrier: request.shippingCarrier,
      shippingMethod: request.shippingMethod,
      shippingServiceCode: request.shippingServiceCode,
      deliveryMode: request.deliveryMode,
      pickupRelayId: request.pickupRelayId,
      pickupRelayCode: request.pickupRelayCode
    };
    const existingId = this.session()?.id ?? this.getPersistedSessionId();
    const session$ = existingId
      ? this.api.invoke(updateShipping, { sessionId: existingId, body: shipping }).pipe(
          catchError((error: unknown) => {
            if (!this.isExpiredSessionError(error)) return throwError(() => error);
            this.clearPersistedSessionId();
            this.session.set(null);
            return this.api.invoke(createSession, { body: { email: request.email, currency: request.currency ?? 'EUR' } }).pipe(
              switchMap((created) => this.api.invoke(updateShipping, { sessionId: created.id!, body: shipping }))
            );
          })
        )
      : this.api.invoke(createSession, { body: { email: request.email, currency: request.currency ?? 'EUR' } }).pipe(
          switchMap((created) => this.api.invoke(updateShipping, { sessionId: created.id!, body: shipping }))
        );

    return session$.pipe(
      tap((session) => {
        this.applySession(session, 2);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  saveShipping(sessionId: string, request: UpdateShippingRequest): Observable<CheckoutSessionView> {
    this.busy.set(true);
    return this.api.invoke(updateShipping, { sessionId, body: request }).pipe(
      tap((session) => {
        this.applySession(session, 2);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  savePayment(sessionId: string, request: UpdatePaymentRequest): Observable<CheckoutSessionView> {
    this.busy.set(true);
    return this.api.invoke(updatePayment, { sessionId, body: request }).pipe(
      tap((session) => {
        this.applySession(session, 3);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  loadReview(sessionId: string): void {
    this.api.invoke(review, { sessionId }).subscribe({
      next: (session) => this.applySession(session, this.inferStep(session, 3)),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Impossible de charger la revue.")))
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

  fetchShippingOffers(request: CheckoutRequest): void {
    const baseAddress = request.shippingAddress;
    if (!baseAddress?.countryCode || !baseAddress.postalCode) {
      this.shippingOffers.set([]);
      this.shippingOffersError.set(null);
      return;
    }

    this.shippingOffersLoading.set(true);
    this.shippingOffersError.set(null);

    const requests: CheckoutRequest[] = [
      {
        ...request,
        shippingCarrier: 'SERVER',
        shippingMethod: "standard",
        shippingServiceCode: 'STANDARD',
        deliveryMode: 'HOME_DELIVERY',
        pickupRelayId: undefined,
        pickupRelayCode: undefined
      },
      {
        ...request,
        shippingCarrier: 'SERVER',
        shippingMethod: "express",
        shippingServiceCode: 'EXPRESS',
        deliveryMode: 'HOME_DELIVERY',
        pickupRelayId: undefined,
        pickupRelayCode: undefined
      }
    ];

    const relaySelected = request.deliveryMode === 'RELAY_PICKUP'
      && (Boolean(request.pickupRelayId) || Boolean(request.pickupRelayCode?.trim()));
    if (relaySelected) {
      // Price the relay using the exact selected point (id or Boxtal code).
      requests.push({
        ...request,
        shippingCarrier: 'SERVER',
        shippingMethod: "relay",
        shippingServiceCode: 'RELAY',
        deliveryMode: 'RELAY_PICKUP'
      });
    }

    // Évite les requêtes redondantes (effet déclenché à chaque frappe) et les réponses
    // désordonnées : on annule la requête précédente et on ignore les doublons identiques.
    const key = JSON.stringify(requests);
    if (key === this.lastOffersKey && (this.shippingOffersLoading() || this.shippingOffers().length > 0)) {
      return;
    }
    this.lastOffersKey = key;
    this.offersSubscription?.unsubscribe();

    this.offersSubscription = forkJoin({
      relays: this.findRelays({
        countryCode: baseAddress.countryCode,
        postalCode: baseAddress.postalCode
      }).pipe(catchError(() => of([] as PickupRelayDto[]))),
      previews: forkJoin(requests.map((body) => this.api.invoke(previewPricing, { body })))
    }).subscribe({
      next: ({ relays, previews }) => {
        const offers: ShippingOption[] = previews.map((preview, index) => {
          const body = requests[index];
          const relay = body.deliveryMode === 'RELAY_PICKUP';
          return {
            carrier: 'SERVEUR',
            method: relay ? 'relay' : body.shippingMethod === "express" ? 'express' : 'standard',
            serviceCode: body.shippingServiceCode ?? 'STANDARD',
            label: relay ? tr("Point relais") : body.shippingMethod === "express" ? tr("Livraison express") : tr("Livraison standard"),
            description: relay
              ? tr("Retrait en point relais. Tarif calculé selon le colis.")
              : body.shippingMethod === "express"
                ? tr("Livraison prioritaire à l’adresse indiquée. Tarif calculé selon le colis.")
                : tr("Livraison à l’adresse indiquée. Tarif calculé selon le colis."),
            estimated: relay ? tr("Selon le point relais") : body.shippingMethod === "express" ? tr("24 à 48 h") : tr("2 à 5 jours"),
            price: minorToMajor(preview.shippingCostMinor, preview.currency ?? undefined) ?? 0,
            relay
          };
        });
        // Relay pickup is offered to every customer as soon as Boxtal/DB has points
        // for their postal code - no manual sync or opt-in flag required.
        if (relays.length > 0 && !offers.some((offer) => offer.relay)) {
          let minFee: PickupRelayDto | undefined;
          for (const relay of relays) {
            if (relay.pickupFeeMinor == null) continue;
            if (!minFee || relay.pickupFeeMinor < (minFee.pickupFeeMinor ?? Number.MAX_SAFE_INTEGER)) {
              minFee = relay;
            }
          }
          offers.push({
            carrier: 'SERVEUR',
            method: 'relay',
            serviceCode: 'RELAY',
            label: tr("Point relais"),
            description: tr("Retrait en point relais. Tarif calculé selon le colis."),
            estimated: tr("Selon le point relais"),
            price: minFee ? minorToMajor(minFee.pickupFeeMinor, minFee.currency ?? undefined) ?? 0 : 0,
            relay: true
          });
        }
        this.shippingOffers.set(offers);
        this.shippingOffersLoading.set(false);
      },
      error: (error: unknown) => {
        this.lastOffersKey = undefined;
        this.shippingOffers.set([]);
        this.shippingOffersLoading.set(false);
        this.shippingOffersError.set(apiErrorMessage(error, tr("Offres de livraison indisponibles.")));
      }
    });
  }

  confirm(sessionId: string): Observable<OrderDto> {
    this.busy.set(true);
    this.error.set(null);
    return this.api.invoke(confirm, {
      sessionId,
      'Idempotency-Key': this.confirmIdempotencyKey(sessionId)
    }).pipe(
      tap((order) => {
        this.confirmedOrder.set(order);
        this.step.set(4);
        this.clearPersistedSessionId();
      }),
      catchError((error: unknown) => {
        // Un rejet métier (4xx, hors 409/429) est mis en cache par la clé d'idempotence :
        // on la régénère pour permettre une nouvelle tentative après correction.
        const status = (error as { status?: number })?.status ?? 0;
        if (status >= 400 && status < 500 && status !== 409 && status !== 429) {
          try {
            sessionStorage.removeItem(`holeye.checkout.confirm.${sessionId}`);
          } catch {
            // ignore storage errors
          }
        }
        return throwError(() => error);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  loadSession(sessionId: string): Observable<CheckoutSessionView> {
    this.busy.set(true);
    this.error.set(null);
    return this.resumeSession(sessionId).pipe(
      finalize(() => this.busy.set(false))
    );
  }

  /**
   * Restore a checkout from a deep link or refresh. GET session restores the
   * draft while GET review restores the authoritative totals/step.
   */
  resumeSession(sessionId: string): Observable<CheckoutSessionView> {
    return forkJoin([
      this.api.invoke(getSession, { sessionId }),
      this.api.invoke(review, { sessionId })
    ]).pipe(
      tap(([session, reviewed]) => this.applySession(reviewed ?? session, this.inferStep(session, 1))),
      map(([session]) => session),
      catchError((error: unknown) => {
        if (this.isExpiredSessionError(error)) this.clearPersistedSessionId();
        return throwError(() => error);
      })
    );
  }

  private applySession(session: CheckoutSessionView, fallbackStep: CheckoutStep): void {
    this.session.set(session);
    if (session.id) this.persistSessionId(session.id);
    this.step.set(this.inferStep(session, fallbackStep));
  }

  private inferStep(session: CheckoutSessionView | null, fallback: CheckoutStep): CheckoutStep {
    const step = (session?.step ?? '').toUpperCase();
    if (step.includes('CONFIRM')) return 4;
    if (step.includes('REVIEW')) return 3;
    if (step.includes('PAYMENT')) return 2;
    if (step.includes('SHIPPING') || step.includes('ADDRESS')) return 1;
    if (session?.paymentMethod) return 3;
    if (session?.shippingAddress) return 2;
    return fallback;
  }

  private confirmIdempotencyKey(sessionId: string): string {
    const keyName = `${"holeye.checkout.confirm."}${sessionId}`;
    try {
      const existing = sessionStorage.getItem(keyName);
      if (existing) return existing;
      const created = randomUuid();
      sessionStorage.setItem(keyName, created);
      return created;
    } catch {
      return randomUuid();
    }
  }
}

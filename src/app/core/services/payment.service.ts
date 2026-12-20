import { tr } from '../i18n/translation.service';
import { inject, Injectable } from '@angular/core';
import { Observable } from "rxjs";
import { Api } from '../../api/api';
import { PaymentIntentResponse } from '../../api/models';
import { paymentControllerCreateIntent as createIntent } from '../../api/fn/payments/payment-controller-create-intent';

export type OnlinePaymentMethod = 'CREDIT_CARD' | 'SEPA_DEBIT';
export type CheckoutPaymentMethod = OnlinePaymentMethod | 'MANUAL';

const INTENT_KEY_PREFIX = "holeye.payment.intent.v1.";

/**
 * Thin wrapper around the backend payment surface.
 *
 * The backend creates (or reuses) a Stripe PaymentIntent and returns only its
 * client secret. Provider confirmation itself is handled by Stripe.js / the
 * provider redirect configured on the backend; this service owns the
 * idempotency key so a retry of the same logical attempt reuses the intent.
 */
@Injectable({ providedIn: "root" })
export class PaymentService {
  private readonly api = inject(Api);

  /**
   * Backend-supported methods (see "com.ecommerce.back.enumerate.PaymentMethod").
   * Toggle here when provider configuration changes; UI reads this instead of
   * hard-coding availability in the component.
   */
  private readonly availableMethods = new Set<CheckoutPaymentMethod>([
    'CREDIT_CARD',
    'MANUAL',
    'SEPA_DEBIT'
  ]);

  isMethodAvailable(method: CheckoutPaymentMethod): boolean {
    return this.availableMethods.has(method);
  }

  supportedMethods(): CheckoutPaymentMethod[] {
    return [...this.availableMethods];
  }

  createIntent(
    orderId: string,
    options?: { newAttempt?: boolean }
  ): Observable<PaymentIntentResponse> {
    return this.api.invoke(createIntent, {
      orderId,
      'Idempotency-Key': this.intentIdempotencyKey(orderId, options?.newAttempt === true)
    });
  }

  /** Force the next "createIntent" call to use a fresh intent for this order. */
  clearIntentKey(orderId: string): void {
    try {
      sessionStorage.removeItem(`${INTENT_KEY_PREFIX}${orderId}`);
    } catch {
      // ignore storage errors
    }
  }

  private intentIdempotencyKey(orderId: string, newAttempt: boolean): string {
    const keyName = `${INTENT_KEY_PREFIX}${orderId}`;
    try {
      const existing = sessionStorage.getItem(keyName);
      if (existing && !newAttempt) return existing;
      const created = this.newKey();
      sessionStorage.setItem(keyName, created);
      return created;
    } catch {
      return this.newKey();
    }
  }

  private newKey(): string {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  }
}

import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Api } from '../../api/api';
import { PaymentIntentResponse } from '../../api/models';
import { paymentControllerCreateIntent as createIntent } from '../../api/fn/payments/payment-controller-create-intent';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly api = inject(Api);

  createIntent(orderId: string): Observable<PaymentIntentResponse> {
    return this.api.invoke(createIntent, {
      orderId,
      'Idempotency-Key': globalThis.crypto.randomUUID()
    });
  }
}

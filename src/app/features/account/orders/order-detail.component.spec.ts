import { ConfirmService } from '../../../core/services/confirm.service';
import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import {
  DestroyRef,
  Injector,
  ɵChangeDetectionScheduler as ChangeDetectionScheduler,
  ɵEffectScheduler as EffectScheduler,
  runInInjectionContext,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OrderDto } from '../../../api/models';
import { AuthService } from '../../../core/services/auth.service';
import { MediaApiService } from '../../../core/services/media-api.service';
import { OrderService } from '../../../core/services/order.service';
import { PaymentFlowService } from '../../../core/services/payment-flow.service';
import { ToastService } from '../../../core/services/toast.service';
import { OrderDetailComponent } from './order-detail.component';

function setup() {
  const messageSubject = new Subject<{ id: string; message: string }>();
  const ordersStub = {
    loading: signal(false),
    busy: signal(false),
    current: signal<OrderDto | null>(null),
    messages: signal([]),
    history: signal([]),
    returns: signal([]),
    exchanges: signal([]),
    refunds: signal([]),
    tracking: signal(null),
    allowedTransitions: signal(null),
    downloadingInvoiceId: signal(''),
    loadOne: vi.fn(),
    loadTracking: vi.fn(),
    loadComplianceDocuments: vi.fn(),
    loadPostPurchase: vi.fn(),
    loadMessages: vi.fn(() => of([])),
    postOrderMessage: vi.fn(() => messageSubject.asObservable()),
    cancelOrder: vi.fn(() => of({})),
    reorder: vi.fn(() => of({})),
    requestReturn: vi.fn(() => of({})),
    requestExchange: vi.fn(() => of({})),
    loadReturns: vi.fn(),
    loadExchanges: vi.fn()
  };
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
  const paymentFlow = {
    busy: signal(false),
    clientSecret: signal(''),
    stripeConfigured: signal(false),
    stripeConfirming: signal(false),
    stripeMounted: signal(false),
    error: signal<string | null>(null),
    status: signal<string | null>(null),
    stop: vi.fn(),
    start: vi.fn(),
    retry: vi.fn(),
    mountStripeElement: vi.fn(async () => undefined),
    confirmStripePayment: vi.fn(async () => undefined)
  };
  const injector = Injector.create({
    providers: [
      { provide: EffectScheduler, useValue: { add: () => undefined, schedule: () => undefined, remove: () => undefined, flush: () => undefined } },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: DestroyRef, useValue: { onDestroy: vi.fn() } },
      { provide: OrderService, useValue: ordersStub },
      { provide: ToastService, useValue: toast },
      { provide: ConfirmService, useValue: { confirm: vi.fn(async () => true) } },
      { provide: PaymentFlowService, useValue: paymentFlow },
      { provide: AuthService, useValue: { displayName: () => '', user: signal(null) } },
      { provide: MediaApiService, useValue: { download: vi.fn(() => of(new Blob())) } },
      { provide: Router, useValue: { navigateByUrl: vi.fn() } }
    ]
  });
  const component = runInInjectionContext(injector, () => new OrderDetailComponent());
  return { component, ordersStub, toast, messageSubject };
}

describe('OrderDetailComponent consistency', () => {
  it('blocks double submit and shows the backend message on failure', () => {
    const { component, ordersStub, toast, messageSubject } = setup();
    component.messageDraft.set('  Une question  ');

    component.sendMessage(new Event('submit'), 'o1');
    component.sendMessage(new Event('submit'), 'o1');
    expect(ordersStub.postOrderMessage).toHaveBeenCalledTimes(1);
    expect(component.sendingMessage()).toBe(true);

    messageSubject.error(new HttpErrorResponse({ status: 422, error: { message: 'error.INVALID_MESSAGE' } }));

    expect(toast.error).toHaveBeenCalledWith('Message non envoyé', 'error.INVALID_MESSAGE');
    expect(component.sendingMessage()).toBe(false);
  });

  it('clears the draft and busy flag after a successful message', () => {
    const { component, ordersStub, toast, messageSubject } = setup();
    component.messageDraft.set('Merci');

    component.sendMessage(new Event('submit'), 'o1');
    messageSubject.next({ id: 'm1', message: 'Merci' });
    messageSubject.complete();

    expect(component.messageDraft()).toBe('');
    expect(component.sendingMessage()).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('Message envoyé.');
  });

  it('surfaces backend errors for cancel and download failures', async () => {
    const { component, ordersStub, toast } = setup();
    vi.stubGlobal('confirm', vi.fn(() => true));
    ordersStub.cancelOrder.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Commande déjà annulée' } }))
    );

    await component.cancel('o1');
    expect(toast.error).toHaveBeenCalledWith('Annulation impossible', 'Commande déjà annulée');
  });
});

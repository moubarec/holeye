import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { OrderDto } from '../../api/models';
import { orderAdminControllerRelease as releaseOrder } from '../../api/fn/admin-orders/order-admin-controller-release';
import { orderAdminControllerValidate as validateOrder } from '../../api/fn/admin-orders/order-admin-controller-validate';
import { adminOrderStatusControllerTransitionStatus as transitionOrderStatus } from '../../api/fn/admin-order-status/admin-order-status-controller-transition-status';
import { adminOrderStatusControllerGetAllowedTransitions as getAllowedTransitions } from '../../api/fn/admin-order-status/admin-order-status-controller-get-allowed-transitions';
import { AdminB2bService } from './admin-b2b.service';

function setup(options: { releasedStatus?: string } = {}) {
  const calls: Array<{ path: string; params: any }> = [];
  const released = { id: 'order-1', status: options.releasedStatus ?? 'CREATED' } as OrderDto;
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      if (fn.PATH === releaseOrder.PATH) return of(released);
      if (fn.PATH === validateOrder.PATH) return of(undefined);
      if (fn.PATH === transitionOrderStatus.PATH) return of(undefined);
      if (fn.PATH === getAllowedTransitions.PATH) return of({ allowedStatuses: ['VALIDATED'] });
      throw new Error(`Unexpected endpoint ${fn.PATH}`);
    })
  };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new AdminB2bService());
  return { service, calls, released };
}

describe('AdminB2bService fraud review decisions', () => {
  it('approves an unpaid order by only lifting the review', async () => {
    const { service, calls, released } = setup();

    const result = await firstValueFrom(service.resolveFraudReview('order-1', 'approve'));

    expect(result).toBe(released);
    expect(calls.map((c) => c.path)).toEqual([releaseOrder.PATH]);
  });

  it('validates an already-paid order after lifting the review', async () => {
    const { service, calls } = setup({ releasedStatus: 'PAID' });

    await firstValueFrom(service.resolveFraudReview('order-1', 'approve'));

    expect(calls.map((c) => c.path)).toEqual([releaseOrder.PATH, validateOrder.PATH]);
  });

  it('rejects a review by putting the order on hold with the reason', async () => {
    const { service, calls } = setup();

    await firstValueFrom(service.resolveFraudReview('order-1', 'reject', 'Fraude confirmée'));

    expect(calls).toEqual([{
      path: transitionOrderStatus.PATH,
      params: {
        orderId: 'order-1',
        body: { targetStatus: 'ON_HOLD', reason: 'Fraude confirmée' }
      }
    }]);
  });

  it('cancels the order through the admin status contract', async () => {
    const { service, calls } = setup();

    await firstValueFrom(service.resolveFraudReview('order-1', 'cancel', 'Annulation fraude'));

    expect(calls).toEqual([{
      path: transitionOrderStatus.PATH,
      params: {
        orderId: 'order-1',
        body: { targetStatus: 'CANCELLED', reason: 'Annulation fraude' }
      }
    }]);
  });
});

describe('AdminB2bService order workflow transitions', () => {
  it('loads allowed transitions from the admin status endpoint', async () => {
    const { service, calls } = setup();

    const result = await firstValueFrom(service.loadOrderAllowedTransitions('order-1'));

    expect(result).toEqual({ allowedStatuses: ['VALIDATED'] });
    expect(calls).toEqual([{ path: getAllowedTransitions.PATH, params: { orderId: 'order-1' } }]);
    expect(getAllowedTransitions.PATH).toBe('/api/v1/admin/orders/{orderId}/status/allowed-transitions');
  });

  it('cancels an order through the admin status contract', async () => {
    const { service, calls } = setup();

    await firstValueFrom(service.cancelOrder('order-1', 'Client demande'));

    expect(calls).toEqual([{
      path: transitionOrderStatus.PATH,
      params: {
        orderId: 'order-1',
        body: { targetStatus: 'CANCELLED', reason: 'Client demande' }
      }
    }]);
  });
});

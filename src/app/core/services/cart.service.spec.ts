import '@angular/compiler';
import { Injector, runInInjectionContext, signal, ɵChangeDetectionScheduler as ChangeDetectionScheduler, ɵEffectScheduler as EffectScheduler } from '@angular/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { CartDto } from '../../api/models';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';

const emptyCart: CartDto = { id: 'cart-1', items: [], currency: 'EUR' };

function setup(authenticated: boolean) {
  const isAuthenticated = signal(authenticated);
  const calls: Array<{ path: string; params: any }> = [];
  const scheduledEffects: Array<{ run: () => void; zone: { run: <T>(fn: () => T) => T } | null }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      return of(emptyCart);
    })
  };
  const injector = Injector.create({
    providers: [
      {
        provide: EffectScheduler,
        useValue: {
          schedule: (effect: (typeof scheduledEffects)[number]) => scheduledEffects.push(effect),
          remove: () => undefined,
          flush: () => undefined
        }
      },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: Api, useValue: api },
      { provide: AuthService, useValue: { isAuthenticated } }
    ]
  });
  const service = runInInjectionContext(injector, () => new CartService());
  const flushEffects = () => {
    for (const effect of scheduledEffects) {
      if (effect.zone) effect.zone.run(() => effect.run());
      else effect.run();
    }
  };
  return { service, api, calls, isAuthenticated, flushEffects };
}

describe('CartService guest mode', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('uses guest endpoints and persists a guest session id when logged out', () => {
    const { service, calls } = setup(false);

    service.add('product-1', 5).subscribe();

    expect(service.isGuest()).toBe(true);
    expect(calls.map((c) => c.path)).toContain('/api/v1/cart/guest/items');
    expect(calls[0].params['X-Guest-Session-Id']).toBeTruthy();
    expect(localStorage.getItem('holyeye_guest_session_id')).toBe(calls[0].params['X-Guest-Session-Id']);
  });

  it('uses user endpoints when authenticated', () => {
    const { service, calls } = setup(true);

    service.add('product-1', 5).subscribe();

    expect(service.isGuest()).toBe(false);
    expect(calls.map((c) => c.path)).toContain('/api/v1/cart/items');
  });

  it('merges the guest cart on the guest-to-authenticated transition', () => {
    localStorage.setItem('holyeye_guest_session_id', 'guest-session-1');
    const { service, calls, isAuthenticated, flushEffects } = setup(false);
    flushEffects();
    calls.length = 0;

    isAuthenticated.set(true);
    flushEffects();

    const paths = calls.map((c) => c.path);
    expect(paths).toContain('/api/v1/cart/guest');
    expect(paths).toContain('/api/v1/cart/guest/items');
    expect(paths).toContain('/api/v1/cart');
    expect(localStorage.getItem('holyeye_guest_session_id')).toBeNull();
    expect(service.isGuest()).toBe(false);
  });

  it('does not call the authenticated pricing preview for guests', () => {
    const { service, calls } = setup(false);

    service.fetchPricingPreview();

    expect(calls.map((c) => c.path)).not.toContain('/api/v1/cart/pricing-preview');
    expect(service.preview()).toBeNull();
  });
});

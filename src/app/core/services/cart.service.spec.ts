import '@angular/compiler';
import { Injector, runInInjectionContext, signal, ɵChangeDetectionScheduler as ChangeDetectionScheduler, ɵEffectScheduler as EffectScheduler } from '@angular/core';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { LocaleService } from './locale.service';
import { CartDto } from '../../api/models';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';

const emptyCart: CartDto = { id: 'cart-1', items: [], currency: 'EUR' };

function setup(authenticated: boolean, handler?: (fn: any, params: any) => any) {
  const isAuthenticated = signal(authenticated);
  const calls: Array<{ path: string; params: any }> = [];
  type FakeEffect = { run: () => void; zone?: { run: <T>(fn: () => T) => T } | null; dirty?: boolean };
  const effects: FakeEffect[] = [];
  const effectScheduler = {
    add: (handle: FakeEffect) => {
      handle.dirty = true;
      if (!effects.includes(handle)) effects.push(handle);
    },
    schedule: (handle: FakeEffect) => {
      handle.dirty = true;
      if (!effects.includes(handle)) effects.push(handle);
    },
    remove: (handle: FakeEffect) => {
      const index = effects.indexOf(handle);
      if (index >= 0) effects.splice(index, 1);
    },
    flush: () => {
      for (const handle of [...effects]) {
        if (!handle.dirty) continue;
        handle.dirty = false;
        if (handle.zone) handle.zone.run(() => handle.run());
        else handle.run();
      }
    }
  };
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      return handler ? handler(fn, params) : of(emptyCart);
    })
  };
  const injector = Injector.create({
    providers: [
      { provide: EffectScheduler, useValue: effectScheduler },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: Api, useValue: api },
      { provide: AuthService, useValue: { isAuthenticated } },
      { provide: LocaleService, useValue: { currency: () => 'EUR' } }
    ]
  });
  const service = runInInjectionContext(injector, () => new CartService());
  const flushEffects = () => effectScheduler.flush();
  return { service, api, calls, isAuthenticated, flushEffects };
}

describe('CartService guest mode', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a guest session id on insecure origins without crypto.randomUUID', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(0x11);
        return bytes;
      }
    });
    const { service, calls } = setup(false);

    service.add('product-1', 5).subscribe();

    expect(calls[0].params['X-Guest-Session-Id']).toMatch(/^[0-9a-f-]{36}$/);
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

  it('keeps failed lines in the guest cart on partial migration failure', () => {
    localStorage.setItem('holyeye_guest_session_id', 'guest-session-1');
    const guestCart: CartDto = {
      id: 'g',
      currency: 'EUR',
      items: [
        { product: { id: 'p-ok' }, quantity: 1 },
        { product: { id: 'p-ko' }, quantity: 2 }
      ] as any
    };
    const { service, calls, isAuthenticated, flushEffects } = setup(false, (fn, params) => {
      if (fn.PATH === '/api/v1/cart/guest' && !params.body) return of(guestCart);
      if (fn.PATH === '/api/v1/cart/items' && params.body?.productId === 'p-ko') return throwError(() => new Error('boom'));
      return of(emptyCart);
    });
    flushEffects();
    calls.length = 0;

    isAuthenticated.set(true);
    flushEffects();

    const removed = calls.filter((c) => c.path === '/api/v1/cart/guest/items/{productId}');
    expect(removed.map((c) => c.params.productId)).toEqual(['p-ok']);
    expect(localStorage.getItem('holyeye_guest_session_id')).toBe('guest-session-1');
    expect(service.error()).toBeTruthy();
  });
});

describe('CartService promotion code', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('sends the code in the pricing preview and keeps it for checkout', () => {
    const preview = { currency: 'EUR', totalMinor: 900, promotionCode: 'WELCOME', promotionDiscountAmountMinor: 100 };
    const { service, calls } = setup(true, (fn) => (fn.PATH === '/api/v1/cart/pricing-preview' ? of(preview) : of(emptyCart)));

    service.applyCoupon(' welcome ');

    const previewCall = calls.filter((c) => c.path === '/api/v1/cart/pricing-preview').at(-1);
    expect(previewCall?.params.body.couponCode).toBe('WELCOME');
    expect(service.couponCode()).toBe('WELCOME');
    expect(sessionStorage.getItem('holyeye_cart_coupon')).toBe('WELCOME');
    expect(service.preview()?.promotionDiscountAmountMinor).toBe(100);
  });

  it('drops a refused code, shows the reason and falls back to the normal estimate', () => {
    const normal = { currency: 'EUR', totalMinor: 1000 };
    const { service } = setup(true, (fn, params) => {
      if (fn.PATH !== '/api/v1/cart/pricing-preview') return of(emptyCart);
      return params.body.couponCode
        ? throwError(() => ({ status: 400, error: { code: 'PROMOTION_NOT_FOUND', message: 'Unknown code' } }))
        : of(normal);
    });

    service.applyCoupon('NOPE');

    expect(service.couponCode()).toBe('');
    expect(service.couponError()).toBeTruthy();
    expect(service.preview()?.totalMinor).toBe(1000);
  });

  it('refuses an empty code without calling the back', () => {
    const { service, calls } = setup(true);
    const before = calls.length;

    service.applyCoupon('   ');

    expect(service.couponError()).toBeTruthy();
    expect(calls.length).toBe(before);
  });
});

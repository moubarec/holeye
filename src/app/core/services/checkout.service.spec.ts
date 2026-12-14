import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { CheckoutPricingPreviewDto, CheckoutRequest } from '../../api/models';
import { CheckoutService } from './checkout.service';

function previewFor(method: string | undefined): CheckoutPricingPreviewDto {
  return {
    currency: 'EUR',
    pricingMode: 'TAX_EXCLUSIVE',
    subtotalMinor: 10000,
    totalTaxMinor: 2000,
    shippingCostMinor: method === 'express' ? 1290 : method === 'relay' ? 490 : 690,
    shippingTaxMinor: 0,
    promotionDiscountAmountMinor: 0,
    totalMinor: 12690,
    taxBreakdownMinor: {},
    reverseChargeApplied: false
  } as CheckoutPricingPreviewDto;
}

function setup(behavior: 'ok' | 'error' = 'ok') {
  const calls: Array<{ path: string; body: any }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, body: params?.body });
      if (behavior === 'error') return throwError(() => new Error('unavailable'));
      return of(previewFor(params?.body?.shippingMethod));
    })
  };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new CheckoutService());
  return { service, calls };
}

const baseRequest: CheckoutRequest = {
  shippingCarrier: 'COLISSIMO',
  shippingMethod: 'standard',
  shippingServiceCode: 'STANDARD',
  deliveryMode: 'HOME_DELIVERY',
  shippingAddress: { countryCode: 'FR', postalCode: '75011' } as CheckoutRequest['shippingAddress']
};

describe('CheckoutService.fetchShippingOffers', () => {
  it('builds SERVER standard/express offers with converted prices', () => {
    const { service, calls } = setup();

    service.fetchShippingOffers(baseRequest);

    expect(calls.map((c) => c.path)).toEqual(['/api/v1/cart/pricing-preview', '/api/v1/cart/pricing-preview']);
    expect(calls.map((c) => c.body.shippingCarrier)).toEqual(['SERVER', 'SERVER']);
    expect(calls.map((c) => c.body.shippingMethod)).toEqual(['standard', 'express']);
    const offers = service.shippingOffers();
    expect(offers).toHaveLength(2);
    expect(offers[0]).toMatchObject({ method: 'Standard', serviceCode: 'STANDARD', price: 6.9, relay: false });
    expect(offers[1]).toMatchObject({ method: 'Express', serviceCode: 'EXPRESS', price: 12.9, relay: false });
    expect(service.shippingOffersLoading()).toBe(false);
    expect(service.shippingOffersError()).toBeNull();
  });

  it('adds a relay offer in pickup mode', () => {
    const { service, calls } = setup();

    service.fetchShippingOffers({
      ...baseRequest,
      deliveryMode: 'RELAY_PICKUP',
      pickupRelayId: 'relay-1'
    });

    expect(calls).toHaveLength(3);
    expect(calls[2].body).toMatchObject({ deliveryMode: 'RELAY_PICKUP', pickupRelayId: 'relay-1', shippingMethod: 'relay' });
    const offers = service.shippingOffers();
    expect(offers).toHaveLength(3);
    expect(offers[2]).toMatchObject({ method: 'Point relais', serviceCode: 'RELAY', price: 4.9, relay: true });
  });

  it('does not call the backend without a complete shipping address', () => {
    const { service, calls } = setup();

    service.fetchShippingOffers({ ...baseRequest, shippingAddress: { countryCode: 'FR' } as CheckoutRequest['shippingAddress'] });

    expect(calls).toHaveLength(0);
    expect(service.shippingOffers()).toEqual([]);
  });

  it('surfaces an error state when pricing preview fails', () => {
    const { service } = setup('error');

    service.fetchShippingOffers(baseRequest);

    expect(service.shippingOffers()).toEqual([]);
    expect(service.shippingOffersLoading()).toBe(false);
    expect(service.shippingOffersError()).toBeTruthy();
  });
});

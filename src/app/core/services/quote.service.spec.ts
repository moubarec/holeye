import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { QuoteService } from './quote.service';

function setup() {
  const calls: Array<{ path: string; params: any }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      return of({ id: params.id, status: 'ACCEPTED' });
    })
  };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new QuoteService());
  return { service, calls };
}

describe('QuoteService.respond', () => {
  it('calls the accept route', () => {
    const { service, calls } = setup();
    service.respond('q-1', 'accept').subscribe();
    expect(calls).toEqual([{ path: '/api/v1/quotes/{id}/accept', params: { id: 'q-1' } }]);
    expect(service.current()?.id).toBe('q-1');
    expect(service.saving()).toBe(false);
  });

  it('calls the decline route', () => {
    const { service, calls } = setup();
    service.respond('q-2', 'decline').subscribe();
    expect(calls).toEqual([{ path: '/api/v1/quotes/{id}/decline', params: { id: 'q-2' } }]);
  });
});

describe('QuoteService.requestQuote', () => {
  it('sends the given currency and defaults to EUR', () => {
    const { service, calls } = setup();
    service.requestQuote([{ productId: 'p-1', quantity: 2 }], '', 'USD').subscribe();
    service.requestQuote([{ productId: 'p-1', quantity: 2 }]).subscribe();
    expect(calls[0].params.body.currency).toBe('USD');
    expect(calls[1].params.body.currency).toBe('EUR');
  });
});

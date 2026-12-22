import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { SupportTicketService } from './support-ticket.service';

function setup(handler: (path: string) => unknown) {
  const api = { invoke: vi.fn((fn: any) => handler(fn.PATH)) };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new SupportTicketService());
  return { service, api };
}

describe('SupportTicketService', () => {
  it('exposes a list error instead of silently showing an empty list', () => {
    const { service } = setup(() => throwError(() => ({ status: 500 })));
    service.load(0, true);
    expect(service.ticketError()).toBeTruthy();
    expect(service.tickets()).toEqual([]);
    expect(service.ticketLoading()).toBe(false);
  });

  it('clears the previous error on a successful reload', () => {
    let fail = true;
    const { service } = setup(() => (fail ? throwError(() => ({ status: 500 })) : of({ content: [{ id: 't-1' }], page: { totalPages: 1, totalElements: 1 } })));
    service.load(0, true);
    fail = false;
    service.load(0, true);
    expect(service.ticketError()).toBeNull();
    expect(service.tickets().length).toBe(1);
  });

  it('drops the previous conversation when selecting another ticket fails', () => {
    const { service } = setup((path) => (path.includes('messages') ? of({ content: [] }) : throwError(() => ({ status: 404 }))));
    service.messages.set([{ id: 'old' } as never]);
    service.select('t-2').subscribe();
    expect(service.messages()).toEqual([]);
    expect(service.current()).toBeNull();
  });
});

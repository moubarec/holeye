import '@angular/compiler';
import {
  DestroyRef,
  Injector,
  ɵChangeDetectionScheduler as ChangeDetectionScheduler,
  ɵEffectScheduler as EffectScheduler,
  runInInjectionContext,
  signal
} from '@angular/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupportTicketDto } from '../../api/models';
import { SupportTicketService } from '../../core/services/support-ticket.service';
import { TicketAttachmentService } from '../../core/services/ticket-attachment.service';
import { ToastService } from '../../core/services/toast.service';
import { SupportTicketsComponent } from './support-tickets.component';

function setup() {
  const current = signal<SupportTicketDto | null>({ id: 't-1', subject: 'Ticket' } as SupportTicketDto);
  const ticketsStub = {
    tickets: signal([]),
    ticketPage: signal(0),
    ticketTotalPages: signal(1),
    ticketTotalElements: signal(0),
    ticketLoading: signal(false),
    saving: signal(false),
    current,
    messages: signal([]),
    load: vi.fn(),
    loadMessages: vi.fn(() => of([])),
    select: vi.fn(() => of(undefined)),
    create: vi.fn(() => of({ id: 't-2' })),
    postMessage: vi.fn(() => of({}))
  };
  const injector = Injector.create({
    providers: [
      { provide: EffectScheduler, useValue: { add: () => undefined, schedule: () => undefined, remove: () => undefined, flush: () => undefined } },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: DestroyRef, useValue: { onDestroy: vi.fn() } },
      { provide: SupportTicketService, useValue: ticketsStub },
      { provide: TicketAttachmentService, useValue: { items: signal([]), load: vi.fn(() => of([])) } },
      { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }
    ]
  });
  const component = runInInjectionContext(injector, () => new SupportTicketsComponent());
  return { component, ticketsStub };
}

describe('SupportTicketsComponent auto refresh', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is off by default and can be toggled on', () => {
    const { component } = setup();
    expect(component.autoRefreshEnabled()).toBe(false);

    component.toggleAutoRefresh();
    expect(component.autoRefreshEnabled()).toBe(true);

    component.ngOnDestroy();
    expect(component.autoRefreshEnabled()).toBe(false);
  });

  it('reloads the list and selected conversation on each tick', () => {
    const { component, ticketsStub } = setup();
    component.toggleAutoRefresh();

    vi.advanceTimersByTime(30_000);

    expect(ticketsStub.load).toHaveBeenCalledTimes(2);
    expect(ticketsStub.loadMessages).toHaveBeenCalledWith('t-1');
    expect(ticketsStub.current()).toEqual({ id: 't-1', subject: 'Ticket' });
    component.ngOnDestroy();
  });

  it('stops polling after destroy', () => {
    const { component, ticketsStub } = setup();
    component.toggleAutoRefresh();
    component.ngOnDestroy();

    vi.advanceTimersByTime(60_000);

    expect(ticketsStub.load).toHaveBeenCalledTimes(1);
  });
});

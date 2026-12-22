import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, switchMap, tap } from "rxjs";
import { Api } from '../../api/api';
import { apiErrorMessage } from '../utils/api-error';
import { SupportTicketDto, TicketMessageDto } from '../../api/models';
import { supportTicketControllerCreateTicket as createTicket } from '../../api/fn/tickets/support-ticket-controller-create-ticket';
import { supportTicketControllerGetMyTickets as getMyTickets } from '../../api/fn/tickets/support-ticket-controller-get-my-tickets';
import { supportTicketControllerGetTicket as getTicket } from '../../api/fn/tickets/support-ticket-controller-get-ticket';
import { supportTicketControllerGetMessages as getMessages } from '../../api/fn/tickets/support-ticket-controller-get-messages';
import { supportTicketControllerAddMessage as addMessage } from '../../api/fn/tickets/support-ticket-controller-add-message';

@Injectable({ providedIn: "root" })
export class SupportTicketService {
  private readonly api = inject(Api);

  readonly tickets = signal<SupportTicketDto[]>([]);
  readonly ticketPage = signal(0);
  readonly ticketPageSize = signal(20);
  readonly ticketSort = signal("createdAt,desc");
  readonly ticketTotalPages = signal(1);
  readonly ticketTotalElements = signal(0);
  readonly ticketLoading = signal(false);
  readonly ticketError = signal<string | null>(null);
  readonly current = signal<SupportTicketDto | null>(null);
  readonly messages = signal<TicketMessageDto[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);

  load(page = this.ticketPage(), force = false): void {
    if (!force && page === this.ticketPage() && this.tickets().length > 0) return;
    this.ticketPage.set(Math.max(0, page));
    this.ticketLoading.set(true);
    this.ticketError.set(null);
    this.api.invoke(getMyTickets, {
      page: this.ticketPage(),
      size: this.ticketPageSize(),
      sort: [this.ticketSort()]
    })
      .pipe(finalize(() => this.ticketLoading.set(false)))
      .subscribe({
        next: (res) => {
          this.tickets.set(res.content ?? []);
          this.ticketTotalPages.set(res.page?.totalPages ?? 1);
          this.ticketTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
        },
        error: (error: unknown) => {
          this.ticketError.set(apiErrorMessage(error, tr("Vos tickets sont indisponibles.")));
          this.tickets.set([]);
          this.ticketTotalPages.set(1);
          this.ticketTotalElements.set(0);
        }
      });
  }

  setTicketPageSize(size: number): void {
    this.ticketPageSize.set(Math.max(1, size));
    this.load(0, true);
  }

  setTicketSort(sort: string): void {
    this.ticketSort.set(sort);
    this.load(0, true);
  }

  /** Re-reads the selected ticket and its conversation (caller subscribes). */
  select(ticketId: string): Observable<void> {
    this.loading.set(true);
    // Évite d'afficher la conversation du ticket précédent si le chargement échoue.
    this.messages.set([]);
    return this.api.invoke(getTicket, { ticketId }).pipe(
      finalize(() => this.loading.set(false)),
      switchMap((ticket) => {
        this.current.set(ticket);
        return this.loadMessages(ticketId).pipe(map(() => undefined));
      }),
      catchError(() => {
        this.current.set(null);
        this.messages.set([]);
        return of(undefined);
      })
    );
  }

  loadMessages(ticketId: string): Observable<TicketMessageDto[]> {
    return this.api
      .invoke(getMessages, { ticketId, page: 0, size: 100, sort: ["createdAt,asc"] })
      .pipe(
        map((res) => (res.content ?? []).filter((message) => !message.internal)),
        tap((messages) => this.messages.set(messages)),
        catchError(() => {
          this.messages.set([]);
          return of([]);
        })
      );
  }

  create(body: { subject: string; description: string; orderId?: string; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' }): Observable<SupportTicketDto> {
    this.saving.set(true);
    return this.api.invoke(createTicket, { body }).pipe(
      tap((ticket) => this.tickets.update((items) => [ticket, ...items])),
      finalize(() => this.saving.set(false))
    );
  }

  postMessage(ticketId: string, content: string): Observable<TicketMessageDto> {
    return this.api.invoke(addMessage, { ticketId, body: { content } }).pipe(
      tap((msg) => this.messages.update((items) => [...items, msg]))
    );
  }
}

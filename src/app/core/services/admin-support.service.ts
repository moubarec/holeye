import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, switchMap, tap } from "rxjs";
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  ExchangeRequestDto,
  OrderDto,
  OrderMessageDto,
  OrderStatusHistoryDto,
  ReturnRequestDto,
  SupportTicketDto,
  TicketMessageDto,
  UserDto
} from '../../api/models';
import { adminTicketControllerGetAllTickets as listTickets } from '../../api/fn/admin-tickets/admin-ticket-controller-get-all-tickets';
import { adminTicketControllerGetTicket as getTicket } from '../../api/fn/admin-tickets/admin-ticket-controller-get-ticket';
import { adminTicketControllerGetMessages as getMessages } from '../../api/fn/admin-tickets/admin-ticket-controller-get-messages';
import { adminTicketControllerAddMessage as addMessage } from '../../api/fn/admin-tickets/admin-ticket-controller-add-message';
import { adminTicketControllerUpdateStatus as updateStatus } from '../../api/fn/admin-tickets/admin-ticket-controller-update-status';
import { adminTicketControllerAssignTicket as assignTicket } from '../../api/fn/admin-tickets/admin-ticket-controller-assign-ticket';
import { supportOrderControllerGetAllPage as listSupportOrders } from '../../api/fn/support-orders/support-order-controller-get-all-page';
import { supportOrderControllerGet as getSupportOrder } from '../../api/fn/support-orders/support-order-controller-get';
import { supportOrderControllerUser as getSupportOrderUser } from '../../api/fn/support-orders/support-order-controller-user';
import { supportOrderControllerHistory as getSupportOrderHistory } from '../../api/fn/support-orders/support-order-controller-history';
import { supportOrderControllerMessages as getSupportOrderMessages } from '../../api/fn/support-orders/support-order-controller-messages';
import { supportOrderControllerPostMessage as postSupportOrderMessage } from '../../api/fn/support-orders/support-order-controller-post-message';
import { supportOrderControllerReturnsPage as getSupportOrderReturns } from '../../api/fn/support-orders/support-order-controller-returns-page';
import { supportOrderControllerExchangesPage as getSupportOrderExchanges } from '../../api/fn/support-orders/support-order-controller-exchanges-page';
import { supportOrderControllerRefund as refundSupportOrder } from '../../api/fn/support-orders/support-order-controller-refund';

@Injectable({ providedIn: "root" })
export class AdminSupportService {
  private readonly api = inject(Api);
  readonly tickets = signal<SupportTicketDto[]>([]);
  readonly ticketPage = signal(0);
  readonly ticketPageSize = signal(20);
  readonly ticketSort = signal("createdAt,desc");
  readonly ticketTotalPages = signal(1);
  readonly ticketTotalElements = signal(0);
  readonly ticketLoading = signal(false);
  readonly current = signal<SupportTicketDto | null>(null);
  readonly messages = signal<TicketMessageDto[]>([]);
  readonly supportOrders = signal<OrderDto[]>([]);
  readonly orderPage = signal(0);
  readonly orderPageSize = signal(20);
  readonly orderSort = signal("createdAt,desc");
  readonly orderTotalPages = signal(1);
  readonly orderTotalElements = signal(0);
  readonly orderLoading = signal(false);
  readonly currentOrder = signal<OrderDto | null>(null);
  readonly orderCustomer = signal<UserDto | null>(null);
  readonly orderMessages = signal<OrderMessageDto[]>([]);
  readonly orderHistory = signal<OrderStatusHistoryDto[]>([]);
  readonly orderReturns = signal<ReturnRequestDto[]>([]);
  readonly orderExchanges = signal<ExchangeRequestDto[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);

  load(page = this.ticketPage(), force = false): void {
    if (!force && page === this.ticketPage() && this.tickets().length > 0) return;
    this.ticketPage.set(Math.max(0, page));
    this.ticketLoading.set(true);
    this.api.invoke(listTickets, {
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
        error: () => {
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
        map((res) => res.content ?? []),
        tap((messages) => this.messages.set(messages)),
        catchError(() => {
          this.messages.set([]);
          return of([]);
        })
      );
  }

  reply(ticketId: string, content: string, internal = false): Observable<TicketMessageDto> {
    this.saving.set(true);
    return this.api.invoke(addMessage, { ticketId, body: { content, internal } }).pipe(
      tap((msg) => this.messages.update((items) => [...items, msg])),
      finalize(() => this.saving.set(false))
    );
  }

  setStatus(ticketId: string, status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED'): Observable<SupportTicketDto> {
    this.saving.set(true);
    return this.api.invoke(updateStatus, { ticketId, status }).pipe(
      tap((t) => { this.current.set(t); this.tickets.update((items) => items.map((x) => x.id === t.id ? t : x)); }),
      finalize(() => this.saving.set(false))
    );
  }

  assign(ticketId: string, assigneeId: string): Observable<SupportTicketDto> {
    this.saving.set(true);
    return this.api.invoke(assignTicket, { ticketId, assigneeId }).pipe(
      tap((t) => { this.current.set(t); this.tickets.update((items) => items.map((x) => x.id === t.id ? t : x)); }),
      finalize(() => this.saving.set(false))
    );
  }

  loadOrders(page = this.orderPage(), force = false): void {
    if (!force && page === this.orderPage() && this.supportOrders().length > 0) return;
    this.orderPage.set(Math.max(0, page));
    this.orderLoading.set(true);
    this.api.invoke(listSupportOrders, {
      page: this.orderPage(),
      size: this.orderPageSize(),
      sort: [this.orderSort()]
    })
      .pipe(finalize(() => this.orderLoading.set(false)))
      .subscribe({
        next: (res) => {
          this.supportOrders.set(res.content ?? []);
          this.orderTotalPages.set(res.page?.totalPages ?? 1);
          this.orderTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
        },
        error: () => {
          this.supportOrders.set([]);
          this.orderTotalPages.set(1);
          this.orderTotalElements.set(0);
        }
      });
  }

  setOrderPageSize(size: number): void {
    this.orderPageSize.set(Math.max(1, size));
    this.loadOrders(0, true);
  }

  setOrderSort(sort: string): void {
    this.orderSort.set(sort);
    this.loadOrders(0, true);
  }

  /** Re-reads the selected support order and returns its message stream. */
  selectOrder(orderId: string): Observable<OrderMessageDto[]> {
    this.loading.set(true);
    return this.api.invoke(getSupportOrder, { id: orderId }).pipe(
      finalize(() => this.loading.set(false)),
      switchMap((order) => {
        this.currentOrder.set(order);
        this.supportOrders.update((items) => items.map((item) => (item.id === order.id ? order : item)));
        return this.refreshOrderDetails(orderId);
      }),
      catchError(() => {
        this.currentOrder.set(null);
        return of([]);
      })
    );
  }

  /** Refreshes the order side panels; the emitted messages allow scroll restore. */
  refreshOrderDetails(orderId: string): Observable<OrderMessageDto[]> {
    this.api.invoke(getSupportOrderUser, { orderId }).subscribe({
      next: (user) => this.orderCustomer.set(user),
      error: () => this.orderCustomer.set(null)
    });
    this.api.invoke(getSupportOrderHistory, { orderId, page: 0, size: 100, sort: ["changedAt,asc"] }).subscribe({
      next: (res) => this.orderHistory.set(res.content ?? []),
      error: () => this.orderHistory.set([])
    });
    this.api.invoke(getSupportOrderReturns, { orderId, page: 0, size: 100 }).subscribe({
      next: (res) => this.orderReturns.set(res.content ?? []),
      error: () => this.orderReturns.set([])
    });
    this.api.invoke(getSupportOrderExchanges, { orderId, page: 0, size: 100 }).subscribe({
      next: (res) => this.orderExchanges.set(res.content ?? []),
      error: () => this.orderExchanges.set([])
    });
    return this.api
      .invoke(getSupportOrderMessages, { orderId, page: 0, size: 100, sort: ["createdAt,asc"] })
      .pipe(
        map((res) => res.content ?? []),
        tap((messages) => this.orderMessages.set(messages)),
        catchError(() => {
          this.orderMessages.set([]);
          return of([]);
        })
      );
  }

  replyToOrder(orderId: string, message: string): Observable<OrderMessageDto> {
    this.saving.set(true);
    return this.api.invoke(postSupportOrderMessage, { orderId, body: { message } }).pipe(
      tap((item) => this.orderMessages.update((items) => [...items, item])),
      finalize(() => this.saving.set(false))
    );
  }

  refundOrder(
    orderId: string,
    body: {
      amountMinor?: number;
      currency?: string;
      reason: string;
      reference: string;
      restockToInventory?: boolean;
      restockAsDamaged?: boolean;
    }
  ): Observable<OrderDto> {
    this.saving.set(true);
    return this.api.invoke(refundSupportOrder, {
      orderId,
      'Idempotency-Key': randomUuid(),
      body
    }).pipe(
      tap((order) => {
        this.currentOrder.set(order);
        this.supportOrders.update((items) => items.map((item) => (item.id === order.id ? order : item)));
      }),
      finalize(() => this.saving.set(false))
    );
  }
}

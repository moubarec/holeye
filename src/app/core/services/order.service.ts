import { tr } from '../i18n/translation.service';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, tap } from "rxjs";
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  AllowedTransitionsResponse,
  ExchangeRequestDto,
  OrderDto,
  OrderMessageDto,
  OrderStatusHistoryDto,
  ProductDocumentDto,
  RefundHistoryDto,
  ReorderResult,
  ReturnRequestDto,
  TrackingDto
} from '../../api/models';
import { orderPaymentControllerCancel as cancel } from '../../api/fn/orders/order-payment-controller-cancel';
import { orderPaymentControllerPay as pay } from '../../api/fn/orders/order-payment-controller-pay';
import { orderControllerGetComplianceDocuments as getComplianceDocuments } from '../../api/fn/orders/order-controller-get-compliance-documents';
import { orderControllerGetOrder as getOrder } from '../../api/fn/orders/order-controller-get-order';
import { orderControllerGetTracking as getTracking } from '../../api/fn/orders/order-controller-get-tracking';
import { orderControllerMyOrdersPage as myOrders } from '../../api/fn/orders/order-controller-my-orders-page';
import { orderControllerReorder as reorder3 } from '../../api/fn/orders/order-controller-reorder';
import { orderHistoryControllerHistory as getHistory } from '../../api/fn/orders/order-history-controller-history';
import { orderControllerListMessages as listMessages } from '../../api/fn/orders/order-controller-list-messages';
import { orderControllerPostMessage as postMessage } from '../../api/fn/orders/order-controller-post-message';
import { orderControllerGetReturns as getReturns } from '../../api/fn/orders/order-controller-get-returns';
import { orderControllerGetExchanges as getExchanges } from '../../api/fn/orders/order-controller-get-exchanges';
import { orderControllerGetRefunds as getRefunds } from '../../api/fn/orders/order-controller-get-refunds';
import { orderControllerGetAllowedTransitions as getAllowedTransitions } from '../../api/fn/orders/order-controller-get-allowed-transitions';
import { orderControllerRequestReturn as requestReturn } from '../../api/fn/orders/order-controller-request-return';
import { orderControllerRequestExchange as requestExchange } from '../../api/fn/orders/order-controller-request-exchange';
import { invoiceControllerOrderInvoicePdf as orderInvoicePdf } from '../../api/fn/invoices/invoice-controller-order-invoice-pdf';
import { apiErrorMessage, apiErrorMessageAsync } from '../utils/api-error';
import { downloadBlobResponse } from '../utils/format';
import { CartService } from './cart.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: "root" })
export class OrderService {
  private readonly api = inject(Api);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  readonly orders = signal<OrderDto[]>([]);
  readonly current = signal<OrderDto | null>(null);
  readonly complianceDocuments = signal<ProductDocumentDto[]>([]);
  readonly tracking = signal<TrackingDto | null>(null);
  readonly history = signal<OrderStatusHistoryDto[]>([]);
  readonly messages = signal<OrderMessageDto[]>([]);
  readonly returns = signal<ReturnRequestDto[]>([]);
  readonly exchanges = signal<ExchangeRequestDto[]>([]);
  readonly refunds = signal<RefundHistoryDto[]>([]);
  readonly allowedTransitions = signal<AllowedTransitionsResponse | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly downloadingInvoiceId = signal<string | null>(null);
  readonly page = signal(0);
  readonly hasMore = signal(false);
  readonly filterByStatus = signal<string | null>(null);
  readonly filterSearch = signal('');
  private ordersLoaded = false;

  /** Return the status filter as an array for the API, or undefined. */
  private getStatusParam(): (string | undefined)[] | undefined {
    const v = this.filterByStatus();
    return v != null ? [v] : undefined;
  }

  readonly sortedOrders = computed(() =>
    [...this.orders()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  );
  readonly openOrders = computed(
    () =>
      this.orders().filter(
        (order) =>
          !['DELIVERED', 'CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED'].includes(order.status ?? '')
      ).length
  );

  load(force = false): void {
    if (this.orders().length > 0 && !force) return;
    this.fetchPage(0, true);
  }

  loadMore(): void {
    if (this.loading() || !this.hasMore()) return;
    this.fetchPage(this.page() + 1, false);
  }

  private fetchPage(pageIndex: number, reset: boolean): void {
    this.loading.set(true);
    this.error.set(null);
    const statusFilter = this.filterByStatus() != null
      ? [this.filterByStatus() as 'CREATED' | 'PENDING_PAYMENT' | 'MANUAL_REVIEW' | 'FRAUD_REVIEW' | 'ON_HOLD' | 'PAID' | 'VALIDATED' | 'PICKING' | 'PACKED' | 'PARTIALLY_SHIPPED' | 'SHIPPED' | 'DELIVERED' | 'PARTIALLY_REFUNDED' | 'CLOSED' | 'RETURN_REQUESTED' | 'RETURNED' | 'EXCHANGE_PENDING' | 'EXCHANGED' | 'CANCELLED' | 'REFUNDED']
      : undefined;
    this.api
      .invoke(myOrders, {
        page: pageIndex,
        size: 20,
        sort: ["createdAt,desc"],
        status: statusFilter,
        createdAfter: undefined,
        createdBefore: undefined,
        search: this.filterSearch() || undefined,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          const content = result.content ?? [];
          this.ordersLoaded = true;
          this.orders.update((curr) => (reset ? content : [...curr, ...content]));
          this.page.set(result.page?.number ?? pageIndex);
          const totalPages = result.page?.totalPages ?? 1;
          this.hasMore.set((result.page?.number ?? pageIndex) + 1 < totalPages);
        },
        error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Vos commandes sont indisponibles.")))
      });
  }

  /** Background refresh of the first page, preserving the active filters without loading flicker. */
  refreshQuietly(): void {
    if (!this.ordersLoaded || this.loading() || this.busy()) return;
    const statusFilter = this.filterByStatus() != null
      ? [this.filterByStatus() as 'CREATED' | 'PENDING_PAYMENT' | 'MANUAL_REVIEW' | 'FRAUD_REVIEW' | 'ON_HOLD' | 'PAID' | 'VALIDATED' | 'PICKING' | 'PACKED' | 'PARTIALLY_SHIPPED' | 'SHIPPED' | 'DELIVERED' | 'PARTIALLY_REFUNDED' | 'CLOSED' | 'RETURN_REQUESTED' | 'RETURNED' | 'EXCHANGE_PENDING' | 'EXCHANGED' | 'CANCELLED' | 'REFUNDED']
      : undefined;
    this.api
      .invoke(myOrders, {
        page: 0,
        size: 20,
        sort: ["createdAt,desc"],
        status: statusFilter,
        createdAfter: undefined,
        createdBefore: undefined,
        search: this.filterSearch() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.orders.set(result.content ?? []);
          this.page.set(result.page?.number ?? 0);
          this.hasMore.set((result.page?.number ?? 0) + 1 < (result.page?.totalPages ?? 1));
        },
        error: () => undefined
      });
  }

  loadOne(id: string): void {
    this.loading.set(true);
    if (this.current()?.id !== id) this.current.set(null);
    this.api
      .invoke(getOrder, { id })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (order) => this.current.set(order),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Commande introuvable.")))
      });
  }

  reorder(id: string): Observable<ReorderResult> {
    this.busy.set(true);
    return this.api.invoke(reorder3, { id }).pipe(
      tap((result: ReorderResult) => {
        if (result.cart) this.cart.cart.set(result.cart);
        const warnings = result.warnings ?? [];
        if (warnings.length > 0) {
          this.toast.warning(
            tr("Panier reconstitué avec ajustements"),
            warnings.slice(0, 3).join(' · ')
          );
        } else {
          this.toast.success(tr("Articles rajoutés au panier"), tr("Les prix ont été recalculés selon vos conditions."));
        }
      }),
      finalize(() => this.busy.set(false))
    );
  }

  cancelOrder(id: string): Observable<OrderDto> {
    this.busy.set(true);
    return this.api.invoke(cancel, { id }).pipe(
      tap((order) => {
        this.orders.update((orders) => orders.map((item) => (item.id === id ? order : item)));
        if (this.current()?.id === id) this.current.set(order);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  payOrder(id: string): Observable<OrderDto> {
    this.busy.set(true);
    return this.api.invoke(pay, { id, 'Idempotency-Key': randomUuid(), body: { method: 'WIRE_TRANSFER' } }).pipe(
      tap((order) => {
        this.orders.update((orders) => orders.map((item) => (item.id === id ? order : item)));
        if (this.current()?.id === id) this.current.set(order);
      }),
      finalize(() => this.busy.set(false))
    );
  }

  downloadInvoice(orderId: string): void {
    this.downloadingInvoiceId.set(orderId);
    this.api
      .invoke$Response(orderInvoicePdf, { orderId })
      .pipe(finalize(() => this.downloadingInvoiceId.set(null)))
      .subscribe({
        next: (response) => {
          if (!downloadBlobResponse(response, `${"facture-"}${orderId}${".pdf"}`)) {
            this.toast.error(tr("Facture indisponible"), tr("Le fichier retourné est vide."));
          }
        },
        error: (error: unknown) => {
          void apiErrorMessageAsync(error, tr("Le document est indisponible."))
            .then((message) => this.toast.error(tr("Facture indisponible"), message));
        }
      });
  }

  loadComplianceDocuments(orderId: string): void {
    this.api.invoke(getComplianceDocuments, { id: orderId }).subscribe({
      next: (documents) => this.complianceDocuments.set(documents ?? []),
      error: () => this.complianceDocuments.set([])
    });
  }

  loadTracking(orderId: string): void {
    this.api.invoke(getTracking, { id: orderId }).subscribe({
      next: (tracking) => this.tracking.set(tracking),
      error: () => this.tracking.set(null)
    });
  }

  loadHistory(orderId: string): void {
    this.api.invoke(getHistory, { id: orderId, page: 0, size: 50, sort: ["changedAt,desc"] }).subscribe({
      next: (res) => this.history.set(res.content ?? []),
      error: () => this.history.set([])
    });
  }

  /** Re-reads the order messages and emits them so callers can restore scroll. */
  loadMessages(orderId: string): Observable<OrderMessageDto[]> {
    return this.api.invoke(listMessages, { id: orderId, page: 0, size: 50, sort: ["createdAt,asc"] }).pipe(
      map((res) => res.content ?? []),
      tap((messages) => this.messages.set(messages)),
      catchError(() => {
        this.messages.set([]);
        return of([]);
      })
    );
  }

  postOrderMessage(orderId: string, message: string): Observable<OrderMessageDto> {
    return this.api.invoke(postMessage, { id: orderId, body: { message } }).pipe(
      tap((msg) => this.messages.update((items) => [...items, msg]))
    );
  }

  loadReturns(orderId: string): void {
    this.api.invoke(getReturns, { id: orderId }).subscribe({ next: (items) => this.returns.set(items ?? []), error: () => this.returns.set([]) });
  }
  loadExchanges(orderId: string): void {
    this.api.invoke(getExchanges, { id: orderId }).subscribe({ next: (items) => this.exchanges.set(items ?? []), error: () => this.exchanges.set([]) });
  }
  loadRefunds(orderId: string): void {
    this.api.invoke(getRefunds, { id: orderId }).subscribe({ next: (items) => this.refunds.set(items ?? []), error: () => this.refunds.set([]) });
  }
  loadAllowedTransitions(orderId: string): void {
    this.api.invoke(getAllowedTransitions, { id: orderId }).subscribe({ next: (res) => this.allowedTransitions.set(res), error: () => this.allowedTransitions.set(null) });
  }

  requestReturn(orderId: string, body: { items: Array<{ orderItemId: string; quantity: number }>; reason?: string; notes?: string }): Observable<ReturnRequestDto> {
    return this.api.invoke(requestReturn, { id: orderId, body }).pipe(tap((item) => this.returns.update((items) => [item, ...items])));
  }

  requestExchange(orderId: string, body: { items: Array<{ orderItemId: string; quantity: number; replacementProductId: string }>; reason?: string; notes?: string }): Observable<ExchangeRequestDto> {
    return this.api.invoke(requestExchange, { id: orderId, body }).pipe(tap((item) => this.exchanges.update((items) => [item, ...items])));
  }

  loadPostPurchase(orderId: string): void {
    this.loadHistory(orderId);
    this.loadMessages(orderId).subscribe();
    this.loadReturns(orderId);
    this.loadExchanges(orderId);
    this.loadRefunds(orderId);
    this.loadAllowedTransitions(orderId);
  }
}

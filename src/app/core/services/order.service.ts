import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
import { OrderDto, ProductDocumentDto, ReorderResult, TrackingDto } from '../../api/models';
import { orderPaymentControllerCancel as cancel } from '../../api/fn/orders/order-payment-controller-cancel';
import { orderControllerGetComplianceDocuments as getComplianceDocuments } from '../../api/fn/orders/order-controller-get-compliance-documents';
import { orderControllerGetOrder as getOrder } from '../../api/fn/orders/order-controller-get-order';
import { orderControllerGetTracking as getTracking } from '../../api/fn/orders/order-controller-get-tracking';
import { orderControllerMyOrdersPage as myOrders } from '../../api/fn/orders/order-controller-my-orders-page';
import { orderControllerReorder as reorder3 } from '../../api/fn/orders/order-controller-reorder';
import { invoiceControllerOrderInvoicePdf as orderInvoicePdf } from '../../api/fn/invoices/invoice-controller-order-invoice-pdf';
import { apiErrorMessage } from '../utils/api-error';
import { downloadBlob } from '../utils/format';
import { CartService } from './cart.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly api = inject(Api);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  readonly orders = signal<OrderDto[]>([]);
  readonly current = signal<OrderDto | null>(null);
  readonly complianceDocuments = signal<ProductDocumentDto[]>([]);
  readonly tracking = signal<TrackingDto | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly downloadingInvoiceId = signal<string | null>(null);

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
    this.loading.set(true);
    this.error.set(null);
    this.api
      .invoke(myOrders, { currency: 'EUR', page: 0, size: 100, sort: ['createdAt,desc'] })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => this.orders.set(result.content ?? []),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Vos commandes sont indisponibles.'))
      });
  }

  loadOne(id: string): void {
    this.loading.set(true);
    this.current.set(null);
    this.api
      .invoke(getOrder, { id, currency: 'EUR' })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (order) => this.current.set(order),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Commande introuvable.'))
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
            'Panier reconstitué avec ajustements',
            warnings.slice(0, 3).join(' · ')
          );
        } else {
          this.toast.success('Articles rajoutés au panier', 'Les prix ont été recalculés selon vos conditions.');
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

  downloadInvoice(orderId: string): void {
    this.downloadingInvoiceId.set(orderId);
    this.api
      .invoke(orderInvoicePdf, { orderId })
      .pipe(finalize(() => this.downloadingInvoiceId.set(null)))
      .subscribe({
        next: (blob) => downloadBlob(blob, `facture-${orderId}.pdf`),
        error: (error: unknown) => this.toast.error('Facture indisponible', apiErrorMessage(error))
      });
  }

  loadComplianceDocuments(orderId: string): void {
    this.api.invoke(getComplianceDocuments, { id: orderId }).subscribe({
      next: (documents) => this.complianceDocuments.set(documents ?? []),
      error: (error: unknown) => this.toast.error('Dossier de conformité indisponible', apiErrorMessage(error))
    });
  }

  loadTracking(orderId: string): void {
    this.api.invoke(getTracking, { id: orderId }).subscribe({
      next: (tracking) => this.tracking.set(tracking),
      error: () => this.tracking.set(null)
    });
  }
}

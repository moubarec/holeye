import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { OrderDto, ProductDocumentDto } from '../../../api/models';
import { MediaApiService } from '../../../core/services/media-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { customerOrderStatusLabel, downloadBlob, formatDate, moneyMinor, numberFr } from '../../../core/utils/format';
import { orderLabel } from '../../../core/utils/order-ref';
import { isInvoiceAvailable } from '../../../core/utils/invoice-availability';
import { carrierLabel, shippingMethodLabel } from '../../../core/utils/carrier';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';

type OrderFilter = 'ALL' | 'OPEN' | 'SHIPPED' | 'CLOSED';

@Component({
  selector: "app-orders",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent, StatusBadgeComponent, EmptyStateComponent, VatNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow text-brass-300">{{ 'Mon compte' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Mes commandes' | translate }}</h1>
          <p class="mt-1 max-w-2xl text-sm text-ink-300">{{ 'Suivez vos expéditions, téléchargez vos factures PDF, réapprovisionnez votre panier et consultez les documents de conformité.' | translate }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a routerLink="/quick-order" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10"><app-icon name="clipboard" [size]="15" />{{ 'Commande rapide' | translate }}</a>
          <a routerLink="/catalog" class="btn-accent"><app-icon name="search" [size]="15" />{{ 'Catalogue' | translate }}</a>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-2">
        @for (item of filters; track item.id) {
          <button type="button" class="chip" [class.chip-active]="filter() === item.id" [attr.aria-pressed]="filter() === item.id" (click)="filter.set(item.id)">
            {{ item.label }}
            <span class="ml-1 rounded-full bg-white/20 px-1.5 text-[10px] font-bold">{{ countFor(item.id) }}</span>
          </button>
        }
        @if (filter() !== 'ALL') {
          <button type="button" class="chip chip-primary" (click)="filter.set('ALL')">
            <app-icon name="x" [size]="11" />{{ 'Réinitialiser' | translate }}</button>
        }
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-ink-200/70 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-sm">
        <label class="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500" for="orderStatus">{{ 'Statut' | translate }}</label>
        <select id="orderStatus" class="input input-sm" [ngModel]="filter()" (ngModelChange)="filter.set($event)" name="filter">
          <option value="ALL">{{ 'Tous' | translate }}</option>
          <option value="OPEN">{{ 'En cours' | translate }}</option>
          <option value="SHIPPED">{{ 'Expédiées' | translate }}</option>
          <option value="CLOSED">{{ 'Clôturées' | translate }}</option>
        </select>

        <label class="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500" for="orderSearch">{{ 'Recherche' | translate }}</label>
        <div class="relative">
          <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="14" /></span>
          <input
            id="orderSearch"
            class="input input-sm pl-8"
            [placeholder]="t('N° de commande, PO, suivi, société')"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            name="search"
          />
        </div>
      </div>

      @if (orders.loading() && orders.orders().length === 0) {
        <div class="mt-5 space-y-3">
          @for (i of [1, 2, 3]; track i) {
            <div class="card flex flex-wrap items-center gap-4 p-4">
              <div class="skeleton h-10 w-10 rounded-xl"></div>
              <div class="flex-1 space-y-2">
                <div class="skeleton h-3 w-1/4"></div>
                <div class="skeleton h-5 w-1/2"></div>
              </div>
              <div class="skeleton h-8 w-24"></div>
            </div>
          }
        </div>
      } @else if (orders.error() && orders.orders().length === 0) {
        <div class="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <span>{{ orders.error() }}</span>
          <button type="button" class="btn-outline btn-sm" (click)="orders.load(true)">{{ 'Réessayer' | translate }}</button>
        </div>
      } @else if (orders.orders().length === 0 && search().trim()) {
        <div class="mt-5 rounded-2xl border border-dashed border-ink-300 bg-white/60 px-6 py-10 text-center text-sm text-ink-500">{{ 'Aucune commande ne correspond à votre recherche.' | translate }}</div>
      } @else if (orders.orders().length === 0) {
        <div class="mt-5">
          <app-empty-state
            icon="box"
            [title]="t('Aucune commande')"
            [message]="'Votre historique de commandes apparaîtra ici après votre première validation de panier.' | translate"
            [actionLabel]="'Découvrir le catalogue' | translate"
            (action)="goCatalog()"
          />
        </div>
      } @else {
        <div class="mt-5 grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
          <div class="space-y-3">
            @for (order of filteredOrders(); track order.id) {
              <article
                class="card cursor-pointer overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-0.5 hover:border-brass-300/70 hover:shadow-lift"
                [class.ring-2]="selected()?.id === order.id"
                [class.ring-brass-400]="selected()?.id === order.id"
                (click)="select(order)"
              >
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div class="flex min-w-0 items-center gap-3">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                      <app-icon name="box" [size]="17" />
                    </span>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <a class="font-mono text-xs font-bold text-ink-900 hover:underline" [routerLink]="['/account/orders', order.id]" [title]="order.id" (click)="$event.stopPropagation()">{{ orderLabel(order) }}</a>
                        <app-status-badge kind="order" [status]="order.status" view="customer" />
                      </div>
                      <p class="mt-0.5 text-[11px] text-ink-500">
                        {{ formatDate(order.createdAt) }} · {{ order.items?.length ?? 0 }} article(s)
                        @if (order.customerPoNumber) { · PO {{ order.customerPoNumber }} }
                      </p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="font-display text-base font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }} <span class="text-[10px] font-bold uppercase text-ink-400">{{ 'TTC' | translate }}</span></p>
                    <p class="text-[10px] text-ink-500">{{ moneyMinor(order.subtotalMinor, order.currency) }} {{ 'HT' | translate }}</p>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-100 bg-ink-50/50 px-4 py-2 text-[10px] text-ink-500">
                  <span class="flex items-center gap-1"><app-icon name="truck" [size]="11" /> {{ shippingMethodLabel(order.shippingMethod) || t('Livraison') }}</span>
                  @if (order.paymentStatus) {
                    <app-status-badge kind="payment" [status]="order.paymentStatus" view="customer" />
                  }
                  @if (order.reverseChargeApplied) {
                    <span class="flex items-center gap-1 text-steel-700"><app-icon name="shield" [size]="11" />{{ 'Autoliquidation' | translate }}</span>
                  }
                  <span class="ml-auto inline-flex items-center gap-0.5 whitespace-nowrap font-semibold text-ink-600">{{ 'Détail' | translate }}<app-icon name="chevron-right" [size]="10" /></span>
                </div>
              </article>
            } @empty {
              <div class="rounded-2xl border border-dashed border-ink-300 bg-white/60 px-6 py-10 text-center text-sm text-ink-500">{{ 'Aucune commande dans cette catégorie.' | translate }}</div>
            }
            @if (orders.hasMore()) {
              <div class="flex justify-center pt-2">
                <button type="button" class="btn-outline" [disabled]="orders.loading()" (click)="orders.loadMore()">
                  {{ orders.loading() ? t('Chargement…') : t('Charger plus') }}
                </button>
              </div>
            }
          </div>

          <aside class="lg:sticky lg:top-20">
            @if (selected(); as order) {
              <div class="card overflow-hidden rounded-3xl">
                <div class="border-b border-white/10 bg-gradient-to-r from-ink-950 via-ink-900 to-[#18243b] px-4 py-4">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <p class="section-title text-sm text-white" [title]="order.id">{{ 'Commande' | translate }} {{ orderLabel(order) }}</p>
                      <p class="mt-0.5 text-[11px] text-ink-300">{{ formatDate(order.createdAt) }}</p>
                    </div>
                    <app-status-badge kind="order" [status]="order.status" view="customer" />
                  </div>
                </div>

                <div class="space-y-3 p-4">
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded-lg border border-ink-200 px-2.5 py-2">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'Paiement' | translate }}</p>
                      <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" view="customer" />
                    </div>
                    <div class="rounded-lg border border-ink-200 px-2.5 py-2">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'Transporteur' | translate }}</p>
                      <p class="mt-1 text-xs font-semibold text-ink-900">{{ carrierLabel(order.shippingCarrier, order.shippingMethod) }}</p>
                    </div>
                  </div>

                  <div class="divide-y divide-ink-100">
                    @for (item of order.items; track item.id) {
                      <div class="flex items-start justify-between gap-3 py-2.5 text-xs">
                        <div class="min-w-0">
                          <p class="truncate font-semibold text-ink-900">{{ item.productName }}</p>
                          <p class="mt-0.5 text-ink-500">{{ numberFr(item.quantity) }} × {{ moneyMinor(item.priceMinor, item.currency) }} {{ 'HT' | translate }}</p>
                        </div>
                        <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ moneyMinor(item.totalMinor, item.currency) }}</span>
                      </div>
                    }

                    <div class="space-y-1 border-t border-ink-200 pt-2.5 text-xs">
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.subtotalMinor, order.currency) }}</span></div>
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.taxAmountMinor, order.currency) }}</span></div>
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'Frais de port' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
                      <div class="flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">{{ 'Total TTC' | translate }}</span><span class="font-display font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
                    </div>

                    @if (order.stackedPromotionCode) {
                      <div class="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-800"><span>{{ 'Code promo cumulé' | translate }}</span><span class="font-mono font-semibold">{{ order.stackedPromotionCode }}</span></div>
                    }
                    @if (order.reverseChargeApplied) {
                      <app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" />
                    }

                    <a class="btn-outline btn-sm mt-3 w-full justify-center" [routerLink]="['/account/orders', order.id]">{{ 'Ouvrir la page détail' | translate }}</a>
                    <div class="grid grid-cols-2 gap-1.5">
                      @if (isInvoiceAvailable(order.status)) {
                        <button type="button" class="btn-outline btn-sm" [disabled]="orders.downloadingInvoiceId() === order.id" (click)="downloadInvoice(order.id)">
                          @if (orders.downloadingInvoiceId() === order.id) {
                            <span class="h-3 w-3 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                          } @else {
                            <app-icon name="download" [size]="13" />
                          }
                          Facture PDF
                        </button>
                      }
                      <button type="button" class="btn-primary btn-sm" [class.col-span-2]="!isInvoiceAvailable(order.status)" [disabled]="orders.busy()" (click)="reorder(order)">
                        <app-icon name="cart" [size]="13" />{{ 'Réapprovisionner' | translate }}</button>
                      @if (canCancel(order)) {
                        <button type="button" class="btn-ghost btn-sm col-span-2 text-red-600 hover:bg-red-50" [disabled]="orders.busy()" (click)="cancel(order)">
                          <app-icon name="x" [size]="13" />{{ 'Annuler la commande' | translate }}</button>
                      }
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">{{ 'Factures & conformité' | translate }}</p>
                <p class="mt-2">{{ 'Sélectionnez une commande pour télécharger sa facture PDF, suivre le colis et récupérer les certificats produits.' | translate }}</p>
                <div class="mt-3 space-y-1.5 text-[11px]">
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Facture PDF avec SIRET et TVA' | translate }}</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Certificats 316L / REACH' | translate }}</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Réapprovisionnement en un clic' | translate }}</p>
                </div>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class OrdersComponent {
  readonly t = tr;
  readonly isInvoiceAvailable = isInvoiceAvailable;
  private readonly confirmDialog = inject(ConfirmService);
  readonly orders = inject(OrderService);
  private readonly cart = inject(CartService);
  private readonly mediaApi = inject(MediaApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly formatDate = formatDate;
  readonly orderLabel = orderLabel;
  readonly carrierLabel = carrierLabel;
  readonly shippingMethodLabel = shippingMethodLabel;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<OrderFilter>('ALL');
  readonly search = signal('');

  readonly selected = signal<OrderDto | null>(null);

  readonly filters: Array<{ id: OrderFilter; label: string }> = [
    { id: 'ALL', label: tr("Toutes") },
    { id: 'OPEN', label: tr("En cours") },
    { id: 'SHIPPED', label: tr("Expédiées") },
    { id: 'CLOSED', label: tr("Clôturées") }
  ];

  readonly filteredOrders = computed(() => {
    const filter = this.filter();
    return this.orders.sortedOrders().filter((order) => {
      const status = order.status ?? '';
      if (filter === 'ALL') return true;
      if (filter === 'OPEN') return !['SHIPPED', 'DELIVERED', 'CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED'].includes(status);
      if (filter === 'SHIPPED') return ['SHIPPED', 'PARTIALLY_SHIPPED', 'DELIVERED'].includes(status);
      return ['CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED'].includes(status);
    });
  });

  /** Client-side filter applied on top of server‑side results. */
  readonly filteredOrdersWithServer = computed(() => {
    const serverFilter = this.orders.filterByStatus();
    if (!serverFilter) return this.orders.orders();
    if (this.filter() === 'ALL') return this.orders.orders().filter((o) => o.status === serverFilter);
    const status = serverFilter;
    return this.orders.orders().filter((order) => order.status === status);
  });

  constructor() {
    this.orders.load();
    effect(() => {
      const list = this.orders.sortedOrders();
      if (list.length === 0) return;
      if (!this.selected() || !list.some((order) => order.id === this.selected()?.id)) {
        this.select(list[0]);
      }
    });

    // The status chips (OPEN/SHIPPED/CLOSED) are client-side groups, not backend statuses:
    // never forward them as `status` to the API. Only the search term is sent server-side
    // (debounced), which reloads the first page.
    let first = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect((onCleanup) => {
      const s = this.search().trim();
      if (first) { first = false; return; }
      timer = setTimeout(() => {
        this.orders.filterSearch.set(s);
        this.orders.load(true);
      }, 300);
      onCleanup(() => clearTimeout(timer));
    });
  }

  countFor(filter: OrderFilter): number {
    if (filter === 'ALL') return this.orders.orders().length;
    const statuses =
      filter === 'OPEN'
        ? null
        : filter === 'SHIPPED'
          ? ['SHIPPED', 'PARTIALLY_SHIPPED', 'DELIVERED']
          : ['CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED'];
    return this.orders.orders().filter((order) => {
      if (statuses === null) {
        return !['SHIPPED', 'DELIVERED', 'CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED'].includes(order.status ?? '');
      }
      return statuses.includes(order.status ?? '');
    }).length;
  }

  select(order: OrderDto): void {
    this.selected.set(order);
    this.orders.complianceDocuments.set([]);
    this.orders.tracking.set(null);
    if (order.id) {
      this.orders.loadTracking(order.id);
      this.orders.loadComplianceDocuments(order.id);
    }
  }

  canCancel(order: OrderDto): boolean {
    // Backend (OrderStatusTransitionValidator): CANCELLED is reachable only before payment.
    return ['CREATED', 'PENDING_PAYMENT', 'MANUAL_REVIEW', 'ON_HOLD'].includes((order.status ?? '').toUpperCase());
  }

  downloadInvoice(id: string | undefined): void {
    if (!id) return;
    this.orders.downloadInvoice(id);
  }

  reorder(order: OrderDto): void {
    if (!order.id) return;
    this.orders.reorder(order.id).subscribe({
      next: () => {
        this.cart.load(true);
        void this.router.navigate(['/cart']);
      },
      error: (error: unknown) => this.toast.error(tr("Réapprovisionnement impossible"), apiErrorMessage(error))
    });
  }

  async cancel(order: OrderDto): Promise<void> {
    if (!order.id) return;
    if (!(await this.confirmDialog.confirm(tr("Confirmer l’annulation de cette commande ?")))) return;
    this.orders.cancelOrder(order.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.info(tr("Commande annulée"), `${order.id} — ${customerOrderStatusLabel(updated.status ?? undefined)}`);
      },
      error: (error: unknown) => this.toast.error(tr("Annulation impossible"), apiErrorMessage(error))
    });
  }

  downloadDocument(document: ProductDocumentDto): void {
    if (document.mediaId) {
      this.mediaApi.getMetadata(document.mediaId).subscribe({
        next: (media) => {
          const extension = this.fileExtension(media.mimeType ?? undefined, media.fileName ?? undefined);
          const fallback = `${document.code ?? document.title ?? "document"}${extension}`;
          this.mediaApi.downloadNamed(document.mediaId as string, fallback).subscribe({
            next: ({ blob, filename }) => {
              if (!downloadBlob(blob, filename)) {
                this.toast.error(tr("Document indisponible"), tr("Le fichier retourné est vide."));
              }
            },
            error: (error: unknown) => this.toast.error(tr("Document indisponible"), apiErrorMessage(error))
          });
        },
        error: (error: unknown) => this.toast.error(tr("Document indisponible"), apiErrorMessage(error))
      });
      return;
    }
    this.toast.error(
      tr("Document indisponible"),
      tr("Aucun fichier binaire n’est associé à ce document. Contactez notre équipe pour obtenir le certificat.")
    );
  }

  private fileExtension(mimeType: string | undefined, fileName: string | undefined): string {
    const nameExtension = fileName?.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '';
    if (nameExtension) return nameExtension;
    const mimeExtensions: Record<string, string> = {
      'application/pdf': ".pdf",
      'application/msword': ".doc",
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ".docx"
    };
    return mimeType ? mimeExtensions[mimeType] ?? '' : '';
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }
}
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { OrderDto, ProductDocumentDto } from '../../../api/models';
import { MediaApiService } from '../../../core/services/media-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { downloadBlob, formatDate, moneyMinor, numberFr, orderStatusLabel } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';

type OrderFilter = 'ALL' | 'OPEN' | 'SHIPPED' | 'CLOSED';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [RouterLink, IconComponent, StatusBadgeComponent, EmptyStateComponent, VatNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Mon compte</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Mes commandes</h1>
          <p class="mt-1 max-w-2xl text-sm text-ink-500">
            Suivez vos expéditions, téléchargez vos factures PDF, réapprovisionnez votre panier et consultez les documents de conformité.
          </p>
        </div>
        <div class="flex gap-2">
          <a routerLink="/quick-order" class="btn-outline"><app-icon name="clipboard" [size]="15" /> Commande rapide</a>
          <a routerLink="/catalog" class="btn-primary"><app-icon name="search" [size]="15" /> Catalogue</a>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-2">
        @for (item of filters; track item.id) {
          <button type="button" class="chip" [class.chip-active]="filter() === item.id" (click)="filter.set(item.id)">
            {{ item.label }}
            <span class="ml-1 rounded-full bg-white/20 px-1.5 text-[10px] font-bold">{{ countFor(item.id) }}</span>
          </button>
        }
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
      } @else if (orders.orders().length === 0) {
        <div class="mt-5">
          <app-empty-state
            icon="box"
            title="Aucune commande"
            message="Votre historique de commandes apparaîtra ici après votre première validation de panier."
            actionLabel="Découvrir le catalogue"
            (action)="goCatalog()"
          />
        </div>
      } @else {
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div class="space-y-3">
            @for (order of filteredOrders(); track order.id) {
              <article
                class="card cursor-pointer overflow-hidden transition hover:border-ink-300 hover:shadow-lift"
                [class.ring-2]="selected()?.id === order.id"
                [class.ring-ink-900]="selected()?.id === order.id"
                (click)="select(order)"
              >
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div class="flex min-w-0 items-center gap-3">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                      <app-icon name="box" [size]="17" />
                    </span>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <a class="font-mono text-xs font-bold text-ink-900 hover:underline" [routerLink]="['/account/orders', order.id]" (click)="$event.stopPropagation()">{{ order.id }}</a>
                        <app-status-badge kind="order" [status]="order.status" />
                      </div>
                      <p class="mt-0.5 text-[11px] text-ink-500">
                        {{ formatDate(order.createdAt) }} · {{ order.items?.length ?? 0 }} article(s)
                        @if (order.customerPoNumber) { · PO {{ order.customerPoNumber }} }
                      </p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="font-display text-base font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }} <span class="text-[10px] font-bold uppercase text-ink-400">TTC</span></p>
                    <p class="text-[10px] text-ink-500">{{ moneyMinor(order.subtotalMinor, order.currency) }} HT</p>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-100 bg-ink-50/50 px-4 py-2 text-[10px] text-ink-500">
                  <span class="flex items-center gap-1"><app-icon name="truck" [size]="11" /> {{ order.shippingMethod || 'Livraison' }}</span>
                  <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                  @if (order.reverseChargeApplied) {
                    <span class="flex items-center gap-1 text-steel-700"><app-icon name="shield" [size]="11" /> Autoliquidation</span>
                  }
                  <span class="ml-auto font-semibold text-ink-600">Détail <app-icon name="chevron-right" [size]="10" class="inline" /></span>
                </div>
              </article>
            } @empty {
              <div class="rounded-2xl border border-dashed border-ink-300 bg-white/60 px-6 py-10 text-center text-sm text-ink-500">
                Aucune commande dans cette catégorie.
              </div>
            }
            @if (orders.hasMore()) {
              <div class="flex justify-center pt-2">
                <button type="button" class="btn-outline" [disabled]="orders.loading()" (click)="orders.loadMore()">
                  {{ orders.loading() ? 'Chargement…' : 'Charger plus' }}
                </button>
              </div>
            }
          </div>

          <aside class="lg:sticky lg:top-20">
            @if (selected(); as order) {
              <div class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <p class="section-title text-sm">Commande {{ order.id }}</p>
                      <p class="mt-0.5 text-[11px] text-ink-500">{{ formatDate(order.createdAt) }}</p>
                    </div>
                    <app-status-badge kind="order" [status]="order.status" />
                  </div>
                </div>

                <div class="space-y-3 p-4">
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded-lg border border-ink-200 px-2.5 py-2">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">Paiement</p>
                      <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                    </div>
                    <div class="rounded-lg border border-ink-200 px-2.5 py-2">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">Transport</p>
                      <p class="mt-0.5 truncate font-semibold text-ink-900">{{ order.shippingCarrier || '—' }}</p>
                    </div>
                  </div>

                  <div class="divide-y divide-ink-100">
                    @for (item of order.items; track item.id) {
                      <div class="flex items-start justify-between gap-3 py-2.5 text-xs">
                        <div class="min-w-0">
                          <p class="truncate font-semibold text-ink-900">{{ item.productName }}</p>
                          <p class="mt-0.5 text-ink-500">{{ numberFr(item.quantity) }} × {{ moneyMinor(item.priceMinor, item.currency) }} HT</p>
                        </div>
                        <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ moneyMinor(item.totalMinor, item.currency) }}</span>
                      </div>
                    }
                  </div>

                  <div class="space-y-1 border-t border-ink-200 pt-2.5 text-xs">
                    <div class="flex justify-between"><span class="text-ink-500">Sous-total HT</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.subtotalMinor, order.currency) }}</span></div>
                    <div class="flex justify-between"><span class="text-ink-500">TVA</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.taxAmountMinor, order.currency) }}</span></div>
                    <div class="flex justify-between"><span class="text-ink-500">Frais de port</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
                    <div class="flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">Total TTC</span><span class="font-display font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
                  </div>

                  @if (order.reverseChargeApplied) {
                    <app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" />
                  }

                  <a class="btn-outline btn-sm col-span-2" [routerLink]="['/account/orders', order.id]">Ouvrir la page détail</a>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" class="btn-outline btn-sm" [disabled]="orders.downloadingInvoiceId() === order.id" (click)="downloadInvoice(order.id)">
                      @if (orders.downloadingInvoiceId() === order.id) {
                        <span class="h-3 w-3 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                      } @else {
                        <app-icon name="download" [size]="13" />
                      }
                      Facture PDF
                    </button>
                    <button type="button" class="btn-primary btn-sm" [disabled]="orders.busy()" (click)="reorder(order)">
                      <app-icon name="cart" [size]="13" /> Réapprovisionner
                    </button>
                    @if (canCancel(order)) {
                      <button type="button" class="btn-ghost btn-sm col-span-2 text-red-600 hover:bg-red-50" [disabled]="orders.busy()" (click)="cancel(order)">
                        <app-icon name="x" [size]="13" /> Annuler la commande
                      </button>
                    }
                  </div>

                  <!-- Suivi -->
                  @if (orders.tracking(); as tracking) {
                    @if (tracking.shipments.length > 0) {
                      <div class="border-t border-ink-200 pt-3">
                        <p class="label">Suivi d’expédition</p>
                        @for (shipment of tracking.shipments; track shipment.id) {
                          <div class="rounded-lg bg-ink-50 p-2.5 text-[11px]">
                            <div class="flex flex-wrap items-center justify-between gap-1">
                              <span class="font-semibold text-ink-800">{{ shipment.carrier || 'Transporteur' }}</span>
                              <app-status-badge kind="shipment" [status]="shipment.status" />
                            </div>
                            @if (shipment.trackingNumber) {
                              <p class="mt-1 font-mono text-[10px] text-ink-500">{{ shipment.trackingNumber }}</p>
                            }
                            @for (event of shipment.trackingEvents; track event.id) {
                              <p class="mt-1 flex items-start gap-1.5 leading-relaxed text-ink-600">
                                <span class="mt-1 h-1 w-1 shrink-0 rounded-full bg-ink-400"></span>
                                <span>{{ event.description }} <span class="text-ink-400">— {{ formatDate(event.occurredAt) }}</span></span>
                              </p>
                            }
                          </div>
                        }
                      </div>
                    }
                  }

                  <!-- Conformité -->
                  @if (orders.complianceDocuments().length > 0) {
                    <div class="border-t border-ink-200 pt-3">
                      <p class="label">Documents de conformité</p>
                      <div class="space-y-1">
                        @for (document of orders.complianceDocuments(); track document.id) {
                          <button type="button" class="flex w-full items-center gap-2 rounded-lg border border-ink-200 px-2.5 py-1.5 text-left text-[11px] hover:border-ink-400 hover:bg-ink-50" (click)="downloadDocument(document)">
                            <app-icon name="file" [size]="12" class="shrink-0 text-ink-400" />
                            <span class="min-w-0 flex-1 truncate font-semibold text-ink-700">{{ document.title }}</span>
                            <app-icon name="download" [size]="12" class="shrink-0 text-ink-400" />
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">Factures & conformité</p>
                <p class="mt-2">Sélectionnez une commande pour télécharger sa facture PDF, suivre le colis et récupérer les certificats produits.</p>
                <div class="mt-3 space-y-1.5 text-[11px]">
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Facture PDF avec SIRET et TVA</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Certificats 316L / REACH</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Réapprovisionnement en un clic</p>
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
  readonly orders = inject(OrderService);
  private readonly cart = inject(CartService);
  private readonly mediaApi = inject(MediaApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<OrderFilter>('ALL');
  readonly selected = signal<OrderDto | null>(null);

  readonly filters: Array<{ id: OrderFilter; label: string }> = [
    { id: 'ALL', label: 'Toutes' },
    { id: 'OPEN', label: 'En cours' },
    { id: 'SHIPPED', label: 'Expédiées' },
    { id: 'CLOSED', label: 'Clôturées' }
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

  constructor() {
    this.orders.load();
    effect(() => {
      const list = this.orders.sortedOrders();
      if (list.length === 0) return;
      if (!this.selected() || !list.some((order) => order.id === this.selected()?.id)) {
        this.select(list[0]);
      }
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
    return ['CREATED', 'PENDING_PAYMENT', 'ON_HOLD', 'PAID', 'VALIDATED'].includes(order.status ?? '');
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
      error: (error: unknown) => this.toast.error('Réapprovisionnement impossible', apiErrorMessage(error))
    });
  }

  cancel(order: OrderDto): void {
    if (!order.id) return;
    this.orders.cancelOrder(order.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.info('Commande annulée', `${order.id} — ${orderStatusLabel(updated.status ?? undefined)}`);
      },
      error: (error: unknown) => this.toast.error('Annulation impossible', apiErrorMessage(error))
    });
  }

  downloadDocument(document: ProductDocumentDto): void {
    if (document.mediaId) {
      this.mediaApi.getMetadata(document.mediaId).subscribe({
        next: (media) => {
          const extension = this.fileExtension(media.mimeType ?? undefined, media.fileName ?? undefined);
          const fallback = `${document.code ?? document.title ?? 'document'}${extension}`;
          this.mediaApi.downloadNamed(document.mediaId as string, fallback).subscribe({
            next: ({ blob, filename }) => {
              if (!downloadBlob(blob, filename)) {
                this.toast.error('Document indisponible', 'Le fichier retourné est vide.');
              }
            },
            error: (error: unknown) =>
              this.toast.error('Document indisponible', apiErrorMessage(error))
          });
        },
        error: (error: unknown) =>
          this.toast.error('Document indisponible', apiErrorMessage(error))
      });
      return;
    }
    this.toast.error(
      'Document indisponible',
      'Aucun fichier binaire n’est associé à ce document. Contactez notre équipe pour obtenir le certificat.'
    );
  }

  private fileExtension(mimeType: string | undefined, fileName: string | undefined): string {
    const nameExtension = fileName?.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '';
    if (nameExtension) return nameExtension;
    const mimeExtensions: Record<string, string> = {
      'application/pdf': '.pdf',
      'application/msword': '.doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
    };
    return mimeType ? mimeExtensions[mimeType] ?? '' : '';
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }
}

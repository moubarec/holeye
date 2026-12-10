import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { OrderService } from '../../../core/services/order.service';
import { OrderDto } from '../../../api/models';
import { formatDate, minorToMajor, money, moneyMinor, numberFr, paymentMethodLabel } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';

type OrderFilter = 'ALL' | 'OPEN' | 'PAID' | 'SHIPPED' | 'CLOSED';

@Component({
  selector: 'app-b2b-orders',
  standalone: true,
  imports: [FormsModule, IconComponent, StatusBadgeComponent, EmptyStateComponent, VatNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Commandes B2B</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Suivi & encours clients</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">
            Consultez les commandes professionnelles, les conditions de règlement, l’autoliquidation et les factures PDF.
          </p>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ numberFr(admin.gmv(), 2) }} €</span> <span class="text-ink-500">volume TTC</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ openCount() }}</span> <span class="text-ink-500">en cours</span></span>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap gap-2">
          @for (item of filters; track item.id) {
            <button type="button" class="chip" [class.chip-active]="filter() === item.id" (click)="filter.set(item.id)">
              {{ item.label }}
              <span class="ml-1 rounded-full bg-white/20 px-1.5 text-[10px] font-bold">{{ countFor(item.id) }}</span>
            </button>
          }
        </div>
        <div class="relative">
          <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="13" /></span>
          <input class="input input-sm w-64 pl-8" placeholder="N° commande, société, PO, suivi…" [ngModel]="search()" (ngModelChange)="search.set($event)" name="orderSearch" />
        </div>
      </div>

      @if (admin.loading() && admin.orders().length === 0) {
        <div class="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div class="skeleton h-80 rounded-2xl"></div>
          <div class="skeleton h-80 rounded-2xl"></div>
        </div>
      } @else if (admin.orders().length === 0) {
        <app-empty-state
          icon="box"
          title="Aucune commande B2B"
          message="Les commandes validées par vos clients professionnels apparaîtront ici."
        />
      } @else {
        <div class="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-500">
              {{ filteredOrders().length }} commande(s) — {{ money(filteredValue()) }} TTC
            </div>
            <div class="overflow-x-auto">
              <table class="table-dense min-w-[720px]">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Client</th>
                    <th>Statut</th>
                    <th>Paiement</th>
                    <th class="text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  @for (order of filteredOrders(); track order.id) {
                    <tr class="cursor-pointer" [class.bg-ink-50]="selected()?.id === order.id" (click)="select(order)">
                      <td>
                        <p class="font-mono text-xs font-bold text-ink-900">{{ order.id }}</p>
                        <p class="mt-0.5 text-[10px] text-ink-500">{{ formatDate(order.createdAt) }}</p>
                        @if (order.customerPoNumber) {
                          <p class="text-[10px] text-ink-400">PO {{ order.customerPoNumber }}</p>
                        }
                      </td>
                      <td>
                        <p class="text-xs font-semibold text-ink-800">{{ order.buyerCompanyName || 'Client B2B' }}</p>
                        <p class="mt-0.5 text-[10px] text-ink-400">{{ order.items?.length ?? 0 }} ligne(s)</p>
                      </td>
                      <td><app-status-badge kind="order" [status]="order.status" /></td>
                      <td>
                        <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                        <p class="mt-0.5 text-[10px] text-ink-400">{{ manualLabel(order) }}</p>
                      </td>
                      <td class="text-right">
                        <p class="text-xs font-bold tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</p>
                        <p class="text-[10px] text-ink-400">TTC</p>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="py-10 text-center text-xs text-ink-500">Aucune commande dans cette catégorie.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="border-t border-ink-200 bg-ink-50/50 px-4 py-2.5 text-[10px] leading-relaxed text-ink-500">
              Recherche et filtres appliqués sur les {{ admin.orders().length }} commandes chargées via
              <code class="font-mono">POST /admin/orders/search</code>.
            </div>
          </section>

          <aside class="xl:sticky xl:top-20">
            @if (selected(); as order) {
              <div class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <p class="section-title truncate text-sm">Commande {{ order.id }}</p>
                      <p class="mt-0.5 text-[11px] text-ink-500">{{ formatDate(order.createdAt, true) }}</p>
                    </div>
                    <app-status-badge kind="order" [status]="order.status" />
                  </div>
                </div>

                <div class="space-y-3 p-4">
                  <div class="grid grid-cols-2 gap-2">
                    <div class="rounded-lg border border-ink-200 p-2.5">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">Client</p>
                      <p class="mt-0.5 truncate text-xs font-bold text-ink-900">{{ order.buyerCompanyName || '—' }}</p>
                      <p class="mt-0.5 font-mono text-[10px] text-ink-500">{{ order.buyerSiret || 'SIRET non renseigné' }}</p>
                    </div>
                    <div class="rounded-lg border border-ink-200 p-2.5">
                      <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">Paiement</p>
                      <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                      <p class="mt-0.5 text-[10px] text-ink-500">{{ paymentLabel(order) }}</p>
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
                    <div class="flex justify-between"><span class="text-ink-500">Livraison</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
                    <div class="flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">Total TTC</span><span class="font-display font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
                  </div>

                  @if (order.reverseChargeApplied) {
                    <app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" />
                  }

                  <div class="rounded-lg bg-ink-50 p-2.5 text-[11px]">
                    <p class="label">Expédition</p>
                    <p class="mt-0.5 font-semibold text-ink-900">{{ order.shippingCarrier || '—' }} · {{ order.shippingMethod || 'Standard' }}</p>
                    @if (order.trackingNumber) {
                      <p class="mt-0.5 font-mono text-[10px] text-ink-500">{{ order.trackingNumber }}</p>
                    }
                    @if (order.customerPoNumber) {
                      <p class="mt-1 text-[10px] text-ink-400">Référence acheteur : {{ order.customerPoNumber }}</p>
                    }
                  </div>

                  <button type="button" class="btn-outline w-full" [disabled]="!order.id || orders.downloadingInvoiceId() === order.id" (click)="downloadInvoice(order)">
                    @if (orders.downloadingInvoiceId() === order.id) {
                      <span class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                      Génération…
                    } @else {
                      <app-icon name="download" [size]="14" /> Facture PDF
                    }
                  </button>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">Pilotage des encours</p>
                <p class="mt-2">Sélectionnez une commande pour consulter les lignes, les conditions de règlement et télécharger la facture.</p>
                <div class="mt-3 space-y-1.5 text-[11px]">
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Autoliquidation UE</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Paiement à terme</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" /> Facture PDF conforme</p>
                </div>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class B2bOrdersComponent {
  readonly admin = inject(AdminB2bService);
  readonly orders = inject(OrderService);

  readonly formatDate = formatDate;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<OrderFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<OrderDto | null>(null);

  readonly filters: Array<{ id: OrderFilter; label: string }> = [
    { id: 'ALL', label: 'Toutes' },
    { id: 'OPEN', label: 'En cours' },
    { id: 'PAID', label: 'Payées' },
    { id: 'SHIPPED', label: 'Expédiées' },
    { id: 'CLOSED', label: 'Clôturées' }
  ];

  readonly openCount = computed(
    () => this.admin.orders().filter((order) => !this.isClosed(order)).length
  );

  readonly filteredOrders = computed(() => {
    const filter = this.filter();
    const search = this.search().trim().toLowerCase();
    return [...this.admin.orders()]
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .filter((order) => {
        if (!this.matchesFilter(order, filter)) return false;
        if (!search) return true;
        const haystack = `${order.id ?? ''} ${order.buyerCompanyName ?? ''} ${order.buyerSiret ?? ''} ${order.customerPoNumber ?? ''} ${order.trackingNumber ?? ''}`.toLowerCase();
        return haystack.includes(search);
      });
  });

  readonly filteredValue = computed(() =>
    this.filteredOrders().reduce(
      (sum, order) => sum + (minorToMajor(order.totalMinor, order.currency ?? undefined) ?? 0),
      0
    )
  );

  constructor() {
    if (this.admin.orders().length === 0) this.admin.loadAll();
    effect(() => {
      const list = this.admin.orders();
      if (list.length === 0) return;
      const current = this.selected();
      if (!current || !list.some((order) => order.id === current.id)) {
        this.select([...list].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]);
      } else {
        const refreshed = list.find((order) => order.id === current.id);
        if (refreshed) this.selected.set(refreshed);
      }
    });
  }

  countFor(filter: OrderFilter): number {
    return this.admin.orders().filter((order) => this.matchesFilter(order, filter)).length;
  }

  manualLabel(order: OrderDto): string {
    return order.manualPaymentMethod ? this.manualPaymentLabel(order.manualPaymentMethod) : '—';
  }

  paymentLabel(order: OrderDto): string {
    return `${paymentMethodLabel(order.paymentMethod ?? undefined)}${order.manualPaymentMethod ? ` · ${this.manualPaymentLabel(order.manualPaymentMethod)}` : ''}`;
  }

  select(order: OrderDto): void {
    this.selected.set(order);
  }

  downloadInvoice(order: OrderDto): void {
    if (!order.id) return;
    this.orders.downloadInvoice(order.id);
  }

  private matchesFilter(order: OrderDto, filter: OrderFilter): boolean {
    const status = order.status ?? '';
    if (filter === 'ALL') return true;
    if (filter === 'OPEN') return !this.isClosed(order);
    if (filter === 'PAID') return ['PAID', 'VALIDATED', 'PICKING', 'PACKED', 'PARTIALLY_SHIPPED'].includes(status);
    if (filter === 'SHIPPED') return ['SHIPPED', 'DELIVERED', 'PARTIALLY_SHIPPED'].includes(status);
    return this.isClosed(order);
  }

  private isClosed(order: OrderDto): boolean {
    return ['CLOSED', 'CANCELLED', 'REFUNDED', 'RETURNED', 'DELIVERED'].includes(order.status ?? '');
  }

  private manualPaymentLabel(value: NonNullable<OrderDto['manualPaymentMethod']>): string {
    switch (value) {
      case 'WIRE_TRANSFER':
        return 'Virement';
      case 'INVOICE':
        return 'Facture à réception';
      case 'NET_30':
        return 'NET 30';
      case 'NET_60':
        return 'NET 60';
      default:
        return 'Autre';
    }
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSupportService } from '../../../core/services/admin-support.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { createAutoRefresh } from '../../../core/utils/auto-refresh';
import { majorToMinor, formatDate, moneyMinor, paymentStatusLabel } from '../../../core/utils/format';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { OrderDto } from '../../../api/models';

@Component({
  selector: 'app-b2b-support-orders',
  standalone: true,
  imports: [FormsModule, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">Support</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Commandes support</h1>
        <p class="mt-1 text-sm text-ink-500">Consultez le dossier complet d’une commande, répondez au client et enregistrez un remboursement.</p>
      </div>

      <div class="grid items-start gap-5 xl:grid-cols-[0.9fr_1.6fr]">
        <section class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
            <p class="section-title text-sm">Toutes les commandes</p>
            <input class="input input-sm" placeholder="Filtrer cette page (ID, société…)" [ngModel]="search()" (ngModelChange)="search.set($event)" name="search" />
            <div class="flex flex-wrap items-center gap-1.5">
              <select class="input input-sm w-auto" name="supportOrderSort" [ngModel]="support.orderSort()" (ngModelChange)="support.setOrderSort($event)">
                <option value="createdAt,desc">Plus récentes</option>
                <option value="createdAt,asc">Plus anciennes</option>
                <option value="status,asc">Statut (A–Z)</option>
                <option value="totalMinor,desc">Montant décroissant</option>
              </select>
              <select class="input input-sm w-auto" name="supportOrderPageSize" [ngModel]="support.orderPageSize()" (ngModelChange)="support.setOrderPageSize(+$event)">
                <option [ngValue]="10">10</option>
                <option [ngValue]="20">20</option>
                <option [ngValue]="50">50</option>
                <option [ngValue]="100">100</option>
              </select>
              <button class="btn-ghost text-[11px]" type="button" [disabled]="support.orderLoading()" (click)="refresh()">Actualiser</button>
              <label class="flex items-center gap-1 text-[11px] text-ink-600">
                <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" /> Auto (30 s)
              </label>
            </div>
          </div>
          <div class="divide-y divide-ink-100">
            @for (order of filteredOrders(); track order.id) {
              <button class="block w-full px-4 py-3 text-left hover:bg-ink-50" type="button" (click)="select(order)">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-sm font-semibold text-ink-900">{{ order.id }}</span>
                  <span class="shrink-0 text-xs font-bold tabular-nums text-ink-800">{{ moneyMinor(order.totalMinor, order.currency) }}</span>
                </div>
                <div class="mt-1 flex items-center justify-between gap-2">
                  <span class="truncate text-[11px] text-ink-500">{{ order.buyerCompanyName || 'Client' }} · {{ formatDate(order.createdAt) }}</span>
                  <app-status-badge kind="order" [status]="order.status" />
                </div>
              </button>
            } @empty { <p class="p-4 text-sm text-ink-500">{{ support.orderLoading() ? 'Chargement…' : 'Aucune commande.' }}</p> }
          </div>
          <div class="flex items-center justify-between gap-2 border-t border-ink-200 px-4 py-2 text-[10px] text-ink-500">
            <span>Page {{ support.orderPage() + 1 }} / {{ support.orderTotalPages() }} · {{ support.orderTotalElements() }} commandes</span>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.orderLoading() || support.orderPage() === 0" (click)="goToPage(support.orderPage() - 1)">Précédent</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.orderLoading() || support.orderPage() + 1 >= support.orderTotalPages()" (click)="goToPage(support.orderPage() + 1)">Suivant</button>
            </span>
          </div>
        </section>

        <section class="card overflow-hidden">
          @if (support.currentOrder(); as order) {
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p class="section-title text-sm">Commande {{ order.id }}</p>
                  <p class="mt-1 text-[11px] text-ink-500">Créée le {{ formatDate(order.createdAt, true) }}</p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <app-status-badge kind="order" [status]="order.status" />
                  <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ paymentStatusLabel(order.paymentStatus ?? undefined) }}</span>
                </div>
              </div>
              <div class="grid gap-2 text-[11px] text-ink-600 sm:grid-cols-2">
                <p><span class="font-semibold">Société :</span> {{ order.buyerCompanyName || '—' }}</p>
                <p><span class="font-semibold">SIRET :</span> {{ order.buyerSiret || '—' }}</p>
                <p><span class="font-semibold">TVA :</span> {{ order.buyerVatNumber || '—' }}</p>
                <p><span class="font-semibold">Bon de commande :</span> {{ order.customerPoNumber || '—' }}</p>
                <p><span class="font-semibold">Risque :</span> {{ order.riskLevel || '—' }} @if (order.fraudScore !== null && order.fraudScore !== undefined) { ({{ order.fraudScore }}) }</p>
                <p><span class="font-semibold">Total :</span> {{ moneyMinor(order.totalMinor, order.currency) }}</p>
              </div>
              @if (support.orderCustomer(); as customer) {
                <p class="text-[11px] text-ink-600">
                  <span class="font-semibold">Contact :</span> {{ customer.firstName }} {{ customer.lastName }}
                  @if (customer.email) { · <a class="text-primary-700 underline" [href]="'mailto:' + customer.email">{{ customer.email }}</a> }
                  @if (customer.phone) { · {{ customer.phone }} }
                </p>
              }
            </div>

            <div class="max-h-[34rem] space-y-4 overflow-auto p-4">
              <div>
                <p class="label">Lignes de commande</p>
                <div class="mt-2 divide-y divide-ink-100 rounded-lg border border-ink-200">
                  @for (item of order.items ?? []; track item.id) {
                    <div class="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span class="min-w-0 truncate text-ink-800">{{ item.productName }} <span class="text-ink-500">×{{ item.quantity }}</span></span>
                      <span class="shrink-0 font-semibold tabular-nums text-ink-700">{{ moneyMinor(item.priceMinor, order.currency) }}</span>
                    </div>
                  } @empty { <p class="p-3 text-xs text-ink-500">Aucune ligne.</p> }
                </div>
              </div>

              <div>
                <p class="label">Historique de statut</p>
                <div class="mt-2 space-y-1 border-l border-ink-200 pl-3">
                  @for (entry of support.orderHistory(); track $index) {
                    <p class="text-[11px] text-ink-600"><span class="font-semibold">{{ entry.status }}</span> · {{ formatDate(entry.changedAt, true) }} <span class="text-ink-400">{{ entry.reason || '' }}</span></p>
                  } @empty { <p class="text-[11px] text-ink-500">Aucun historique.</p> }
                </div>
              </div>

              <div>
                <p class="label">Messages</p>
                <div #orderMessages class="mt-2 space-y-2">
                  @for (message of support.orderMessages(); track message.id) {
                    <div class="rounded-lg bg-ink-50 p-2.5 text-xs">
                      <p class="text-[10px] font-semibold text-ink-700">{{ message.senderName || message.senderType || 'Message' }} · {{ formatDate(message.createdAt, true) }}</p>
                      <p class="mt-1 text-ink-800">{{ message.message }}</p>
                    </div>
                  } @empty { <p class="text-[11px] text-ink-500">Aucun message.</p> }
                </div>
                <form class="mt-2 flex gap-2" (submit)="reply($event, order.id)">
                  <input class="input input-sm flex-1" placeholder="Répondre au client…" [ngModel]="replyText()" (ngModelChange)="replyText.set($event)" name="supportOrderReply" />
                  <button class="btn-secondary btn-sm" type="submit" [disabled]="support.saving() || !replyText().trim()">Envoyer</button>
                </form>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <p class="label">Retours</p>
                  <div class="mt-2 space-y-1">
                    @for (item of support.orderReturns(); track item.id) {
                      <p class="rounded bg-ink-50 p-2 text-[11px] text-ink-600"><span class="font-semibold">{{ item.status }}</span> · {{ item.reason || 'Sans motif' }} · {{ formatDate(item.createdAt) }}</p>
                    } @empty { <p class="text-[11px] text-ink-500">Aucun retour.</p> }
                  </div>
                </div>
                <div>
                  <p class="label">Échanges</p>
                  <div class="mt-2 space-y-1">
                    @for (item of support.orderExchanges(); track item.id) {
                      <p class="rounded bg-ink-50 p-2 text-[11px] text-ink-600"><span class="font-semibold">{{ item.status }}</span> · {{ item.reason || 'Sans motif' }} · {{ formatDate(item.createdAt) }}</p>
                    } @empty { <p class="text-[11px] text-ink-500">Aucun échange.</p> }
                  </div>
                </div>
              </div>

              <div class="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <p class="label text-amber-900">Remboursement support</p>
                <div class="mt-2 grid gap-2 sm:grid-cols-2">
                  <label class="block">
                    <span class="text-[10px] font-semibold text-ink-600">Montant ({{ order.currency }}, unité majeure — vide = total)</span>
                    <input class="input input-sm mt-1" type="number" min="0" step="0.01" [ngModel]="refundAmount()" (ngModelChange)="refundAmount.set($event)" name="supportRefundAmount" />
                  </label>
                  <label class="block">
                    <span class="text-[10px] font-semibold text-ink-600">Référence</span>
                    <input class="input input-sm mt-1" [ngModel]="refundReference()" (ngModelChange)="refundReference.set($event)" name="supportRefundReference" />
                  </label>
                  <label class="block sm:col-span-2">
                    <span class="text-[10px] font-semibold text-ink-600">Motif</span>
                    <input class="input input-sm mt-1" [ngModel]="refundReason()" (ngModelChange)="refundReason.set($event)" name="supportRefundReason" />
                  </label>
                </div>
                <label class="mt-2 flex items-center gap-2 text-[11px] text-ink-700"><input type="checkbox" [checked]="restock()" (change)="restock.set($any($event.target).checked)" /> Remettre en stock</label>
                @if (restock()) {
                  <label class="mt-1 flex items-center gap-2 text-[11px] text-ink-700"><input type="checkbox" [checked]="restockDamaged()" (change)="restockDamaged.set($any($event.target).checked)" /> Stock comme endommagé</label>
                }
                <div class="mt-3 flex justify-end">
                  <button class="btn-primary btn-sm" type="button" [disabled]="support.saving() || !refundReason().trim() || !refundReference().trim()" (click)="refund(order)">Enregistrer le remboursement</button>
                </div>
              </div>
            </div>
          } @else {
            <div class="p-6 text-sm text-ink-500">Sélectionnez une commande pour afficher son dossier support.</div>
          }
        </section>
      </div>
    </div>
  `
})
export class B2bSupportOrdersComponent implements OnDestroy {
  readonly support = inject(AdminSupportService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>('orderMessages');
  private readonly autoRefresh = createAutoRefresh(() => this.refreshPreservingSelection());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;
  readonly moneyMinor = moneyMinor;
  readonly paymentStatusLabel = paymentStatusLabel;

  readonly search = signal('');
  readonly replyText = signal('');
  readonly refundAmount = signal('');
  readonly refundReason = signal('');
  readonly refundReference = signal('');
  readonly restock = signal(false);
  readonly restockDamaged = signal(false);

  readonly filteredOrders = computed(() => {
    const term = this.search().trim().toLowerCase();
    const orders = this.support.supportOrders();
    if (!term) return orders;
    return orders.filter((order) =>
      [order.id, order.buyerCompanyName, order.buyerVatNumber, order.customerPoNumber]
        .some((value) => (value ?? '').toLowerCase().includes(term))
    );
  });

  constructor() { this.support.loadOrders(); }

  toggleAutoRefresh(): void {
    this.autoRefresh.toggle();
  }

  refresh(): void {
    this.support.loadOrders(this.support.orderPage(), true);
  }

  private refreshPreservingSelection(): void {
    const selectedId = this.support.currentOrder()?.id;
    const scrollTop = this.messagePanel()?.nativeElement.scrollTop ?? null;
    this.refresh();
    if (selectedId) {
      this.support.refreshOrderDetails(selectedId).subscribe({
        complete: () => this.restoreScroll(scrollTop)
      });
    }
  }

  private restoreScroll(scrollTop: number | null): void {
    if (scrollTop !== null && this.messagePanel()) {
      this.messagePanel()!.nativeElement.scrollTop = scrollTop;
    }
  }

  ngOnDestroy(): void {
    this.autoRefresh.stop();
  }

  goToPage(page: number): void {
    if (page < 0 || page >= this.support.orderTotalPages()) return;
    this.support.loadOrders(page, true);
  }

  select(order: OrderDto): void {
    this.replyText.set('');
    this.refundReason.set('');
    this.refundReference.set('');
    this.refundAmount.set('');
    this.restock.set(false);
    this.restockDamaged.set(false);
    this.support.selectOrder(order.id).subscribe();
  }

  reply(event: Event, orderId: string): void {
    event.preventDefault();
    const message = this.replyText().trim();
    if (!message) return;
    this.support.replyToOrder(orderId, message).subscribe({
      next: () => { this.replyText.set(''); this.toast.success('Message envoyé.'); },
      error: (error: unknown) => this.toast.error('Envoi impossible', apiErrorMessage(error))
    });
  }

  refund(order: OrderDto): void {
    const amountText = this.refundAmount().trim();
    const amountMinor = amountText ? majorToMinor(Number(amountText), order.currency) : null;
    if (amountText && (amountMinor === null || amountMinor <= 0)) {
      this.toast.warning('Montant de remboursement invalide.');
      return;
    }
    this.support.refundOrder(order.id, {
      amountMinor: amountMinor ?? undefined,
      currency: order.currency,
      reason: this.refundReason().trim(),
      reference: this.refundReference().trim(),
      restockToInventory: this.restock() || undefined,
      restockAsDamaged: this.restockDamaged() || undefined
    }).subscribe({
      next: () => {
        this.refundAmount.set('');
        this.refundReason.set('');
        this.refundReference.set('');
        this.restock.set(false);
        this.restockDamaged.set(false);
        this.toast.success('Remboursement enregistré.');
      },
      error: (error: unknown) => this.toast.error('Remboursement impossible', apiErrorMessage(error))
    });
  }
}

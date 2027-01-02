import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { matchesOrderNumber, orderLabel } from '../../../core/utils/order-ref';
import { isInvoiceAvailable } from '../../../core/utils/invoice-availability';
import { OrderDto, RefundHistoryDto, ShippingProviderOptionDto } from '../../../api/models';
import { formatDate, majorToMinor, minorToMajor, money, moneyMinor, numberFr, orderStatusLabel, paymentMethodLabel } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';
import { BankTransferInstructionsComponent } from '../../../shared/components/bank-transfer-instructions.component';

type OrderFilter = 'ALL' | 'OPEN' | 'PAID' | 'SHIPPED' | 'CLOSED';
type OrderDetailTab = 'summary' | 'workflow' | 'logistics' | 'after_sales' | 'communication';

@Component({
  selector: "app-b2b-orders",
  standalone: true,
  imports: [TranslatePipe, FormsModule, IconComponent, StatusBadgeComponent, EmptyStateComponent, VatNoticeComponent, BankTransferInstructionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Commandes B2B' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Suivi & encours clients' | translate }}</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">{{ 'Consultez les commandes professionnelles, les conditions de règlement, l’autoliquidation et les factures PDF.' | translate }}</p>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ numberFr(admin.gmv(), 2) }} €</span> <span class="text-ink-500">{{ 'volume TTC' | translate }}</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ openCount() }}</span> <span class="text-ink-500">{{ 'en cours' | translate }}</span></span>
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
          <input class="input input-sm w-64 pl-8" [placeholder]="t('N° commande, société, PO, suivi…')" [ngModel]="search()" (ngModelChange)="search.set($event)" name="orderSearch" />
        </div>
      </div>

      @if (admin.loading() && admin.orders().length === 0) {
        <div class="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div class="skeleton h-80 rounded-2xl"></div>
          <div class="skeleton h-80 rounded-2xl"></div>
        </div>
      } @else if (admin.orders().length === 0) {
        <app-empty-state
          icon="box"
          [title]="t('Aucune commande B2B')"
          [message]="'Les commandes validées par vos clients professionnels apparaîtront ici.' | translate"
        />
      } @else {
        <div class="grid items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
          <section class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-500">
              {{ filteredOrders().length }} {{ 'commande(s) —' | translate }} {{ money(filteredValue()) }} {{ 'TTC' | translate }}</div>
            <div class="overflow-x-auto">
              <table class="table-dense min-w-[720px]">
                <thead>
                  <tr>
                    <th>{{ 'Commande' | translate }}</th>
                    <th>{{ 'Client' | translate }}</th>
                    <th>{{ 'Statut' | translate }}</th>
                    <th>{{ 'Paiement' | translate }}</th>
                    <th class="text-right">{{ 'Montant' | translate }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (order of filteredOrders(); track order.id) {
                    <tr class="cursor-pointer" [class.bg-ink-50]="selected()?.id === order.id" (click)="select(order)">
                      <td>
                        <p class="font-mono text-xs font-bold text-ink-900">{{ orderLabel(order) }}</p>
                        <p class="font-mono text-[9px] text-ink-400">{{ order.id }}</p>
                        <p class="mt-0.5 text-[10px] text-ink-500">{{ formatDate(order.createdAt) }}</p>
                        @if (order.customerPoNumber) {
                          <p class="text-[10px] text-ink-400">PO {{ order.customerPoNumber }}</p>
                        }
                      </td>
                      <td>
                        <p class="text-xs font-semibold text-ink-800">{{ order.buyerCompanyName || t('Client B2B') }}</p>
                        <p class="mt-0.5 text-[10px] text-ink-400">{{ order.items?.length ?? 0 }} {{ 'ligne(s)' | translate }}</p>
                      </td>
                      <td><app-status-badge kind="order" [status]="order.status" /></td>
                      <td>
                        <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                        <p class="mt-0.5 text-[10px] text-ink-400">{{ manualLabel(order) }}</p>
                      </td>
                      <td class="text-right">
                        <p class="text-xs font-bold tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</p>
                        <p class="text-[10px] text-ink-400">{{ 'TTC' | translate }}</p>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="py-10 text-center text-xs text-ink-500">{{ 'Aucune commande dans cette catégorie.' | translate }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="border-t border-ink-200 bg-ink-50/50 px-4 py-2.5 text-[10px] leading-relaxed text-ink-500">{{ 'Recherche et filtres appliqués sur les' | translate }} {{ admin.orders().length }} {{ 'commandes chargées via' | translate }} <code class="font-mono">{{ 'POST /admin/orders/search' | translate }}</code>.
            </div>
          </section>

          <aside class="xl:sticky xl:top-20">
            @if (selected(); as order) {
              <div class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <p class="section-title truncate text-sm">{{ 'Commande' | translate }} {{ orderLabel(order) }}</p>
                      <p class="font-mono text-[10px] text-ink-400">{{ order.id }}</p>
                      <p class="mt-0.5 text-[11px] text-ink-500">{{ formatDate(order.createdAt, true) }}</p>
                    </div>
                    <app-status-badge kind="order" [status]="order.status" />
                  </div>
                </div>

                <div class="flex flex-wrap gap-1 border-b border-ink-100 bg-white px-3 py-2">
                  @for (tab of detailTabs; track tab.id) {
                    <button
                      type="button"
                      class="rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition"
                      [class]="detailTab() === tab.id ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'"
                      (click)="detailTab.set(tab.id)"
                    >{{ tab.label | translate }}</button>
                  }
                </div>

                <div class="space-y-3 p-4">
                  @if (detailTab() === 'summary') {
                    <div class="grid grid-cols-2 gap-2">
                      <div class="rounded-lg border border-ink-200 p-2.5">
                        <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'Client' | translate }}</p>
                        <p class="mt-0.5 truncate text-xs font-bold text-ink-900">{{ order.buyerCompanyName || '—' }}</p>
                        <p class="mt-0.5 font-mono text-[10px] text-ink-500">{{ order.buyerSiret || t('SIRET non renseigné') }}</p>
                      </div>
                      <div class="rounded-lg border border-ink-200 p-2.5">
                        <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'Paiement' | translate }}</p>
                        <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" />
                        <p class="mt-0.5 text-[10px] text-ink-500">{{ paymentLabel(order) }}</p>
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
                    </div>

                    <div class="space-y-1 border-t border-ink-200 pt-2.5 text-xs">
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.subtotalMinor, order.currency) }}</span></div>
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.taxAmountMinor, order.currency) }}</span></div>
                      <div class="flex justify-between"><span class="text-ink-500">{{ 'Livraison' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
                      <div class="flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">{{ 'Total TTC' | translate }}</span><span class="font-display font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
                    </div>

                    @if (order.stackedPromotionCode) {
                      <div class="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800"><span>{{ 'Code promo cumulé' | translate }}</span><span class="font-mono font-semibold">{{ order.stackedPromotionCode }}</span></div>
                    }

                    @if (order.reverseChargeApplied) {
                      <app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" />
                    }

                    <div class="rounded-lg bg-ink-50 p-2.5 text-[11px]">
                      <p class="label">{{ 'Expédition' | translate }}</p>
                      <p class="mt-0.5 font-semibold text-ink-900">{{ order.shippingCarrier || '—' }} · {{ order.shippingMethod || t('Standard') }}</p>
                      @if (order.trackingNumber) {
                        <p class="mt-0.5 font-mono text-[10px] text-ink-500">{{ order.trackingNumber }}</p>
                      }
                      @if (order.customerPoNumber) {
                        <p class="mt-1 text-[10px] text-ink-400">{{ 'Référence acheteur :' | translate }} {{ order.customerPoNumber }}</p>
                      }
                    </div>
                  }

                  @if (detailTab() === 'workflow') {
                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <p class="label">{{ 'Actions back-office' | translate }}</p>
                        <button type="button" class="btn-ghost text-[10px]" (click)="loadTransitions(order)">{{ 'Transitions' | translate }}</button>
                      </div>
                      @if (allowedTransitions()) {
                        <p class="text-[10px] text-ink-500">{{ 'Autorisées :' | translate }}<span class="font-semibold text-ink-700">{{ allowedTransitionsLabel() }}</span></p>
                      }
                      @if (isFraudReview(order)) {
                        <div class="rounded-lg border border-red-200 bg-red-50 p-2 space-y-2">
                          <p class="label text-red-700">{{ 'Décision revue fraude' | translate }}</p>
                          <input class="input input-sm w-full" [placeholder]="t('Motif de la décision')" [ngModel]="fraudReason()" (ngModelChange)="fraudReason.set($event)" name="fraudDecisionReason" />
                          <div class="flex flex-wrap gap-1.5">
                            <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'approve')">{{ 'Valider la revue' | translate }}</button>
                            <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'reject')">{{ 'Rejeter' | translate }}</button>
                            <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'cancel')">{{ 'Annuler la commande' | translate }}</button>
                          </div>
                        </div>
                      }
                      @if (canAdminPay(order)) {
                        <div class="flex flex-wrap items-center gap-1.5 rounded-lg bg-emerald-50 p-2">
                          <select
                            class="input input-sm"
                            name="adminPayMethod"
                            [ngModel]="adminPayMethod()"
                            (ngModelChange)="adminPayMethod.set($event)"
                          >
                            <option value="WIRE_TRANSFER">{{ 'Virement' | translate }}</option>
                            <option value="INVOICE">{{ 'Facture' | translate }}</option>
                            <option value="NET_30">NET 30</option>
                            <option value="NET_60">NET 60</option>
                            <option value="OTHER">{{ 'Autre' | translate }}</option>
                          </select>
                          <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving()" (click)="markPaid(order)">{{ 'Encaisser / valider le paiement' | translate }}</button>
                        </div>
                      }
                      <div class="flex flex-wrap gap-1.5">
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('validate')" (click)="runAction(order,'validate')">{{ 'Valider' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('pick')" (click)="runAction(order,'pick')">{{ 'Pick' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('pack')" (click)="runAction(order,'pack')">{{ 'Pack' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('deliver')" (click)="runAction(order,'deliver')">{{ 'Livrer' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('close')" (click)="runAction(order,'close')">{{ 'Clôturer' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('release')" (click)="runAction(order,'release')">{{ 'Libérer' | translate }}</button>
                        <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="admin.saving() || !actionAllowed('cancel')" (click)="cancelOrder(order)">{{ 'Annuler la commande' | translate }}</button>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <input class="input input-sm flex-1 min-w-[10rem]" [placeholder]="t('Motif / note')" [ngModel]="holdReason()" (ngModelChange)="holdReason.set($event)" name="holdReason" />
                        <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('hold')" (click)="runAction(order,'hold')">{{ 'Mettre en attente' | translate }}</button>
                        <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="manualReview(order)">{{ 'Revue manuelle' | translate }}</button>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <input class="input input-sm flex-1 min-w-[10rem]" [placeholder]="t('Motif revue fraude')" [ngModel]="fraudReason()" (ngModelChange)="fraudReason.set($event)" name="fraudReason" />
                        <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="fraudReview(order)">{{ 'Revue fraude' | translate }}</button>
                      </div>
                    </div>
                  }

                  @if (detailTab() === 'logistics') {
                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <p class="label">{{ 'Expédition' | translate }}</p>
                      <label class="block">
                        <span class="label">{{ 'Prestataire de livraison' | translate }}</span>
                        <select class="input input-sm w-full" [ngModel]="shipProvider()" (ngModelChange)="shipProvider.set($event)" name="shipProvider">
                          @for (provider of shippingProviders(); track provider.code) {
                            <option [value]="provider.code" [disabled]="!provider.enabled">{{ provider.label }}{{ provider.defaultProvider ? ' — ' + ('défaut' | translate) : '' }}{{ !provider.enabled ? ' (' + ('désactivé' | translate) + ')' : '' }}</option>
                          }
                        </select>
                      </label>
                      @if (selectedShippingProvider()?.manual) {
                        <p class="rounded-lg border border-brass-200 bg-brass-50 px-2.5 py-2 text-[10px] leading-relaxed text-brass-900">
                          {{ 'Livraison manuelle : aucune étiquette Boxtal ne sera générée. Renseignez le transporteur et le n° de suivi si vous les avez.' | translate }}
                        </p>
                      } @else if (automaticBoxtal()) {
                        <p class="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[10px] leading-relaxed text-emerald-900">
                          {{ 'Boxtal est automatique : le transporteur, le tarif et l’étiquette sont choisis automatiquement, et le numéro de suivi est récupéré dès qu’il est disponible. Aucune saisie n’est nécessaire.' | translate }}
                        </p>
                      } @else if (selectedShippingProvider(); as provider) {
                        <p class="text-[10px] text-ink-500">{{ 'Prestataire sélectionné :' | translate }} <span class="font-semibold text-ink-700">{{ provider.label }}</span></p>
                      }
                      @if (!automaticBoxtal()) {
                        <div class="grid grid-cols-2 gap-2">
                          <input class="input input-sm" [placeholder]="t('Transporteur')" [ngModel]="shipCarrier()" (ngModelChange)="shipCarrier.set($event)" name="shipCarrier" />
                          <input class="input input-sm" [placeholder]="t('N° suivi')" [ngModel]="shipTracking()" (ngModelChange)="shipTracking.set($event)" name="shipTracking" />
                        </div>
                        @if (selectedShippingProvider()?.manual) {
                          <label class="block">
                            <span class="label">{{ 'URL de suivi' | translate }}</span>
                            <input type="url" class="input input-sm w-full" placeholder="https://..." [ngModel]="shipTrackingUrl()" (ngModelChange)="shipTrackingUrl.set($event)" name="shipTrackingUrl" />
                          </label>
                        }
                      }
                      <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('ship')" (click)="runAction(order,'ship')">{{ 'Expédier' | translate }}</button>
                      @if (order.items?.length) {
                        <div class="rounded-lg border border-ink-200 p-2 space-y-1">
                          <p class="label">{{ 'Expédition partielle (quantités)' | translate }}</p>
                          @for (item of order.items; track item.id) {
                            <div class="flex items-center justify-between gap-2 text-[10px]">
                              <span class="min-w-0 truncate">{{ item.productName }}</span>
                              <input class="input input-sm w-16" type="number" min="0" [attr.max]="item.quantity" [ngModel]="partialShipQuantities()[item.id]" (ngModelChange)="setPartialShipQuantity(item.id, $event)" [name]="'partial-' + item.id" />
                            </div>
                          }
                          <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving()" (click)="partialShip(order)">{{ 'Expédier les lignes sélectionnées' | translate }}</button>
                        </div>
                      }
                    </div>

                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <p class="label">{{ 'Expéditions / suivi' | translate }}</p>
                      @for (s of adminShipments(); track s.id) {
                        <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                          <div class="flex items-center justify-between gap-2">
                            <span class="font-semibold text-ink-800">{{ s.carrier || s.shippingMethod || t('Transporteur') }} · {{ s.status }}</span>
                            <span class="flex flex-wrap justify-end gap-1">
                              <button class="btn-ghost text-[10px]" type="button" (click)="syncTracking(s.id, order)">{{ 'Sync suivi' | translate }}</button>
                              <button class="btn-ghost text-[10px] text-red-600" type="button" (click)="voidShipment(s.id, order)">{{ 'Annuler' | translate }}</button>
                            </span>
                          </div>
                          <p class="text-ink-600">{{ 'Suivi :' | translate }} {{ s.trackingNumber || '—' }}</p>
                          @if (s.trackingUrl) { <a class="text-primary-700 underline" [href]="s.trackingUrl" target="_blank" rel="noopener">{{ 'Lien suivi' | translate }}</a> }
                          <div class="flex flex-wrap gap-1">
                            <select class="input input-sm w-32" [ngModel]="trackingEventStatus()" (ngModelChange)="trackingEventStatus.set($event)" name="trackingEventStatus">
                              <option value="IN_TRANSIT">{{ 'En transit' | translate }}</option><option value="DELIVERED">{{ 'Livrée' | translate }}</option><option value="EXCEPTION">{{ 'Incident' | translate }}</option>
                            </select>
                            <input class="input input-sm" [placeholder]="t('Lieu')" [ngModel]="trackingEventLocation()" (ngModelChange)="trackingEventLocation.set($event)" name="trackingEventLocation" />
                            <input class="input input-sm" [placeholder]="t('Description')" [ngModel]="trackingEventDescription()" (ngModelChange)="trackingEventDescription.set($event)" name="trackingEventDescription" />
                            <button class="btn-ghost text-[10px]" type="button" (click)="addTrackingEvent(s.id, order)">{{ 'Ajouter événement' | translate }}</button>
                          </div>
                        </div>
                      } @empty { <p class="text-[10px] text-ink-500">{{ 'Aucune expédition.' | translate }}</p> }
                      @if (adminTracking()?.shipments?.length) {
                        <p class="text-[10px] text-ink-500">{{ 'Tracking agrégé :' | translate }} {{ adminTracking().shipments.length }} {{ 'expédition(s)' | translate }}</p>
                      }
                    </div>
                  }

                  @if (detailTab() === 'after_sales') {
                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <p class="label">{{ 'orders.section.refunds' | translate }}</p>
                      <div class="grid grid-cols-2 gap-2">
                        <input class="input input-sm" [placeholder]="t('Motif remboursement')" [ngModel]="refundReason()" (ngModelChange)="refundReason.set($event)" name="refundReason" />
                        <input class="input input-sm" [placeholder]="t('Référence remboursement')" [ngModel]="refundReference()" (ngModelChange)="refundReference.set($event)" name="refundReference" />
                      </div>
                      <label class="flex items-center gap-2 text-[10px] text-ink-600"><input type="checkbox" [checked]="refundRestock()" (change)="refundRestock.set($any($event.target).checked)" />{{ 'Remettre en stock lors du remboursement' | translate }}</label>
                      @if (refundRestock()) {
                        <label class="flex items-center gap-2 text-[10px] text-ink-600"><input type="checkbox" [checked]="refundRestockDamaged()" (change)="refundRestockDamaged.set($any($event.target).checked)" />{{ 'Stock comme endommagé' | translate }}</label>
                      }
                      @if (remainingRefundableMinor(order) > 0) {
                        <button class="btn-outline btn-xs text-red-600" type="button" [disabled]="admin.saving()" (click)="refund(order)">{{ 'Rembourser la commande' | translate }}</button>
                      }
                      @if (adminRefunds().length) {
                        <div class="rounded-lg border border-ink-200 p-2 space-y-1">
                          <div class="flex items-center justify-between gap-2">
                            <p class="label">{{ 'Historique remboursements' | translate }}</p>
                            <button class="btn-ghost text-[10px]" type="button" [disabled]="admin.saving()" (click)="notifyRefund(order)">{{ 'Renvoyer la notification' | translate }}</button>
                          </div>
                          @for (r of adminRefunds(); track r.id) {
                            <div class="text-[10px] text-ink-600">
                              <span class="font-semibold">{{ r.status }}</span> · {{ moneyMinor(r.refundedAmountMinor ?? r.amountMinor, r.currency ?? order.currency) }} · {{ formatDate(r.refundedAt) }}
                              @if (r.reason) { <span class="text-ink-500">— {{ r.reason }}</span> }
                              @if (r.reference) { <span class="font-mono text-ink-400">[{{ r.reference }}]</span> }
                            </div>
                          }
                        </div>
                      }
                      <div class="grid grid-cols-2 gap-2">
                        <input class="input input-sm" type="number" min="0" step="0.01" [placeholder]="t('Montant à rembourser (en devise, ex. 12,50)')" [ngModel]="partialRefundAmount()" (ngModelChange)="partialRefundAmount.set($event)" name="partialRefundAmount" />
                        <input class="input input-sm" [placeholder]="t('Motif remboursement partiel')" [ngModel]="partialRefundReason()" (ngModelChange)="partialRefundReason.set($event)" name="partialRefundReason" />
                      </div>
                      <input class="input input-sm w-full" [placeholder]="t('Référence remboursement partiel')" [ngModel]="partialRefundReference()" (ngModelChange)="partialRefundReference.set($event)" name="partialRefundReference" />
                      <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="partialRefund(order)">{{ 'Remboursement partiel' | translate }}</button>
                    </div>

                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <p class="label">{{ 'Retours / échanges' | translate }}</p>
                      @for (r of adminReturns(); track r.id) {
                        <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                          <div class="flex items-center justify-between gap-2">
                            <span class="min-w-0 truncate font-semibold">{{ 'Retour' | translate }} {{ r.status }} · {{ r.id }}</span>
                          <span class="flex flex-wrap gap-1 justify-end">
                            @if (r.status === 'REQUESTED') {
                              <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'approve', order)">{{ 'Approuver' | translate }}</button>
                              <button class="btn-ghost text-[10px] text-red-600" (click)="decideReturn(r.id!, 'reject', order)">{{ 'Rejeter' | translate }}</button>
                            }
                            @if (r.status === 'APPROVED') {
                              <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'receive', order)">{{ 'Reçu' | translate }}</button>
                              <button class="btn-ghost text-[10px] text-red-600" (click)="decideReturn(r.id!, 'reject', order)">{{ 'Rejeter' | translate }}</button>
                            }
                            @if (r.status === 'RECEIVED') {
                              <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'refund', order)">{{ 'Rembourser' | translate }}</button>
                            }
                          </span>
                          </div>
                          @if (r.reason) { <p class="text-ink-600">{{ 'Motif :' | translate }} {{ r.reason }}</p> }
                          @if (r.notes) { <p class="text-ink-500">{{ 'Notes :' | translate }} {{ r.notes }}</p> }
                          @if (r.items?.length) { <p class="text-ink-500">Lignes : @for (li of r.items; track li.orderItemId) { {{ li.orderItemId }} ×{{ li.quantity }} }</p> }
                          @if (r.restockedAt) { <p class="text-emerald-700">{{ 'Restocké le' | translate }} {{ formatDate(r.restockedAt) }}</p> }
                        </div>
                      } @empty { <p class="text-[10px] text-ink-500">{{ 'Aucun retour.' | translate }}</p> }
                      @for (e of adminExchanges(); track e.id) {
                        <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                          <div class="flex items-center justify-between gap-2">
                            <span class="min-w-0 truncate font-semibold">{{ 'Échange' | translate }} {{ e.status }} · {{ e.id }}</span>
                          <span class="flex flex-wrap gap-1 justify-end">
                            <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'approve', order)">{{ 'Approuver' | translate }}</button>
                            <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'process', order)">{{ 'Traiter' | translate }}</button>
                            <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'ship', order)">{{ 'Expédier' | translate }}</button>
                            <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'complete', order)">{{ 'Clore' | translate }}</button>
                            <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'cancel', order)">{{ 'Annuler' | translate }}</button>
                            <button class="btn-ghost text-[10px] text-red-600" (click)="decideExchange(e.id!, 'reject', order)">{{ 'Rejeter' | translate }}</button>
                          </span>
                          </div>
                          @if (e.reason) { <p class="text-ink-600">{{ 'Motif :' | translate }} {{ e.reason }}</p> }
                          @if (e.notes) { <p class="text-ink-500">{{ 'Notes :' | translate }} {{ e.notes }}</p> }
                          @if (e.adjustmentType) { <p class="text-ink-500">{{ 'Ajustement :' | translate }} {{ e.adjustmentType }}</p> }
                          @if (e.replacementOrderId) { <p class="text-ink-500">{{ 'Commande de remplacement :' | translate }} {{ e.replacementOrderId }}</p> }
                        </div>
                      } @empty { <p class="text-[10px] text-ink-500">{{ 'Aucun échange.' | translate }}</p> }
                    </div>
                  }

                  @if (detailTab() === 'communication') {
                    <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                      <p class="label">{{ 'E-mails & communication' | translate }}</p>
                      <div class="flex flex-wrap gap-1.5">
                        <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'confirmation')">{{ 'Renvoyer confirmation' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'invoice')">{{ 'Renvoyer facture' | translate }}</button>
                        <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'shipment')">{{ 'Renvoyer expédition' | translate }}</button>
                        <button class="btn-ghost btn-xs" type="button" [disabled]="admin.saving()" (click)="toggleAutoShip(order)">{{ 'Expédition auto :' | translate }} {{ order.autoShipEnabled ? 'ON' : 'OFF' }}
                        </button>
                      </div>
                      @if (allowedEmailTypes().length) {
                        <div class="flex flex-wrap gap-1">
                          @for (type of allowedEmailTypes(); track type) {
                            <button class="btn-ghost text-[10px]" type="button" (click)="resendTypedEmail(order, type)">{{ type }}</button>
                          }
                        </div>
                      }
                      <div class="flex gap-1.5">
                        <input class="input input-sm flex-1" [placeholder]="t('Type d’e-mail (ex. PAYMENT_CONFIRMATION)')" [ngModel]="resendEmailType()" (ngModelChange)="resendEmailType.set($event)" name="resendEmailType" />
                        <button class="btn-secondary btn-xs" type="button" (click)="resendAll(order)">{{ 'Renvoyer' | translate }}</button>
                      </div>
                      @if (allowedEmailTypes().length) {
                        <select class="input input-sm w-full" [ngModel]="emailType()" (ngModelChange)="emailType.set($event)" name="emailType">
                          @for (type of allowedEmailTypes(); track type) { <option [value]="type">{{ type }}</option> }
                        </select>
                      }
                      <div class="space-y-1 max-h-28 overflow-auto">
                        @for (m of adminMessages(); track m.id) {
                          <div class="rounded bg-ink-50 p-1.5 text-[10px]"><span class="font-semibold">{{ m.senderName || m.senderType || t('Msg') }}</span>: {{ m.message }}</div>
                        } @empty { <p class="text-[10px] text-ink-500">{{ 'Aucun message.' | translate }}</p> }
                      </div>
                      <div class="flex gap-1.5">
                        <input class="input input-sm" [placeholder]="t('Message client…')" [ngModel]="adminMsg()" (ngModelChange)="adminMsg.set($event)" name="adminMsg" />
                        <button class="btn-secondary btn-sm" type="button" (click)="sendAdminMessage(order)">{{ 'Envoyer' | translate }}</button>
                      </div>
                    </div>
                  }

                  @if (isInvoiceAvailable(order.status)) {
                    <button type="button" class="btn-outline w-full" [disabled]="!order.id || orders.downloadingInvoiceId() === order.id" (click)="downloadInvoice(order)">
                      @if (orders.downloadingInvoiceId() === order.id) {
                        <span class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                        {{ 'Génération…' | translate }}
                      } @else {
                        <app-icon name="download" [size]="14" /> {{ 'Facture PDF' | translate }}
                      }
                    </button>
                  } @else if (order.bankTransferInstructions) {
                    <app-bank-transfer-instructions [instructions]="order.bankTransferInstructions" />
                  }
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">{{ 'Pilotage des encours' | translate }}</p>
                <p class="mt-2">{{ 'Sélectionnez une commande pour consulter les lignes, les conditions de règlement et télécharger la facture.' | translate }}</p>
                <div class="mt-3 space-y-1.5 text-[11px]">
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Autoliquidation UE' | translate }}</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Paiement à terme' | translate }}</p>
                  <p class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Facture PDF conforme' | translate }}</p>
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
  readonly t = tr;
  readonly isInvoiceAvailable = isInvoiceAvailable;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  readonly orders = inject(OrderService);
  private readonly toast = inject(ToastService);

  readonly formatDate = formatDate;
  readonly orderLabel = orderLabel;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<OrderFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<OrderDto | null>(null);
  readonly detailTab = signal<OrderDetailTab>('summary');
  readonly detailTabs: Array<{ id: OrderDetailTab; label: string }> = [
    { id: 'summary', label: 'orders.tab.summary' },
    { id: 'workflow', label: 'orders.tab.workflow' },
    { id: 'logistics', label: 'orders.tab.logistics' },
    { id: 'after_sales', label: 'orders.tab.after_sales' },
    { id: 'communication', label: 'orders.tab.communication' }
  ];

  readonly allowedTransitions = signal<string[] | null>(null);
  readonly adminPayMethod = signal<'WIRE_TRANSFER' | 'INVOICE' | 'NET_30' | 'NET_60' | 'OTHER'>('WIRE_TRANSFER');
  readonly shipCarrier = signal('');
  readonly shipTracking = signal('');
  readonly shipTrackingUrl = signal('');
  readonly shippingProviders = signal<ShippingProviderOptionDto[]>([]);
  readonly shipProvider = signal('');
  readonly selectedShippingProvider = computed(() =>
    this.shippingProviders().find((provider) => provider.code === this.shipProvider()) ?? null);
  readonly automaticBoxtal = computed(() =>
    (this.selectedShippingProvider()?.code ?? '').toLowerCase() === 'boxtal');
  readonly holdReason = signal('');
  readonly adminMessages = signal<any[]>([]);
  readonly adminReturns = signal<any[]>([]);
  readonly adminExchanges = signal<any[]>([]);
  readonly adminRefunds = signal<RefundHistoryDto[]>([]);
  readonly adminMsg = signal('');
  readonly allowedEmailTypes = signal<string[]>([]);
  readonly refundReason = signal(tr("Remboursement admin"));
  readonly refundReference = signal('');
  readonly refundRestock = signal(false);
  readonly refundRestockDamaged = signal(false);
  readonly adminShipments = signal<any[]>([]);
  readonly adminTracking = signal<any | null>(null);
  readonly emailType = signal('');
  readonly partialRefundAmount = signal('');
  readonly partialRefundReason = signal(tr("Remboursement partiel"));
  readonly partialRefundReference = signal('');
  readonly fraudReason = signal(tr("Revue fraude"));
  readonly trackingEventStatus = signal<'IN_TRANSIT' | 'DELIVERED' | 'EXCEPTION'>('IN_TRANSIT');
  readonly trackingEventLocation = signal('');
  readonly trackingEventDescription = signal('');
  readonly partialShipQuantities = signal<Record<string, number>>({});
  readonly resendEmailType = signal('');

  readonly filters: Array<{ id: OrderFilter; label: string }> = [
    { id: 'ALL', label: tr("Toutes") },
    { id: 'OPEN', label: tr("En cours") },
    { id: 'PAID', label: tr("Payées") },
    { id: 'SHIPPED', label: tr("Expédiées") },
    { id: 'CLOSED', label: tr("Clôturées") }
  ];

  readonly openCount = computed(
    () => this.admin.orders().filter((order) => !this.isClosed(order)).length
  );

  readonly allowedTransitionsLabel = computed(() => {
    const allowed = this.allowedTransitions();
    if (!allowed) return '';
    return allowed.map((status) => orderStatusLabel(status)).join(', ') || '—';
  });

  readonly filteredOrders = computed(() => {
    const filter = this.filter();
    const search = this.search().trim().toLowerCase();
    return [...this.admin.orders()]
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .filter((order) => {
        if (!this.matchesFilter(order, filter)) return false;
        if (!search) return true;
        const haystack = `${order.id ?? ''} ${order.buyerCompanyName ?? ''} ${order.buyerSiret ?? ''} ${order.customerPoNumber ?? ''} ${order.trackingNumber ?? ''}`.toLowerCase();
        return haystack.includes(search) || matchesOrderNumber(order.orderNumber, search);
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
    this.loadShippingProviders();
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
    const changed = this.selected()?.id !== order.id;
    this.selected.set(order);
    if (changed) this.detailTab.set('summary');
    this.allowedTransitions.set(null);
    this.loadAdminDetails(order);
  }

  loadAdminDetails(order: OrderDto): void {
    if (!order.id) return;
    this.admin.listOrderMessages(order.id).subscribe({ next: (res) => this.adminMessages.set(res.content ?? []), error: () => this.adminMessages.set([]) });
    this.admin.listOrderReturns(order.id).subscribe({ next: (items) => this.adminReturns.set(items ?? []), error: () => this.adminReturns.set([]) });
    this.admin.listOrderExchanges(order.id).subscribe({ next: (items) => this.adminExchanges.set(items ?? []), error: () => this.adminExchanges.set([]) });
    this.admin.listOrderRefunds(order.id).subscribe({ next: (items) => this.adminRefunds.set(items ?? []), error: () => this.adminRefunds.set([]) });
    this.admin.getAllowedEmailTypes(order.id).subscribe({ next: (res: any) => { const types: string[] = res?.allowedTypes ?? res?.types ?? []; this.allowedEmailTypes.set(types); if (!types.includes(this.emailType())) this.emailType.set(types[0] ?? ''); }, error: () => this.allowedEmailTypes.set([]) });
    if (!this.partialRefundReference()) this.partialRefundReference.set(`${"admin-"}${Date.now()}`);
    this.admin.listOrderShipments(order.id).subscribe({ next: (items) => this.adminShipments.set(items ?? []), error: () => this.adminShipments.set([]) });
    this.admin.getOrderTracking(order.id).subscribe({ next: (t) => this.adminTracking.set(t ?? null), error: () => this.adminTracking.set(null) });
    this.loadTransitions(order);
    this.resetPartialShipQuantities(order);
  }

  resetPartialShipQuantities(order: OrderDto): void {
    const values: Record<string, number> = {};
    for (const item of order.items ?? []) if (item.id) values[item.id] = 0;
    this.partialShipQuantities.set(values);
  }

  setPartialShipQuantity(itemId: string, value: string): void {
    this.partialShipQuantities.update((current) => ({ ...current, [itemId]: Math.max(0, Number(value) || 0) }));
  }

  loadTransitions(order: OrderDto): void {
    if (!order.id) return;
    this.admin.loadOrderAllowedTransitions(order.id).subscribe({
      next: (res) => this.allowedTransitions.set(res?.allowedStatuses ?? []),
      error: () => this.allowedTransitions.set([])
    });
  }

  canAdminPay(order: OrderDto): boolean {
    const status = (order.status ?? '').toUpperCase();
    const paymentStatus = (order.paymentStatus ?? '').toUpperCase();
    return (
      ['CREATED', 'PENDING_PAYMENT'].includes(status) &&
      !['PAID', 'SUCCEEDED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(paymentStatus)
    );
  }

  markPaid(order: OrderDto): void {
    if (!order.id) return;
    this.admin.markOrderPaid(order.id, this.adminPayMethod()).subscribe({
      next: (updated) => {
        this.toast.success(tr("Paiement validé"), tr("La commande est passée en PAID."));
        this.admin.loadAll();
        this.loadTransitions(updated);
        this.loadAdminDetails(updated);
      },
      error: (error: unknown) => this.toast.error(tr("Validation impossible"), apiErrorMessage(error))
    });
  }

  loadShippingProviders(): void {
    this.admin.listShippingProviders().subscribe({
      next: (items) => {
        const providers = items ?? [];
        this.shippingProviders.set(providers);
        const current = this.shipProvider();
        if (!current || !providers.some((provider) => provider.code === current && provider.enabled)) {
          const preferred = providers.find((provider) => provider.defaultProvider && provider.enabled)
            ?? providers.find((provider) => provider.enabled);
          this.shipProvider.set(preferred?.code ?? '');
        }
      },
      error: () => this.shippingProviders.set([])
    });
  }

  actionAllowed(action: "validate" | "pick" | "pack" | "ship" | "deliver" | "close" | "hold" | "release" | "cancel"): boolean {
    const targets: Record<typeof action, string[]> = {
      validate: ['VALIDATED'], pick: ['PICKING'], pack: ['PACKED'], ship: ['SHIPPED'],
      deliver: ['DELIVERED'], close: ['CLOSED'], hold: ['ON_HOLD'],
      cancel: ['CANCELLED'],
      // Releasing a review restores PAID when payment succeeded, otherwise CREATED.
      release: ['PAID', 'CREATED']
    };
    const allowed = this.allowedTransitions();
    return allowed === null || targets[action].some((target) => allowed.includes(target as any));
  }

  private confirmAction(message: string): Promise<boolean> {
    return this.confirmDialog.confirm(message);
  }

  async cancelOrder(order: OrderDto): Promise<void> {
    if (!order.id) return;
    if (!(await this.confirmAction(tr("Confirmer l’annulation de cette commande ?")))) return;
    this.admin.cancelOrder(order.id, this.holdReason()).subscribe({
      next: () => {
        this.toast.success(tr("Commande annulée."));
        this.admin.loadAll();
        this.loadTransitions(order);
      },
      error: (error: unknown) => this.toast.error(tr("Annulation impossible"), apiErrorMessage(error))
    });
  }

  runAction(order: OrderDto, action: "validate" | "pick" | "pack" | "ship" | "deliver" | "close" | "hold" | "release"): void {
    if (!order.id) return;
    this.admin.runOrderAction(order.id, action, { reason: this.holdReason().trim() || undefined, carrier: this.shipCarrier().trim() || undefined, trackingNumber: this.shipTracking().trim() || undefined, trackingUrl: this.shipTrackingUrl().trim() || undefined, provider: this.shipProvider().trim() || undefined }).subscribe({
      next: () => {
        this.toast.success(tr("Action effectuée."));
        this.admin.loadAll();
        this.loadTransitions(order);
      },
      error: (error: unknown) => this.toast.error(tr("Action impossible"), apiErrorMessage(error))
    });
  }

  sendAdminMessage(order: OrderDto): void {
    const msg = this.adminMsg().trim();
    if (!order.id || !msg) return;
    this.admin.postOrderMessage(order.id, msg).subscribe({
      next: () => { this.adminMsg.set(''); this.toast.success(tr("Message envoyé.")); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Message non envoyé"), apiErrorMessage(error))
    });
  }

  toggleAutoShip(order: OrderDto): void {
    if (!order.id) return;
    const next = !(order.autoShipEnabled ?? false);
    this.admin.setAutoShipEnabled(order.id, next).subscribe({
      next: () => this.toast.success(next ? tr("Expédition automatique activée.") : tr("Expédition automatique désactivée.")),
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  resend(order: OrderDto, kind: "confirmation" | "invoice" | "shipment" | "dynamic"): void {
    if (!order.id) return;
    if (kind === "shipment") {
      this.admin.resendShipmentNotification(order.id).subscribe({ next: () => this.toast.success(tr("Notification expédition renvoyée.")), error: (error: unknown) => this.toast.error(tr("Renvoi impossible"), apiErrorMessage(error)) });
      return;
    }
    if (kind === "dynamic") {
      const type = this.emailType() || this.allowedEmailTypes()[0];
      if (!type) { this.toast.warning(tr("Aucun type d’e-mail autorisé.")); return; }
      this.admin.resendEmail(order.id, type).subscribe({
        next: () => this.toast.success(`${tr("E-mail renvoyé (")}${type}).`),
        error: (error: unknown) => this.toast.error(tr("Renvoi impossible"), apiErrorMessage(error))
      });
      return;
    }
    const req = kind === "invoice" ? this.admin.resendInvoice(order.id) : this.admin.resendOrderConfirmation(order.id);
    req.subscribe({
      next: () => this.toast.success(tr("E-mail renvoyé.")),
      error: (error: unknown) => this.toast.error(tr("Renvoi impossible"), apiErrorMessage(error))
    });
  }

  syncTracking(shipmentId: string, order: OrderDto): void {
    this.admin.syncShipmentTracking(shipmentId).subscribe({
      next: () => { this.toast.success(tr("Suivi synchronisé.")); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Sync suivi impossible"), apiErrorMessage(error))
    });
  }

  async voidShipment(shipmentId: string, order: OrderDto): Promise<void> {
    if (!(await this.confirmAction(tr("Annuler cette expédition ?")))) return;
    this.admin.voidShipment(shipmentId).subscribe({
      next: () => { this.toast.success(tr("Expédition annulée.")); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Annulation impossible"), apiErrorMessage(error))
    });
  }

  addTrackingEvent(shipmentId: string, order: OrderDto): void {
    this.admin.addTrackingEvent(shipmentId, {
      status: this.trackingEventStatus(),
      location: this.trackingEventLocation().trim() || undefined,
      description: this.trackingEventDescription().trim() || undefined
    }).subscribe({
      next: () => { this.toast.success(tr("Événement de suivi ajouté.")); this.trackingEventLocation.set(''); this.trackingEventDescription.set(''); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Ajout impossible"), apiErrorMessage(error))
    });
  }

  remainingRefundableMinor(order: OrderDto): number {
    const total = order.totalMinor ?? 0;
    const refunded = order.refundedAmountMinor ?? 0;
    return Math.max(total - refunded, 0);
  }

  async partialRefund(order: OrderDto): Promise<void> {
    if (!order.id) return;
    const major = Number(String(this.partialRefundAmount()).replace(',', '.'));
    const amountMinor = majorToMinor(major, order.currency ?? 'EUR') ?? 0;
    if (!Number.isFinite(major) || amountMinor <= 0) { this.toast.warning(tr("Indiquez un montant valide.")); return; }
    if (amountMinor > this.remainingRefundableMinor(order)) { this.toast.warning(tr("Le montant dépasse le total de la commande.")); return; }
    if (!(await this.confirmAction(tr("Confirmer le remboursement partiel ?")))) return;
    this.admin.partialRefund(order.id, {
      amountMinor,
      currency: order.currency ?? 'EUR',
      reason: this.partialRefundReason().trim() || tr("Remboursement partiel"),
      reference: this.partialRefundReference().trim() || `${"admin-"}${Date.now()}`
    }).subscribe({
      next: () => { this.toast.success(tr("Remboursement partiel déclenché.")); this.partialRefundReference.set(`admin-${Date.now()}`); this.partialRefundAmount.set(''); this.admin.loadAll(); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Remboursement partiel impossible"), apiErrorMessage(error))
    });
  }

  fraudReview(order: OrderDto): void {
    if (!order.id) return;
    this.admin.fraudReview(order.id, this.fraudReason().trim() || tr("Revue fraude")).subscribe({
      next: () => { this.toast.success(tr("Commande en revue fraude.")); this.admin.loadAll(); },
      error: (error: unknown) => this.toast.error(tr("Revue fraude impossible"), apiErrorMessage(error))
    });
  }

  isFraudReview(order: OrderDto): boolean {
    return (order.status ?? '').toUpperCase() === 'FRAUD_REVIEW';
  }

  async resolveFraud(order: OrderDto, decision: "approve" | "reject" | "cancel"): Promise<void> {
    if (!order.id) return;
    const reason = this.fraudReason().trim() || undefined;
    if (decision !== 'approve' && !(await this.confirmAction(tr("Confirmer cette décision ?")))) return;
    this.admin.resolveFraudReview(order.id, decision, reason).subscribe({
      next: (updated) => {
        const labels: Record<typeof decision, string> = {
          approve: tr("Revue fraude validée."),
          reject: tr("Revue fraude rejetée — commande mise en attente."),
          cancel: tr("Commande annulée.")
        };
        this.toast.success(tr("Décision enregistrée"), labels[decision]);
        this.admin.loadAll();
        const resolved = updated as OrderDto | null | undefined;
        if (resolved?.id) {
          this.selected.set(resolved);
          this.loadAdminDetails(resolved);
        } else {
          this.loadAdminDetails(order);
        }
      },
      error: (error: unknown) => this.toast.error(tr("Décision impossible"), apiErrorMessage(error))
    });
  }

  partialShip(order: OrderDto): void {
    if (!order.id) return;
    const quantities = this.partialShipQuantities();
    const items = Object.entries(quantities).filter(([, qty]) => qty > 0).map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    if (items.length === 0) { this.toast.warning(tr("Sélectionnez au moins une ligne à expédier.")); return; }
    this.admin.partialShip(order.id, {
      items,
      shipping: { carrier: this.shipCarrier().trim() || undefined, trackingNumber: this.shipTracking().trim() || undefined, trackingUrl: this.shipTrackingUrl().trim() || undefined, provider: this.shipProvider().trim() || undefined }
    }).subscribe({
      next: () => { this.toast.success(tr("Expédition partielle créée.")); this.admin.loadAll(); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error(tr("Expédition partielle impossible"), apiErrorMessage(error))
    });
  }

  resendTypedEmail(order: OrderDto, type: string): void {
    if (!order.id || !type) return;
    this.admin.resendEmail(order.id, type).subscribe({
      next: () => this.toast.success(`${tr("E-mail renvoyé (")}${type}).`),
      error: (error: unknown) => this.toast.error(tr("Renvoi impossible"), apiErrorMessage(error))
    });
  }

  resendAll(order: OrderDto): void {
    if (!order.id || !this.resendEmailType().trim()) return;
    this.admin.resendEmail(order.id, this.resendEmailType().trim()).subscribe({
      next: () => this.toast.success(tr("E-mail renvoyé.")),
      error: (error: unknown) => this.toast.error(tr("Renvoi impossible"), apiErrorMessage(error))
    });
  }

  manualReview(order: OrderDto): void {
    if (!order.id) return;
    this.admin.manualReview(order.id, this.holdReason().trim() || tr("Revue manuelle admin")).subscribe({
      next: () => { this.toast.success(tr("Commande mise en revue manuelle.")); this.admin.loadAll(); },
      error: (error: unknown) => this.toast.error(tr("Revue manuelle impossible"), apiErrorMessage(error))
    });
  }

  async refund(order: OrderDto): Promise<void> {
    if (!order.id) return;
    if (!(await this.confirmAction(tr("Confirmer le remboursement intégral de cette commande ?")))) return;
    this.admin.refundOrder(order.id, {
      currency: order.currency ?? 'EUR',
      reason: this.refundReason().trim() || tr("Remboursement admin"),
      reference: this.refundReference().trim() || `admin-${order.id}-${Date.now()}`,
      restockToInventory: this.refundRestock() || undefined,
      restockAsDamaged: this.refundRestockDamaged() || undefined
    }).subscribe({
      next: () => {
        this.toast.success(tr("Remboursement déclenché."));
        this.admin.loadAll();
        this.loadAdminDetails(order);
      },
      error: (error: unknown) => this.toast.error(tr("Remboursement impossible"), apiErrorMessage(error))
    });
  }

  notifyRefund(order: OrderDto): void {
    if (!order.id) return;
    this.admin.resendRefundNotification(order.id).subscribe({
      next: () => this.toast.success(tr("Notification de remboursement envoyée.")),
      error: (error: unknown) => this.toast.error(tr("Envoi impossible"), apiErrorMessage(error))
    });
  }

  decideReturn(id: string, action: "approve" | "reject" | "receive" | "refund", order: OrderDto): void {
    const req = action === "approve" ? this.admin.approveReturn(id)
      : action === "reject" ? this.admin.rejectReturn(id)
      : action === "receive" ? this.admin.receiveReturn(id)
      : this.admin.refundReturn(id);
    const labels: Record<string, string> = { approve: tr("Retour approuvé."), reject: tr("Retour rejeté."), receive: tr("Retour marqué reçu."), refund: tr("Retour remboursé.") };
    req.subscribe({ next: () => { this.toast.success(labels[action]); this.admin.loadAll(); this.loadAdminDetails(order); }, error: (error: unknown) => this.toast.error(tr("Action retour impossible"), apiErrorMessage(error)) });
  }

  decideExchange(id: string, action: "approve" | "reject" | "process" | "ship" | "complete" | "cancel", order: OrderDto): void {
    const req = action === "approve" ? this.admin.approveExchange(id)
      : action === "reject" ? this.admin.rejectExchange(id)
      : action === "process" ? this.admin.processExchange(id)
      : action === "ship" ? this.admin.shipExchange(id)
      : action === "complete" ? this.admin.completeExchange(id)
      : this.admin.cancelExchange(id);
    const labels: Record<string, string> = { approve: tr("Échange approuvé."), reject: tr("Échange rejeté."), process: tr("Échange en traitement."), ship: tr("Échange expédié."), complete: tr("Échange clôturé."), cancel: tr("Échange annulé.") };
    req.subscribe({ next: () => { this.toast.success(labels[action]); this.loadAdminDetails(order); }, error: (error: unknown) => this.toast.error(tr("Action échange impossible"), apiErrorMessage(error)) });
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

  private manualPaymentLabel(value: NonNullable<OrderDto["manualPaymentMethod"]>): string {
    switch (value) {
      case 'WIRE_TRANSFER':
        return tr("Virement");
      case 'INVOICE':
        return tr("Facture à réception");
      case 'NET_30':
        return 'NET 30';
      case 'NET_60':
        return 'NET 60';
      default:
        return tr("Autre");
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { OrderDto, RefundHistoryDto } from '../../../api/models';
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

                  <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <p class="label">Actions back-office</p>
                      <button type="button" class="btn-ghost text-[10px]" (click)="loadTransitions(order)">Transitions</button>
                    </div>
                    @if (allowedTransitions()) {
                      <p class="text-[10px] text-ink-500">Autorisées : <span class="font-semibold text-ink-700">{{ allowedTransitions()?.join(', ') || '—' }}</span></p>
                    }
                    @if (isFraudReview(order)) {
                      <div class="rounded-lg border border-red-200 bg-red-50 p-2 space-y-2">
                        <p class="label text-red-700">Décision revue fraude</p>
                        <input class="input input-sm w-full" placeholder="Motif de la décision" [ngModel]="fraudReason()" (ngModelChange)="fraudReason.set($event)" name="fraudDecisionReason" />
                        <div class="flex flex-wrap gap-1.5">
                          <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'approve')">Valider la revue</button>
                          <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'reject')">Rejeter</button>
                          <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="admin.saving()" (click)="resolveFraud(order, 'cancel')">Annuler la commande</button>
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
                          <option value="WIRE_TRANSFER">Virement</option>
                          <option value="INVOICE">Facture</option>
                          <option value="NET_30">NET 30</option>
                          <option value="NET_60">NET 60</option>
                          <option value="OTHER">Autre</option>
                        </select>
                        <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving()" (click)="markPaid(order)">Encaisser / valider le paiement</button>
                      </div>
                    }
                    <div class="flex flex-wrap gap-1.5">
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('validate')" (click)="runAction(order,'validate')">Valider</button>
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('pick')" (click)="runAction(order,'pick')">Pick</button>
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('pack')" (click)="runAction(order,'pack')">Pack</button>
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('deliver')" (click)="runAction(order,'deliver')">Livrer</button>
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('close')" (click)="runAction(order,'close')">Clôturer</button>
                      <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('release')" (click)="runAction(order,'release')">Libérer</button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <input class="input input-sm" placeholder="Transporteur" [ngModel]="shipCarrier()" (ngModelChange)="shipCarrier.set($event)" name="shipCarrier" />
                      <input class="input input-sm" placeholder="N° suivi" [ngModel]="shipTracking()" (ngModelChange)="shipTracking.set($event)" name="shipTracking" />
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      <button class="btn-primary btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('ship')" (click)="runAction(order,'ship')">Expédier</button>
                      <input class="input input-sm flex-1 min-w-[10rem]" placeholder="Motif / note" [ngModel]="holdReason()" (ngModelChange)="holdReason.set($event)" name="holdReason" />
                      <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving() || !actionAllowed('hold')" (click)="runAction(order,'hold')">Mettre en attente</button>
                      <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="manualReview(order)">Revue manuelle</button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <input class="input input-sm" placeholder="Motif remboursement" [ngModel]="refundReason()" (ngModelChange)="refundReason.set($event)" name="refundReason" />
                      <input class="input input-sm" placeholder="Référence remboursement" [ngModel]="refundReference()" (ngModelChange)="refundReference.set($event)" name="refundReference" />
                    </div>
                    <label class="flex items-center gap-2 text-[10px] text-ink-600"><input type="checkbox" [checked]="refundRestock()" (change)="refundRestock.set($any($event.target).checked)" /> Remettre en stock lors du remboursement</label>
                    @if (refundRestock()) {
                      <label class="flex items-center gap-2 text-[10px] text-ink-600"><input type="checkbox" [checked]="refundRestockDamaged()" (change)="refundRestockDamaged.set($any($event.target).checked)" /> Stock comme endommagé</label>
                    }
                    <button class="btn-outline btn-xs text-red-600" type="button" [disabled]="admin.saving()" (click)="refund(order)">Rembourser la commande</button>
                    @if (adminRefunds().length) {
                      <div class="rounded-lg border border-ink-200 p-2 space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <p class="label">Historique remboursements</p>
                          <button class="btn-ghost text-[10px]" type="button" [disabled]="admin.saving()" (click)="notifyRefund(order)">Renvoyer la notification</button>
                        </div>
                        @for (r of adminRefunds(); track r.id) {
                          <div class="text-[10px] text-ink-600">
                            <span class="font-semibold">{{ r.status }}</span> · {{ moneyMinor(r.amountMinor ?? r.refundedAmountMinor, r.currency ?? order.currency) }} · {{ formatDate(r.refundedAt) }}
                            @if (r.reason) { <span class="text-ink-500">— {{ r.reason }}</span> }
                            @if (r.reference) { <span class="font-mono text-ink-400">[{{ r.reference }}]</span> }
                          </div>
                        }
                      </div>
                    }
                    <div class="grid grid-cols-2 gap-2">
                      <input class="input input-sm" type="number" placeholder="Montant (unités mineures)" [ngModel]="partialRefundAmount()" (ngModelChange)="partialRefundAmount.set($event)" name="partialRefundAmount" />
                      <input class="input input-sm" placeholder="Motif remboursement partiel" [ngModel]="partialRefundReason()" (ngModelChange)="partialRefundReason.set($event)" name="partialRefundReason" />
                    </div>
                    <input class="input input-sm w-full" placeholder="Référence remboursement partiel" [ngModel]="partialRefundReference()" (ngModelChange)="partialRefundReference.set($event)" name="partialRefundReference" />
                    <div class="flex flex-wrap gap-1.5">
                      <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="partialRefund(order)">Remboursement partiel</button>
                      <input class="input input-sm flex-1" placeholder="Motif revue fraude" [ngModel]="fraudReason()" (ngModelChange)="fraudReason.set($event)" name="fraudReason" />
                      <button class="btn-outline btn-xs" type="button" [disabled]="admin.saving()" (click)="fraudReview(order)">Revue fraude</button>
                    </div>
                    @if (order.items?.length) {
                      <div class="rounded-lg border border-ink-200 p-2 space-y-1">
                        <p class="label">Expédition partielle (quantités)</p>
                        @for (item of order.items; track item.id) {
                          <div class="flex items-center justify-between gap-2 text-[10px]">
                            <span class="min-w-0 truncate">{{ item.productName }}</span>
                            <input class="input input-sm w-16" type="number" min="0" [attr.max]="item.quantity" [ngModel]="partialShipQuantities()[item.id]" (ngModelChange)="setPartialShipQuantity(item.id, $event)" [name]="'partial-' + item.id" />
                          </div>
                        }
                        <button class="btn-secondary btn-xs" type="button" [disabled]="admin.saving()" (click)="partialShip(order)">Expédier les lignes sélectionnées</button>
                      </div>
                    }
                  </div>

                  <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                    <p class="label">E-mails & communication</p>
                    <div class="flex flex-wrap gap-1.5">
                      <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'confirmation')">Renvoyer confirmation</button>
                      <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'invoice')">Renvoyer facture</button>
                      <button class="btn-secondary btn-xs" type="button" (click)="resend(order,'shipment')">Renvoyer expédition</button>
                      <button class="btn-ghost btn-xs" type="button" [disabled]="admin.saving()" (click)="toggleAutoShip(order)">
                        Expédition auto : {{ order.autoShipEnabled ? 'ON' : 'OFF' }}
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
                      <input class="input input-sm flex-1" placeholder="Type d’e-mail (ex. PAYMENT_CONFIRMATION)" [ngModel]="resendEmailType()" (ngModelChange)="resendEmailType.set($event)" name="resendEmailType" />
                      <button class="btn-secondary btn-xs" type="button" (click)="resendAll(order)">Renvoyer</button>
                    </div>
                    @if (allowedEmailTypes().length) {
                      <select class="input input-sm w-full" [ngModel]="emailType()" (ngModelChange)="emailType.set($event)" name="emailType">
                        @for (type of allowedEmailTypes(); track type) { <option [value]="type">{{ type }}</option> }
                      </select>
                    }
                    <div class="space-y-1 max-h-28 overflow-auto">
                      @for (m of adminMessages(); track m.id) {
                        <div class="rounded bg-ink-50 p-1.5 text-[10px]"><span class="font-semibold">{{ m.senderName || m.senderType || 'Msg' }}</span>: {{ m.message }}</div>
                      } @empty { <p class="text-[10px] text-ink-500">Aucun message.</p> }
                    </div>
                    <div class="flex gap-1.5">
                      <input class="input input-sm" placeholder="Message client…" [ngModel]="adminMsg()" (ngModelChange)="adminMsg.set($event)" name="adminMsg" />
                      <button class="btn-secondary btn-sm" type="button" (click)="sendAdminMessage(order)">Envoyer</button>
                    </div>
                  </div>

                  <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                    <p class="label">Expéditions / suivi</p>
                    @for (s of adminShipments(); track s.id) {
                      <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-semibold text-ink-800">{{ s.carrier || s.shippingMethod || 'Transporteur' }} · {{ s.status }}</span>
                          <span class="flex flex-wrap justify-end gap-1">
                            <button class="btn-ghost text-[10px]" type="button" (click)="syncTracking(s.id, order)">Sync suivi</button>
                            <button class="btn-ghost text-[10px] text-red-600" type="button" (click)="voidShipment(s.id, order)">Annuler</button>
                          </span>
                        </div>
                        <p class="text-ink-600">Suivi : {{ s.trackingNumber || '—' }}</p>
                        @if (s.trackingUrl) { <a class="text-primary-700 underline" [href]="s.trackingUrl" target="_blank" rel="noopener">Lien suivi</a> }
                        <div class="flex flex-wrap gap-1">
                          <select class="input input-sm w-32" [ngModel]="trackingEventStatus()" (ngModelChange)="trackingEventStatus.set($event)" name="trackingEventStatus">
                            <option value="IN_TRANSIT">En transit</option><option value="DELIVERED">Livrée</option><option value="EXCEPTION">Incident</option>
                          </select>
                          <input class="input input-sm" placeholder="Lieu" [ngModel]="trackingEventLocation()" (ngModelChange)="trackingEventLocation.set($event)" name="trackingEventLocation" />
                          <input class="input input-sm" placeholder="Description" [ngModel]="trackingEventDescription()" (ngModelChange)="trackingEventDescription.set($event)" name="trackingEventDescription" />
                          <button class="btn-ghost text-[10px]" type="button" (click)="addTrackingEvent(s.id, order)">Ajouter événement</button>
                        </div>
                      </div>
                    } @empty { <p class="text-[10px] text-ink-500">Aucune expédition.</p> }
                    @if (adminTracking()?.shipments?.length) {
                      <p class="text-[10px] text-ink-500">Tracking agrégé : {{ adminTracking().shipments.length }} expédition(s)</p>
                    }
                  </div>

                  <div class="rounded-lg border border-ink-200 p-3 space-y-2">
                    <p class="label">Retours / échanges</p>
                    @for (r of adminReturns(); track r.id) {
                      <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <span class="min-w-0 truncate font-semibold">Retour {{ r.status }} · {{ r.id }}</span>
                        <span class="flex flex-wrap gap-1 justify-end">
                          <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'approve', order)">Approuver</button>
                          <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'receive', order)">Reçu</button>
                          <button class="btn-ghost text-[10px]" (click)="decideReturn(r.id!, 'refund', order)">Rembourser</button>
                          <button class="btn-ghost text-[10px] text-red-600" (click)="decideReturn(r.id!, 'reject', order)">Rejeter</button>
                        </span>
                        </div>
                        @if (r.reason) { <p class="text-ink-600">Motif : {{ r.reason }}</p> }
                        @if (r.notes) { <p class="text-ink-500">Notes : {{ r.notes }}</p> }
                        @if (r.items?.length) { <p class="text-ink-500">Lignes : @for (li of r.items; track li.orderItemId) { {{ li.orderItemId }} ×{{ li.quantity }} }</p> }
                        @if (r.restockedAt) { <p class="text-emerald-700">Restocké le {{ formatDate(r.restockedAt) }}</p> }
                      </div>
                    } @empty { <p class="text-[10px] text-ink-500">Aucun retour.</p> }
                    @for (e of adminExchanges(); track e.id) {
                      <div class="rounded bg-ink-50 p-2 text-[10px] space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <span class="min-w-0 truncate font-semibold">Échange {{ e.status }} · {{ e.id }}</span>
                        <span class="flex flex-wrap gap-1 justify-end">
                          <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'approve', order)">Approuver</button>
                          <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'process', order)">Traiter</button>
                          <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'ship', order)">Expédier</button>
                          <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'complete', order)">Clore</button>
                          <button class="btn-ghost text-[10px]" (click)="decideExchange(e.id!, 'cancel', order)">Annuler</button>
                          <button class="btn-ghost text-[10px] text-red-600" (click)="decideExchange(e.id!, 'reject', order)">Rejeter</button>
                        </span>
                        </div>
                        @if (e.reason) { <p class="text-ink-600">Motif : {{ e.reason }}</p> }
                        @if (e.notes) { <p class="text-ink-500">Notes : {{ e.notes }}</p> }
                        @if (e.adjustmentType) { <p class="text-ink-500">Ajustement : {{ e.adjustmentType }}</p> }
                        @if (e.replacementOrderId) { <p class="text-ink-500">Commande de remplacement : {{ e.replacementOrderId }}</p> }
                      </div>
                    } @empty { <p class="text-[10px] text-ink-500">Aucun échange.</p> }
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
  private readonly toast = inject(ToastService);

  readonly formatDate = formatDate;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<OrderFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<OrderDto | null>(null);

  readonly allowedTransitions = signal<string[] | null>(null);
  readonly adminPayMethod = signal<'WIRE_TRANSFER' | 'INVOICE' | 'NET_30' | 'NET_60' | 'OTHER'>('WIRE_TRANSFER');
  readonly shipCarrier = signal('');
  readonly shipTracking = signal('');
  readonly holdReason = signal('');
  readonly adminMessages = signal<any[]>([]);
  readonly adminReturns = signal<any[]>([]);
  readonly adminExchanges = signal<any[]>([]);
  readonly adminRefunds = signal<RefundHistoryDto[]>([]);
  readonly adminMsg = signal('');
  readonly allowedEmailTypes = signal<string[]>([]);
  readonly refundReason = signal('Remboursement admin');
  readonly refundReference = signal('manual-admin');
  readonly refundRestock = signal(false);
  readonly refundRestockDamaged = signal(false);
  readonly adminShipments = signal<any[]>([]);
  readonly adminTracking = signal<any | null>(null);
  readonly emailType = signal('');
  readonly partialRefundAmount = signal('');
  readonly partialRefundReason = signal('Remboursement partiel');
  readonly partialRefundReference = signal('');
  readonly fraudReason = signal('Revue fraude');
  readonly trackingEventStatus = signal<'IN_TRANSIT' | 'DELIVERED' | 'EXCEPTION'>('IN_TRANSIT');
  readonly trackingEventLocation = signal('');
  readonly trackingEventDescription = signal('');
  readonly partialShipQuantities = signal<Record<string, number>>({});
  readonly resendEmailType = signal('');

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
    this.allowedTransitions.set(null);
    this.loadAdminDetails(order);
  }

  loadAdminDetails(order: OrderDto): void {
    if (!order.id) return;
    this.admin.listOrderMessages(order.id).subscribe({ next: (res) => this.adminMessages.set(res.content ?? []), error: () => this.adminMessages.set([]) });
    this.admin.listOrderReturns(order.id).subscribe({ next: (items) => this.adminReturns.set(items ?? []), error: () => this.adminReturns.set([]) });
    this.admin.listOrderExchanges(order.id).subscribe({ next: (items) => this.adminExchanges.set(items ?? []), error: () => this.adminExchanges.set([]) });
    this.admin.listOrderRefunds(order.id).subscribe({ next: (items) => this.adminRefunds.set(items ?? []), error: () => this.adminRefunds.set([]) });
    this.admin.getAllowedEmailTypes(order.id).subscribe({ next: (res: any) => this.allowedEmailTypes.set(res?.allowedTypes ?? res?.types ?? []), error: () => this.allowedEmailTypes.set([]) });
    if (!this.emailType()) this.emailType.set(this.allowedEmailTypes()[0] ?? '');
    if (!this.partialRefundReference()) this.partialRefundReference.set(`admin-${Date.now()}`);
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
        this.toast.success('Paiement validé', 'La commande est passée en PAID.');
        this.admin.loadAll();
        this.loadTransitions(updated);
        this.loadAdminDetails(updated);
      },
      error: (error: unknown) => this.toast.error('Validation impossible', apiErrorMessage(error))
    });
  }

  actionAllowed(action: 'validate' | 'pick' | 'pack' | 'ship' | 'deliver' | 'close' | 'hold' | 'release'): boolean {
    const targets: Record<typeof action, string[]> = {
      validate: ['VALIDATED'], pick: ['PICKING'], pack: ['PACKED'], ship: ['SHIPPED'],
      deliver: ['DELIVERED'], close: ['CLOSED'], hold: ['ON_HOLD'],
      // Releasing a review restores PAID when payment succeeded, otherwise CREATED.
      release: ['PAID', 'CREATED']
    };
    const allowed = this.allowedTransitions();
    return allowed === null || targets[action].some((target) => allowed.includes(target as any));
  }

  runAction(order: OrderDto, action: 'validate' | 'pick' | 'pack' | 'ship' | 'deliver' | 'close' | 'hold' | 'release'): void {
    if (!order.id) return;
    this.admin.runOrderAction(order.id, action, { reason: this.holdReason().trim() || undefined, carrier: this.shipCarrier().trim() || undefined, trackingNumber: this.shipTracking().trim() || undefined }).subscribe({
      next: () => {
        this.toast.success('Action effectuée.');
        this.admin.loadAll();
        this.loadTransitions(order);
      },
      error: (error: unknown) => this.toast.error('Action impossible', apiErrorMessage(error))
    });
  }

  sendAdminMessage(order: OrderDto): void {
    const msg = this.adminMsg().trim();
    if (!order.id || !msg) return;
    this.admin.postOrderMessage(order.id, msg).subscribe({
      next: () => { this.adminMsg.set(''); this.toast.success('Message envoyé.'); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error('Message non envoyé', apiErrorMessage(error))
    });
  }

  toggleAutoShip(order: OrderDto): void {
    if (!order.id) return;
    const next = !(order.autoShipEnabled ?? false);
    this.admin.setAutoShipEnabled(order.id, next).subscribe({
      next: () => this.toast.success(next ? 'Expédition automatique activée.' : 'Expédition automatique désactivée.'),
      error: (error: unknown) => this.toast.error('Mise à jour impossible', apiErrorMessage(error))
    });
  }

  resend(order: OrderDto, kind: 'confirmation' | 'invoice' | 'shipment' | 'dynamic'): void {
    if (!order.id) return;
    if (kind === 'shipment') {
      this.admin.resendShipmentNotification(order.id).subscribe({ next: () => this.toast.success('Notification expédition renvoyée.'), error: (error: unknown) => this.toast.error('Renvoi impossible', apiErrorMessage(error)) });
      return;
    }
    if (kind === 'dynamic') {
      const type = this.emailType() || this.allowedEmailTypes()[0];
      if (!type) { this.toast.warning('Aucun type d’e-mail autorisé.'); return; }
      this.admin.resendEmail(order.id, type).subscribe({
        next: () => this.toast.success(`E-mail renvoyé (${type}).`),
        error: (error: unknown) => this.toast.error('Renvoi impossible', apiErrorMessage(error))
      });
      return;
    }
    const req = kind === 'invoice' ? this.admin.resendInvoice(order.id) : this.admin.resendOrderConfirmation(order.id);
    req.subscribe({
      next: () => this.toast.success('E-mail renvoyé.'),
      error: (error: unknown) => this.toast.error('Renvoi impossible', apiErrorMessage(error))
    });
  }

  syncTracking(shipmentId: string, order: OrderDto): void {
    this.admin.syncShipmentTracking(shipmentId).subscribe({
      next: () => { this.toast.success('Suivi synchronisé.'); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error('Sync suivi impossible', apiErrorMessage(error))
    });
  }

  voidShipment(shipmentId: string, order: OrderDto): void {
    this.admin.voidShipment(shipmentId).subscribe({
      next: () => { this.toast.success('Expédition annulée.'); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error('Annulation impossible', apiErrorMessage(error))
    });
  }

  addTrackingEvent(shipmentId: string, order: OrderDto): void {
    this.admin.addTrackingEvent(shipmentId, {
      status: this.trackingEventStatus(),
      location: this.trackingEventLocation().trim() || undefined,
      description: this.trackingEventDescription().trim() || undefined
    }).subscribe({
      next: () => { this.toast.success('Événement de suivi ajouté.'); this.trackingEventLocation.set(''); this.trackingEventDescription.set(''); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error('Ajout impossible', apiErrorMessage(error))
    });
  }

  partialRefund(order: OrderDto): void {
    if (!order.id) return;
    const amount = Number(this.partialRefundAmount());
    if (!Number.isFinite(amount) || amount <= 0) { this.toast.warning('Indiquez un montant valide.'); return; }
    this.admin.partialRefund(order.id, {
      amountMinor: Math.round(amount),
      currency: order.currency ?? 'EUR',
      reason: this.partialRefundReason().trim() || 'Remboursement partiel',
      reference: this.partialRefundReference().trim() || `admin-${Date.now()}`
    }).subscribe({
      next: () => { this.toast.success('Remboursement partiel déclenché.'); this.admin.loadAll(); },
      error: (error: unknown) => this.toast.error('Remboursement partiel impossible', apiErrorMessage(error))
    });
  }

  fraudReview(order: OrderDto): void {
    if (!order.id) return;
    this.admin.fraudReview(order.id, this.fraudReason().trim() || 'Revue fraude').subscribe({
      next: () => { this.toast.success('Commande en revue fraude.'); this.admin.loadAll(); },
      error: (error: unknown) => this.toast.error('Revue fraude impossible', apiErrorMessage(error))
    });
  }

  isFraudReview(order: OrderDto): boolean {
    return (order.status ?? '').toUpperCase() === 'FRAUD_REVIEW';
  }

  resolveFraud(order: OrderDto, decision: 'approve' | 'reject' | 'cancel'): void {
    if (!order.id) return;
    const reason = this.fraudReason().trim() || undefined;
    this.admin.resolveFraudReview(order.id, decision, reason).subscribe({
      next: (updated) => {
        const labels: Record<typeof decision, string> = {
          approve: 'Revue fraude validée.',
          reject: 'Revue fraude rejetée — commande mise en attente.',
          cancel: 'Commande annulée.'
        };
        this.toast.success('Décision enregistrée', labels[decision]);
        this.admin.loadAll();
        const resolved = updated as OrderDto | null | undefined;
        if (resolved?.id) {
          this.selected.set(resolved);
          this.loadAdminDetails(resolved);
        } else {
          this.loadAdminDetails(order);
        }
      },
      error: (error: unknown) => this.toast.error('Décision impossible', apiErrorMessage(error))
    });
  }

  partialShip(order: OrderDto): void {
    if (!order.id) return;
    const quantities = this.partialShipQuantities();
    const items = Object.entries(quantities).filter(([, qty]) => qty > 0).map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    if (items.length === 0) { this.toast.warning('Sélectionnez au moins une ligne à expédier.'); return; }
    this.admin.partialShip(order.id, {
      items,
      shipping: { carrier: this.shipCarrier().trim() || undefined, trackingNumber: this.shipTracking().trim() || undefined }
    }).subscribe({
      next: () => { this.toast.success('Expédition partielle créée.'); this.admin.loadAll(); this.loadAdminDetails(order); },
      error: (error: unknown) => this.toast.error('Expédition partielle impossible', apiErrorMessage(error))
    });
  }

  resendTypedEmail(order: OrderDto, type: string): void {
    if (!order.id || !type) return;
    this.admin.resendEmail(order.id, type).subscribe({
      next: () => this.toast.success(`E-mail renvoyé (${type}).`),
      error: (error: unknown) => this.toast.error('Renvoi impossible', apiErrorMessage(error))
    });
  }

  resendAll(order: OrderDto): void {
    if (!order.id || !this.resendEmailType().trim()) return;
    this.admin.resendEmail(order.id, this.resendEmailType().trim()).subscribe({
      next: () => this.toast.success('E-mail renvoyé.'),
      error: (error: unknown) => this.toast.error('Renvoi impossible', apiErrorMessage(error))
    });
  }

  manualReview(order: OrderDto): void {
    if (!order.id) return;
    this.admin.manualReview(order.id, this.holdReason().trim() || 'Revue manuelle admin').subscribe({
      next: () => { this.toast.success('Commande mise en revue manuelle.'); this.admin.loadAll(); },
      error: (error: unknown) => this.toast.error('Revue manuelle impossible', apiErrorMessage(error))
    });
  }

  refund(order: OrderDto): void {
    if (!order.id) return;
    this.admin.refundOrder(order.id, {
      amountMinor: order.totalMinor ?? undefined,
      currency: order.currency ?? 'EUR',
      reason: this.refundReason().trim() || 'Remboursement admin',
      reference: this.refundReference().trim() || `admin-${Date.now()}`,
      restockToInventory: this.refundRestock() || undefined,
      restockAsDamaged: this.refundRestockDamaged() || undefined
    }).subscribe({
      next: () => {
        this.toast.success('Remboursement déclenché.');
        this.admin.loadAll();
        this.loadAdminDetails(order);
      },
      error: (error: unknown) => this.toast.error('Remboursement impossible', apiErrorMessage(error))
    });
  }

  notifyRefund(order: OrderDto): void {
    if (!order.id) return;
    this.admin.resendRefundNotification(order.id).subscribe({
      next: () => this.toast.success('Notification de remboursement envoyée.'),
      error: (error: unknown) => this.toast.error('Envoi impossible', apiErrorMessage(error))
    });
  }

  decideReturn(id: string, action: 'approve' | 'reject' | 'receive' | 'refund', order: OrderDto): void {
    const req = action === 'approve' ? this.admin.approveReturn(id)
      : action === 'reject' ? this.admin.rejectReturn(id)
      : action === 'receive' ? this.admin.receiveReturn(id)
      : this.admin.refundReturn(id);
    const labels: Record<string, string> = { approve: 'Retour approuvé.', reject: 'Retour rejeté.', receive: 'Retour marqué reçu.', refund: 'Retour remboursé.' };
    req.subscribe({ next: () => { this.toast.success(labels[action]); this.loadAdminDetails(order); }, error: (error: unknown) => this.toast.error('Action retour impossible', apiErrorMessage(error)) });
  }

  decideExchange(id: string, action: 'approve' | 'reject' | 'process' | 'ship' | 'complete' | 'cancel', order: OrderDto): void {
    const req = action === 'approve' ? this.admin.approveExchange(id)
      : action === 'reject' ? this.admin.rejectExchange(id)
      : action === 'process' ? this.admin.processExchange(id)
      : action === 'ship' ? this.admin.shipExchange(id)
      : action === 'complete' ? this.admin.completeExchange(id)
      : this.admin.cancelExchange(id);
    const labels: Record<string, string> = { approve: 'Échange approuvé.', reject: 'Échange rejeté.', process: 'Échange en traitement.', ship: 'Échange expédié.', complete: 'Échange clôturé.', cancel: 'Échange annulé.' };
    req.subscribe({ next: () => { this.toast.success(labels[action]); this.loadAdminDetails(order); }, error: (error: unknown) => this.toast.error('Action échange impossible', apiErrorMessage(error)) });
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

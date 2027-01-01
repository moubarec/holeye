import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnDestroy, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { PaymentFlowService, isSuccessfulPaymentStatus } from '../../../core/services/payment-flow.service';
import { CheckoutPaymentMethod } from '../../../core/services/payment.service';
import { AuthService } from '../../../core/services/auth.service';
import { MediaApiService } from '../../../core/services/media-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { customerOrderStatusLabel, customerShipmentStatusLabel, downloadBlob, exchangeStatusLabel, exchangeStatusTone, formatDate, moneyMinor, numberFr, returnStatusLabel, returnStatusTone } from '../../../core/utils/format';
import { orderLabel } from '../../../core/utils/order-ref';
import { isInvoiceAvailable } from '../../../core/utils/invoice-availability';
import { carrierLabel } from '../../../core/utils/carrier';
import { createAutoRefresh } from '../../../core/utils/auto-refresh';
import { OrderDto, ProductDocumentDto } from '../../../api/models';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';
import { BankTransferInstructionsComponent } from '../../../shared/components/bank-transfer-instructions.component';
import { finalize } from "rxjs";

@Component({
  selector: "app-order-detail",
  standalone: true,
  imports: [TranslatePipe, RouterLink, FormsModule, IconComponent, StatusBadgeComponent, VatNoticeComponent, BankTransferInstructionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <a routerLink="/account/orders" class="btn btn-sm border border-white/15 bg-white/5 text-white transition hover:border-white/25 hover:bg-white/10">
            <span>{{ '← Retour aux commandes' | translate }}</span>
          </a>
          <p class="eyebrow mt-3 text-brass-300">{{ 'Mon compte' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Détail commande' | translate }}</h1>
          @if (orders.current(); as order) {
            <p class="mt-1 text-sm text-ink-300"><span class="font-mono font-semibold text-white" [title]="order.id">{{ orderLabel(order) }}</span> · {{ formatDate(order.createdAt) }}</p>
          }
        </div>
        @if (orders.current(); as order) {
          <div class="flex flex-wrap gap-2">
            @if (isInvoiceAvailable(order.status)) {
              <button type="button" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10" [disabled]="orders.downloadingInvoiceId() === order.id" (click)="downloadInvoice(order.id!)">
                <app-icon name="download" [size]="15" />{{ 'Facture PDF' | translate }}</button>
            }
            <button type="button" class="btn-accent" [disabled]="orders.busy()" (click)="reorder(order.id!)">
              <app-icon name="cart" [size]="15" />{{ 'Réapprovisionner' | translate }}</button>
          </div>
        }
      </div>

      @if (orders.loading() && !orders.current()) {
        <div class="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-12">
          <div class="skeleton h-64 rounded-2xl xl:col-span-5"></div>
          <div class="skeleton h-64 rounded-2xl xl:col-span-7"></div>
        </div>
      } @else {
        @if (orders.current(); as order) {
        <div class="mt-4 grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-12">
          <div class="space-y-4 xl:col-span-5">
            <section class="card overflow-hidden">
              <div class="flex items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                <p class="section-title text-sm">{{ 'Articles' | translate }}</p>
                <app-status-badge kind="order" [status]="order.status" view="customer" />
              </div>
              <div class="divide-y divide-ink-100">
                @for (item of order.items ?? []; track item.id) {
                  <div class="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div class="min-w-0">
                      <p class="font-semibold text-ink-900">{{ item.productName }}</p>
                      <p class="mt-0.5 text-xs text-ink-500">{{ numberFr(item.quantity) }} × {{ moneyMinor(item.priceMinor, item.currency) }} {{ 'HT' | translate }}</p>
                    </div>
                    <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ moneyMinor(item.totalMinor, item.currency) }}</span>
                  </div>
                }
              </div>
              <div class="space-y-1 border-t border-ink-200 px-4 py-3 text-sm">
                <div class="flex justify-between"><span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span><span class="font-semibold tabular-nums">{{ moneyMinor(order.subtotalMinor, order.currency) }}</span></div>
                <div class="flex justify-between"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold tabular-nums">{{ moneyMinor(order.taxAmountMinor, order.currency) }}</span></div>
                <div class="flex justify-between"><span class="text-ink-500">{{ 'Frais de port' | translate }}</span><span class="font-semibold tabular-nums">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
                <div class="flex justify-between border-t border-ink-200 pt-2"><span class="font-bold text-ink-900">{{ 'Total TTC' | translate }}</span><span class="font-display text-lg font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
              </div>
              @if (order.stackedPromotionCode) {
                <div class="flex justify-between border-t border-ink-200 px-4 py-2.5 text-sm text-emerald-700"><span>{{ 'Code promo cumulé' | translate }}</span><span class="font-mono font-semibold">{{ order.stackedPromotionCode }}</span></div>
              }
              @if (order.reverseChargeApplied) {
                <div class="border-t border-ink-200 p-4"><app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" /></div>
              }
            </section>

            <section class="card p-4">
              <p class="section-title text-sm">{{ 'Statuts' | translate }}</p>
              <div class="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div class="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-2.5 py-2"><span class="text-ink-500">{{ 'Commande' | translate }}</span><app-status-badge kind="order" [status]="order.status" view="customer" /></div>
                <div class="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-2.5 py-2"><span class="text-ink-500">{{ 'Paiement' | translate }}</span><app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" view="customer" /></div>
                <div class="flex items-center justify-between gap-3 rounded-lg bg-ink-50 px-2.5 py-2"><span class="shrink-0 text-ink-500">{{ 'Transport' | translate }}</span><span class="truncate text-right font-semibold text-ink-900">{{ carrierLabel(order.shippingCarrier, order.shippingMethod) }}</span></div>
                @if (order.customerPoNumber) {
                  <div class="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-2.5 py-2"><span class="text-ink-500">{{ 'N° PO' | translate }}</span><span class="truncate font-semibold text-ink-900">{{ order.customerPoNumber }}</span></div>
                }
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-2">
                @if (canPay(order)) {
                  <button type="button" class="btn-primary" [disabled]="paymentFlow.busy()" (click)="pay(order)">{{ 'Payer en ligne' | translate }}</button>
                } @else if (isPayableStatus(order.status) && !order.bankTransferInstructions) {
                  <p class="w-full rounded-lg bg-ink-50 p-2 text-[11px] text-ink-600">{{ 'Paiement différé : le règlement sera validé par l’administration. Aucun encaissement en ligne pour cette commande.' | translate }}</p>
                }
                @if (canCancel(order.status)) {
                  <button type="button" class="btn-danger" [disabled]="orders.busy()" (click)="cancel(order.id!)">
                    <app-icon name="x" [size]="14" />{{ 'Annuler la commande' | translate }}</button>
                }
              </div>
              @if (paymentFlow.error() && !paymentSucceeded()) {
                <p class="mt-2 w-full rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] font-medium text-red-700" role="alert">{{ paymentFlow.error() }}</p>
              }
              @if (paymentFlow.clientSecret() && !paymentSucceeded()) {
                <div class="mt-2 w-full rounded-lg border border-brass-200 bg-brass-50 p-2 text-[11px]">
                  @if (paymentFlow.awaitingConfirmation()) {
                    <p class="font-medium text-brass-900" role="status">
                      {{ (paymentFlow.method() === 'SEPA_DEBIT'
                        ? 'checkout.sepa.processing_notice'
                        : 'Votre paiement est en cours de traitement. Le statut se mettra à jour automatiquement.') | translate }}
                    </p>
                  } @else if (paymentFlow.stripeConfigured()) {
                    <div #orderStripeContainer class="min-h-[2.5rem] bg-white"></div>
                    <button
                      type="button"
                      class="btn-primary btn-xs mt-2 w-full"
                      [disabled]="paymentFlow.stripeConfirming() || !paymentFlow.stripeMounted()"
                      (click)="confirmOnlinePayment()"
                    >{{ 'Confirmer le paiement' | translate }}</button>
                  } @else {
                    <p>{{ 'Clé publique Stripe non configurée : finalisez le paiement depuis le lien envoyé par le prestataire.' | translate }}</p>
                  }
                </div>
              }
            </section>

            @if (order.bankTransferInstructions) {
              <app-bank-transfer-instructions [instructions]="order.bankTransferInstructions" />
            }

            <section class="card p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="section-title text-sm">{{ 'Documents de conformité' | translate }}</p>
                <button type="button" class="btn-outline btn-xs" (click)="orders.loadComplianceDocuments(order.id!)">
                  <app-icon name="file" [size]="12" />{{ 'Charger' | translate }}</button>
              </div>
              <div class="mt-3 grid gap-2">
                @for (document of orders.complianceDocuments(); track document.id) {
                  <button type="button" class="btn-outline btn-xs w-full justify-between text-left" (click)="downloadDocument(document)">
                    <span class="flex min-w-0 items-center gap-2">
                      <app-icon name="file" [size]="13" class="text-ink-500" />
                      <span class="truncate font-semibold">{{ document.title }}</span>
                    </span>
                    <app-icon name="download" [size]="13" />
                  </button>
                } @empty {
                  <p class="text-xs text-ink-500">{{ 'Aucun document chargé.' | translate }}</p>
                }
              </div>
            </section>
          </div>

          <div class="space-y-4 xl:col-span-7">
            <div class="grid items-start gap-4 xl:grid-cols-2">
              <section class="card p-4">
                <div class="flex items-center justify-between gap-2">
                  <p class="section-title text-sm">{{ 'Suivi d’expédition' | translate }}</p>
                  <button type="button" class="btn-outline btn-xs" (click)="orders.loadTracking(order.id!)">
                    <app-icon name="truck" [size]="12" />{{ 'Actualiser' | translate }}</button>
                </div>
                @if (orders.tracking(); as tracking) {
                  @if (tracking.shipments.length > 0) {
                    <div class="mt-3 space-y-2">
                      @for (shipment of tracking.shipments; track shipment.id) {
                        <div class="rounded-lg bg-ink-50 p-2.5 text-[11px]">
                          <div class="flex items-center justify-between gap-2"><span class="font-semibold text-ink-800">{{ shipment.carrier || t('Transporteur') }}</span><app-status-badge kind="shipment" [status]="shipment.status" view="customer" /></div>
                          <p class="mt-1 text-ink-500">{{ shipment.shippingMethodLabel || shipment.serviceCode || t('Livraison standard') }}</p>
                          @if (shipment.trackingNumber) { <p class="mt-1 font-mono text-[10px] text-ink-500">{{ shipment.trackingNumber }}</p> }
                          @if (shipment.trackingUrl) {
                            <a class="link mt-1 inline-flex items-center gap-1 text-[11px]" [href]="shipment.trackingUrl" target="_blank" rel="noopener noreferrer">
                              {{ 'Suivre le colis' | translate }}<app-icon name="external" [size]="12" />
                            </a>
                          }
                          @if (shipment.estimatedDeliveryStart || shipment.estimatedDeliveryEnd) {
                            <p class="mt-1 text-ink-600">{{ 'Livraison estimée :' | translate }} {{ formatDate(shipment.estimatedDeliveryStart) }} → {{ formatDate(shipment.estimatedDeliveryEnd) }}</p>
                          }
                          @if (shipment.deliveredAt) { <p class="mt-1 font-semibold text-emerald-700">{{ 'Livrée le' | translate }} {{ formatDate(shipment.deliveredAt) }}</p> }
                          @if (shipment.lastTrackingSyncAt) { <p class="mt-1 text-[10px] text-ink-400">{{ 'Dernière synchro :' | translate }} {{ formatDate(shipment.lastTrackingSyncAt) }}</p> }
                          <div class="mt-2 space-y-1 border-l border-ink-200 pl-2">
                            @for (event of shipment.trackingEvents ?? []; track event.id) {
                              <p class="text-ink-600"><span class="font-semibold">{{ customerShipmentStatusLabel(event.status) }}</span> · {{ event.description || event.location || t('Étape de suivi') }} <span class="text-ink-400">— {{ formatDate(event.occurredAt) }}</span></p>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  } @else {
                    <p class="mt-3 text-xs text-ink-500">{{ 'Aucune expédition disponible pour le moment.' | translate }}</p>
                  }
                } @else {
                  <p class="mt-3 text-xs text-ink-500">{{ 'Aucun suivi chargé.' | translate }}</p>
                }
              </section>

              <section class="card p-4">
                <p class="section-title text-sm">{{ 'Historique' | translate }}</p>
                <div class="mt-3 max-h-72 space-y-2 overflow-auto pr-1">
                  @for (h of customerHistory(); track h.key) {
                    <div class="text-[11px] text-ink-600">
                      <span class="font-semibold text-ink-800">{{ h.label }}</span>
                      <span class="text-ink-400"> · {{ formatDate(h.changedAt ?? undefined) }}</span>
                    </div>
                  } @empty {
                    <p class="text-xs text-ink-500">{{ 'Aucun historique.' | translate }}</p>
                  }
                </div>
              </section>
            </div>

            <div class="grid items-start gap-4 xl:grid-cols-2">
              <section class="card p-4">
                <div class="flex items-center justify-between gap-2">
                  <p class="section-title text-sm">{{ 'Messages' | translate }}</p>
                  <label class="flex items-center gap-1 rounded-lg border border-ink-200 bg-ink-50 px-2 py-1 text-[11px] font-medium text-ink-700">
                    <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" />{{ 'Auto (30 s)' | translate }}</label>
                </div>
                <div #orderMessages class="mt-3 max-h-56 space-y-2 overflow-auto pr-1">
                  @for (m of orders.messages(); track m.id) {
                    <div class="rounded-lg bg-ink-50 p-2 text-[11px]">
                      <p class="font-semibold text-ink-700">{{ m.senderName || m.senderType || t('Message') }} <span class="font-normal text-ink-400">· {{ formatDate(m.createdAt) }}</span></p>
                      <p class="mt-0.5 text-ink-700">{{ m.message }}</p>
                    </div>
                  } @empty {
                    <p class="text-xs text-ink-500">{{ 'Aucun message.' | translate }}</p>
                  }
                </div>
                <form class="mt-3 flex gap-2" (submit)="sendMessage($event, order.id!)">
                  <input class="input input-sm" name="msg" [attr.aria-label]="t('Écrire un message…')" [placeholder]="t('Écrire un message…')" [ngModel]="messageDraft()" (ngModelChange)="messageDraft.set($event)" />
                  <button class="btn-primary btn-sm shrink-0" type="submit" [disabled]="sendingMessage() || !messageDraft().trim()">{{ sendingMessage() ? t('Envoi…') : t('Envoyer') }}</button>
                </form>
              </section>

              <section class="card p-4">
                <p class="section-title text-sm">{{ 'Retours / échanges / remboursements' | translate }}</p>
                <div class="mt-3 space-y-2 text-[11px]">
                  @for (r of orders.returns(); track r.id) {
                    <div class="rounded-lg border border-ink-200 bg-ink-50/40 p-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-ink-800">{{ 'Retour' | translate }}</span>
                        <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="returnStatusTone(r.status)">{{ returnStatusLabel(r.status) }}</span>
                      </div>
                      <p class="mt-1 text-ink-400">{{ formatDate(r.createdAt, true) }}</p>
                      @if (r.reason) { <p class="mt-1 text-ink-600"><span class="font-medium">{{ 'Motif' | translate }}:</span> {{ r.reason }}</p> }
                      @if (r.items?.length) {
                        <p class="mt-1 text-ink-500">{{ r.items!.length }} {{ 'article(s)' | translate }}</p>
                      }
                    </div>
                  }
                  @for (e of orders.exchanges(); track e.id) {
                    <div class="rounded-lg border border-ink-200 bg-ink-50/40 p-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-ink-800">{{ 'Échange' | translate }}</span>
                        <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="exchangeStatusTone(e.status)">{{ exchangeStatusLabel(e.status) }}</span>
                      </div>
                      <p class="mt-1 text-ink-400">{{ formatDate(e.createdAt, true) }}</p>
                      @if (e.reason) { <p class="mt-1 text-ink-600"><span class="font-medium">{{ 'Motif' | translate }}:</span> {{ e.reason }}</p> }
                      @if (e.replacementOrderId) { <p class="mt-1 text-ink-500">{{ 'Commande de remplacement' | translate }}: {{ e.replacementOrderId }}</p> }
                      @if (e.items?.length) { <p class="mt-1 text-ink-500">{{ e.items!.length }} {{ 'article(s)' | translate }}</p> }
                    </div>
                  }
                  @for (r of orders.refunds(); track r.id) {
                    <div class="rounded-lg border border-ink-200 bg-ink-50/40 p-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-ink-800">{{ 'Remboursement' | translate }}</span>
                        <app-status-badge kind="payment" [status]="r.status" view="customer" />
                      </div>
                      <p class="mt-1 text-ink-600">{{ moneyMinor(r.refundedAmountMinor ?? r.amountMinor, r.currency ?? order.currency) }}</p>
                      @if (r.reason) { <p class="mt-1 text-ink-500">{{ r.reason }}</p> }
                      @if (r.refundedAt) { <p class="mt-1 text-ink-400">{{ formatDate(r.refundedAt, true) }}</p> }
                    </div>
                  }
                  @if (orders.returns().length === 0 && orders.exchanges().length === 0 && orders.refunds().length === 0) {
                    <p class="text-xs text-ink-500">{{ 'Aucun retour, échange ou remboursement.' | translate }}</p>
                  }
                </div>

                @if (canRequestReturn(order.status) || canRequestExchange()) {
                  <div class="mt-4 border-t border-ink-100 pt-3 space-y-3">
                    @if (canRequestReturn(order.status)) {
                    <div>
                      <p class="text-xs font-semibold text-ink-800">{{ 'Demander un retour' | translate }}</p>
                      <form class="mt-2 space-y-2" (submit)="requestReturn($event, order)">
                        @for (item of order.items ?? []; track item.id) {
                          <div class="grid grid-cols-[1fr_4rem] items-center gap-2 rounded-lg border border-ink-200 p-2">
                            <div class="min-w-0">
                              <p class="truncate text-[11px] font-semibold text-ink-800">{{ item.productName }}</p>
                              <p class="text-[10px] text-ink-500">{{ 'Max' | translate }} {{ item.quantity }}</p>
                            </div>
                            <input class="input input-sm" type="number" min="0" [attr.max]="item.quantity" [attr.aria-label]="t('Quantité retour pour ') + item.productName" [ngModel]="returnQuantities()[item.id] ?? 0" (ngModelChange)="setReturnQuantity(item.id, $event)" [name]="'return-' + item.id" />
                          </div>
                        }
                        <div class="grid gap-2 sm:grid-cols-2">
                          <input class="input input-sm" name="returnReason" [attr.aria-label]="t('Motif (optionnel)')" [placeholder]="t('Motif (optionnel)')" [ngModel]="returnReason()" (ngModelChange)="returnReason.set($event)" />
                          <input class="input input-sm" name="returnNotes" [attr.aria-label]="t('Notes (optionnelles)')" [placeholder]="t('Notes (optionnelles)')" [ngModel]="returnNotes()" (ngModelChange)="returnNotes.set($event)" />
                        </div>
                        <button class="btn-secondary btn-sm" type="submit" [disabled]="orders.busy() || submittingReturn() || !(order.items?.length)">{{ submittingReturn() ? t('Envoi.') : t('Demander un retour') }}</button>
                      </form>
                    </div>
                    }

                    @if (canRequestExchange()) {
                    <div class="border-t border-ink-100 pt-3">
                      <p class="text-xs font-semibold text-ink-800">{{ 'Demander un échange' | translate }}</p>
                      <form class="mt-2 space-y-2" (submit)="requestExchange($event, order)">
                        @for (item of order.items ?? []; track item.id) {
                          <div class="space-y-1.5 rounded-lg border border-ink-200 p-2">
                            <div class="grid grid-cols-[1fr_4rem] items-center gap-2">
                              <div class="min-w-0">
                                <p class="truncate text-[11px] font-semibold text-ink-800">{{ item.productName }}</p>
                                <p class="text-[10px] text-ink-500">{{ 'Max' | translate }} {{ item.quantity }}</p>
                              </div>
                              <input class="input input-sm" type="number" min="0" [attr.max]="item.quantity" [attr.aria-label]="t('Quantité échange pour ') + item.productName" [ngModel]="exchangeQuantities()[item.id] ?? 0" (ngModelChange)="setExchangeQuantity(item.id, $event)" [name]="'exchange-' + item.id" />
                            </div>
                            @if ((exchangeQuantities()[item.id] ?? 0) > 0) {
                              <input class="input input-sm w-full" [attr.aria-label]="t('ID du produit de remplacement')" [placeholder]="t('ID du produit de remplacement')" [ngModel]="exchangeReplacements()[item.id] ?? ''" (ngModelChange)="setExchangeReplacement(item.id, $event)" [name]="'replacement-' + item.id" />
                            }
                          </div>
                        }
                        <div class="grid grid-cols-2 gap-2">
                          <input class="input input-sm" name="exchangeReason" [attr.aria-label]="t('Motif (optionnel)')" [placeholder]="t('Motif (optionnel)')" [ngModel]="exchangeReason()" (ngModelChange)="exchangeReason.set($event)" />
                          <input class="input input-sm" name="exchangeNotes" [attr.aria-label]="t('Notes (optionnelles)')" [placeholder]="t('Notes (optionnelles)')" [ngModel]="exchangeNotes()" (ngModelChange)="exchangeNotes.set($event)" />
                        </div>
                        <button class="btn-secondary btn-sm" type="submit" [disabled]="orders.busy() || submittingExchange() || !(order.items?.length)">{{ submittingExchange() ? t('Envoi.') : t('Demander un échange') }}</button>
                      </form>
                      <p class="mt-1 text-[10px] text-ink-500">{{ "Saisissez l'ID du produit de remplacement pour chaque ligne sélectionnée (amélioration UX catalogue à faire)." | translate }}</p>
                    </div>
                    }
                  </div>
                }
              </section>
            </div>
          </div>
        </div>
        } @else {
          <div class="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{{ 'Commande introuvable.' | translate }}</div>
        }
      }
    </div>
  `
})
export class OrderDetailComponent implements OnDestroy {
  readonly t = tr;
  readonly isInvoiceAvailable = isInvoiceAvailable;
  private readonly confirmDialog = inject(ConfirmService);
  readonly orders = inject(OrderService);
  private readonly mediaApi = inject(MediaApiService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  readonly paymentFlow = inject(PaymentFlowService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly orderStripeContainer = viewChild<ElementRef<HTMLDivElement>>("orderStripeContainer");
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>("orderMessages");
  private readonly autoRefresh = createAutoRefresh(() => this.refreshMessages());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;
  readonly paymentSucceeded = computed(() => isSuccessfulPaymentStatus(this.paymentFlow.status()));
  readonly id = input.required<string>();
  readonly messageDraft = signal('');
  readonly sendingMessage = signal(false);
  readonly submittingReturn = signal(false);
  readonly submittingExchange = signal(false);
  readonly returnReason = signal('');
  readonly returnNotes = signal('');
  readonly returnQuantities = signal<Record<string, number | undefined>>({});
  readonly exchangeReason = signal('');
  readonly exchangeNotes = signal('');
  readonly exchangeQuantities = signal<Record<string, number | undefined>>({});
  readonly exchangeReplacements = signal<Record<string, string | undefined>>({});
  readonly formatDate = formatDate;
  readonly orderLabel = orderLabel;
  readonly carrierLabel = carrierLabel;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;
  readonly returnStatusLabel = returnStatusLabel;
  readonly returnStatusTone = returnStatusTone;
  readonly exchangeStatusLabel = exchangeStatusLabel;
  readonly exchangeStatusTone = exchangeStatusTone;
  readonly customerShipmentStatusLabel = customerShipmentStatusLabel;
  /**
   * Customer order timeline: hides internal workflow steps and reasons (fraud/manual review,
   * validation, picking, packing, partial shipment) and collapses repeated generic milestones.
   */
  readonly customerHistory = computed(() => {
    const internalOnly = new Set(['MANUAL_REVIEW', 'FRAUD_REVIEW', 'ON_HOLD', 'VALIDATED', 'PICKING', 'PACKED', 'PARTIALLY_SHIPPED']);
    const seen = new Set<string>();
    const result: { key: string; label: string; changedAt?: string }[] = [];
    for (const entry of this.orders.history() ?? []) {
      const rawStatus = (entry.status ?? '').toUpperCase();
      if (!rawStatus || internalOnly.has(rawStatus)) continue;
      const label = customerOrderStatusLabel(rawStatus);
      if (seen.has(label)) continue;
      seen.add(label);
      result.push({ key: `${entry.changedAt ?? ''}-${label}`, label, changedAt: entry.changedAt ?? undefined });
    }
    return result;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.paymentFlow.stop();
      this.autoRefresh.stop();
    });
    effect(() => {
      const container = this.orderStripeContainer()?.nativeElement;
      if (container && this.paymentFlow.clientSecret()) {
        void this.paymentFlow.mountStripeElement(container);
      }
    });
    effect(() => {
      const id = this.id();
      if (!id) return;
      untracked(() => {
        this.orders.loadOne(id);
        this.orders.loadTracking(id);
        this.orders.loadComplianceDocuments(id);
        this.orders.loadPostPurchase(id);
      });
    });
  }

  toggleAutoRefresh(): void {
    this.autoRefresh.toggle();
  }

  private refreshMessages(): void {
    const id = this.id();
    if (!id) return;
    const scrollTop = this.messagePanel()?.nativeElement.scrollTop ?? null;
    this.orders.loadOne(id);
    this.orders.loadMessages(id).subscribe({
      complete: () => {
        if (scrollTop !== null && this.messagePanel()) {
          this.messagePanel()!.nativeElement.scrollTop = scrollTop;
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.autoRefresh.stop();
  }

  canCancel(status?: string): boolean {
    const allowed = this.orders.allowedTransitions()?.allowedStatuses;
    if (allowed && allowed.length > 0) return allowed.includes('CANCELLED');
    // Backend (OrderStatusTransitionValidator): CANCELLED is reachable only before payment.
    return ['CREATED', 'PENDING_PAYMENT', 'MANUAL_REVIEW', 'ON_HOLD'].includes((status ?? '').toUpperCase());
  }

  isPayableStatus(status?: string): boolean {
    const st = (status ?? '').toUpperCase();
    return ['CREATED', 'PENDING_PAYMENT'].includes(st);
  }

  canPay(order: OrderDto): boolean {
    const ps = (order.paymentStatus ?? '').toUpperCase();
    return (
      this.isPayableStatus(order.status) &&
      ps !== 'PAID' &&
      ps !== 'SUCCEEDED' &&
      (order.paymentMethod === 'CREDIT_CARD' || order.paymentMethod === 'SEPA_DEBIT')
    );
  }

  reorder(id: string): void {
    this.orders.reorder(id).subscribe({
      next: () => this.router.navigateByUrl('/cart'),
      error: (error: unknown) => this.toast.error(tr("Réapprovisionnement impossible"), apiErrorMessage(error))
    });
  }

  async cancel(id: string): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Confirmer l’annulation de cette commande ?")))) return;
    this.orders.cancelOrder(id).subscribe({
      next: () => this.toast.success(tr("Commande annulée.")),
      error: (error: unknown) => this.toast.error(tr("Annulation impossible"), apiErrorMessage(error, tr("Cette commande ne peut pas être annulée.")))
    });
  }

  pay(order: OrderDto): void {
    if (!order.id || !this.canPay(order)) return;
    const method = order.paymentMethod as CheckoutPaymentMethod;
    const billing = {
      name: this.auth.displayName(),
      email: this.auth.user()?.email ?? undefined
    };
    // Retrying from an existing/failed attempt must request a fresh intent (e.g. after
    // SEPA Direct Debit was enabled in Stripe): the stored idempotency key would otherwise
    // replay the previous PaymentIntent whose allowed methods did not include sepa_debit.
    if (this.paymentFlow.clientSecret() || this.paymentFlow.error()) {
      this.paymentFlow.retry(order.id, method, billing);
    } else {
      this.paymentFlow.start(order.id, method, billing);
    }
  }

  confirmOnlinePayment(): void {
    void this.paymentFlow.confirmStripePayment();
  }

  sendMessage(event: Event, id: string): void {
    event.preventDefault();
    const msg = this.messageDraft().trim();
    if (!msg || this.sendingMessage()) return;
    this.sendingMessage.set(true);
    this.orders.postOrderMessage(id, msg).pipe(finalize(() => this.sendingMessage.set(false))).subscribe({
      next: () => { this.messageDraft.set(''); this.toast.success(tr("Message envoyé.")); },
      error: (error: unknown) => this.toast.error(tr("Message non envoyé"), apiErrorMessage(error))
    });
  }

  canRequestReturn(status?: string): boolean {
    const allowed = this.orders.allowedTransitions()?.allowedStatuses;
    if (allowed?.length) {
      return allowed.includes('RETURN_REQUESTED' as any) || allowed.includes('EXCHANGE_PENDING' as any);
    }
    return ['DELIVERED', 'PARTIALLY_SHIPPED', 'SHIPPED'].includes((status ?? '').toUpperCase());
  }

  canRequestExchange(): boolean {
    const allowed = this.orders.allowedTransitions()?.allowedStatuses;
    if (allowed?.length) return allowed.includes('EXCHANGE_PENDING' as any);
    return false;
  }

  setReturnQuantity(itemId: string, value: string | number): void {
    const quantity = Math.max(0, Math.floor(Number(value) || 0));
    this.returnQuantities.update((current) => ({ ...current, [itemId]: quantity }));
  }

  setExchangeQuantity(itemId: string, value: string | number): void {
    const quantity = Math.max(0, Math.floor(Number(value) || 0));
    this.exchangeQuantities.update((current) => ({ ...current, [itemId]: quantity }));
  }

  setExchangeReplacement(itemId: string, value: string): void {
    this.exchangeReplacements.update((current) => ({ ...current, [itemId]: value }));
  }

  requestReturn(event: Event, order: OrderDto): void {
    event.preventDefault();
    if (this.submittingReturn()) return;
    const quantities = this.returnQuantities();
    const items = (order.items ?? [])
      .filter((item) => (quantities[item.id] ?? 0) > 0)
      .map((item) => ({ orderItemId: item.id, quantity: Math.min(quantities[item.id] ?? 0, item.quantity) }));
    if (items.length === 0) {
      this.toast.warning(tr("Retour impossible"), tr("Sélectionnez au moins une ligne à retourner."));
      return;
    }
    this.submittingReturn.set(true);
    this.orders.requestReturn(order.id, {
      items,
      reason: this.returnReason().trim() || undefined,
      notes: this.returnNotes().trim() || undefined
    }).pipe(finalize(() => this.submittingReturn.set(false))).subscribe({
      next: () => {
        this.returnQuantities.set({});
        this.returnReason.set('');
        this.returnNotes.set('');
        this.toast.success(tr("Demande de retour envoyée."));
        this.orders.loadReturns(order.id);
      },
      error: (error: unknown) => this.toast.error(tr("Demande de retour impossible"), apiErrorMessage(error))
    });
  }

  requestExchange(event: Event, order: OrderDto): void {
    event.preventDefault();
    if (this.submittingExchange()) return;
    const quantities = this.exchangeQuantities();
    const replacements = this.exchangeReplacements();
    const selected = (order.items ?? []).filter((item) => (quantities[item.id] ?? 0) > 0);
    if (selected.length === 0) {
      this.toast.warning(tr("Échange incomplet"), tr("Sélectionnez au moins une ligne à échanger."));
      return;
    }
    const missing = selected.filter((item) => !(replacements[item.id] ?? '').trim());
    if (missing.length > 0) {
      this.toast.warning(tr("Échange incomplet"), `${tr("Indiquez le produit de remplacement pour :")} ${missing.map((item) => item.productName).join(', ')}.`);
      return;
    }
    const items = selected.map((item) => ({
      orderItemId: item.id,
      quantity: Math.min(quantities[item.id] ?? 0, item.quantity),
      replacementProductId: (replacements[item.id] ?? '').trim()
    }));
    this.submittingExchange.set(true);
    this.orders.requestExchange(order.id, {
      items,
      reason: this.exchangeReason().trim() || undefined,
      notes: this.exchangeNotes().trim() || undefined
    }).pipe(finalize(() => this.submittingExchange.set(false))).subscribe({
      next: () => {
        this.exchangeQuantities.set({});
        this.exchangeReplacements.set({});
        this.exchangeReason.set('');
        this.exchangeNotes.set('');
        this.toast.success(tr("Demande d’échange envoyée."));
        this.orders.loadExchanges(order.id);
      },
      error: (error: unknown) => this.toast.error(tr("Demande d’échange impossible"), apiErrorMessage(error))
    });
  }

  downloadInvoice(id: string): void { this.orders.downloadInvoice(id); }

  downloadDocument(document: ProductDocumentDto): void {
    if (!document.mediaId) return;
    this.mediaApi.downloadNamed(document.mediaId, `${document.title || "document"}${".pdf"}`).subscribe({
      next: ({ blob, filename }) => {
        if (!downloadBlob(blob, filename)) {
          this.toast.error(tr("Téléchargement impossible"), tr("Le fichier retourné est vide."));
        }
      },
      error: (error: unknown) => this.toast.error(tr("Téléchargement impossible"), apiErrorMessage(error, tr("Le document demandé est indisponible.")))
    });
  }
}






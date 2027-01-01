import { tr } from '../../../core/i18n/translation.service';
import { LocaleService } from '../../../core/services/locale.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CheckoutService } from '../../../core/services/checkout.service';
import { PaymentFlowService, isSuccessfulPaymentStatus } from '../../../core/services/payment-flow.service';
import { CheckoutPaymentMethod } from '../../../core/services/payment.service';
import { CartService } from '../../../core/services/cart.service';
import { CompanyProfileService } from '../../../core/services/company-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { money, moneyMinor, numberFr } from '../../../core/utils/format';
import { orderLabel } from '../../../core/utils/order-ref';
import { isInvoiceAvailable } from '../../../core/utils/invoice-availability';
import { sortRelaysByDistance } from '../../../core/utils/relay-distance';
import { relayCarrierLabel } from '../../../core/utils/relay-carrier';
import {
  CheckoutDraft,
  ManualPaymentOption,
  PaymentOption,
  ShippingOption
} from '../../../core/models/ui.models';
import { UserAddressDto, PickupRelayDto } from '../../../api/models';
import { IconComponent } from '../../../shared/components/icon.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { BankTransferInstructionsComponent } from '../../../shared/components/bank-transfer-instructions.component';

@Component({
  selector: "app-checkout",
  standalone: true,
  imports: [TranslatePipe, FormsModule,
    RouterLink,
    IconComponent,
    VatNoticeComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    BankTransferInstructionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6 pb-28 lg:pb-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow text-brass-300">{{ 'Commande' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Finaliser votre commande' | translate }}</h1>
          <p class="mt-1 text-sm text-ink-300">{{ 'Livraison, paiement et revue HT / TVA en quatre étapes.' | translate }}</p>
        </div>
        <a routerLink="/cart" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10">
          <app-icon name="arrow-right" [size]="15" class="rotate-180" />{{ 'Retour au panier' | translate }}</a>
      </div>

      <!-- Progression -->
      <ol class="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        @for (item of checkout.steps(); track item.index) {
          <li
            class="flex items-center gap-2.5 rounded-xl border px-3 py-2.5"
            [class]="stepClasses(item.index)"
          >
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black" [class]="stepCircleClasses(item.index)">
              @if (checkout.step() > item.index) {
                <app-icon name="check" [size]="12" />
              } @else {
                {{ item.index }}
              }
            </span>
            <span class="min-w-0">
              <span class="block truncate text-xs font-bold">{{ item.label }}</span>
              <span class="block truncate text-[10px] opacity-70">{{ item.hint }}</span>
            </span>
          </li>
        }
      </ol>

      <!-- Mobile: the main action of the step stays under the thumb, no scrolling to find it. -->
      @if (!checkout.confirmedOrder() && checkout.step() <= 3 && !resumingSession()) {
        <div class="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-ink-200 bg-white/95 px-4 py-3 shadow-lift backdrop-blur lg:hidden">
          @if (checkout.step() > 1) {
            <button type="button" class="btn-outline shrink-0 px-4 py-3" (click)="checkout.goTo(checkout.step() === 3 ? 2 : 1)" [attr.aria-label]="'Retour' | translate">
              <app-icon name="arrow-right" [size]="16" class="rotate-180" />
            </button>
          }
          @switch (checkout.step()) {
            @case (1) {
              <button type="button" class="btn-primary flex-1 py-3" [disabled]="checkout.busy() || !shippingValid()" (click)="submitShipping()">
                @if (checkout.busy()) { <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span> }
                {{ 'Continuer vers le paiement' | translate }} <app-icon name="arrow-right" [size]="15" />
              </button>
            }
            @case (2) {
              <button type="button" class="btn-primary flex-1 py-3" [disabled]="checkout.busy() || !paymentValid()" (click)="submitPayment()">
                @if (checkout.busy()) { <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span> }
                {{ 'Vérifier la commande' | translate }} <app-icon name="arrow-right" [size]="15" />
              </button>
            }
            @case (3) {
              <button type="button" class="btn-primary flex-1 py-3" [disabled]="checkout.busy()" (click)="confirmOrder()">
                @if (checkout.busy()) { <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span> } @else { <app-icon name="lock" [size]="16" /> }
                {{ 'Confirmer la commande' | translate }}
              </button>
            }
          }
        </div>
      }

      @if (paymentFlow.status() || paymentIntentClientSecret() || paymentFlow.error()) {
        <div class="mt-4 overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card">
          <div class="flex flex-wrap items-center gap-2 border-b border-ink-100 bg-ink-50 px-4 py-3">
            <svg class="h-4 w-4 text-sage-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            <p class="text-sm font-bold text-ink-900">{{ 'Paiement sécurisé' | translate }}</p>
            @if (paymentStatus()) {
              <app-status-badge kind="payment" [status]="paymentStatus() || undefined" view="customer" />
            }
            @if (paymentFlow.polling()) {
              <span class="inline-flex items-center gap-1.5 text-[11px] text-brass-800">
                <span class="h-3 w-3 animate-spin rounded-full border-2 border-brass-300 border-t-brass-800"></span>{{ 'Vérification du statut…' | translate }}</span>
            }
          </div>
          <div class="space-y-3 px-4 py-4 text-sm text-ink-700">
          @if (paymentIntentOrderId()) {
            <p class="text-xs text-ink-500">{{ 'Commande' | translate }} <span class="font-mono text-ink-700">{{ paymentIntentOrderId() }}</span></p>
          }
          @if (paymentFlow.error() && !paymentSucceeded()) {
            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700" role="alert">{{ paymentFlow.error() }}</p>
          }
          @if (paymentIntentClientSecret() && !paymentSucceeded()) {
            @if (paymentFlow.awaitingConfirmation()) {
              <p class="rounded-lg border border-brass-200 bg-brass-50 px-3 py-2 text-xs font-medium text-brass-900" role="status">
                {{ (paymentFlow.method() === 'SEPA_DEBIT'
                  ? 'checkout.sepa.processing_notice'
                  : 'Votre paiement est en cours de traitement. Le statut se mettra à jour automatiquement.') | translate }}
              </p>
            } @else if (needsOnlinePayment()) {
              @if (paymentFlow.stripeConfigured()) {
                <div>
                  <p class="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-ink-500">
                    {{ paymentFlow.method() === 'SEPA_DEBIT' ? ('IBAN du compte à débiter' | translate) : ('Carte bancaire' | translate) }}
                  </p>
                  <div #stripeContainer class="min-h-[3rem]"></div>
                  @if (paymentFlow.stripeFieldError()) {
                    <p class="mt-1.5 text-xs font-medium text-red-700" role="alert">{{ paymentFlow.stripeFieldError() }}</p>
                  } @else if (paymentFlow.method() === 'SEPA_DEBIT') {
                    <p class="mt-1.5 text-[11px] leading-relaxed text-ink-500">{{ 'checkout.sepa.mandate_note' | translate }}</p>
                  }
                </div>
                <button
                  type="button"
                  class="btn-primary w-full justify-center py-3 text-sm"
                  [disabled]="paymentFlow.stripeConfirming() || !paymentFlow.stripeMounted() || !paymentFlow.stripeComplete()"
                  (click)="confirmOnlinePayment()"
                >
                  @if (paymentFlow.stripeConfirming()) {
                    <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
                    {{ 'Confirmation…' | translate }}
                  } @else {
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                    {{ 'Payer maintenant' | translate }}
                  }
                </button>
                <p class="text-center text-[11px] text-ink-500">{{ 'checkout.stripe.security_note' | translate }}</p>
              } @else {
                <p class="text-xs text-ink-600">{{ 'checkout.stripe.unconfigured_notice' | translate }}</p>
              }
            }
          }
          <div class="flex flex-wrap gap-2">
            @if (paymentIntentOrderId()) {
              <a class="btn-outline" [routerLink]="['/account/orders', paymentIntentOrderId()]">{{ 'Voir le statut de la commande' | translate }}</a>
            }
            @if (!paymentSucceeded() && paymentIntentOrderId()) {
              <button type="button" class="btn-ghost" [disabled]="paymentFlow.busy()" (click)="retryOnlinePayment()">{{ 'Nouvelle tentative de paiement' | translate }}</button>
            }
          </div>
          </div>
        </div>
      }

      @if (resumingSession()) {
        <div class="mt-4 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-600">{{ 'Restauration de votre session de commande en cours…' | translate }}</div>
      }

      @if (checkout.confirmedOrder(); as order) {
        <!-- Confirmation -->
        <div class="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div class="card overflow-hidden">
            <div class="relative overflow-hidden bg-gradient-to-br from-[#080d17] via-ink-950 to-[#162238] px-6 py-8 text-white">
              <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                <app-icon name="check" [size]="26" />
              </span>
              <h2 class="mt-4 font-display text-2xl font-black tracking-tight">{{ 'Commande confirmée' | translate }}</h2>
              <p class="mt-1.5 text-sm text-ink-300">{{ 'Merci ! Votre commande' | translate }} <span class="font-mono font-semibold text-white" [title]="order.id">{{ orderLabel(order) }}</span> {{ 'a été enregistrée.' | translate }}</p>
              <div class="mt-4 flex flex-wrap gap-2">
                <app-status-badge kind="payment" [status]="order.paymentStatus ?? undefined" view="customer" />
                <app-status-badge kind="order" [status]="order.status" view="customer" />
              </div>
              @if (order.customerPoNumber) {
                <p class="mt-3 text-xs text-ink-300">{{ 'Référence commande (PO) :' | translate }}<span class="font-semibold text-white">{{ order.customerPoNumber }}</span></p>
              }
            </div>
            <div class="space-y-3 p-5">
              @if (order.reverseChargeApplied) {
                <app-vat-notice [applied]="true" [notice]="order.reverseChargeNotice ?? undefined" />
              }
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-ink-200 p-3">
                  <p class="label mb-1">{{ 'Total HT' | translate }}</p>
                  <p class="font-display text-lg font-black tabular-nums text-ink-900">{{ moneyMinor(order.subtotalMinor, order.currency) }}</p>
                </div>
                <div class="rounded-xl border border-ink-200 p-3">
                  <p class="label mb-1">{{ 'Total TTC' | translate }}</p>
                  <p class="font-display text-lg font-black tabular-nums text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</p>
                </div>
              </div>
              @if (order.bankTransferInstructions) {
                <app-bank-transfer-instructions [instructions]="order.bankTransferInstructions" />
              } @else {
                <div class="rounded-xl bg-ink-50 p-3 text-xs leading-relaxed text-ink-600">
                  <p class="font-semibold text-ink-800">{{ 'Prochaines étapes' | translate }}</p>
                  <p class="mt-1">{{ 'cart.confirmation_notice' | translate }}</p>
                </div>
              }
              <div class="flex flex-wrap gap-2">
                <a routerLink="/account/orders" class="btn-primary">{{ 'Voir mes commandes' | translate }}</a>
                @if (isInvoiceAvailable(order.status)) {
                  <button type="button" class="btn-outline" (click)="downloadInvoice(order.id)">
                    <app-icon name="download" [size]="15" />{{ 'Facture PDF' | translate }}</button>
                }
                <a routerLink="/catalog" class="btn-ghost">{{ 'Continuer mes achats' | translate }}</a>
              </div>
            </div>
          </div>

          <aside class="card p-5">
            <p class="section-title text-sm">{{ 'Détail de la commande' | translate }}</p>
            <div class="mt-3 divide-y divide-ink-100">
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
            <div class="mt-3 space-y-1.5 border-t border-ink-200 pt-3 text-xs">
              <div class="flex justify-between"><span class="text-ink-500">{{ 'Frais de port' | translate }}</span><span class="font-semibold text-ink-900">{{ moneyMinor(order.shippingCostMinor, order.currency) }}</span></div>
              <div class="flex justify-between"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold text-ink-900">{{ moneyMinor(order.taxAmountMinor, order.currency) }}</span></div>
              <div class="flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">{{ 'Total TTC' | translate }}</span><span class="font-display font-black text-ink-900">{{ moneyMinor(order.totalMinor, order.currency) }}</span></div>
            </div>
          </aside>
        </div>
      } @else if (cart.isEmpty() && !checkout.busy()) {
        <div class="mt-4">
          <app-empty-state
            icon="cart"
            [title]="t('Votre panier est vide')"
            [message]="'Ajoutez des références avant de passer commande.' | translate"
            [actionLabel]="'Parcourir le catalogue' | translate"
            (action)="goCatalog()"
          />
        </div>
      } @else {
        <div class="mt-5 grid items-start gap-4 lg:grid-cols-[1.55fr_1fr]">
          <div class="space-y-4">
            @if (checkout.error()) {
              <div class="flex flex-wrap items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="15" class="mt-0.5 shrink-0" />
                <span class="min-w-0 flex-1">{{ checkout.error() }}</span>
                @if (sessionExpired()) {
                  <button type="button" class="btn-outline" (click)="restartCheckout()">{{ 'Recréer la commande depuis le panier' | translate }}</button>
                }
              </div>
            }

            @if (checkout.step() === 1) {
              <!-- Étape 1 : livraison -->
              <section class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <p class="section-title text-sm">{{ 'Adresse de livraison' | translate }}</p>
                  <p class="mt-0.5 text-xs text-ink-500">{{ 'Choisissez une adresse enregistrée ou saisissez une nouvelle destination.' | translate }}</p>
                </div>
                <div class="space-y-4 p-4">
                  @if (company.addresses().length > 0) {
                    <div class="grid gap-2 sm:grid-cols-2">
                      @for (address of company.addresses(); track address.id) {
                        <button
                          type="button"
                          class="rounded-xl border p-3 text-left text-xs transition"
                          [class]="addressSelected(address) ? 'border-ink-900 bg-ink-50 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'"
                          (click)="useAddress(address)"
                        >
                          <span class="flex items-center justify-between gap-2">
                            <span class="font-bold text-ink-900">{{ address.addressName || t('Adresse') }}</span>
                            @if (address.isDefaultShipping) {
                              <span class="badge bg-brass-100 text-brass-800">{{ 'Défaut' | translate }}</span>
                            }
                          </span>
                          <span class="mt-1 block leading-relaxed text-ink-600">
                            {{ address.firstName }} {{ address.lastName }}<br />
                            {{ address.line1 }}<br />
                            {{ address.postalCode }} {{ address.city }} · {{ address.country }}
                          </span>
                        </button>
                      }
                    </div>
                    @if (!shippingFieldsOpen()) {
                      <button type="button" class="text-xs font-semibold text-brass-700 underline underline-offset-2" (click)="manualShipping.set(true)">
                        {{ 'Modifier l’adresse ou en saisir une autre' | translate }}
                      </button>
                    }
                  }

                  <div class="grid gap-3 sm:grid-cols-2">
                    @if (shippingFieldsOpen()) {
                    <div>
                      <label class="label" for="shipFirstName">{{ 'Prénom' | translate }}</label>
                      <input id="shipFirstName" class="input" [ngModel]="draft().shippingAddress.firstName" (ngModelChange)="patchAddress('shipping', { firstName: $event })" name="shipFirstName" />
                    </div>
                    <div>
                      <label class="label" for="shipLastName">{{ 'Nom' | translate }}</label>
                      <input id="shipLastName" class="input" [ngModel]="draft().shippingAddress.lastName" (ngModelChange)="patchAddress('shipping', { lastName: $event })" name="shipLastName" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="shipCompany">{{ 'Société' | translate }}</label>
                      <input id="shipCompany" class="input" [ngModel]="draft().shippingAddress.addressName" (ngModelChange)="patchAddress('shipping', { addressName: $event })" name="shipCompany" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="shipLine1">{{ 'Adresse' | translate }}</label>
                      <input id="shipLine1" class="input" [ngModel]="draft().shippingAddress.line1" (ngModelChange)="patchAddress('shipping', { line1: $event })" name="shipLine1" />
                    </div>
                    <div>
                      <label class="label" for="shipPostal">{{ 'Code postal' | translate }}</label>
                      <input id="shipPostal" class="input tabular-nums" [ngModel]="draft().shippingAddress.postalCode" (ngModelChange)="patchAddress('shipping', { postalCode: $event })" name="shipPostal" />
                    </div>
                    <div>
                      <label class="label" for="shipCity">{{ 'Ville' | translate }}</label>
                      <input id="shipCity" class="input" [ngModel]="draft().shippingAddress.city" (ngModelChange)="patchAddress('shipping', { city: $event })" name="shipCity" />
                    </div>
                    <div>
                      <label class="label" for="shipCountry">{{ 'Pays' | translate }}</label>
                      <input id="shipCountry" class="input" [ngModel]="draft().shippingAddress.country" (ngModelChange)="patchAddress('shipping', { country: $event })" name="shipCountry" />
                    </div>
                    <div>
                      <label class="label" for="shipCountryCode">{{ 'Code pays' | translate }}</label>
                      <input id="shipCountryCode" class="input uppercase" maxlength="2" [ngModel]="draft().shippingAddress.countryCode" (ngModelChange)="patchAddress('shipping', { countryCode: ($event || '').toUpperCase() })" name="shipCountryCode" />
                    </div>
                    }
                    <div class="sm:col-span-2">
                      <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
                        <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="draft().sameBillingAddress" (change)="toggleSameBilling()" />{{ 'Utiliser la même adresse pour la facturation' | translate }}</label>
                    </div>
                  </div>

                  @if (!draft().sameBillingAddress) {
                    <div class="border-t border-ink-100 pt-3">
                      <p class="label">{{ 'Adresse de facturation' | translate }}</p>
                      @if (!manualBilling() && draft().billingAddress.line1) {
                        <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 bg-ink-50/60 px-3 py-2.5 text-xs">
                          <span class="leading-relaxed text-ink-700">
                            {{ draft().billingAddress.firstName }} {{ draft().billingAddress.lastName }} · {{ draft().billingAddress.line1 }}, {{ draft().billingAddress.postalCode }} {{ draft().billingAddress.city }}
                          </span>
                          <button type="button" class="font-semibold text-brass-700 underline underline-offset-2" (click)="manualBilling.set(true)">{{ 'Modifier' | translate }}</button>
                        </div>
                      } @else {
                      <div class="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label class="label" for="billFirstName">{{ 'Prénom' | translate }}</label>
                          <input id="billFirstName" class="input" [ngModel]="draft().billingAddress.firstName" (ngModelChange)="patchAddress('billing', { firstName: $event })" name="billFirstName" />
                        </div>
                        <div>
                          <label class="label" for="billLastName">{{ 'Nom' | translate }}</label>
                          <input id="billLastName" class="input" [ngModel]="draft().billingAddress.lastName" (ngModelChange)="patchAddress('billing', { lastName: $event })" name="billLastName" />
                        </div>
                        <div class="sm:col-span-2">
                          <label class="label" for="billLine1">{{ 'Adresse' | translate }}</label>
                          <input id="billLine1" class="input" [ngModel]="draft().billingAddress.line1" (ngModelChange)="patchAddress('billing', { line1: $event })" name="billLine1" />
                        </div>
                        <div>
                          <label class="label" for="billPostal">{{ 'Code postal' | translate }}</label>
                          <input id="billPostal" class="input tabular-nums" [ngModel]="draft().billingAddress.postalCode" (ngModelChange)="patchAddress('billing', { postalCode: $event })" name="billPostal" />
                        </div>
                        <div>
                          <label class="label" for="billCity">{{ 'Ville' | translate }}</label>
                          <input id="billCity" class="input" [ngModel]="draft().billingAddress.city" (ngModelChange)="patchAddress('billing', { city: $event })" name="billCity" />
                        </div>
                        <div>
                          <label class="label" for="billCountry">{{ 'Pays' | translate }}</label>
                          <input id="billCountry" class="input" [ngModel]="draft().billingAddress.country" (ngModelChange)="patchAddress('billing', { country: $event })" name="billCountry" />
                        </div>
                        <div>
                          <label class="label" for="billCountryCode">{{ 'Code pays' | translate }}</label>
                          <input id="billCountryCode" class="input uppercase" maxlength="2" [ngModel]="draft().billingAddress.countryCode" (ngModelChange)="patchAddress('billing', { countryCode: ($event || '').toUpperCase() })" name="billCountryCode" />
                        </div>
                      </div>
                      }
                    </div>
                  }

                  <div class="border-t border-ink-100 pt-3">
                    <p class="label">{{ 'Mode de livraison' | translate }}</p>
                    <div class="grid gap-2">
                      @if (shippingOffersLoading()) {
                        <div class="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs text-ink-500">{{ 'Calcul des offres de livraison…' | translate }}</div>
                      } @else if (shippingOffersError()) {
                        <div class="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{{ shippingOffersError() }}</div>
                      } @else if (shippingOptions().length === 0) {
                        <div class="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs text-ink-500">{{ 'Aucune offre disponible. Renseignez une adresse complète.' | translate }}</div>
                      }
                      @for (option of shippingOptions(); track option.serviceCode) {
                        <button
                          type="button"
                          class="flex items-start gap-3 rounded-xl border p-3 text-left transition"
                          [class]="isShippingSelected(option) ? 'border-ink-900 bg-ink-50 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400'"
                          (click)="selectShipping(option)"
                        >
                          <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600">
                            <app-icon [name]="option.relay ? 'pin' : 'truck'" [size]="16" />
                          </span>
                          <span class="min-w-0 flex-1">
                            <span class="flex flex-wrap items-center gap-2">
                              <span class="text-xs font-bold text-ink-900">{{ option.label }}</span>
                              <span class="badge bg-ink-100 text-ink-600">{{ option.estimated }}</span>
                            </span>
                            <span class="mt-0.5 block text-[11px] leading-relaxed text-ink-500">{{ option.description }}</span>
                          </span>
                          <span class="shrink-0 text-xs font-bold tabular-nums text-ink-900">{{ money(option.price) }}</span>
                        </button>
                      }
                    </div>

                    @if (selectedShipping().relay) {
                      <div class="mt-2 rounded-xl border border-ink-200 bg-ink-50/60 p-3">
                        <div class="flex items-center justify-between gap-2">
                          <p class="label mb-0">{{ 'Point relais' | translate }}</p>
                          <button type="button" class="text-[11px] font-bold text-ink-600 hover:text-ink-900" [disabled]="relaysLoading()" (click)="loadRelays()">
                            {{ relaysLoading() ? t('Recherche…') : t('Rechercher') }}
                          </button>
                        </div>
                        <p class="mt-1 text-[10px] text-ink-500">{{ 'Recherche autour du code postal' | translate }} {{ draft().shippingAddress.postalCode || '—' }}.</p>
                        <div class="relative mt-2">
                          <button
                            type="button"
                            class="input input-sm flex w-full items-center gap-2 text-left"
                            aria-haspopup="listbox"
                            [attr.aria-expanded]="relayMenuOpen()"
                            [disabled]="relaysLoading() || relays().length === 0"
                            (click)="toggleRelayMenu()"
                            (keydown.escape)="relayMenuOpen.set(false)"
                          >
                            @if (selectedRelayOption(); as option) {
                              <span class="min-w-0 flex-1 truncate">
                                @if (relayCarrier(option.relay.provider); as carrier) {
                                  <span class="font-semibold text-ink-900">{{ carrier }}</span>
                                  <span class="text-ink-400"> · </span>
                                }
                                <span class="text-ink-700">{{ option.relay.name }}</span>
                              </span>
                              @if (option.distanceKm !== null) {
                                <span class="shrink-0 font-bold tabular-nums text-ink-900">≈ {{ numberFr(option.distanceKm, 1) }} km</span>
                              }
                            } @else {
                              <span class="min-w-0 flex-1 truncate text-ink-400">{{ 'Sélectionner un point relais…' | translate }}</span>
                            }
                            <app-icon name="chevron-down" [size]="14" class="shrink-0 text-ink-500 transition" [class.rotate-180]="relayMenuOpen()" />
                          </button>
                          @if (relayMenuOpen()) {
                            <ul role="listbox" class="mt-1 max-h-72 space-y-1 overflow-y-auto rounded-xl border border-ink-200 bg-white p-1 shadow-card">
                              @for (option of relayOptions(); track relayKey(option.relay)) {
                                <li>
                                  <button
                                    type="button"
                                    role="option"
                                    [attr.aria-selected]="relayKey(option.relay) === relaySelection()"
                                    class="flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left text-xs transition"
                                    [class]="relayKey(option.relay) === relaySelection() ? 'bg-ink-100 ring-1 ring-inset ring-ink-300' : 'hover:bg-ink-50'"
                                    (click)="selectRelay(relayKey(option.relay))"
                                  >
                                    <span class="flex w-full items-center gap-2">
                                      <span class="min-w-0 flex-1 truncate">
                                        @if (relayCarrier(option.relay.provider); as carrier) {
                                          <span class="font-semibold text-ink-900">{{ carrier }}</span>
                                          <span class="text-ink-400"> · </span>
                                        }
                                        <span class="text-ink-800">{{ option.relay.name }}</span>
                                      </span>
                                      @if (option.distanceKm !== null) {
                                        <span class="shrink-0 font-bold tabular-nums text-ink-900">≈ {{ numberFr(option.distanceKm, 1) }} km</span>
                                      }
                                    </span>
                                    <span class="block w-full truncate text-[10px] text-ink-500">{{ option.relay.addressLine1 ? option.relay.addressLine1 + ', ' : '' }}{{ option.relay.postalCode }} {{ option.relay.city }}</span>
                                  </button>
                                </li>
                              }
                            </ul>
                          }
                        </div>
                        @if (!relaysLoading() && relays().length === 0) {
                          <p class="mt-1 text-[10px] text-ink-400">{{ 'Aucun point relais trouvé pour ce code postal. Lancez une recherche ou choisissez la livraison à domicile.' | translate }}</p>
                        }
                      </div>
                    }
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3">
                    <p class="text-[11px] text-ink-500">{{ 'Les frais de port sont recalculés dans le récapitulatif.' | translate }}</p>
                    <button type="button" class="btn-primary max-lg:hidden" [disabled]="checkout.busy() || !shippingValid()" (click)="submitShipping()">
                      @if (checkout.busy()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                      } @else {
                        Continuer vers le paiement <app-icon name="arrow-right" [size]="15" />
                      }
                    </button>
                  </div>
                </div>
              </section>
            }

            @if (checkout.step() === 2) {
              <!-- Étape 2 : paiement -->
              <section class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <p class="section-title text-sm">{{ 'Mode de paiement' | translate }}</p>
                  <p class="mt-0.5 text-xs text-ink-500">{{ 'Les conditions de règlement dépendent de votre compte et de votre encours.' | translate }}</p>
                </div>
                <div class="space-y-4 p-4">
                  <div class="grid gap-2">
                    @for (option of paymentOptions(); track option.id) {
                      <button
                        type="button"
                        class="flex items-start gap-3 rounded-xl border p-3 text-left transition"
                        [disabled]="!isPaymentMethodAvailable(option.id)"
                        [class]="(draft().paymentMethod === option.id ? 'border-ink-900 bg-ink-50 ring-1 ring-ink-900' : 'border-ink-200 hover:border-ink-400') + (isPaymentMethodAvailable(option.id) ? '' : ' cursor-not-allowed opacity-50')"
                        (click)="selectPayment(option.id)"
                      >
                        <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600">
                          <app-icon [name]="option.icon" [size]="16" />
                        </span>
                        <span class="min-w-0 flex-1">
                          <span class="block text-xs font-bold text-ink-900">{{ option.label }}</span>
                          <span class="mt-0.5 block text-[11px] leading-relaxed text-ink-500">{{ option.description }}</span>
                          @if (!isPaymentMethodAvailable(option.id)) {
                            <span class="mt-1 block text-[10px] font-semibold text-red-600">{{ 'Indisponible pour ce compte' | translate }}</span>
                          }
                        </span>
                        <span class="mt-1 h-4 w-4 shrink-0 rounded-full border-2" [class]="draft().paymentMethod === option.id ? 'border-ink-900 bg-ink-900' : 'border-ink-300'"></span>
                      </button>
                    }
                  </div>

                  @if (draft().paymentMethod === 'MANUAL') {
                    <div class="rounded-xl border border-ink-200 p-3">
                      <p class="label">{{ 'Conditions de règlement' | translate }}</p>
                      <div class="grid gap-1.5 sm:grid-cols-2">
                        @for (option of manualOptions(); track option.id) {
                          <button
                            type="button"
                            class="rounded-lg border px-2.5 py-2 text-left text-xs transition"
                            [class]="draft().manualPaymentMethod === option.id ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 text-ink-700 hover:border-ink-400'"
                            (click)="selectManual(option.id)"
                          >
                            <span class="block font-semibold">{{ option.label }}</span>
                            <span class="mt-0.5 block text-[10px] opacity-75">{{ option.description }}</span>
                          </button>
                        }
                      </div>
                    </div>
                  }

                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label class="label" for="po">{{ 'Référence commande (PO)' | translate }}</label>
                      <input id="po" class="input" [placeholder]="'checkout.po_placeholder' | translate" [ngModel]="draft().customerPoNumber" (ngModelChange)="patchDraft({ customerPoNumber: $event })" name="po" />
                    </div>
                    <div>
                      <label class="label" for="coupon">{{ 'Code promotionnel' | translate }}</label>
                      <input id="coupon" class="input uppercase" [placeholder]="t('Optionnel')" [ngModel]="draft().couponCode" (ngModelChange)="patchDraft({ couponCode: $event })" name="coupon" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="notes">{{ 'Instructions de livraison' | translate }}</label>
                      <textarea id="notes" class="input h-20 text-xs" [placeholder]="t('Horaires de réception, contact sur place…')" [ngModel]="draft().notes" (ngModelChange)="patchDraft({ notes: $event })" name="notes"></textarea>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3">
                    <button type="button" class="btn-ghost max-lg:hidden" (click)="checkout.goTo(1)">{{ 'Retour livraison' | translate }}</button>
                    <button type="button" class="btn-primary max-lg:hidden" [disabled]="checkout.busy() || !paymentValid()" (click)="submitPayment()">
                      @if (checkout.busy()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                      } @else {
                        Vérifier la commande <app-icon name="arrow-right" [size]="15" />
                      }
                    </button>
                  </div>
                </div>
              </section>
            }

            @if (checkout.step() === 3) {
              <!-- Étape 3 : revue -->
              <section class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <p class="section-title text-sm">{{ 'Revue de la commande' | translate }}</p>
                  <p class="mt-0.5 text-xs text-ink-500">{{ 'Contrôlez les montants HT, la TVA et les adresses avant validation définitive.' | translate }}</p>
                </div>
                <div class="space-y-4 p-4">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="rounded-xl border border-ink-200 p-3 text-xs">
                      <p class="label">{{ 'Livraison' | translate }}</p>
                      <p class="mt-1 font-semibold text-ink-900">{{ draft().shippingAddress.firstName }} {{ draft().shippingAddress.lastName }}</p>
                      <p class="mt-0.5 leading-relaxed text-ink-600">
                        {{ draft().shippingAddress.line1 }}<br />
                        {{ draft().shippingAddress.postalCode }} {{ draft().shippingAddress.city }}<br />
                        {{ draft().shippingAddress.country }}
                      </p>
                      <p class="mt-1.5 text-[11px] text-ink-500">{{ selectedShipping().label }} · {{ selectedShipping().estimated }}</p>
                    </div>
                    <div class="rounded-xl border border-ink-200 p-3 text-xs">
                      <p class="label">{{ 'Facturation' | translate }}</p>
                      <p class="mt-1 font-semibold text-ink-900">{{ billingAddress().firstName }} {{ billingAddress().lastName }}</p>
                      <p class="mt-0.5 leading-relaxed text-ink-600">
                        {{ billingAddress().line1 }}<br />
                        {{ billingAddress().postalCode }} {{ billingAddress().city }}<br />
                        {{ billingAddress().country }}
                      </p>
                      <p class="mt-1.5 text-[11px] text-ink-500">{{ company.profile()?.companyName }}</p>
                    </div>
                  </div>

                  <div class="rounded-xl border border-ink-200">
                    <div class="border-b border-ink-100 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">
                      {{ cart.lineCount() }} {{ 'ligne(s) —' | translate }} {{ numberFr(cart.itemCount()) }} {{ 'unité(s)' | translate }}</div>
                    <div class="divide-y divide-ink-100">
                      @for (line of cart.lines(); track line.id) {
                        <div class="flex items-start justify-between gap-3 px-3 py-2.5 text-xs">
                          <div class="min-w-0">
                            <p class="truncate font-semibold text-ink-900">{{ line.name }}</p>
                            <p class="mt-0.5 text-ink-500">{{ numberFr(line.quantity) }} × {{ money(line.unitPrice) }} {{ 'HT · TVA' | translate }} {{ line.taxRate }} %</p>
                          </div>
                          <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ money(line.subtotal) }}</span>
                        </div>
                      }
                    </div>
                  </div>

                  @if (checkout.preview()?.reverseChargeApplied || cart.reverseCharge()) {
                    <app-vat-notice
                      [applied]="true"
                      [notice]="checkout.preview()?.reverseChargeNotice || cart.reverseChargeNotice()"
                    />
                  }

                  <div class="rounded-xl bg-ink-50 p-3 text-xs">
                    <div class="flex justify-between py-0.5"><span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ preview()?.subtotalMinor != null ? moneyMinor(preview()!.subtotalMinor, preview()?.currency) : money(cart.totalHt()) }}</span></div>
                    @if (preview()?.promotionDiscountAmountMinor) {
                      <div class="flex justify-between py-0.5 text-emerald-700"><span>{{ 'Remise promotion' | translate }} {{ preview()!.promotionCode ? ' (' + preview()!.promotionCode + ')' : '' }}</span><span class="font-semibold tabular-nums">-{{ moneyMinor(preview()!.promotionDiscountAmountMinor, preview()?.currency) }}</span></div>
                    }
                    <div class="flex justify-between py-0.5"><span class="text-ink-500">{{ 'Livraison HT' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ preview()?.shippingCostMinor != null ? moneyMinor(preview()!.shippingCostMinor, preview()?.currency) : money(selectedShipping().price) }}</span></div>
                    <div class="flex justify-between py-0.5"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ preview()?.totalTaxMinor != null ? moneyMinor(preview()!.totalTaxMinor, preview()?.currency) : money(cart.totalTax()) }}</span></div>
                    <div class="mt-1 flex justify-between border-t border-ink-200 pt-2 text-sm"><span class="font-bold text-ink-900">{{ 'Total TTC' | translate }}</span><span class="font-display font-black tabular-nums text-ink-900">{{ preview()?.totalMinor != null ? moneyMinor(preview()!.totalMinor, preview()?.currency) : money(cart.totalTtc() + selectedShipping().price) }}</span></div>
                  </div>

                  <div class="rounded-xl border border-ink-200 p-3 text-xs">
                    <p class="label">{{ 'Paiement' | translate }}</p>
                    <p class="mt-1 font-semibold text-ink-900">{{ paymentLabel() }}</p>
                    @if (draft().customerPoNumber) {
                      <p class="mt-0.5 text-ink-500">{{ 'Référence :' | translate }} {{ draft().customerPoNumber }}</p>
                    }
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3">
                    <button type="button" class="btn-ghost max-lg:hidden" (click)="checkout.goTo(2)">{{ 'Retour paiement' | translate }}</button>
                    <button type="button" class="btn-primary py-3 max-lg:hidden" [disabled]="checkout.busy()" (click)="confirmOrder()">
                      @if (checkout.busy()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                        Validation…
                      } @else {
                        <app-icon name="lock" [size]="16" /> Confirmer la commande
                      }
                    </button>
                  </div>
                </div>
              </section>
            }
          </div>

          <!-- Récapitulatif latéral -->
          <aside class="lg:sticky lg:top-20">
            <div class="card overflow-hidden rounded-3xl">
              <div class="border-b border-white/10 bg-gradient-to-r from-ink-950 via-ink-900 to-[#18243b] px-4 py-4">
                <p class="font-display text-sm font-bold tracking-tight text-white">{{ 'Votre commande' | translate }}</p>
              </div>
              <div class="space-y-2.5 p-4 text-sm">
                @for (line of cart.lines(); track line.id) {
                  <div class="flex items-start justify-between gap-2 text-xs">
                    <span class="min-w-0">
                      <span class="block truncate font-semibold text-ink-900">{{ line.name }}</span>
                      <span class="block text-[10px] text-ink-500">{{ numberFr(line.quantity) }} × {{ money(line.unitPrice) }}</span>
                    </span>
                    <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ money(line.subtotal) }}</span>
                  </div>
                }
                <div class="space-y-1.5 border-t border-ink-200 pt-2.5 text-xs">
                  <div class="flex justify-between"><span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ money(cart.totalHt()) }}</span></div>
                  <div class="flex justify-between"><span class="text-ink-500">{{ 'TVA' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ money(cart.totalTax()) }}</span></div>
                  <div class="flex justify-between"><span class="text-ink-500">{{ 'Livraison estimée' | translate }}</span><span class="font-semibold tabular-nums text-ink-900">{{ money(selectedShipping().price) }}</span></div>
                  <div class="mt-1 flex justify-between rounded-xl border border-brass-200/70 bg-brass-50/60 px-3 py-2.5 text-base">
                    <span class="font-bold text-brass-900">{{ 'Total TTC' | translate }}</span>
                    <span class="font-display font-black tabular-nums text-ink-950">{{ money(estimatedTotalTtc()) }}</span>
                  </div>
                </div>

                <div class="rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
                  <p class="flex items-center gap-1.5 font-semibold text-ink-700"><app-icon name="shield" [size]="13" />{{ 'Conformité B2B' | translate }}</p>
                  <p class="mt-1">{{ 'Facture PDF avec SIRET, TVA et mention d’autoliquidation le cas échéant. Certificats produits disponibles dans votre espace.' | translate }}</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      }
    </div>
  `
})
export class CheckoutComponent {
  readonly t = tr;
  readonly checkout = inject(CheckoutService);
  readonly cart = inject(CartService);
  private readonly locale = inject(LocaleService);
  readonly company = inject(CompanyProfileService);
  private readonly auth = inject(AuthService);
  private readonly orders = inject(OrderService);
  readonly paymentFlow = inject(PaymentFlowService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly shippingOptions = this.checkout.shippingOffers;
  readonly shippingOffersLoading = this.checkout.shippingOffersLoading;
  readonly shippingOffersError = this.checkout.shippingOffersError;
  readonly paymentOptions = computed<PaymentOption[]>(() => [
    {
      id: 'CREDIT_CARD',
      label: tr('checkout.payment.credit_card.label'),
      description: tr('checkout.payment.credit_card.description'),
      icon: 'card'
    },
    {
      id: 'MANUAL',
      label: tr('checkout.payment.manual.label'),
      description: tr('checkout.payment.manual.description'),
      icon: 'building'
    },
    {
      id: 'SEPA_DEBIT',
      label: tr('checkout.payment.sepa.label'),
      description: tr('checkout.payment.sepa.description'),
      icon: 'lock'
    }
  ]);
  readonly manualOptions = computed<ManualPaymentOption[]>(() => [
    { id: 'WIRE_TRANSFER', label: tr('checkout.manual.wire_transfer.label'), description: tr('checkout.manual.wire_transfer.description') },
    { id: 'INVOICE', label: tr('checkout.manual.invoice.label'), description: tr('checkout.manual.invoice.description') },
    { id: 'NET_30', label: tr('checkout.manual.net_30.label'), description: tr('checkout.manual.net_30.description') },
    { id: 'NET_60', label: tr('checkout.manual.net_60.label'), description: tr('checkout.manual.net_60.description') }
  ]);
  /** Amounts of the cart are already converted by the back: show them in the cart currency, not always EUR. */
  readonly money = (value: number | null | undefined): string => money(value, this.cart.cart()?.currency ?? this.locale.currency());
  readonly moneyMinor = moneyMinor;
  readonly orderLabel = orderLabel;
  readonly numberFr = numberFr;
  readonly relayCarrier = relayCarrierLabel;
  readonly isInvoiceAvailable = isInvoiceAvailable;

  readonly draft = signal<CheckoutDraft>(this.initialDraft());
  private readonly hydrated = signal(false);
  readonly relays = signal<PickupRelayDto[]>([]);
  readonly relaysLoading = signal(false);
  readonly relayMenuOpen = signal(false);
  private readonly stripeContainer = viewChild<ElementRef<HTMLDivElement>>("stripeContainer");
  /** Saved address chosen: its fields stay folded until the customer asks to edit them. */
  readonly manualShipping = signal(false);
  readonly manualBilling = signal(false);
  readonly shippingFieldsOpen = computed(
    () => this.manualShipping() || !this.company.addresses().some((address) => this.addressSelected(address))
  );
  readonly paymentIntentClientSecret = computed(() => this.paymentFlow.clientSecret());
  readonly paymentIntentOrderId = computed(() => this.paymentFlow.orderId());
  readonly paymentStatus = computed(() => this.paymentFlow.status());
  readonly paymentSucceeded = computed(() => isSuccessfulPaymentStatus(this.paymentFlow.status()));
  readonly resumingSession = signal(false);
  readonly sessionExpired = signal(false);

  readonly preview = computed(() => this.checkout.preview());
  readonly billingAddress = computed(() =>
    this.draft().sameBillingAddress ? this.draft().shippingAddress : this.draft().billingAddress
  );
  /** Boxtal live relays have no DB id: fall back to their carrier code. */
  relayKey(relay: PickupRelayDto): string {
    return relay.id || relay.code || '';
  }

  readonly relaySelection = computed(() => {
    const draft = this.draft();
    return draft.pickupRelayId || draft.pickupRelayCode || '';
  });

  /** Relay list ordered by approximate distance from the searched postal code. */
  readonly relayOptions = computed(() =>
    sortRelaysByDistance(this.relays(), this.draft().shippingAddress.postalCode)
  );

  readonly selectedRelayOption = computed(() => {
    const selection = this.relaySelection();
    if (!selection) return null;
    return this.relayOptions().find((option) => this.relayKey(option.relay) === selection) ?? null;
  });

  toggleRelayMenu(): void {
    if (this.relaysLoading() || this.relays().length === 0) return;
    this.relayMenuOpen.update((open) => !open);
  }

  readonly selectedShipping = computed(() => {
    const current = this.draft();
    return (
      this.shippingOptions().find((option) => option.serviceCode === current.shippingServiceCode) ??
      this.shippingOptions()[0] ??
      { carrier: 'SERVER', method: "standard", serviceCode: 'STANDARD', label: tr("Livraison standard"), description: '', estimated: '', price: 0, relay: false }
    );
  });
  readonly shippingValid = computed(() => {
    const address = this.draft().shippingAddress;
    const billing = this.billingAddress();
    const baseValid = Boolean(
      address.firstName.trim() &&
        address.lastName.trim() &&
        address.line1.trim() &&
        address.postalCode.trim() &&
        address.city.trim() &&
        address.countryCode.trim()
    );
    const billingValid = this.draft().sameBillingAddress
      ? true
      : Boolean(
          billing.firstName.trim() &&
            billing.lastName.trim() &&
            billing.line1.trim() &&
            billing.postalCode.trim() &&
            billing.city.trim() &&
            billing.countryCode.trim()
        );
    const relayValid = !this.selectedShipping().relay || Boolean(this.draft().pickupRelayId || this.draft().pickupRelayCode?.trim());
    return baseValid && billingValid && relayValid;
  });
  readonly paymentValid = computed(() => {
    const draft = this.draft();
    return (
      this.paymentFlow.isMethodAvailable(draft.paymentMethod as CheckoutPaymentMethod) &&
      (draft.paymentMethod !== 'MANUAL' || Boolean(draft.manualPaymentMethod))
    );
  });
  readonly estimatedTotalTtc = computed(
    () => this.cart.totalTtc() + (this.selectedShipping().price ?? 0)
  );

  private lastScrolledStep = this.checkout.step();

  constructor() {
    // Paid: the header counter must not keep showing the old basket while the webhook is processed.
    effect(() => {
      if (this.paymentSucceeded()) this.cart.clearAfterPayment();
    });

    // A new step renders below the previous one: bring the user back to its beginning.
    effect(() => {
      const step = this.checkout.step();
      if (step === this.lastScrolledStep) return;
      this.lastScrolledStep = step;
      if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return;
      requestAnimationFrame(() => {
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          /* environments without scroll support */
        }
      });
    });

    effect(() => {
      const container = this.stripeContainer()?.nativeElement;
      if (container && this.paymentFlow.clientSecret()) {
        void this.paymentFlow.mountStripeElement(container);
      }
    });

    // The order is placed: the code typed in the cart is spent and must not come back.
    effect(() => {
      if (this.checkout.confirmedOrder()) this.cart.clearCoupon();
    });

    this.checkout.reset(false);
    this.cart.load();
    if (this.auth.isAuthenticated()) {
      this.company.load();
      this.company.loadAddresses();
    }
    this.destroyRef.onDestroy(() => this.paymentFlow.stop());

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const query = this.route.snapshot.queryParamMap;
      const sessionId = params.get('sessionId') || query.get('sessionId');
      const returnOrderId = query.get('orderId');
      const isPaymentReturn = this.route.snapshot.url.some(
        (segment) => segment.path === "return" || segment.path === "payment-return"
      );

      if (isPaymentReturn || returnOrderId) {
        this.paymentFlow.reconcileReturn(returnOrderId);
      }

      if (sessionId) {
        this.resumingSession.set(true);
        this.checkout.loadSession(sessionId).subscribe({
          next: (session) => {
            this.resumingSession.set(false);
            this.sessionExpired.set(false);
            this.hydrateDraftFromSession(session);
            this.refreshShippingOffers();
            this.toast.info(tr("Session reprise"), tr("Votre checkout a été restauré."));
          },
          error: (error: unknown) => {
            this.resumingSession.set(false);
            this.sessionExpired.set(this.checkout.isExpiredSessionError(error));
            this.checkout.error.set(apiErrorMessage(error, tr("Session de checkout expirée ou introuvable.")));
          }
        });
      } else if (!isPaymentReturn) {
        const persisted = this.checkout.getPersistedSessionId();
        if (persisted && !this.checkout.session()) {
          this.checkout.loadSession(persisted).subscribe({
            next: (session) => this.hydrateDraftFromSession(session),
            error: () => this.checkout.clearPersistedSessionId()
          });
        }
      }
    });
    effect(() => {
      if (this.hydrated()) return;
      const shipping = this.company.defaultShippingAddress();
      if (!shipping) return;
      this.hydrated.set(true);
      this.hydrateFromProfile();
    });
    effect(() => {
      const draft = this.draft();
      if (draft.shippingAddress.countryCode && draft.shippingAddress.postalCode) {
        this.refreshShippingOffers();
      }
    });
    // Automatically load the relay points around the shipping address when the customer
    // picks relay pickup or changes their postal code.
    effect(() => {
      const address = this.draft().shippingAddress;
      if (this.selectedShipping().relay && address.countryCode && address.postalCode?.trim()) {
        this.loadRelays();
      }
    });
  }

  patchDraft(patch: Partial<CheckoutDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...patch }));
  }

  patchAddress(kind: "shipping" | "billing", patch: Partial<UserAddressDto>): void {
    this.draft.update((draft) => ({
      ...draft,
      shippingAddress:
        kind === "shipping" ? { ...draft.shippingAddress, ...patch } : draft.shippingAddress,
      billingAddress:
        kind === "billing" ? { ...draft.billingAddress, ...patch } : draft.billingAddress
    }));
  }

  toggleSameBilling(): void {
    this.draft.update((draft) => {
      const sameBillingAddress = !draft.sameBillingAddress;
      return {
        ...draft,
        sameBillingAddress,
        billingAddress: sameBillingAddress
          ? { ...draft.shippingAddress }
          : { ...draft.billingAddress }
      };
    });
  }

  useAddress(address: UserAddressDto): void {
    this.manualShipping.set(false);
    this.draft.update((draft) => ({
      ...draft,
      shippingAddress: { ...address },
      billingAddress: draft.sameBillingAddress ? { ...address } : draft.billingAddress
    }));
  }

  addressSelected(address: UserAddressDto): boolean {
    return this.draft().shippingAddress.line1 === address.line1 &&
      this.draft().shippingAddress.postalCode === address.postalCode;
  }

  selectShipping(option: ShippingOption): void {
    this.relayMenuOpen.set(false);
    this.patchDraft({
      shippingCarrier: option.carrier,
      shippingMethod: option.method,
      shippingServiceCode: option.serviceCode,
      deliveryMode: option.relay ? 'RELAY_PICKUP' : 'HOME_DELIVERY',
      pickupRelayId: option.relay ? this.draft().pickupRelayId : undefined,
      pickupRelayCode: option.relay ? this.draft().pickupRelayCode : undefined
    });
    this.refreshShippingOffers();
  }

  loadRelays(): void {
    const address = this.draft().shippingAddress;
    this.relayMenuOpen.set(false);
    this.relaysLoading.set(true);
    this.checkout
      .findRelays({
        countryCode: address.countryCode || 'FR',
        postalCode: address.postalCode.trim() || undefined
      })
      .subscribe({
        next: (relays) => {
          const seen = new Set<string>();
          this.relays.set((relays ?? []).filter((relay) => {
            // Boxtal can return the same physical point several times (different networks
            // or repeated content entries): dedupe by address first, then by code/id.
            const address = `${relay.name ?? ''}|${relay.addressLine1 ?? ''}|${relay.postalCode ?? ''}|${relay.city ?? ''}`
              .trim().toLowerCase();
            const key = address.length > 3 ? address : this.relayKey(relay).toLowerCase();
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          }));
          this.relaysLoading.set(false);
        },
        error: (error: unknown) => {
          this.relays.set([]);
          this.relaysLoading.set(false);
          this.toast.error(tr("Points relais indisponibles"), apiErrorMessage(error));
        }
      });
  }

  selectRelay(relayKey: string): void {
    this.relayMenuOpen.set(false);
    const relay = this.relays().find((item) => this.relayKey(item) === relayKey);
    this.patchDraft({
      pickupRelayId: relay?.id || undefined,
      pickupRelayCode: relay?.code || undefined
    });
    this.refreshShippingOffers();
  }

  isShippingSelected(option: ShippingOption): boolean {
    return this.draft().shippingServiceCode === option.serviceCode;
  }

  selectPayment(method: CheckoutDraft["paymentMethod"]): void {
    if (!this.paymentFlow.isMethodAvailable(method as CheckoutPaymentMethod)) return;
    this.patchDraft({
      paymentMethod: method,
      manualPaymentMethod:
        method === 'MANUAL' ? this.draft().manualPaymentMethod ?? 'WIRE_TRANSFER' : undefined
    });
  }

  selectManual(method: NonNullable<CheckoutDraft["manualPaymentMethod"]>): void {
    this.patchDraft({ manualPaymentMethod: method });
  }

  submitShipping(): void {
    if (this.checkout.busy()) return;
    if (!this.shippingValid()) {
      this.toast.warning(tr("Adresse incomplète"), tr("Renseignez tous les champs obligatoires de livraison."));
      return;
    }
    const draft = this.draft();
    this.checkout
      .start({
        email: draft.email,
        currency: this.locale.currency() || 'EUR',
        shippingAddress: draft.shippingAddress,
        billingAddress: this.billingAddress(),
        shippingCarrier: draft.shippingCarrier,
        shippingMethod: draft.shippingMethod,
        shippingServiceCode: draft.shippingServiceCode,
        deliveryMode: draft.deliveryMode,
        pickupRelayId: draft.pickupRelayId,
        pickupRelayCode: draft.pickupRelayCode
      })
      .subscribe({
        next: () => this.toast.info(tr("Livraison enregistrée"), tr("Choisissez maintenant votre mode de paiement.")),
        error: (error: unknown) => this.checkout.error.set(apiErrorMessage(error, tr("Impossible d’enregistrer la livraison.")))
      });
  }

  submitPayment(): void {
    const session = this.checkout.session();
    if (!session?.id || this.checkout.busy()) return;
    if (!this.paymentValid()) {
      this.toast.warning(tr("Paiement incomplet"), tr("Sélectionnez une condition de règlement."));
      return;
    }
    const draft = this.draft();
    this.checkout
      .savePayment(session.id, {
        email: draft.email,
        currency: this.locale.currency() || 'EUR',
        paymentMethod: draft.paymentMethod,
        manualPaymentMethod: draft.manualPaymentMethod,
        customerPoNumber: draft.customerPoNumber || undefined,
        notes: draft.notes || undefined,
        couponCode: draft.couponCode || undefined
      })
      .subscribe({
        next: () => {
          const current = this.checkout.session();
          if (current?.id) this.checkout.loadReview(current.id);
          this.checkout.fetchPreview({
            currency: this.locale.currency() || 'EUR',
            shippingAddress: draft.shippingAddress,
            billingAddress: this.billingAddress(),
            shippingCarrier: draft.shippingCarrier,
            shippingMethod: draft.shippingMethod,
            shippingServiceCode: draft.shippingServiceCode,
            paymentMethod: draft.paymentMethod,
            manualPaymentMethod: draft.manualPaymentMethod
          });
        },
        error: (error: unknown) => this.checkout.error.set(apiErrorMessage(error, tr("Impossible d’enregistrer le paiement.")))
      });
  }

  confirmOrder(): void {
    const session = this.checkout.session();
    if (!session?.id || this.checkout.busy() || this.checkout.confirmedOrder()) return;
    this.checkout.confirm(session.id).subscribe({
      next: (order) => {
        this.cart.load(true);
        this.toast.success(tr("Commande confirmée"), `${tr("Référence")} ${order.id}`);
        if (this.needsOnlinePayment()) this.startOnlinePayment(order.id);
      },
      error: (error: unknown) =>
        this.checkout.error.set(apiErrorMessage(error, tr("La commande n’a pas pu être créée.")))
    });
  }

  startOnlinePayment(orderId: string | undefined): void {
    if (!orderId) return;
    const draft = this.draft();
    const address = this.billingAddress();
    this.paymentFlow.start(orderId, draft.paymentMethod as CheckoutPaymentMethod, {
      name: [address.firstName, address.lastName].filter(Boolean).join(' ') || undefined,
      email: draft.email || undefined
    });
  }

  confirmOnlinePayment(): void {
    void this.paymentFlow.confirmStripePayment();
  }

  retryOnlinePayment(): void {
    const orderId = this.paymentIntentOrderId();
    if (!orderId) return;
    this.paymentFlow.retry(orderId, this.draft().paymentMethod as CheckoutPaymentMethod);
  }

  needsOnlinePayment(): boolean {
    const method = this.paymentFlow.method() ?? this.draft().paymentMethod;
    return ['CREDIT_CARD', 'SEPA_DEBIT'].includes(method) && this.paymentFlow.isMethodAvailable(method as CheckoutPaymentMethod);
  }

  isPaymentMethodAvailable(method: CheckoutPaymentMethod): boolean {
    return this.paymentFlow.isMethodAvailable(method);
  }

  restartCheckout(): void {
    this.sessionExpired.set(false);
    this.checkout.reset();
    this.hydrated.set(false);
    const shipping = this.company.defaultShippingAddress();
    if (shipping) this.hydrateFromProfile();
  }

  downloadInvoice(orderId: string | undefined): void {
    if (!orderId) return;
    this.orders.downloadInvoice(orderId);
  }

  paymentLabel(): string {
    const draft = this.draft();
    if (draft.paymentMethod === 'MANUAL') {
      return this.manualOptions().find((option) => option.id === draft.manualPaymentMethod)?.label ?? tr('checkout.payment.manual.label');
    }
    return this.paymentOptions().find((option) => option.id === draft.paymentMethod)?.label ?? '—';
  }

  stepClasses(index: number): string {
    if (this.checkout.step() === index) return "border-ink-900 bg-ink-950 text-white shadow-md shadow-ink-900/10";
    if (this.checkout.step() > index) return "border-emerald-200 bg-emerald-50/80 text-emerald-900";
    return "border-ink-200 bg-white/90 text-ink-500";
  }

  stepCircleClasses(index: number): string {
    if (this.checkout.step() === index) return "bg-brass-400 text-ink-950 shadow-sm";
    if (this.checkout.step() > index) return "bg-emerald-500 text-white";
    return "bg-ink-100 text-ink-500 ring-1 ring-ink-200";
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }

  private refreshShippingOffers(): void {
    const draft = this.draft();
    this.checkout.fetchShippingOffers({
      currency: this.locale.currency() || 'EUR',
      shippingAddress: draft.shippingAddress,
      billingAddress: this.billingAddress(),
      shippingCarrier: 'SERVER',
      shippingMethod: "standard",
      shippingServiceCode: 'STANDARD',
      deliveryMode: draft.deliveryMode,
      pickupRelayId: draft.pickupRelayId,
      pickupRelayCode: draft.pickupRelayCode,
      paymentMethod: draft.paymentMethod,
      manualPaymentMethod: draft.manualPaymentMethod
    });
  }

  private hydrateDraftFromSession(session: import('../../../api/models').CheckoutSessionView): void {
    const draft = this.draft();
    this.draft.set({
      ...draft,
      email: session.email ?? draft.email,
      shippingAddress: session.shippingAddress ? { ...session.shippingAddress } : draft.shippingAddress,
      billingAddress: session.billingAddress ? { ...session.billingAddress } : draft.billingAddress,
      shippingCarrier: session.shippingCarrier ?? draft.shippingCarrier,
      shippingMethod: session.shippingMethod ?? draft.shippingMethod,
      shippingServiceCode: session.shippingServiceCode ?? draft.shippingServiceCode,
      deliveryMode: session.deliveryMode ?? draft.deliveryMode,
      pickupRelayId: session.pickupRelayId ?? draft.pickupRelayId,
      pickupRelayCode: session.pickupRelayCode ?? draft.pickupRelayCode,
      customerPoNumber: session.customerPoNumber ?? draft.customerPoNumber,
      paymentMethod: (session.paymentMethod as CheckoutDraft["paymentMethod"]) ?? draft.paymentMethod,
      manualPaymentMethod:
        (session.manualPaymentMethod as CheckoutDraft["manualPaymentMethod"]) ?? draft.manualPaymentMethod,
      couponCode: session.couponCode ?? draft.couponCode,
      notes: session.notes ?? draft.notes
    });
    this.hydrated.set(true);
  }

  private hydrateFromProfile(): void {
    const shipping = this.company.defaultShippingAddress();
    const billing = this.company.defaultBillingAddress();
    const profile = this.company.profile();
    this.draft.update((draft) => ({
      ...draft,
      email: this.auth.user()?.email ?? draft.email,
      shippingAddress: shipping ? { ...shipping } : draft.shippingAddress,
      billingAddress: billing ? { ...billing } : shipping ? { ...shipping } : draft.billingAddress,
      sameBillingAddress: false
    }));
    if (profile?.companyName) {
      this.draft.update((draft) => ({
        ...draft,
        shippingAddress: { ...draft.shippingAddress, addressName: draft.shippingAddress.addressName || profile.companyName },
        billingAddress: { ...draft.billingAddress, addressName: draft.billingAddress.addressName || profile.companyName }
      }));
    }
  }

  private initialDraft(): CheckoutDraft {
    const empty = {
      addressName: '',
      firstName: '',
      lastName: '',
      line1: '',
      postalCode: '',
      city: '',
      country: tr("France"),
      countryCode: 'FR'
    } as unknown as UserAddressDto;
    return {
      email: '',
      shippingAddress: { ...empty },
      billingAddress: { ...empty },
      sameBillingAddress: true,
      shippingCarrier: 'SERVER',
      shippingMethod: "standard",
      shippingServiceCode: 'STANDARD',
      deliveryMode: 'HOME_DELIVERY',
      paymentMethod: 'MANUAL',
      manualPaymentMethod: 'WIRE_TRANSFER',
      customerPoNumber: '',
      notes: '',
      couponCode: this.cart.couponCode()
    };
  }
}

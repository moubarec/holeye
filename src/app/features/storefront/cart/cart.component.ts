import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { QuoteService } from '../../../core/services/quote.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { money, moneyMinor, numberFr } from '../../../core/utils/format';
import { CartLineView } from '../../../core/models/ui.models';
import { IconComponent } from '../../../shared/components/icon.component';
import { QuantityStepperComponent } from '../../../shared/components/quantity-stepper.component';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

@Component({
  selector: "app-cart",
  standalone: true,
  imports: [TranslatePipe, FormsModule,
    RouterLink,
    IconComponent,
    QuantityStepperComponent,
    VatNoticeComponent,
    EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow text-brass-300">{{ 'Panier professionnel' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Votre sélection' | translate }}</h1>
          <p class="mt-1 text-sm text-ink-300">
            {{ cart.lineCount() }} {{ 'ligne(s) ·' | translate }} {{ numberFr(cart.itemCount()) }} {{ 'unité(s) — prix HT recalculés selon vos conditions.' | translate }} </p>
          @if (cart.isGuest()) {
            <p class="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-ink-200">
              <app-icon name="shield" [size]="12" />{{ 'cart.guest_notice' | translate }}</p>
          }
        </div>
        <a routerLink="/catalog" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10">
          <app-icon name="arrow-right" [size]="15" class="rotate-180" />{{ 'Continuer mes achats' | translate }}</a>
      </div>

      @if (cart.loading()) {
        <div class="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <div class="space-y-3">
            @for (i of [1, 2, 3]; track i) {
              <div class="card flex gap-4 p-4">
                <div class="skeleton h-24 w-24 rounded-xl"></div>
                <div class="flex-1 space-y-2">
                  <div class="skeleton h-3 w-1/3"></div>
                  <div class="skeleton h-5 w-3/4"></div>
                  <div class="skeleton h-4 w-1/4"></div>
                </div>
              </div>
            }
          </div>
          <div class="skeleton h-80 rounded-2xl"></div>
        </div>
      } @else if (cart.isEmpty()) {
        <div class="mt-4">
          <app-empty-state
            icon="cart"
            [title]="t('Votre panier est vide')"
            [message]="'Ajoutez des références depuis le catalogue ou utilisez la commande rapide par SKU pour gagner du temps.' | translate"
            [actionLabel]="'Parcourir le catalogue' | translate"
            (action)="goCatalog()"
          />
          <div class="mt-4 flex justify-center">
            <a routerLink="/quick-order" class="btn-outline"><app-icon name="clipboard" [size]="15" />{{ 'Commander par SKU' | translate }}</a>
          </div>
        </div>
      } @else {
        <div class="mt-4 grid items-start gap-4 pb-20 lg:grid-cols-[1.6fr_1fr] lg:pb-0">
          <!-- Lignes -->
          <div class="space-y-4">
            @if (cart.reverseCharge()) {
              <app-vat-notice [applied]="true" [notice]="cart.reverseChargeNotice()" />
            }

            @if (cart.validation()?.errors?.length) {
              <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                @for (error of cart.validation()?.errors ?? []; track error) {
                  <p class="flex items-center gap-1.5"><app-icon name="alert" [size]="13" /> {{ error }}</p>
                }
              </div>
            }

            <div class="card overflow-hidden">
              <div class="hidden border-b border-ink-200 bg-ink-50/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500 sm:grid sm:grid-cols-[1fr_9rem_7rem_2rem] sm:items-center sm:gap-3">
                <span>{{ 'Article' | translate }}</span>
                <span class="text-center">{{ 'Quantité' | translate }}</span>
                <span class="text-right">{{ 'Total HT' | translate }}</span>
                <span></span>
              </div>

              <div class="divide-y divide-ink-100">
                @for (line of cart.lines(); track line.id) {
                  <div class="relative grid grid-cols-2 items-center gap-x-3 gap-y-2.5 p-3.5 sm:grid-cols-[1fr_9rem_7rem_2rem]">
                    <div class="col-span-2 flex min-w-0 gap-3 pr-7 sm:col-span-1 sm:pr-0">
                      <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-ink-200/70 bg-gradient-to-br from-ink-100 to-white text-[11px] font-black uppercase tracking-wider text-ink-400 shadow-sm">
                        {{ line.imageTag.slice(0, 2) }}
                      </div>
                      <div class="min-w-0">
                        <a [routerLink]="['/product', line.productId]" class="line-clamp-2 text-sm font-bold leading-snug text-ink-900 hover:text-brass-700">
                          {{ line.name }}
                        </a>
                        <p class="mt-0.5 font-mono text-[10px] text-ink-400">{{ line.sku }}</p>
                        <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-ink-500">
                          <span>{{ money(line.unitPrice) }} {{ 'HT / u.' | translate }}</span>
                          <span class="text-ink-300">·</span>
                          <span>{{ 'TVA' | translate }} {{ line.taxRate }} %</span>
                          <span class="text-ink-300">·</span>
                          <span>{{ 'MOQ' | translate }} {{ line.minOrderQuantity }} {{ '/ pas' | translate }} {{ line.quantityStep }}</span>
                        </div>
                      </div>
                    </div>

                    <div class="flex justify-start sm:justify-center">
                      <app-quantity-stepper
                        [value]="line.quantity"
                        [minimum]="line.minOrderQuantity"
                        [step]="line.quantityStep"
                        [maximum]="line.stock"
                        [disabled]="cart.mutating()"
                        (valueChange)="updateQuantity(line, $event)"
                      />
                    </div>

                    <div class="text-right">
                      <p class="font-display text-sm font-black tabular-nums text-ink-900">{{ money(line.subtotal) }}</p>
                      <p class="text-[10px] tabular-nums text-ink-500">{{ money(line.subtotalIncludingTax) }} {{ 'TTC' | translate }}</p>
                    </div>

                    <div class="absolute right-2 top-2 flex justify-end sm:static">
                      <button
                        type="button"
                        class="rounded-lg p-1.5 text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                        [disabled]="cart.mutating()"
                        (click)="removeLine(line)"
                        [attr.aria-label]="t('Retirer l’article')"
                      >
                        <app-icon name="trash" [size]="15" />
                      </button>
                    </div>
                  </div>
                }
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 bg-ink-50/50 px-4 py-3">
                <a routerLink="/quick-order" class="text-xs font-semibold text-ink-600 hover:text-ink-900">
                  <app-icon name="plus" [size]="12" class="mr-1 inline" />{{ 'Ajouter via commande rapide' | translate }}</a>
                <button type="button" class="text-xs font-semibold text-red-600 hover:text-red-700" [disabled]="cart.mutating()" (click)="clearCart()">{{ 'Vider le panier' | translate }}</button>
              </div>
            </div>

            <!-- Demande de devis -->
            <div class="card p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="flex gap-3">
                  <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brass-100 text-brass-700"><app-icon name="file" [size]="18" /></span>
                  <div>
                    <p class="text-sm font-bold text-ink-900">{{ 'cart.quote_title' | translate }}</p>
                    <p class="mt-0.5 max-w-lg text-xs leading-relaxed text-ink-500">{{ 'cart.quote_description' | translate }}</p>
                  </div>
                </div>
                <button type="button" class="btn-outline" (click)="quoteOpen.set(!quoteOpen())">
                  <app-icon name="file" [size]="15" />{{ 'Demander un devis' | translate }}</button>
              </div>

              @if (quoteOpen()) {
                <div class="mt-3 border-t border-ink-100 pt-3">
                  <label class="label" for="quoteNotes">{{ 'Précisions pour l’équipe commerciale' | translate }}</label>
                  <textarea
                    id="quoteNotes"
                    class="input h-20 text-xs"
                    [placeholder]="'cart.quote_notes_placeholder' | translate"
                    [ngModel]="quoteNotes()"
                    (ngModelChange)="quoteNotes.set($event)"
                    name="quoteNotes"
                  ></textarea>
                  <div class="mt-2 flex justify-end gap-2">
                    <button type="button" class="btn-ghost btn-sm" (click)="quoteOpen.set(false)">{{ 'Annuler' | translate }}</button>
                    <button type="button" class="btn-primary btn-sm" [disabled]="quotes.saving()" (click)="requestQuote()">
                      @if (quotes.saving()) {
                        <span class="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                      } @else {
                        {{ 'cart.quote_submit' | translate }}
                      }
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Récapitulatif -->
          <aside class="lg:sticky lg:top-20">
            <div class="card overflow-hidden rounded-3xl">
              <div class="border-b border-white/10 bg-gradient-to-r from-ink-950 via-ink-900 to-[#18243b] px-4 py-4">
                <p class="font-display text-sm font-bold tracking-tight text-white">{{ 'Récapitulatif' | translate }}</p>
              </div>
              <div class="space-y-2.5 p-4 text-sm">
                <div class="flex items-center justify-between">
                  <span class="text-ink-500">{{ 'Sous-total HT' | translate }}</span>
                  <span class="font-semibold tabular-nums text-ink-900">{{ money(cart.totalHt()) }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-ink-500">{{ 'TVA' | translate }}</span>
                  <span class="font-semibold tabular-nums text-ink-900">{{ money(cart.totalTax()) }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-ink-500">{{ 'Livraison' | translate }}</span>
                  @if (cart.preview(); as preview) {
                    <span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(preview.shippingCostMinor, preview.currency) }}</span>
                  } @else {
                    <span class="text-xs font-semibold text-emerald-700">{{ 'Calculée au checkout' | translate }}</span>
                  }
                </div>
                @if (!cart.isGuest()) {
                  <div class="border-t border-ink-100 pt-2.5">
                    @if (cart.couponCode() && cart.preview()?.promotionCode) {
                      <div class="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        <span><span class="font-bold">{{ cart.couponCode() }}</span> · {{ 'Code promo appliqué' | translate }}</span>
                        <button type="button" class="font-semibold underline" (click)="cart.clearCoupon()">{{ 'Retirer' | translate }}</button>
                      </div>
                    } @else {
                      <label class="label" for="cartCoupon">{{ 'Code promotionnel' | translate }}</label>
                      <div class="flex gap-2">
                        <input #couponInput id="cartCoupon" class="input input-sm min-w-0 flex-1 uppercase" maxlength="64" autocomplete="off" (keydown.enter)="cart.applyCoupon(couponInput.value)" />
                        <button type="button" class="btn-secondary btn-sm" (click)="cart.applyCoupon(couponInput.value)">{{ 'Appliquer' | translate }}</button>
                      </div>
                      @if (cart.couponError(); as couponError) {
                        <p class="mt-1 text-[11px] text-red-600" role="alert">{{ couponError }}</p>
                      }
                    }
                  </div>
                }
                @if (cart.preview(); as preview) {
                  @if (preview.promotionDiscountAmountMinor) {
                    <div class="flex items-center justify-between text-emerald-700">
                      <span>{{ 'Remise promotion' | translate }}{{ preview.promotionCode ? ' (' + preview.promotionCode + ')' : '' }}</span>
                      <span class="font-semibold tabular-nums">-{{ moneyMinor(preview.promotionDiscountAmountMinor, preview.currency) }}</span>
                    </div>
                  }
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-ink-500">{{ 'Total estimé (standard)' | translate }}</span>
                    <span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(preview.totalMinor, preview.currency) }}</span>
                  </div>
                  <p class="text-right text-[10px] text-ink-400">{{ 'Estimation serveur — tarif définitif au checkout' | translate }}</p>
                }

                @if (cart.reverseCharge()) {
                  <div class="rounded-lg bg-steel-50 px-3 py-2 text-[11px] text-steel-800">{{ 'Autoliquidation : TVA due par le preneur (UE).' | translate }}</div>
                }

                <div class="border-t border-ink-200 pt-3">
                  <div class="flex items-end justify-between">
                    <span class="text-xs font-bold uppercase tracking-[0.08em] text-ink-500">{{ 'Total TTC' | translate }}</span>
                    <span class="font-display text-2xl font-black tabular-nums text-ink-900">{{ money(cart.totalTtc()) }}</span>
                  </div>
                  <p class="mt-0.5 text-right text-[10px] text-ink-400">{{ 'Hors frais de port · TVA' | translate }} {{ cart.reverseCharge() ? t('0 % (autoliquidation)') : '20 %' }}</p>
                </div>

                <a routerLink="/checkout" class="btn-accent mt-1 w-full py-3">{{ 'Passer commande' | translate }}<app-icon name="arrow-right" [size]="16" />
                </a>
                <p class="text-center text-[10px] text-ink-400">{{ 'Paiement carte, virement ou conditions NET 30/60 selon votre compte.' | translate }}</p>
              </div>
            </div>

            <div class="card mt-3 rounded-3xl border-brass-200/60 bg-gradient-to-br from-white to-brass-50/40 p-4">
              <div class="flex items-center gap-2 text-[11px] font-semibold text-ink-700">
                <app-icon name="shield" [size]="15" class="text-sage-600" />{{ 'Achat professionnel sécurisé' | translate }}</div>
              <ul class="mt-2 space-y-1.5 text-[11px] text-ink-500">
                <li class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Facture PDF conforme SIRET / TVA / PO' | translate }}</li>
                <li class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Certificats REACH et FDS joints' | translate }}</li>
                <li class="flex items-center gap-1.5"><app-icon name="check" [size]="11" class="text-emerald-600" />{{ 'Prix effectifs recalculés au panier' | translate }}</li>
              </ul>
            </div>
          </aside>
        </div>

        <!-- Mobile: the checkout button stays visible without scrolling to the summary. -->
        <div class="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-ink-200 bg-white/95 px-4 py-3 shadow-lift backdrop-blur lg:hidden">
          <div class="min-w-0 flex-1">
            <p class="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-500">{{ 'Total TTC' | translate }}</p>
            <p class="truncate font-display text-lg font-black tabular-nums text-ink-900">{{ money(cart.totalTtc()) }}</p>
          </div>
          <a routerLink="/checkout" class="btn-primary shrink-0 px-5 py-3">{{ 'Passer commande' | translate }}<app-icon name="arrow-right" [size]="16" /></a>
        </div>
      }
    </div>
  `
})
export class CartComponent {
  readonly t = tr;
  readonly cart = inject(CartService);
  readonly quotes = inject(QuoteService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Amounts of the cart are already converted by the back: show them in the cart currency, not always EUR. */
  readonly money = (value: number | null | undefined): string => money(value, this.cart.cart()?.currency ?? 'EUR');
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly quoteOpen = signal(false);
  readonly quoteNotes = signal('');

  constructor() {
    this.cart.load();
    this.cart.validate();
  }

  updateQuantity(line: CartLineView, quantity: number): void {
    if (this.cart.mutating()) return;
    this.cart.setQuantity(line, quantity).subscribe({
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  removeLine(line: CartLineView): void {
    if (this.cart.mutating()) return;
    this.cart.setQuantity(line, 0).subscribe({
      next: () => this.toast.info(tr("Article retiré"), line.name),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  clearCart(): void {
    if (this.cart.mutating()) return;
    this.cart.clear().subscribe({
      next: () => this.toast.info(tr("Panier vidé")),
      error: (error: unknown) => this.toast.error(tr("Action impossible"), apiErrorMessage(error))
    });
  }

  requestQuote(): void {
    if (this.quotes.saving()) return;
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: '/cart' } });
      return;
    }
    const items = this.cart.lines().map((line) => ({
      productId: line.productId,
      variantId: line.variantId,
      quantity: line.quantity,
      proposedPrice: line.unitPrice
    }));
    this.quotes.requestQuote(items, this.quoteNotes()).subscribe({
      next: (quote) => {
        this.quoteOpen.set(false);
        this.quoteNotes.set('');
        this.toast.success(tr("Demande de devis envoyée"), `${tr("Devis")} ${quote.id} ${tr("en cours de chiffrage.")}`);
        void this.router.navigate(['/account/quotes']);
      },
      error: (error: unknown) => {
        this.toast.error(tr("Demande impossible"), apiErrorMessage(error));
      }
    });
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }
}

import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { QuoteService } from '../../../core/services/quote.service';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, money, moneyMinor, numberFr, quoteStatusLabel } from '../../../core/utils/format';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';

@Component({
  selector: "app-quote-detail",
  standalone: true,
  imports: [TranslatePipe, RouterLink, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <a routerLink="/account/quotes" class="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-300 transition hover:text-white">{{ '← Retour aux devis' | translate }}</a>
          <p class="eyebrow mt-3 text-brass-300">{{ 'Mon compte' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Détail devis' | translate }}</h1>
          @if (quotes.current(); as quote) {
            <p class="mt-1 text-sm text-ink-300"><span class="font-mono">{{ quote.id }}</span> · {{ formatDate(quote.createdAt) }}</p>
          }
        </div>
        @if (quotes.current(); as quote) {
          <div class="flex flex-wrap gap-2">
            @if (quote.status === 'SENT') {
              <button type="button" class="btn-accent" [disabled]="quotes.saving()" (click)="respond(quote.id!, 'accept')">{{ 'Accepter le devis' | translate }}</button>
              <button type="button" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10" [disabled]="quotes.saving()" (click)="respond(quote.id!, 'decline')">{{ 'Refuser le devis' | translate }}</button>
            }
            <button type="button" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10" [disabled]="quotes.saving() || isClosed(quote.status)" (click)="addToCart(quote.id!)">{{ 'Ajouter au panier' | translate }}</button>
            <button type="button" class="btn-accent" [disabled]="quotes.saving() || quote.status !== 'ACCEPTED'" [attr.title]="quote.status !== 'ACCEPTED' ? t('Le devis doit être accepté pour être converti.') : null" (click)="convertToOrder(quote.id!)">{{ 'Convertir en commande' | translate }}</button>
          </div>
        }
      </div>

      @if (quotes.loading() && !quotes.current()) {
        <div class="mt-4 skeleton h-64 rounded-2xl"></div>
      } @else {
        @if (quotes.current(); as quote) {
          <div class="card mt-4 overflow-hidden rounded-3xl">
            <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-ink-950 via-ink-900 to-[#18243b] px-4 py-4">
              <p class="section-title text-sm text-white">{{ 'Lignes' | translate }}</p>
              <app-status-badge kind="quote" [status]=\"quote.status\" />
            </div>
            <div class="divide-y divide-ink-100">
              @for (item of quote.items ?? []; track item.id) {
                <div class="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p class="font-semibold text-ink-900">{{ item.productId }} @if (item.variantId) { <span class=\"text-ink-400\">· {{ item.variantId }}</span> }</p>
                    <p class="mt-0.5 text-xs text-ink-500">{{ numberFr(item.quantity) }} × {{ moneyMinor(item.unitPriceMinor ?? item.proposedPriceMinor, item.currency ?? quote.currency) }} {{ 'HT' | translate }}</p>
                  </div>
                  <span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(item.lineTotalMinor, item.currency ?? quote.currency) }}</span>
                </div>
              }
            </div>
            <div class="space-y-1 border-t border-ink-200 px-4 py-3 text-sm">
              <div class="flex justify-between"><span class=\"text-ink-500\">{{ 'Sous-total HT' | translate }}</span><span class=\"font-semibold tabular-nums\">{{ money(quotes.totalOf(quote), quote.currency) }}</span></div>
              <div class="flex justify-between"><span class=\"text-ink-500\">{{ 'Total TTC (si fourni)' | translate }}</span><span class=\"font-semibold tabular-nums\">{{ moneyMinor(quote.totalMinor, quote.currency) }}</span></div>
            </div>
            @if (quote.notes) {
              <div class="border-t border-ink-200 p-4 text-sm text-ink-700"><p class=\"font-semibold text-ink-900\">{{ 'Notes' | translate }}</p><p class=\"mt-1\">{{ quote.notes }}</p></div>
            }
            @if (quote.status !== 'CONVERTED' && quote.status !== 'DECLINED') {
              <div class="m-4 rounded-2xl border border-brass-200 bg-gradient-to-br from-brass-50 to-white p-3.5">
                <p class="text-[11px] font-bold uppercase tracking-[0.1em] text-brass-800">{{ 'Statut' | translate }}</p>
                <p class="mt-1 text-sm font-semibold text-ink-800">{{ quoteStatusLabel(quote.status ?? undefined) }}</p>
              </div>
            }
          </div>
        } @else {
          <div class="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{{ 'Devis introuvable.' | translate }}</div>
        }
      }
    </div>
  `
})
export class QuoteDetailComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly quotes = inject(QuoteService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  readonly formatDate = formatDate;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;
  readonly quoteStatusLabel = quoteStatusLabel;

  constructor() {
    effect(() => { const id = this.id(); if (id) this.quotes.loadOne(id); });
  }

  isClosed(status?: string | null): boolean {
    return status === 'CONVERTED' || status === 'CANCELLED' || status === 'DECLINED';
  }

  async respond(id: string, decision: 'accept' | 'decline'): Promise<void> {
    const question = decision === 'accept' ? tr("Accepter ce devis ?") : tr("Refuser ce devis ?");
    if (!(await this.confirmDialog.confirm(question))) return;
    this.quotes.respond(id, decision).subscribe({
      next: () => this.toast.success(decision === 'accept' ? tr("Devis accepté.") : tr("Devis refusé.")),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Action impossible.")))
    });
  }

  addToCart(id: string): void {
    this.quotes.addToCart(id).subscribe({
      next: (cartDto) => { this.cart.cart.set(cartDto); this.toast.success(tr("Devis ajouté au panier.")); void this.router.navigate(['/cart']); },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Ajout impossible.")))
    });
  }

  async convertToOrder(id: string): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Convertir ce devis en commande (paiement par virement) ?")))) return;
    // Contract requires a CheckoutRequest body; use the same server-shipping defaults
    // as the cart/checkout flow (no real address/payment capture on this screen).
    this.quotes.convertToOrder(id, {
      shippingCarrier: 'SERVER',
      shippingMethod: "standard",
      shippingServiceCode: 'STANDARD',
      paymentMethod: 'MANUAL',
      manualPaymentMethod: 'WIRE_TRANSFER',
      deliveryMode: 'HOME_DELIVERY',
      currency: this.quotes.current()?.currency ?? 'EUR'
    }).subscribe({
      next: (order) => {
        this.toast.success(tr("Commande créée"), tr("Le devis a été converti en commande."));
        void this.router.navigate(['/account/orders', order.id ?? '']);
      },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Conversion impossible.")))
    });
  }
}
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { QuoteService } from '../../../core/services/quote.service';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { Api } from '../../../api/api';
import { QuoteDto, QuoteItemDto } from '../../../api/models';
import { productControllerGetById as getById3 } from '../../../api/fn/products/product-controller-get-by-id';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, money, moneyMinor, numberFr } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

type QuoteFilter = 'ALL' | 'OPEN' | 'CONVERTED' | 'CLOSED';

@Component({
  selector: 'app-quotes',
  standalone: true,
  imports: [RouterLink, IconComponent, StatusBadgeComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Mon compte</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Mes devis B2B</h1>
          <p class="mt-1 max-w-2xl text-sm text-ink-500">
            Suivez vos demandes de chiffrage, ajoutez un devis validé au panier ou convertissez-le en commande.
          </p>
        </div>
        <a routerLink="/cart" class="btn-outline"><app-icon name="cart" [size]="15" /> Voir le panier</a>
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-2">
        @for (item of filters; track item.id) {
          <button type="button" class="chip" [class.chip-active]="filter() === item.id" (click)="filter.set(item.id)">
            {{ item.label }}
            <span class="ml-1 rounded-full bg-white/20 px-1.5 text-[10px] font-bold">{{ countFor(item.id) }}</span>
          </button>
        }
      </div>

      @if (quotes.loading() && quotes.quotes().length === 0) {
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
      } @else if (quotes.quotes().length === 0) {
        <div class="mt-5">
          <app-empty-state
            icon="file"
            title="Aucun devis pour le moment"
            message="Ajoutez des produits au panier puis cliquez sur « Demander un devis » pour obtenir un chiffrage personnalisé."
            actionLabel="Parcourir le catalogue"
            (action)="goCatalog()"
          />
        </div>
      } @else {
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div class="space-y-3">
            @for (quote of filteredQuotes(); track quote.id) {
              <article
                class="card cursor-pointer overflow-hidden transition hover:border-ink-300 hover:shadow-lift"
                [class.ring-2]="selected()?.id === quote.id"
                [class.ring-ink-900]="selected()?.id === quote.id"
                (click)="select(quote)"
              >
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div class="flex min-w-0 items-center gap-3">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                      <app-icon name="file" [size]="17" />
                    </span>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <p class="font-mono text-xs font-bold text-ink-900">{{ quote.id }}</p>
                        <app-status-badge kind="quote" [status]="quote.status" />
                      </div>
                      <p class="mt-0.5 text-[11px] text-ink-500">
                        Créé le {{ formatDate(quote.createdAt) }} · {{ quote.items?.length ?? 0 }} ligne(s) · valable jusqu’au {{ formatDate(quote.validUntil) }}
                      </p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="font-display text-base font-black tabular-nums text-ink-900">{{ money(quotes.totalOf(quote)) }} <span class="text-[10px] font-bold uppercase text-ink-400">HT</span></p>
                    <p class="text-[10px] text-ink-500">{{ quote.currency }}</p>
                  </div>
                </div>
                @if (quote.notes) {
                  <div class="border-t border-ink-100 bg-ink-50/50 px-4 py-2 text-[11px] italic text-ink-500">
                    « {{ quote.notes }} »
                  </div>
                }
              </article>
            } @empty {
              <div class="rounded-2xl border border-dashed border-ink-300 bg-white/60 px-6 py-10 text-center text-sm text-ink-500">
                Aucun devis dans cette catégorie.
              </div>
            }
          </div>

          <aside class="lg:sticky lg:top-20">
            @if (selected(); as quote) {
              <div class="card overflow-hidden">
                <div class="flex items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div>
                    <p class="section-title text-sm">Devis {{ quote.id }}</p>
                    <p class="mt-0.5 text-[11px] text-ink-500">{{ formatDate(quote.createdAt) }}</p>
                  </div>
                  <app-status-badge kind="quote" [status]="quote.status" />
                </div>

                <div class="p-4">
                  <div class="divide-y divide-ink-100">
                    @for (item of quote.items; track item.id) {
                      <div class="flex items-start justify-between gap-3 py-2.5 text-xs">
                        <div class="min-w-0">
                          <p class="truncate font-semibold text-ink-900">{{ labelFor(item) }}</p>
                          <p class="mt-0.5 text-ink-500">{{ numberFr(item.quantity) }} × {{ moneyMinor(item.unitPriceMinor ?? item.proposedPriceMinor, item.currency ?? quote.currency) }} HT</p>
                        </div>
                        <span class="shrink-0 font-semibold tabular-nums text-ink-900">{{ moneyMinor(item.lineTotalMinor, item.currency ?? quote.currency) }}</span>
                      </div>
                    }
                  </div>

                  <div class="mt-2 flex justify-between border-t border-ink-200 pt-2.5 text-sm">
                    <span class="font-bold text-ink-900">Total HT</span>
                    <span class="font-display font-black tabular-nums text-ink-900">{{ money(quotes.totalOf(quote)) }}</span>
                  </div>

                  @if (quote.notes) {
                    <div class="mt-3 rounded-lg bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-600">
                      <p class="font-semibold text-ink-800">Note</p>
                      <p class="mt-0.5">{{ quote.notes }}</p>
                    </div>
                  }

                  <div class="mt-4 space-y-2">
                    <button type="button" class="btn-primary w-full" [disabled]="quotes.saving()" (click)="addToCart(quote)">
                      @if (quotes.saving()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                      } @else {
                        <app-icon name="cart" [size]="16" /> Ajouter au panier
                      }
                    </button>
                    <button type="button" class="btn-outline w-full" [disabled]="quotes.saving() || quote.status === 'CONVERTED'" (click)="convert(quote)">
                      <app-icon name="arrow-right" [size]="15" /> Convertir en commande
                    </button>
                    @if (quote.status === 'DRAFT' || quote.status === 'REQUESTED') {
                      <p class="flex items-center justify-center gap-1.5 text-center text-[10px] text-ink-400">
                        <app-icon name="clock" [size]="11" /> En cours de chiffrage par notre équipe commerciale
                      </p>
                    }
                  </div>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">Comment fonctionnent les devis ?</p>
                <ol class="mt-3 space-y-2.5">
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span> Vous demandez un chiffrage depuis le panier ou une fiche produit.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span> Notre équipe ajuste les prix et conditions selon vos volumes.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span> Vous ajoutez le devis validé au panier et passez commande.</li>
                </ol>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class QuotesComponent {
  readonly quotes = inject(QuoteService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly api = inject(Api);

  readonly formatDate = formatDate;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly filter = signal<QuoteFilter>('ALL');
  readonly selected = signal<QuoteDto | null>(null);
  readonly productNames = signal<Record<string, string>>({});

  readonly filters: Array<{ id: QuoteFilter; label: string }> = [
    { id: 'ALL', label: 'Tous' },
    { id: 'OPEN', label: 'En cours' },
    { id: 'CONVERTED', label: 'Converties' },
    { id: 'CLOSED', label: 'Clôturés' }
  ];

  readonly filteredQuotes = computed(() => {
    const filter = this.filter();
    return this.quotes.sortedQuotes().filter((quote) => {
      if (filter === 'ALL') return true;
      const status = (quote.status ?? '').toUpperCase();
      if (filter === 'OPEN') return ['REQUESTED', 'PENDING', 'SENT', 'DRAFT'].includes(status);
      if (filter === 'CONVERTED') return ['CONVERTED', 'ACCEPTED'].includes(status);
      return ['REJECTED', 'EXPIRED', 'CANCELLED', 'CLOSED'].includes(status);
    });
  });

  constructor() {
    this.quotes.load();
    this.quotes.quotes();
    const first = this.quotes.sortedQuotes()[0];
    if (first) this.select(first);
  }

  countFor(filter: QuoteFilter): number {
    if (filter === 'ALL') return this.quotes.quotes().length;
    const statuses =
      filter === 'OPEN'
        ? ['REQUESTED', 'PENDING', 'SENT', 'DRAFT']
        : filter === 'CONVERTED'
          ? ['CONVERTED', 'ACCEPTED']
          : ['REJECTED', 'EXPIRED', 'CANCELLED', 'CLOSED'];
    return this.quotes.quotes().filter((quote) => statuses.includes((quote.status ?? '').toUpperCase())).length;
  }

  select(quote: QuoteDto): void {
    this.selected.set(quote);
    this.resolveNames(quote);
  }

  labelFor(item: QuoteItemDto): string {
    const name = this.productNames()[item.productId ?? ''];
    const suffix = item.variantId ? ' · variante' : '';
    return name ? `${name}${suffix}` : `Référence ${item.productId ?? '—'}${suffix}`;
  }

  addToCart(quote: QuoteDto): void {
    if (!quote.id) return;
    this.quotes.addToCart(quote.id).subscribe({
      next: (cart) => {
        this.cart.cart.set(cart);
        this.toast.success('Devis ajouté au panier', 'Les lignes ont été recalculées selon vos conditions.');
        void this.router.navigate(['/cart']);
      },
      error: (error: unknown) => this.toast.error('Ajout impossible', apiErrorMessage(error))
    });
  }

  convert(quote: QuoteDto): void {
    if (!quote.id) return;
    this.quotes
      .convertToOrder(quote.id, {
        currency: 'EUR',
        shippingCarrier: 'COLISSIMO',
        shippingMethod: 'Domicile 48 h',
        shippingServiceCode: 'DOM-48',
        paymentMethod: 'MANUAL',
        manualPaymentMethod: 'WIRE_TRANSFER'
      })
      .subscribe({
        next: (result) => {
          const order = result as { id?: string };
          this.cart.load(true);
          this.toast.success('Devis converti', order?.id ? `Commande ${order.id} créée.` : 'La commande a été créée.');
          void this.router.navigate(['/account/orders']);
        },
        error: (error: unknown) => this.toast.error('Conversion impossible', apiErrorMessage(error))
      });
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }

  private resolveNames(quote: QuoteDto): void {
    const missing = [...new Set((quote.items ?? []).map((item) => item.productId).filter(Boolean))]
      .filter((id): id is string => typeof id === 'string' && id.length > 0 && !this.productNames()[id]);
    for (const id of missing) {
      this.api.invoke(getById3, { id }).subscribe({
        next: (product) =>
          this.productNames.update((names) => ({ ...names, [id]: product.name })),
        error: () => undefined
      });
    }
  }
}

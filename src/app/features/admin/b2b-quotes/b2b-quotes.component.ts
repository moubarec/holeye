import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { Api } from '../../../api/api';
import {
  AdminQuoteCreateRequest,
  AdminQuoteUpdateItemsRequest,
  ProductDto,
  ProductVariantDto,
  QuoteDto,
  QuoteItemDto
} from '../../../api/models';
import { productVariantControllerGetActiveVariants as getActiveVariants } from '../../../api/fn/product-variants/product-variant-controller-get-active-variants';
import { productSearchControllerSearch as search1 } from '../../../api/fn/product-search/product-search-controller-search';
import { apiErrorMessage } from '../../../core/utils/api-error';
import {
  downloadBlob,
  formatDate,
  majorToMinor,
  minorToMajor,
  money,
  moneyMinor,
  numberFr,
  quoteStatusLabel
} from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

type QuoteFilter = 'ALL' | 'REQUESTED' | 'SENT' | 'CONVERTED' | 'CLOSED';

interface QuoteDraftItem {
  key: number;
  productId: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
}

@Component({
  selector: "app-b2b-quotes",
  standalone: true,
  imports: [TranslatePipe, FormsModule, IconComponent, StatusBadgeComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Devis clients' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Chiffrage & envoi des devis' | translate }}</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">{{ 'Analysez les demandes, ajustez le chiffrage local, envoyez la proposition au client et suivez son acceptation.' | translate }}</p>
        </div>
        <div class="flex gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.quotes().length }}</span> <span class="text-ink-500">{{ 'devis' | translate }}</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-amber-700">{{ pendingCount() }}</span> <span class="text-ink-500">{{ 'à traiter' | translate }}</span></span>
          <button type="button" class="btn-primary btn-sm" (click)="toggleCreateForm()">
            <app-icon name="plus" [size]="13" />{{ 'Nouveau devis' | translate }}</button>
        </div>
      </div>

      @if (createOpen()) {
        <section class="card overflow-hidden">
          <div class="flex items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div>
              <p class="section-title text-sm">{{ 'Créer un devis pour un client' | translate }}</p>
              <p class="mt-0.5 text-[11px] text-ink-500">{{ 'Le devis est créé côté serveur et apparaît dans le compte du client.' | translate }}</p>
            </div>
            <button type="button" class="text-ink-400 hover:text-ink-700" (click)="createOpen.set(false)" [attr.aria-label]="t('Fermer')"><app-icon name="x" [size]="15" /></button>
          </div>
          <div class="space-y-3 p-4">
            <div class="grid gap-3 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label class="label" for="newQuoteCustomer">{{ 'Client professionnel' | translate }}</label>
                <select id="newQuoteCustomer" class="input" [ngModel]="createUserId()" (ngModelChange)="createUserId.set($event)" name="newQuoteCustomer">
                  <option value="">{{ 'Sélectionner un client…' | translate }}</option>
                  @for (user of businessUsers(); track user.id) {
                    <option [value]="user.id">{{ user.companyName || (user.firstName + ' ' + user.lastName) }} — {{ user.email }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="label" for="newQuoteValidUntil">{{ 'Valable jusqu’au' | translate }}</label>
                <input id="newQuoteValidUntil" type="date" class="input" [ngModel]="createValidUntil()" (ngModelChange)="createValidUntil.set($event)" name="newQuoteValidUntil" />
              </div>
            </div>

            <div class="space-y-2">
              @for (item of createItems(); track item.key) {
                <div class="grid gap-2 rounded-xl border border-ink-200 p-3 sm:grid-cols-[1.5fr_1.2fr_5.5rem_7rem_auto] sm:items-end">
                  <div>
                    <label class="label" [attr.for]="'create-product-' + item.key">{{ 'Produit' | translate }}</label>
                    <select [id]="'create-product-' + item.key" class="input input-sm" [ngModel]="item.productId" (ngModelChange)="changeCreateProduct(item.key, $event)" [name]="'create-product-' + item.key">
                      <option value="">{{ 'Sélectionner…' | translate }}</option>
                      @for (product of products(); track product.id) {
                        <option [value]="product.id">{{ product.name }} — {{ product.sku }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="label" [attr.for]="'create-variant-' + item.key">{{ 'Variante' | translate }}</label>
                    <select [id]="'create-variant-' + item.key" class="input input-sm" [ngModel]="item.variantId" (ngModelChange)="changeCreateVariant(item.key, $event)" [name]="'create-variant-' + item.key" [disabled]="!item.productId">
                      <option value="">{{ 'Produit global' | translate }}</option>
                      @for (variant of variantsFor(item.productId); track variant.id) {
                        <option [value]="variant.id">{{ variant.sku }} — {{ variantLabel(variant) }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="label" [attr.for]="'create-quantity-' + item.key">{{ 'Quantité' | translate }}</label>
                    <input [id]="'create-quantity-' + item.key" type="number" min="1" step="1" class="input input-sm tabular-nums" [ngModel]="item.quantity" (ngModelChange)="patchCreateItem(item.key, { quantity: +$event })" [name]="'create-quantity-' + item.key" />
                  </div>
                  <div>
                    <label class="label" [attr.for]="'create-price-' + item.key">{{ 'Prix unitaire HT' | translate }}</label>
                    <input [id]="'create-price-' + item.key" type="number" min="0.01" step="0.01" class="input input-sm tabular-nums" [ngModel]="item.unitPrice" (ngModelChange)="patchCreateItem(item.key, { unitPrice: +$event })" [name]="'create-price-' + item.key" />
                  </div>
                  <button type="button" class="btn-ghost btn-sm justify-center text-red-600" [disabled]="createItems().length === 1" (click)="removeCreateItem(item.key)" [attr.aria-label]="t('Retirer la ligne')"><app-icon name="trash" [size]="13" /></button>
                </div>
              }
              <button type="button" class="btn-outline btn-sm" (click)="addCreateItem()"><app-icon name="plus" [size]="13" />{{ 'Ajouter une ligne' | translate }}</button>
            </div>

            <div>
              <label class="label" for="newQuoteNotes">{{ 'Note commerciale' | translate }}</label>
              <textarea id="newQuoteNotes" class="input h-16 text-xs" [ngModel]="createNotes()" (ngModelChange)="createNotes.set($event)" name="newQuoteNotes"></textarea>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-3">
              <p class="text-[11px] text-ink-500">{{ 'Total HT :' | translate }}<strong class="tabular-nums text-ink-900">{{ money(createTotal()) }}</strong></p>
              <button type="button" class="btn-primary" [disabled]="admin.saving() || !createValid()" (click)="submitCreateQuote()">
                @if (admin.saving()) { <span class="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white"></span> Création… }
                @else { <app-icon name="check" [size]="14" /> Créer le devis }
              </button>
            </div>
          </div>
        </section>
      }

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
          <input class="input input-sm w-56 pl-8" [placeholder]="t('N° devis, client, note…')" [ngModel]="search()" (ngModelChange)="search.set($event)" name="quoteSearch" />
        </div>
      </div>

      @if (admin.loading() && admin.quotes().length === 0) {
        <div class="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <div class="skeleton h-72 rounded-2xl"></div>
          <div class="skeleton h-72 rounded-2xl"></div>
        </div>
      } @else if (admin.quotes().length === 0) {
        <app-empty-state
          icon="file"
          [title]="t('Aucun devis client')"
          [message]="'Les demandes de chiffrage envoyées depuis le panier et les fiches produit apparaîtront ici.' | translate"
        />
      } @else {
        <div class="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
          <section class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-500">
              {{ filteredQuotes().length }} {{ 'demande(s) —' | translate }} {{ money(filteredValue()) }} {{ 'HT cumulés' | translate }} </div>
            <div class="divide-y divide-ink-100">
              @for (quote of filteredQuotes(); track quote.id) {
                <button
                  type="button"
                  class="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition hover:bg-ink-50"
                  [class.bg-ink-50]="selected()?.id === quote.id"
                  (click)="select(quote)"
                >
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                    <app-icon name="file" [size]="16" />
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="flex flex-wrap items-center gap-2">
                      <span class="font-mono text-xs font-bold text-ink-900">{{ quote.id }}</span>
                      <app-status-badge kind="quote" [status]="quote.status" />
                    </span>
                    <span class="mt-0.5 block truncate text-[11px] text-ink-500">
                      {{ customerLabel(quote.userId ?? undefined) }} · {{ quote.items?.length ?? 0 }} {{ 'ligne(s) ·' | translate }} {{ formatDate(quote.createdAt) }}
                    </span>
                  </span>
                  <span class="text-right">
                    <span class="block font-display text-sm font-black tabular-nums text-ink-900">{{ money(displayTotal(quote)) }}</span>
                    <span class="block text-[10px] text-ink-400">{{ numberFr((quote.items ?? []).reduce(sumQuantity, 0)) }} {{ 'unités' | translate }}</span>
                  </span>
                  <app-icon name="chevron-right" [size]="13" class="shrink-0 text-ink-300" />
                </button>
              } @empty {
                <div class="px-6 py-10 text-center text-xs text-ink-500">{{ 'Aucun devis dans cette catégorie.' | translate }}</div>
              }
            </div>
          </section>

          <aside class="lg:sticky lg:top-20">
            @if (selected(); as quote) {
              <div class="card overflow-hidden">
                <div class="flex items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="min-w-0">
                    <p class="section-title truncate text-sm">{{ 'Devis' | translate }} {{ quote.id }}</p>
                    <p class="mt-0.5 text-[11px] text-ink-500">{{ customerLabel(quote.userId ?? undefined) }} · {{ formatDate(quote.createdAt) }}</p>
                  </div>
                  <app-status-badge kind="quote" [status]="quote.status" />
                </div>

                <div class="space-y-3 p-4">
                  @if (quote.notes) {
                    <div class="rounded-lg border border-brass-200 bg-brass-50/60 px-3 py-2 text-[11px] leading-relaxed text-brass-900">
                      <p class="font-bold">{{ 'Demande client' | translate }}</p>
                      <p class="mt-0.5 italic">« {{ quote.notes }} »</p>
                    </div>
                  }

                  <div class="rounded-xl border border-ink-200">
                    <div class="flex items-center justify-between border-b border-ink-100 bg-ink-50/60 px-2.5 py-1.5">
                      <p class="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">{{ 'Lignes & prix cible' | translate }}</p>
                      <p class="text-[10px] text-ink-400">{{ 'Valable au' | translate }} {{ formatDate(quote.validUntil) }}</p>
                    </div>
                    <div class="divide-y divide-ink-100">
                      @for (item of quote.items; track item.id) {
                        <div class="px-2.5 py-2.5">
                          <div class="flex items-start justify-between gap-2">
                            <div class="min-w-0">
                              <p class="truncate text-xs font-semibold text-ink-900">{{ itemLabel(item) }}</p>
                              <p class="mt-0.5 text-[10px] text-ink-500">
                                {{ numberFr(quantityFor(item)) }} unité(s) · référence {{ money(unitPriceFor(item)) }} HT
                                @if (item.variantId) { · variante }
                              </p>
                            </div>
                            <span class="shrink-0 text-xs font-bold tabular-nums text-ink-900">{{ money(lineTotal(item)) }}</span>
                          </div>
                          <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <label class="text-[10px] font-semibold text-ink-500" [attr.for]="'quantity-' + item.id">{{ 'Qté' | translate }}</label>
                            <input
                              [id]="'quantity-' + item.id"
                              type="number"
                              min="1"
                              step="1"
                              class="input input-sm h-7 w-16 text-right tabular-nums"
                              [ngModel]="quantityFor(item)"
                              (ngModelChange)="setQuantity(item, $event)"
                              [name]="'quantity-' + item.id"
                            />
                            <label class="ml-1 text-[10px] font-semibold text-ink-500" [attr.for]="'price-' + item.id">{{ 'Prix cible' | translate }}</label>
                            <input
                              [id]="'price-' + item.id"
                              type="number"
                              min="0"
                              step="0.01"
                              class="input input-sm h-7 w-24 text-right tabular-nums"
                              [ngModel]="unitPriceFor(item)"
                              (ngModelChange)="setUnitPrice(item, $event)"
                              [name]="'price-' + item.id"
                            />
                            <span class="text-[10px] text-ink-400">{{ '€ HT' | translate }}</span>
                          </div>
                        </div>
                      }
                    </div>
                  </div>

                  <div class="rounded-xl bg-ink-950 p-3 text-white">
                    <div class="flex items-center justify-between text-[11px] text-ink-300">
                      <span>{{ 'Sous-total chiffrage local' | translate }}</span>
                      <span class="font-semibold tabular-nums text-white">{{ money(displayTotal(quote)) }} {{ 'HT' | translate }}</span>
                    </div>
                    <div class="mt-1 flex items-center justify-between text-[11px] text-ink-300">
                      <span>{{ 'Écart vs prix catalogue' | translate }}</span>
                      <span class="font-semibold tabular-nums" [class]="displayDelta(quote) <= 0 ? 'text-emerald-300' : 'text-brass-300'">
                        {{ displayDelta(quote) > 0 ? '+' : '' }}{{ money(displayDelta(quote)) }}
                      </span>
                    </div>
                  </div>

                  <div class="rounded-lg bg-ink-50 px-3 py-2 text-[10px] leading-relaxed text-ink-500">
                    <app-icon name="alert" [size]="11" class="mr-1 inline" />{{ 'Enregistrez le chiffrage pour appliquer les prix de ligne au devis, puis envoyez-le : le client reçoit le PDF par e-mail et le statut passe à « Envoyé ».' | translate }}</div>

                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" class="btn-primary btn-sm" [disabled]="admin.saving() || !quotePricingValid(quote)" (click)="savePricing(quote)">
                      <app-icon name="check" [size]="13" />{{ 'Enregistrer' | translate }}</button>
                    <button type="button" class="btn-primary btn-sm" [disabled]="admin.saving() || quote.status === 'SENT'" (click)="sendQuote(quote)">
                      <app-icon name="mail" [size]="13" />{{ 'Envoyer' | translate }}</button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving()" (click)="downloadPdf(quote)">
                      <app-icon name="download" [size]="13" /> PDF
                    </button>
                    <button type="button" class="btn-outline btn-sm" (click)="exportQuote(quote)">
                      <app-icon name="download" [size]="13" /> CSV
                    </button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving() || quote.status === 'ACCEPTED'" (click)="updateStatus(quote, 'ACCEPTED')">
                      <app-icon name="check" [size]="13" />{{ 'Accepté' | translate }}</button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving() || quote.status === 'DECLINED'" (click)="updateStatus(quote, 'DECLINED')">
                      <app-icon name="x" [size]="13" />{{ 'Décliné' | translate }}</button>
                  </div>
                  <p class="text-center text-[10px] text-ink-400">{{ 'Statut courant :' | translate }} {{ statusLabel(quote.status) }}</p>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">{{ 'Processus de chiffrage' | translate }}</p>
                <ol class="mt-3 space-y-2.5">
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span>{{ 'Ouvrez une demande client et vérifiez les quantités.' | translate }}</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span>{{ 'Simulez les prix cibles et exportez le chiffrage.' | translate }}</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span>{{ 'Envoyez le devis puis enregistrez l’acceptation.' | translate }}</li>
                </ol>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class B2bQuotesComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);
  private readonly api = inject(Api);

  readonly formatDate = formatDate;
  readonly money = money;
  readonly numberFr = numberFr;

  readonly filter = signal<QuoteFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<QuoteDto | null>(null);
  readonly linePrices = signal<Record<string, number>>({});
  readonly lineQuantities = signal<Record<string, number>>({});
  readonly products = signal<ProductDto[]>([]);
  readonly createOpen = signal(false);
  readonly createUserId = signal('');
  readonly createNotes = signal('');
  readonly createValidUntil = signal('');
  readonly createItems = signal<QuoteDraftItem[]>([
    { key: 0, productId: '', variantId: '', quantity: 1, unitPrice: 0 }
  ]);
  readonly businessUsers = computed(() => this.admin.businessUsers());
  readonly createTotal = computed(() =>
    this.createItems().reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  );
  readonly createValid = computed(
    () =>
      Boolean(this.createUserId()) &&
      this.createItems().length > 0 &&
      this.createItems().every(
        (item) =>
          Boolean(item.productId) &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 &&
          Number.isFinite(item.unitPrice) &&
          item.unitPrice > 0
      )
  );
  private readonly variantOptions = signal<Record<string, ProductVariantDto[]>>({});
  private nextDraftKey = 1;

  readonly filters: Array<{ id: QuoteFilter; label: string }> = [
    { id: 'ALL', label: tr("Tous") },
    { id: 'REQUESTED', label: tr("Demandés") },
    { id: 'SENT', label: tr("Envoyés") },
    { id: 'CONVERTED', label: tr("Convertis") },
    { id: 'CLOSED', label: tr("Clôturés") }
  ];

  readonly pendingCount = computed(
    () => this.admin.quotes().filter((quote) => ['REQUESTED', 'PENDING', 'SENT'].includes(quote.status ?? '')).length
  );

  readonly filteredQuotes = computed(() => {
    const filter = this.filter();
    const search = this.search().trim().toLowerCase();
    return [...this.admin.quotes()]
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .filter((quote) => {
        const status = (quote.status ?? '').toUpperCase();
        if (filter === 'REQUESTED' && !['REQUESTED', 'PENDING', 'DRAFT'].includes(status)) return false;
        if (filter === 'SENT' && status !== 'SENT') return false;
        if (filter === 'CONVERTED' && !['CONVERTED', 'ACCEPTED'].includes(status)) return false;
        if (filter === 'CLOSED' && !['DECLINED', 'EXPIRED', 'CLOSED'].includes(status)) return false;
        if (!search) return true;
        const haystack = `${quote.id ?? ''} ${quote.userId ?? ''} ${quote.notes ?? ''} ${this.customerLabel(quote.userId ?? undefined)}`.toLowerCase();
        return haystack.includes(search);
      });
  });

  readonly filteredValue = computed(() =>
    this.filteredQuotes().reduce((sum, quote) => sum + this.displayTotal(quote), 0)
  );

  constructor() {
    if (this.admin.quotes().length === 0 || this.admin.users().length === 0) this.admin.loadAll();
    this.loadProducts();
    effect(() => {
      const quotes = this.admin.quotes();
      if (quotes.length === 0) return;
      const current = this.selected();
      if (!current || !quotes.some((quote) => quote.id === current.id)) {
        this.select([...quotes].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]);
      } else {
        const refreshed = quotes.find((quote) => quote.id === current.id);
        if (refreshed) this.selected.set(refreshed);
      }
    });
  }

  sumQuantity(total: number, item: QuoteItemDto): number {
    return total + (item.quantity ?? 0);
  }

  countFor(filter: QuoteFilter): number {
    if (filter === 'ALL') return this.admin.quotes().length;
    return this.admin.quotes().filter((quote) => {
      const status = (quote.status ?? '').toUpperCase();
      if (filter === 'REQUESTED') return ['REQUESTED', 'PENDING', 'DRAFT'].includes(status);
      if (filter === 'SENT') return status === 'SENT';
      if (filter === 'CONVERTED') return ['CONVERTED', 'ACCEPTED'].includes(status);
      return ['DECLINED', 'EXPIRED', 'CLOSED'].includes(status);
    }).length;
  }

  select(quote: QuoteDto): void {
    this.selected.set(quote);
    this.linePrices.set({});
    this.lineQuantities.set({});
  }

  toggleCreateForm(): void {
    this.createOpen.update((open) => !open);
  }

  addCreateItem(): void {
    this.createItems.update((items) => [
      ...items,
      { key: this.nextDraftKey++, productId: '', variantId: '', quantity: 1, unitPrice: 0 }
    ]);
  }

  removeCreateItem(key: number): void {
    this.createItems.update((items) => items.filter((item) => item.key !== key));
  }

  changeCreateProduct(key: number, productId: string): void {
    const product = this.products().find((item) => item.id === productId);
    this.patchCreateItem(key, {
      productId,
      variantId: '',
      unitPrice: minorToMajor(product?.priceMinor, product?.currency) ?? 0
    });
    if (productId) this.loadVariants(productId);
  }

  changeCreateVariant(key: number, variantId: string): void {
    const item = this.createItems().find((line) => line.key === key);
    const variant = item
      ? this.variantsFor(item.productId).find((option) => option.id === variantId)
      : undefined;
    const product = this.products().find((entry) => entry.id === item?.productId);
    const variantMinor = variant?.priceMinor ?? product?.priceMinor;
    this.patchCreateItem(key, {
      variantId,
      unitPrice: minorToMajor(variantMinor, variant?.currency ?? product?.currency) ?? 0
    });
  }

  patchCreateItem(key: number, patch: Partial<QuoteDraftItem>): void {
    this.createItems.update((items) =>
      items.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  }

  variantsFor(productId: string): ProductVariantDto[] {
    return this.variantOptions()[productId] ?? [];
  }

  variantLabel(variant: ProductVariantDto): string {
    const values = (variant.attributeValues ?? [])
      .map((attribute) => attribute.attributeValue)
      .filter((value): value is string => Boolean(value));
    return values.length ? values.join(' · ') : variant.sku ?? '—';
  }

  submitCreateQuote(): void {
    if (!this.createValid() || this.admin.saving()) return;
    const request: AdminQuoteCreateRequest = {
      userId: this.createUserId(),
      currency: 'EUR',
      notes: this.createNotes().trim() || undefined,
      validUntil: this.createValidUntil()
        ? `${this.createValidUntil()}T23:59:59Z`
        : undefined,
      items: this.createItems().map((item) => ({
        productId: item.productId,
        variantId: item.variantId || undefined,
        quantity: item.quantity,
        unitPriceMinor: majorToMinor(item.unitPrice, 'EUR') ?? 0
      }))
    };
    this.admin.createQuote(request).subscribe({
      next: (quote) => {
        this.createOpen.set(false);
        this.createUserId.set('');
        this.createNotes.set('');
        this.createValidUntil.set('');
        this.createItems.set([
          { key: this.nextDraftKey++, productId: '', variantId: '', quantity: 1, unitPrice: 0 }
        ]);
        this.select(quote);
        this.toast.success(tr("Devis créé"), `${tr("Le devis")} ${quote.id} ${tr("est disponible pour le client.")}`);
      },
      error: (error: unknown) =>
        this.toast.error(tr("Création impossible"), apiErrorMessage(error))
    });
  }

  customerLabel(userId: string | undefined): string {
    if (!userId) return tr("Client non renseigné");
    const user = this.admin.users().find((item) => item.id === userId);
    return user ? user.companyName || `${user.firstName} ${user.lastName}` : userId;
  }

  itemLabel(item: QuoteItemDto): string {
    const product = this.products().find((entry) => entry.id === item.productId);
    if (!product) return `${tr("Référence")} ${item.productId ?? '—'}`;
    return item.variantId ? `${product.name} ${tr("· variante")}` : product.name;
  }

  unitPriceFor(item: QuoteItemDto): number {
    const key = item.id ?? item.productId ?? '';
    return (
      this.linePrices()[key] ??
      minorToMajor(item.unitPriceMinor ?? item.proposedPriceMinor, item.currency ?? undefined) ??
      0
    );
  }

  quantityFor(item: QuoteItemDto): number {
    const key = item.id ?? item.productId ?? '';
    return this.lineQuantities()[key] ?? item.quantity ?? 1;
  }

  setQuantity(item: QuoteItemDto, value: number | string): void {
    const key = item.id ?? item.productId ?? '';
    const quantity = Number(value);
    this.lineQuantities.update((quantities) => ({
      ...quantities,
      [key]: Number.isFinite(quantity) ? quantity : 0
    }));
  }

  quotePricingValid(quote: QuoteDto): boolean {
    return (quote.items ?? []).every(
      (item) =>
        Number.isInteger(this.quantityFor(item)) &&
        this.quantityFor(item) > 0 &&
        Number.isFinite(this.unitPriceFor(item)) &&
        this.unitPriceFor(item) > 0
    );
  }

  setUnitPrice(item: QuoteItemDto, value: number | string): void {
    const key = item.id ?? item.productId ?? '';
    const parsed = Number(value);
    this.linePrices.update((prices) => ({
      ...prices,
      [key]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    }));
  }

  lineTotal(item: QuoteItemDto): number {
    return Math.round(this.unitPriceFor(item) * this.quantityFor(item) * 100) / 100;
  }

  displayTotal(quote: QuoteDto): number {
    return Math.round((quote.items ?? []).reduce((sum, item) => sum + this.lineTotal(item), 0) * 100) / 100;
  }

  displayDelta(quote: QuoteDto): number {
    const catalog = (quote.items ?? []).reduce(
      (sum, item) =>
        sum +
        (minorToMajor(item.unitPriceMinor ?? item.proposedPriceMinor, item.currency ?? quote.currency ?? undefined) ?? 0) *
          this.quantityFor(item),
      0
    );
    return Math.round((this.displayTotal(quote) - catalog) * 100) / 100;
  }

  statusLabel(status: string | undefined): string {
    return quoteStatusLabel(status);
  }

  async updateStatus(quote: QuoteDto, status: string): Promise<void> {
    if (!quote.id) return;
    if (['DECLINED', 'CANCELLED'].includes(status.toUpperCase()) && !(await this.confirmDialog.confirm(tr("Confirmer ce changement de statut ? Il est irréversible.")))) return;
    this.admin.updateQuoteStatus(quote.id, status).subscribe({
      next: (updated) => {
        this.select(updated);
        this.toast.success(
          tr("Devis mis à jour"),
          `${updated.id ?? quote.id} — ${quoteStatusLabel(updated.status ?? undefined)}`
        );
      },
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  savePricing(quote: QuoteDto): void {
    if (!quote.id || !this.quotePricingValid(quote)) return;
    const request: AdminQuoteUpdateItemsRequest = {
      notes: quote.notes ?? undefined,
      validUntil: quote.validUntil ?? undefined,
      items: (quote.items ?? []).map((item) => ({
        id: item.id ?? undefined,
        productId: item.productId ?? undefined,
        variantId: item.variantId ?? undefined,
        quantity: this.quantityFor(item),
        unitPriceMinor: majorToMinor(this.unitPriceFor(item), quote.currency ?? 'EUR') ?? 0
      }))
    };
    this.admin.updateQuoteItems(quote.id, request).subscribe({
      next: (updated) => {
        this.select(updated);
        this.toast.success(tr("Devis mis à jour"), tr("Les quantités et prix de ligne sont désormais enregistrés."));
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async sendQuote(quote: QuoteDto): Promise<void> {
    if (!quote.id) return;
    if (!(await this.confirmDialog.confirm(tr("Envoyer ce devis au client par e-mail ?")))) return;
    this.admin.sendQuote(quote.id).subscribe({
      next: (updated) => {
        this.select(updated);
        this.toast.success(tr("Devis envoyé"), tr("Le client a reçu le PDF par e-mail."));
      },
      error: (error: unknown) => this.toast.error(tr("Envoi impossible"), apiErrorMessage(error))
    });
  }

  downloadPdf(quote: QuoteDto): void {
    if (!quote.id) return;
    this.admin.downloadQuotePdf(quote.id).subscribe({
      next: (blob) => downloadBlob(blob, `${"devis-"}${quote.id}${".pdf"}`),
      error: (error: unknown) => this.toast.error(tr("PDF indisponible"), apiErrorMessage(error))
    });
  }

  exportQuote(quote: QuoteDto): void {
    const lines: string[] = [
      `${tr("HOLYEYE SAS — CHIFFRAGE")} ${quote.id ?? ''}`,
      `${tr("Client;")}${this.customerLabel(quote.userId ?? undefined)}`,
      `${tr("Créé le;")}${formatDate(quote.createdAt)}`,
      `${tr("Valable jusqu'au;")}${formatDate(quote.validUntil)}`,
      '',
      tr("Produit;Variante;Quantité;PU cible HT;Total HT"),
      ...(quote.items ?? []).map((item) =>
        [
          this.itemLabel(item),
          item.variantId ?? '',
          String(item.quantity ?? 0),
          this.unitPriceFor(item).toFixed(2).replace('.', ','),
          this.lineTotal(item).toFixed(2).replace('.', ',')
        ].join(';')
      ),
      '',
      `${tr("Total chiffrage;")}${this.displayTotal(quote).toFixed(2).replace('.', ',')} ${tr("EUR HT")}`
    ];
    const blob = new Blob([lines.join('\n')], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, `${"chiffrage-"}${quote.id ?? tr("devis")}${".csv"}`);
    this.toast.info(tr("Chiffrage exporté"), tr("Le fichier CSV reprend les prix cibles saisis."));
  }

  private loadProducts(): void {
    this.api
      .invoke(search1, { status: 'PUBLISHED', page: 0, size: 200, sort: "name,asc" })
      .subscribe({
        next: (result) => this.products.set(result.content ?? []),
        error: () => undefined
      });
  }

  private loadVariants(productId: string): void {
    if (productId in this.variantOptions()) return;
    this.api.invoke(getActiveVariants, { productId }).subscribe({
      next: (variants) =>
        this.variantOptions.update((current) => ({
          ...current,
          [productId]: (variants ?? []).filter((variant) => variant.isActive !== false)
        })),
      error: () => this.variantOptions.update((current) => ({ ...current, [productId]: [] }))
    });
  }
}

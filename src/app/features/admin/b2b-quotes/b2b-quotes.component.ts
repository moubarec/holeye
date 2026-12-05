import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { Api } from '../../../api/api';
import { AdminQuoteUpdateItemsRequest, ProductDto, QuoteDto, QuoteItemDto } from '../../../api/models';import { search1 } from '../../../api/fn/product-search/search-1';
import { apiErrorMessage } from '../../../core/utils/api-error';
import {
  downloadBlob,
  formatDate,
  money,
  numberFr,
  quoteStatusLabel
} from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

type QuoteFilter = 'ALL' | 'REQUESTED' | 'SENT' | 'CONVERTED' | 'CLOSED';

@Component({
  selector: 'app-b2b-quotes',
  standalone: true,
  imports: [FormsModule, IconComponent, StatusBadgeComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Devis clients</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Chiffrage & envoi des devis</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">
            Analysez les demandes, ajustez le chiffrage local, envoyez la proposition au client et suivez son acceptation.
          </p>
        </div>
        <div class="flex gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.quotes().length }}</span> <span class="text-ink-500">devis</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-amber-700">{{ pendingCount() }}</span> <span class="text-ink-500">à traiter</span></span>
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
          <input class="input input-sm w-56 pl-8" placeholder="N° devis, client, note…" [ngModel]="search()" (ngModelChange)="search.set($event)" name="quoteSearch" />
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
          title="Aucun devis client"
          message="Les demandes de chiffrage envoyées depuis le panier et les fiches produit apparaîtront ici."
        />
      } @else {
        <div class="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
          <section class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-500">
              {{ filteredQuotes().length }} demande(s) — {{ money(filteredValue()) }} HT cumulés
            </div>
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
                      {{ customerLabel(quote.userId) }} · {{ (quote.items ?? []).length }} ligne(s) · {{ formatDate(quote.createdAt) }}
                    </span>
                  </span>
                  <span class="text-right">
                    <span class="block font-display text-sm font-black tabular-nums text-ink-900">{{ money(displayTotal(quote)) }}</span>
                    <span class="block text-[10px] text-ink-400">{{ numberFr((quote.items ?? []).reduce(sumQuantity, 0)) }} unités</span>
                  </span>
                  <app-icon name="chevron-right" [size]="13" class="shrink-0 text-ink-300" />
                </button>
              } @empty {
                <div class="px-6 py-10 text-center text-xs text-ink-500">Aucun devis dans cette catégorie.</div>
              }
            </div>
          </section>

          <aside class="lg:sticky lg:top-20">
            @if (selected(); as quote) {
              <div class="card overflow-hidden">
                <div class="flex items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="min-w-0">
                    <p class="section-title truncate text-sm">Devis {{ quote.id }}</p>
                    <p class="mt-0.5 text-[11px] text-ink-500">{{ customerLabel(quote.userId) }} · {{ formatDate(quote.createdAt) }}</p>
                  </div>
                  <app-status-badge kind="quote" [status]="quote.status" />
                </div>

                <div class="space-y-3 p-4">
                  @if (quote.notes) {
                    <div class="rounded-lg border border-brass-200 bg-brass-50/60 px-3 py-2 text-[11px] leading-relaxed text-brass-900">
                      <p class="font-bold">Demande client</p>
                      <p class="mt-0.5 italic">« {{ quote.notes }} »</p>
                    </div>
                  }

                  <div class="rounded-xl border border-ink-200">
                    <div class="flex items-center justify-between border-b border-ink-100 bg-ink-50/60 px-2.5 py-1.5">
                      <p class="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">Lignes & prix cible</p>
                      <p class="text-[10px] text-ink-400">Valable au {{ formatDate(quote.validUntil) }}</p>
                    </div>
                    <div class="divide-y divide-ink-100">
                      @for (item of quote.items ?? []; track item.id) {
                        <div class="px-2.5 py-2.5">
                          <div class="flex items-start justify-between gap-2">
                            <div class="min-w-0">
                              <p class="truncate text-xs font-semibold text-ink-900">{{ itemLabel(item) }}</p>
                              <p class="mt-0.5 text-[10px] text-ink-500">
                                {{ numberFr(item.quantity) }} unité(s) · catalogue {{ money(item.unitPrice) }} HT
                                @if (item.variantId) { · variante }
                              </p>
                            </div>
                            <span class="shrink-0 text-xs font-bold tabular-nums text-ink-900">{{ money(lineTotal(item)) }}</span>
                          </div>
                          <div class="mt-1.5 flex items-center gap-1.5">
                            <label class="text-[10px] font-semibold text-ink-500" [attr.for]="'price-' + item.id">Prix cible</label>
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
                            <span class="text-[10px] text-ink-400">€ HT</span>
                          </div>
                        </div>
                      }
                    </div>
                  </div>

                  <div class="rounded-xl bg-ink-950 p-3 text-white">
                    <div class="flex items-center justify-between text-[11px] text-ink-300">
                      <span>Sous-total chiffrage local</span>
                      <span class="font-semibold tabular-nums text-white">{{ money(displayTotal(quote)) }} HT</span>
                    </div>
                    <div class="mt-1 flex items-center justify-between text-[11px] text-ink-300">
                      <span>Écart vs prix catalogue</span>
                      <span class="font-semibold tabular-nums" [class]="displayDelta(quote) <= 0 ? 'text-emerald-300' : 'text-brass-300'">
                        {{ displayDelta(quote) > 0 ? '+' : '' }}{{ money(displayDelta(quote)) }}
                      </span>
                    </div>
                  </div>

                  <div class="rounded-lg bg-ink-50 px-3 py-2 text-[10px] leading-relaxed text-ink-500">
                    <app-icon name="alert" [size]="11" class="mr-1 inline" />
                    Enregistrez le chiffrage pour appliquer les prix de ligne au devis, puis envoyez-le : le client reçoit le PDF par e-mail et le statut passe à « Envoyé ».
                  </div>

                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" class="btn-primary btn-sm" [disabled]="admin.saving()" (click)="savePricing(quote)">
                      <app-icon name="check" [size]="13" /> Enregistrer
                    </button>
                    <button type="button" class="btn-primary btn-sm" [disabled]="admin.saving() || quote.status === 'SENT'" (click)="sendQuote(quote)">
                      <app-icon name="mail" [size]="13" /> Envoyer
                    </button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving()" (click)="downloadPdf(quote)">
                      <app-icon name="download" [size]="13" /> PDF
                    </button>
                    <button type="button" class="btn-outline btn-sm" (click)="exportQuote(quote)">
                      <app-icon name="download" [size]="13" /> CSV
                    </button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving() || quote.status === 'ACCEPTED'" (click)="updateStatus(quote, 'ACCEPTED')">
                      <app-icon name="check" [size]="13" /> Accepté
                    </button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="admin.saving() || quote.status === 'DECLINED'" (click)="updateStatus(quote, 'DECLINED')">
                      <app-icon name="x" [size]="13" /> Décliné
                    </button>
                  </div>
                  <p class="text-center text-[10px] text-ink-400">Statut courant : {{ statusLabel(quote.status) }}</p>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">Processus de chiffrage</p>
                <ol class="mt-3 space-y-2.5">
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span> Ouvrez une demande client et vérifiez les quantités.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span> Simulez les prix cibles et exportez le chiffrage.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span> Envoyez le devis puis enregistrez l’acceptation.</li>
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
  readonly products = signal<ProductDto[]>([]);

  readonly filters: Array<{ id: QuoteFilter; label: string }> = [
    { id: 'ALL', label: 'Tous' },
    { id: 'REQUESTED', label: 'Demandés' },
    { id: 'SENT', label: 'Envoyés' },
    { id: 'CONVERTED', label: 'Convertis' },
    { id: 'CLOSED', label: 'Clôturés' }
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
        const haystack = `${quote.id ?? ''} ${quote.userId ?? ''} ${quote.notes ?? ''} ${this.customerLabel(quote.userId)}`.toLowerCase();
        return haystack.includes(search);
      });
  });

  readonly filteredValue = computed(() =>
    this.filteredQuotes().reduce((sum, quote) => sum + this.displayTotal(quote), 0)
  );

  constructor() {
    if (this.admin.quotes().length === 0) this.admin.loadAll();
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
  }

  customerLabel(userId: string | undefined): string {
    if (!userId) return 'Client non renseigné';
    const user = this.admin.users().find((item) => item.id === userId);
    return user ? `${user.firstName} ${user.lastName}` : userId;
  }

  itemLabel(item: QuoteItemDto): string {
    const product = this.products().find((entry) => entry.id === item.productId);
    if (!product) return `Référence ${item.productId ?? '—'}`;
    return item.variantId ? `${product.name} · variante` : product.name;
  }

  unitPriceFor(item: QuoteItemDto): number {
    const key = item.id ?? item.productId ?? '';
    return this.linePrices()[key] ?? item.unitPrice ?? 0;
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
    return Math.round(this.unitPriceFor(item) * (item.quantity ?? 0) * 100) / 100;
  }

  displayTotal(quote: QuoteDto): number {
    return Math.round((quote.items ?? []).reduce((sum, item) => sum + this.lineTotal(item), 0) * 100) / 100;
  }

  displayDelta(quote: QuoteDto): number {
    const catalog = (quote.items ?? []).reduce(
      (sum, item) => sum + (item.unitPrice ?? 0) * (item.quantity ?? 0),
      0
    );
    return Math.round((this.displayTotal(quote) - catalog) * 100) / 100;
  }

  statusLabel(status: string | undefined): string {
    return quoteStatusLabel(status);
  }

  updateStatus(quote: QuoteDto, status: string): void {
    if (!quote.id) return;
    this.admin.updateQuoteStatus(quote.id, status).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.success(
          'Devis mis à jour',
          `${updated.id ?? quote.id} — ${quoteStatusLabel(updated.status)}`
        );
      },
      error: (error: unknown) => this.toast.error('Mise à jour impossible', apiErrorMessage(error))
    });
  }

  savePricing(quote: QuoteDto): void {
    if (!quote.id) return;
    const request: AdminQuoteUpdateItemsRequest = {
      notes: quote.notes,
      validUntil: quote.validUntil,
      items: (quote.items ?? []).map((item) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity ?? 1,
        unitPrice: this.unitPriceFor(item)
      }))
    };
    this.admin.updateQuoteItems(quote.id, request).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.linePrices.set({});
        this.toast.success('Chiffrage enregistré', 'Les prix de ligne sont désormais appliqués au devis.');
      },
      error: (error: unknown) => this.toast.error('Enregistrement impossible', apiErrorMessage(error))
    });
  }

  sendQuote(quote: QuoteDto): void {
    if (!quote.id) return;
    this.admin.sendQuote(quote.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.success('Devis envoyé', 'Le client a reçu le PDF par e-mail.');
      },
      error: (error: unknown) => this.toast.error('Envoi impossible', apiErrorMessage(error))
    });
  }

  downloadPdf(quote: QuoteDto): void {
    if (!quote.id) return;
    this.admin.downloadQuotePdf(quote.id).subscribe({
      next: (blob) => downloadBlob(blob, `devis-${quote.id}.pdf`),
      error: (error: unknown) => this.toast.error('PDF indisponible', apiErrorMessage(error))
    });
  }

  exportQuote(quote: QuoteDto): void {
    const lines: string[] = [
      `HOLYEYE SAS — CHIFFRAGE ${quote.id ?? ''}`,
      `Client;${this.customerLabel(quote.userId)}`,
      `Créé le;${formatDate(quote.createdAt)}`,
      `Valable jusqu'au;${formatDate(quote.validUntil)}`,
      '',
      'Produit;Variante;Quantité;PU cible HT;Total HT',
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
      `Total chiffrage;${this.displayTotal(quote).toFixed(2).replace('.', ',')} EUR HT`
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `chiffrage-${quote.id ?? 'devis'}.csv`);
    this.toast.info('Chiffrage exporté', 'Le fichier CSV reprend les prix cibles saisis.');
  }

  private loadProducts(): void {
    this.api
      .invoke(search1, { status: 'PUBLISHED', page: 0, size: 200, sort: 'name,asc' })
      .subscribe({
        next: (result) => this.products.set(result.content ?? []),
        error: () => undefined
      });
  }
}

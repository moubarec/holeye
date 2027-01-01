import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDate, quoteStatusLabel } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { QuoteService } from '../../../core/services/quote.service';
import { QuoteDto } from '../../../api/models';
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: "app-quotes",
  standalone: true,
  imports: [TranslatePipe, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow text-brass-300">{{ 'Mes devis' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Devis' | translate }}</h1>
        </div>
        <a routerLink="/account/profile" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10">{{ '← Mon compte' | translate }}</a>
      </div>
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        @for (quote of displayedQuotes(); track quote.id) {
          <a class="card group block rounded-3xl p-4 transition duration-200 hover:-translate-y-1 hover:border-brass-300/70 hover:shadow-lift" [routerLink]="['/account/quotes', quote.id]">
            <div class="flex items-start justify-between gap-3">
              <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brass-100 to-brass-200/70 text-brass-800 ring-1 ring-brass-200/70">
                <app-icon name="file" [size]="20" />
              </span>
              <span class="rounded-full border border-ink-200 bg-ink-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-600">{{ quoteStatusLabel(quote.status ?? undefined) }}</span>
            </div>
            <p class="mt-4 truncate font-mono text-xs font-bold text-ink-900 group-hover:text-brass-700">{{ quote.id }}</p>
            <p class="mt-1 flex items-center gap-1.5 text-xs text-ink-500"><app-icon name="clock" [size]="12" />{{ formatDate(quote.createdAt) }}</p>
            @if (quote.status === 'CONVERTED') {
              <p class="mt-3 text-xs font-medium text-emerald-700">{{ 'Converti en commande' | translate }}</p>
            } @else if (quote.status === 'DECLINED') {
              <p class="mt-3 text-xs font-medium text-red-600">{{ 'Décliné' | translate }}</p>
            }
            <p class="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brass-700">{{ 'Détail' | translate }}<app-icon name="arrow-right" [size]="13" /></p>
          </a>
        } @empty {
          <div class="col-span-full rounded-3xl border border-dashed border-ink-300 bg-white/60 px-6 py-12 text-center text-sm text-ink-500">{{ 'Aucun devis trouvé.' | translate }}</div>
        }
      </div>
    </div>
  `
})
export class QuotesComponent {
  private readonly service = inject(QuoteService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly quoteStatusLabel = quoteStatusLabel;

  // Derived from the service signal: the list is loaded asynchronously.
  quotes = computed<QuoteDto[]>(() => this.service.quotes() ?? []);
  displayedQuotes = computed(() => {
    const filter = this.filter();
    return this.quotes().filter((quote) => {
      if (filter === 'ALL') return true;
      const status = (quote.status ?? '').toUpperCase();
      if (filter === 'OPEN') return ['REQUESTED', 'PENDING', 'SENT', 'DRAFT'].includes(status);
      if (filter === 'CONVERTED') return ['CONVERTED', 'ACCEPTED'].includes(status);
      return ['REJECTED', 'EXPIRED', 'CANCELLED', 'CLOSED'].includes(status);
    });
  });

  filter = signal<'ALL' | 'OPEN' | 'CONVERTED'>('ALL');

  onFilterChange(filter: 'ALL' | 'OPEN' | 'CONVERTED'): void {
    this.filter.set(filter);
  }

  constructor() {
    this.service.load();
  }

  countFor(filter: 'ALL' | 'OPEN' | 'CONVERTED'): number {
    return this.quotes().filter((quote) => this.matches(filter, quote)).length;
  }

  private matches(filter: string, quote: QuoteDto): boolean {
    const status = (quote.status ?? '').toUpperCase();
    if (filter === 'ALL') return true;
    if (filter === 'OPEN') return ['REQUESTED', 'PENDING', 'SENT', 'DRAFT'].includes(status);
    return ['CONVERTED', 'ACCEPTED'].includes(status);
  }
}
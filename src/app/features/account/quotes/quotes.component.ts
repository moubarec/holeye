import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDate } from '../../../core/utils/format';
import { QuoteService } from '../../../core/services/quote.service';
import { QuoteDto } from '../../../api/models';
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: "app-quotes",
  standalone: true,
  imports: [TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <a routerLink="/account/profile" class="text-xs font-semibold text-ink-500 hover:text-ink-900">{{ '← Mon compte' | translate }}</a>
      <div class="mb-4">
        <p class="eyebrow">{{ 'Mes devis' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Devis' | translate }}</h1>
      </div>
      <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        @for (quote of displayedQuotes(); track quote.id) {
          <div class="card hover:bg-ink-50 transition">
            <div class="p-3">
              <a class="font-semibold text-ink-900 hover:underline" [routerLink]="['/account/quotes', quote.id]">{{ quote.id }}</a>
              <p class="text-ink-400 text-sm">{{ formatDate(quote.createdAt) }}</p>
              @if (quote.status === 'CONVERTED') {
                <p class="text-ink-500 small">{{ 'Converti en commande' | translate }}</p>
              } @else if (quote.status === 'DECLINED') {
                <p class="text-ink-500 small">{{ 'Décliné' | translate }}</p>
              } @else {
                <p class="text-ink-500 small">{{ quote.status }}</p>
              }
            </div>
          </div>
        } @empty {
          <p class="mt-4 text-center text-ink-400">{{ 'Aucun devis trouvé.' | translate }}</p>
        }
      </div>
    </div>
  `
})
export class QuotesComponent {
  private readonly service = inject(QuoteService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;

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
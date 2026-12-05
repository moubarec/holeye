import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
import { CartDto, CheckoutRequest, QuoteDto } from '../../api/models';
import { addQuoteToCart } from '../../api/fn/quotes/add-quote-to-cart';
import { convertQuoteToOrder } from '../../api/fn/quotes/convert-quote-to-order';
import { createQuote } from '../../api/fn/quotes/create-quote';
import { getQuote } from '../../api/fn/quotes/get-quote';
import { listQuotes } from '../../api/fn/quotes/list-quotes';
import { apiErrorMessage } from '../utils/api-error';
import { QuoteLineView } from '../models/ui.models';

@Injectable({ providedIn: 'root' })
export class QuoteService {
  private readonly api = inject(Api);

  readonly quotes = signal<QuoteDto[]>([]);
  readonly current = signal<QuoteDto | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly sortedQuotes = computed(() =>
    [...this.quotes()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  );
  readonly pendingCount = computed(
    () => this.quotes().filter((quote) => ['REQUESTED', 'PENDING', 'SENT'].includes(quote.status ?? '')).length
  );

  load(force = false): void {
    if (this.quotes().length > 0 && !force) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .invoke(listQuotes, {})
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (quotes) => this.quotes.set(quotes ?? []),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Vos devis sont indisponibles.'))
      });
  }

  loadOne(id: string): void {
    this.loading.set(true);
    this.api
      .invoke(getQuote, { id })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (quote) => this.current.set(quote),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Devis introuvable.'))
      });
  }

  requestQuote(items: Array<{ productId: string; variantId?: string; quantity: number; proposedPrice?: number }>, notes = ''): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api
      .invoke(createQuote, {
        body: {
          currency: 'EUR',
          notes: notes.trim() || undefined,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            proposedPrice: item.proposedPrice
          })),
          validUntil: new Date(Date.now() + 30 * 86_400_000).toISOString()
        }
      })
      .pipe(
        tap((quote) => this.quotes.update((items) => [quote, ...items])),
        finalize(() => this.saving.set(false))
      );
  }

  addToCart(id: string): Observable<CartDto> {
    this.saving.set(true);
    return this.api
      .invoke(addQuoteToCart, { id })
      .pipe(finalize(() => this.saving.set(false)));
  }

  convertToOrder(id: string, request: CheckoutRequest): Observable<unknown> {
    this.saving.set(true);
    return this.api.invoke(convertQuoteToOrder, { id, body: request }).pipe(
      tap(() => {
        this.quotes.update((quotes) =>
          quotes.map((quote) => (quote.id === id ? { ...quote, status: 'CONVERTED' } : quote))
        );
      }),
      finalize(() => this.saving.set(false))
    );
  }

  linesOf(quote: QuoteDto): QuoteLineView[] {
    return (quote.items ?? []).map((item) => ({
      productId: item.productId ?? '',
      variantId: item.variantId,
      name: item.productId ?? 'Ligne',
      sku: '',
      quantity: item.quantity ?? 0,
      unitPrice: item.unitPrice ?? 0,
      total: (item.unitPrice ?? 0) * (item.quantity ?? 0)
    }));
  }

  totalOf(quote: QuoteDto): number {
    return (quote.items ?? []).reduce((sum, item) => sum + (item.unitPrice ?? 0) * (item.quantity ?? 0), 0);
  }
}

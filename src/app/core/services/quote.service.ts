import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
import { CartDto, CheckoutRequest, QuoteDto } from '../../api/models';
import { quoteControllerAddQuoteToCart as addQuoteToCart } from '../../api/fn/quotes/quote-controller-add-quote-to-cart';
import { quoteControllerConvertQuoteToOrder as convertQuoteToOrder } from '../../api/fn/quotes/quote-controller-convert-quote-to-order';
import { quoteControllerCreateQuote as createQuote } from '../../api/fn/quotes/quote-controller-create-quote';
import { quoteControllerGetQuote as getQuote } from '../../api/fn/quotes/quote-controller-get-quote';
import { quoteControllerListQuotes as listQuotes } from '../../api/fn/quotes/quote-controller-list-quotes';
import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor, majorToMinor } from '../utils/format';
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
        next: (page) => this.quotes.set(page.content ?? []),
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
            variantId: item.variantId ?? undefined,
            quantity: item.quantity,
            proposedPriceMinor: majorToMinor(item.proposedPrice, 'EUR') ?? undefined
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
    return (quote.items ?? []).map((item) => {
      const currency = item.currency ?? quote.currency ?? undefined;
      return {
        productId: item.productId ?? '',
        variantId: item.variantId ?? undefined,
        name: item.productId ?? 'Ligne',
        sku: '',
        quantity: item.quantity ?? 0,
        unitPrice:
          minorToMajor(item.unitPriceMinor ?? item.proposedPriceMinor, currency) ?? 0,
        total: minorToMajor(item.lineTotalMinor, currency) ?? 0
      };
    });
  }

  totalOf(quote: QuoteDto): number {
    const totalMinor =
      quote.subtotalMinor ??
      (quote.items ?? []).reduce((sum, item) => sum + (item.lineTotalMinor ?? 0), 0);
    return minorToMajor(totalMinor, quote.currency ?? undefined) ?? 0;
  }
}

import { tr } from '../i18n/translation.service';
import { randomUuid } from '../utils/uuid';
import { inject, Injectable, signal, computed } from '@angular/core';
import { Observable, finalize, tap } from "rxjs";
import { Api } from '../../api/api';
import { CartDto, CheckoutRequest, OrderDto, QuoteDto } from '../../api/models';
import { quoteControllerListQuotes as listQuotes } from '../../api/fn/quotes/quote-controller-list-quotes';
import { quoteControllerCreateQuote as createQuote } from '../../api/fn/quotes/quote-controller-create-quote';
import { quoteControllerGetQuote as getQuote } from '../../api/fn/quotes/quote-controller-get-quote';
import { quoteControllerAddQuoteToCart as addQuoteToCart } from '../../api/fn/quotes/quote-controller-add-quote-to-cart';
import { quoteControllerConvertQuoteToOrder as convertQuoteToOrder } from '../../api/fn/quotes/quote-controller-convert-quote-to-order';
import { quoteControllerAcceptQuote as acceptQuote } from '../../api/fn/quotes/quote-controller-accept-quote';
import { quoteControllerDeclineQuote as declineQuote } from '../../api/fn/quotes/quote-controller-decline-quote';
import { minorToMajor, majorToMinor } from '../utils/format';

@Injectable({ providedIn: "root" })
export class QuoteService {
  private readonly api = inject(Api);

  readonly quotes = signal<QuoteDto[]>([]);
  readonly current = signal<QuoteDto | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly totalElements = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly pendingCount = computed(
    () => this.quotes().filter((quote) => ['REQUESTED', 'PENDING', 'SENT'].includes(quote.status ?? '')).length
  );
  readonly sortedQuotes = computed(
    () => [...this.quotes()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  );
  private loaded = false;

  load(page = this.page()): void {
    this.page.set(Math.max(0, page));
    this.loading.set(true);
    this.api
      .invoke(listQuotes, { page: this.page(), size: 20 })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result: any) => {
          this.loaded = true;
          this.quotes.set(result.content ?? result);
          this.totalPages.set(result.totalPages ?? 1);
          this.totalElements.set(result.totalElements ?? 0);
        },
        error: (err: unknown) => console.error("Failed to load quotes:", err),
      });
  }

  /** Background refresh of the current quote page without loading flicker. */
  refreshQuietly(): void {
    if (!this.loaded || this.loading() || this.saving()) return;
    this.api
      .invoke(listQuotes, { page: this.page(), size: 20 })
      .subscribe({
        next: (result: any) => {
          this.quotes.set(result.content ?? result);
          this.totalPages.set(result.totalPages ?? 1);
          this.totalElements.set(result.totalElements ?? 0);
        },
        error: () => undefined
      });
  }

  loadOne(id: string): void {
    this.api.invoke(getQuote, { id }).subscribe({
      next: (quote: QuoteDto) => this.current.set(quote),
      error: (err: unknown) => console.error("Failed to load quote:", err),
    });
  }

  requestQuote(items: Array<{ productId: string; variantId?: string; quantity: number; proposedPrice?: number }>, notes = '', currency = 'EUR'): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api
      .invoke(createQuote, {
        body: {
          currency,
          notes: notes.trim() || undefined,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? undefined,
            quantity: item.quantity,
            proposedPrice: item.proposedPrice,
          })),
        },
      })
      .pipe(finalize(() => this.saving.set(false)));
  }

  addToCart(id: string): Observable<CartDto> {
    this.saving.set(true);
    return this.api.invoke(addQuoteToCart, { id }).pipe(finalize(() => this.saving.set(false)));
  }

  convertToOrder(id: string, body: CheckoutRequest): Observable<OrderDto> {
    this.saving.set(true);
    return this.api.invoke(convertQuoteToOrder, { id, 'Idempotency-Key': randomUuid(), body }).pipe(
      finalize(() => this.saving.set(false))
    );
  }

  /** Customer decision on a SENT quote. */
  respond(id: string, decision: 'accept' | 'decline'): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api.invoke(decision === 'accept' ? acceptQuote : declineQuote, { id }).pipe(
      tap((quote) => this.current.set(quote)),
      finalize(() => this.saving.set(false))
    );
  }

  totalOf(quote: QuoteDto): number {
    const totalMinor =
      quote.subtotalMinor ??
      (quote.items ?? []).reduce((sum, item) => sum + (item.lineTotalMinor ?? 0), 0);
    return minorToMajor(totalMinor, quote.currency ?? undefined) ?? 0;
  }
}
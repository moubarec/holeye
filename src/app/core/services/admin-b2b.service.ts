import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, map, tap } from 'rxjs';
import { Api } from '../../api/api';
import {
  AdminQuoteCreateRequest,
  AdminQuoteUpdateItemsRequest,
  B2BCompanyProfileDto,
  CustomerGroupPriceDto,
  CreateCustomerGroupPriceRequest,
  CreateNegotiatedPriceRequest,
  NegotiatedPriceDto,
  OrderDto,
  PagedModelOrderDto,
  PagedModelQuoteDto,
  PagedModelUserDto,
  QuoteDto,
  UserDto,
  KybStatusUpdateRequest,
  UpdateCustomerGroupRequest
} from '../../api/models';
import { createCustomerGroupPrice } from '../../api/fn/admin-pricing/create-customer-group-price';
import { createNegotiatedPrice } from '../../api/fn/admin-pricing/create-negotiated-price';
import { deleteCustomerGroupPrice } from '../../api/fn/admin-pricing/delete-customer-group-price';
import { deleteNegotiatedPrice } from '../../api/fn/admin-pricing/delete-negotiated-price';
import { listCustomerGroupPrices } from '../../api/fn/admin-pricing/list-customer-group-prices';
import { listNegotiatedPrices } from '../../api/fn/admin-pricing/list-negotiated-prices';
import { updateCustomerGroupPrice } from '../../api/fn/admin-pricing/update-customer-group-price';
import { updateNegotiatedPrice } from '../../api/fn/admin-pricing/update-negotiated-price';
import { listAllQuotes } from '../../api/fn/admin-quotes/list-all-quotes';
import { createForCustomer } from '../../api/fn/admin-quotes/create-for-customer';
import { pdf as quotePdf } from '../../api/fn/admin-quotes/pdf';
import { send as sendQuote } from '../../api/fn/admin-quotes/send';
import { updateItems } from '../../api/fn/admin-quotes/update-items';
import { updateQuoteStatus } from '../../api/fn/admin-quotes/update-quote-status';
import { listUsers } from '../../api/fn/admin-users/list-users';
import { getCustomerCompany } from '../../api/fn/admin-users/get-customer-company';
import { updateCustomerGroup } from '../../api/fn/admin-users/update-customer-group';
import { toggleEnabled } from '../../api/fn/admin-users/toggle-enabled';
import { setCustomerKybStatus } from '../../api/fn/admin-users/set-customer-kyb-status';
import { search } from '../../api/fn/admin-orders/search';
import { apiErrorMessage } from '../utils/api-error';

export type KybStatus = KybStatusUpdateRequest['kybStatus'];
export type CustomerGroup = UpdateCustomerGroupRequest['customerGroup'];

@Injectable({ providedIn: 'root' })
export class AdminB2bService {
  private readonly api = inject(Api);

  readonly negotiatedPrices = signal<NegotiatedPriceDto[]>([]);
  readonly groupPrices = signal<CustomerGroupPriceDto[]>([]);
  readonly users = signal<UserDto[]>([]);
  readonly quotes = signal<QuoteDto[]>([]);
  readonly orders = signal<OrderDto[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly businessUsers = computed(() =>
    this.users().filter((user) => user.role === 'ROLE_BUSINESS')
  );
  readonly groupPriceCount = computed(() => this.groupPrices().length);
  readonly negotiatedPriceCount = computed(() => this.negotiatedPrices().length);
  readonly gmv = computed(() =>
    this.orders().reduce((sum, order) => sum + (order.total ?? 0), 0)
  );
  readonly pendingQuotes = computed(
    () => this.quotes().filter((quote) => ['REQUESTED', 'PENDING', 'SENT'].includes(quote.status ?? '')).length
  );

  loadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.invoke(listNegotiatedPrices, {}).subscribe({
      next: (prices) => this.negotiatedPrices.set(prices ?? []),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Tarifs négociés indisponibles.'))
    });
    this.api.invoke(listCustomerGroupPrices, {}).subscribe({
      next: (prices) => this.groupPrices.set(prices ?? []),
      error: () => undefined
    });
    this.api
      .invoke(listUsers, { pageable: { page: 0, size: 100, sort: ['name,asc'] } })
      .subscribe({
        next: (result: PagedModelUserDto) => this.users.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(listAllQuotes, { pageable: { page: 0, size: 100, sort: ['createdAt,desc'] } })
      .subscribe({
        next: (result: PagedModelQuoteDto) => this.quotes.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(search, {
        pageable: { page: 0, size: 100, sort: ['createdAt,desc'] },
        body: {}
      })
      .subscribe({
        next: (result: PagedModelOrderDto) => this.orders.set(result.content ?? []),
        error: () => undefined
      });
    setTimeout(() => this.loading.set(false), 300);
  }

  createNegotiated(request: CreateNegotiatedPriceRequest): Observable<NegotiatedPriceDto> {
    this.saving.set(true);
    return this.api.invoke(createNegotiatedPrice, { body: request }).pipe(
      tap((price) => this.negotiatedPrices.update((items) => [price, ...items])),
      finalize(() => this.saving.set(false))
    );
  }

  createGroupPrice(request: CreateCustomerGroupPriceRequest): Observable<CustomerGroupPriceDto> {
    this.saving.set(true);
    return this.api.invoke(createCustomerGroupPrice, { body: request }).pipe(
      tap((price) => this.groupPrices.update((items) => [price, ...items])),
      finalize(() => this.saving.set(false))
    );
  }

  updateNegotiated(id: string, request: CreateNegotiatedPriceRequest): Observable<NegotiatedPriceDto> {
    this.saving.set(true);
    return this.api.invoke(updateNegotiatedPrice, { id, body: request }).pipe(
      tap((price) =>
        this.negotiatedPrices.update((items) => items.map((item) => (item.id === id ? price : item)))
      ),
      finalize(() => this.saving.set(false))
    );
  }

  updateGroupPrice(id: string, request: CreateCustomerGroupPriceRequest): Observable<CustomerGroupPriceDto> {
    this.saving.set(true);
    return this.api.invoke(updateCustomerGroupPrice, { id, body: request }).pipe(
      tap((price) =>
        this.groupPrices.update((items) => items.map((item) => (item.id === id ? price : item)))
      ),
      finalize(() => this.saving.set(false))
    );
  }

  deleteNegotiated(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteNegotiatedPrice, { id }).pipe(
      tap(() => this.negotiatedPrices.update((items) => items.filter((item) => item.id !== id))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteGroupPrice(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteCustomerGroupPrice, { id }).pipe(
      tap(() => this.groupPrices.update((items) => items.filter((item) => item.id !== id))),
      finalize(() => this.saving.set(false))
    );
  }

  updateKyb(
    userId: string,
    status: KybStatus,
    options: { reason?: string; notes?: string } = {}
  ): Observable<B2BCompanyProfileDto> {
    this.saving.set(true);
    // La réponse PATCH renvoie le profil société complet, y compris le statut
    // KYB réellement enregistré : on l'utilise pour rafraîchir l'écran plutôt
    // que de supposer que le statut demandé a été accepté.
    return this.api
      .invoke(setCustomerKybStatus, {
        userId,
        body: { kybStatus: status, reason: options.reason, notes: options.notes }
      })
      .pipe(finalize(() => this.saving.set(false)));
  }

  toggleUserEnabled(userId: string): Observable<UserDto> {
    this.saving.set(true);
    return this.api.invoke(toggleEnabled, { userId }).pipe(
      tap((user) => this.users.update((items) => items.map((item) => (item.id === userId ? user : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  loadCompanyProfile(userId: string): Observable<B2BCompanyProfileDto> {
    return this.api.invoke(getCustomerCompany, { userId });
  }

  updateCustomerGroup(userId: string, customerGroup: CustomerGroup): Observable<UserDto> {
    this.saving.set(true);
    return this.api.invoke(updateCustomerGroup, { userId, body: { customerGroup } }).pipe(
      tap((user) => {
        this.users.update((items) => items.map((item) => (item.id === userId ? user : item)));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  updateQuoteStatus(id: string, status: string): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api.invoke(updateQuoteStatus, { id, status }).pipe(
      tap((quote) => this.quotes.update((items) => items.map((item) => (item.id === id ? quote : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  updateQuoteItems(
    id: string,
    request: AdminQuoteUpdateItemsRequest
  ): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api.invoke(updateItems, { id, body: request }).pipe(
      tap((quote) => this.quotes.update((items) => items.map((item) => (item.id === id ? quote : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  sendQuote(id: string): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api.invoke(sendQuote, { id }).pipe(
      tap((quote) => this.quotes.update((items) => items.map((item) => (item.id === id ? quote : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  createQuote(request: AdminQuoteCreateRequest): Observable<QuoteDto> {
    this.saving.set(true);
    return this.api.invoke(createForCustomer, { body: request }).pipe(
      tap((quote) => this.quotes.update((items) => [quote, ...items])),
      finalize(() => this.saving.set(false))
    );
  }

  downloadQuotePdf(id: string): Observable<Blob> {
    return this.api
      .invoke(quotePdf, { id })
      .pipe(map((body) => body as unknown as Blob));
  }
}

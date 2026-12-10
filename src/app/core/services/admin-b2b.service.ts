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
import { pricingAdminControllerCreateCustomerGroupPrice as createCustomerGroupPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-create-customer-group-price';
import { pricingAdminControllerCreateNegotiatedPrice as createNegotiatedPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-create-negotiated-price';
import { pricingAdminControllerDeleteCustomerGroupPrice as deleteCustomerGroupPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-delete-customer-group-price';
import { pricingAdminControllerDeleteNegotiatedPrice as deleteNegotiatedPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-delete-negotiated-price';
import { pricingAdminControllerListCustomerGroupPricesPage as listCustomerGroupPrices } from '../../api/fn/admin-pricing/pricing-admin-controller-list-customer-group-prices-page';
import { pricingAdminControllerListNegotiatedPricesPage as listNegotiatedPrices } from '../../api/fn/admin-pricing/pricing-admin-controller-list-negotiated-prices-page';
import { pricingAdminControllerUpdateCustomerGroupPrice as updateCustomerGroupPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-update-customer-group-price';
import { pricingAdminControllerUpdateNegotiatedPrice as updateNegotiatedPrice } from '../../api/fn/admin-pricing/pricing-admin-controller-update-negotiated-price';
import { quoteAdminControllerListAllQuotes as listAllQuotes } from '../../api/fn/admin-quotes/quote-admin-controller-list-all-quotes';
import { quoteAdminControllerCreateForCustomer as createForCustomer } from '../../api/fn/admin-quotes/quote-admin-controller-create-for-customer';
import { quoteAdminControllerPdf as quotePdf } from '../../api/fn/admin-quotes/quote-admin-controller-pdf';
import { quoteAdminControllerSend as sendQuote } from '../../api/fn/admin-quotes/quote-admin-controller-send';
import { quoteAdminControllerUpdateItems as updateItems } from '../../api/fn/admin-quotes/quote-admin-controller-update-items';
import { quoteAdminControllerUpdateQuoteStatus as updateQuoteStatus } from '../../api/fn/admin-quotes/quote-admin-controller-update-quote-status';
import { adminUserControllerListUsers as listUsers } from '../../api/fn/admin-users/admin-user-controller-list-users';
import { adminUserControllerGetCustomerCompany as getCustomerCompany } from '../../api/fn/admin-users/admin-user-controller-get-customer-company';
import { adminCustomerGroupControllerUpdateCustomerGroup as updateCustomerGroup } from '../../api/fn/admin-users/admin-customer-group-controller-update-customer-group';
import { userEnabledAdminControllerToggleEnabled as toggleEnabled } from '../../api/fn/admin-users/user-enabled-admin-controller-toggle-enabled';
import { adminUserControllerSetCustomerKybStatus as setCustomerKybStatus } from '../../api/fn/admin-users/admin-user-controller-set-customer-kyb-status';
import { orderAdminControllerSearch as search } from '../../api/fn/admin-orders/order-admin-controller-search';
import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor } from '../utils/format';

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
    this.orders().reduce(
      (sum, order) => sum + (minorToMajor(order.totalMinor, order.currency ?? undefined) ?? 0),
      0
    )
  );
  readonly pendingQuotes = computed(
    () => this.quotes().filter((quote) => ['REQUESTED', 'PENDING', 'SENT'].includes(quote.status ?? '')).length
  );

  loadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.invoke(listNegotiatedPrices, { page: 0, size: 100 }).subscribe({
      next: (result) => this.negotiatedPrices.set(result.content ?? []),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Tarifs négociés indisponibles.'))
    });
    this.api.invoke(listCustomerGroupPrices, { page: 0, size: 100 }).subscribe({
      next: (result) => this.groupPrices.set(result.content ?? []),
      error: () => undefined
    });
    this.api
      .invoke(listUsers, { page: 0, size: 100, sort: ['name,asc'] })
      .subscribe({
        next: (result: PagedModelUserDto) => this.users.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(listAllQuotes, { page: 0, size: 100, sort: ['createdAt,desc'] })
      .subscribe({
        next: (result: PagedModelQuoteDto) => this.quotes.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(search, {
        page: 0,
        size: 100,
        sort: ['createdAt,desc'],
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

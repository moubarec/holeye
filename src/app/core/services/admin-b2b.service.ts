import { tr } from '../i18n/translation.service';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, map, of, switchMap, tap } from "rxjs";
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  AdminQuoteCreateRequest,
  AdminQuoteUpdateItemsRequest,
  B2BCompanyProfileDto,
  BoxtalConfigDto,
  BoxtalRelaySyncRequest,
  BoxtalShipmentDto,
  BoxtalShipmentRefreshResultDto,
  CreatePromotionRequest,
  CurrencyRateDto,
  CustomerGroupPriceDto,
  CreateCustomerGroupPriceRequest,
  CreateNegotiatedPriceRequest,
  MultiPriceDto,
  OrderFilterRequest,
  PromotionDto,
  NegotiatedPriceDto,
  OrderDto,
  OrderMessageDto,
  PagedModelOrderDto,
  PagedModelQuoteDto,
  PagedModelUserDto,
  QuoteDto,
  RefundRequest,
  ShipOrderRequest,
  ShippingProviderOptionDto,
  ShippingConfigDto,
  ShippingConfigDtoRequest,
  PickupRelayDto,
  PickupRelayRequest,
  ReturnRequestDto,
  ExchangeRequestDto,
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
import { pricingAdminControllerListPromotionsPage as listPromotionsPage } from '../../api/fn/admin-pricing/pricing-admin-controller-list-promotions-page';
import { pricingAdminControllerCreatePromotion as createPromotionRequest } from '../../api/fn/admin-pricing/pricing-admin-controller-create-promotion';
import { pricingAdminControllerListCurrencyRates as listCurrencyRates } from '../../api/fn/admin-pricing/pricing-admin-controller-list-currency-rates';
import { pricingAdminControllerListMultiPricesPage as listMultiPricesPage } from '../../api/fn/admin-pricing/pricing-admin-controller-list-multi-prices-page';
import { adminExportControllerExportOrders$Csv as exportOrdersCsv } from '../../api/fn/admin-exports/admin-export-controller-export-orders-csv';
import { adminExportControllerExportOrders$Json as exportOrdersJson } from '../../api/fn/admin-exports/admin-export-controller-export-orders-json';
import { adminExportControllerExportOrders$VndOpenxmlformatsOfficedocumentSpreadsheetmlSheet as exportOrdersXlsx } from '../../api/fn/admin-exports/admin-export-controller-export-orders-vnd-openxmlformats-officedocument-spreadsheetml-sheet';
import { quoteAdminControllerListAllQuotes as listAllQuotes } from '../../api/fn/admin-quotes/quote-admin-controller-list-all-quotes';
import { quoteAdminControllerCreateForCustomer as createForCustomer } from '../../api/fn/admin-quotes/quote-admin-controller-create-for-customer';
import { quoteAdminControllerPdf as quotePdf } from '../../api/fn/admin-quotes/quote-admin-controller-pdf';
import { quoteAdminControllerSend as sendQuote } from '../../api/fn/admin-quotes/quote-admin-controller-send';
import { quoteAdminControllerUpdateItems as updateItems } from '../../api/fn/admin-quotes/quote-admin-controller-update-items';
import { quoteAdminControllerUpdateQuoteStatus as updateQuoteStatus } from '../../api/fn/admin-quotes/quote-admin-controller-update-quote-status';
import { userControllerGetUserById as getUserById } from '../../api/fn/users/user-controller-get-user-by-id';
import { adminUserControllerListUsers as listUsers } from '../../api/fn/admin-users/admin-user-controller-list-users';
import { b2BCompanyProfileControllerRevalidateVat as revalidateVat } from '../../api/fn/b-2-b-company-profile/b-2-b-company-profile-controller-revalidate-vat';
import { adminUserControllerGetCustomerCompany as getCustomerCompany } from '../../api/fn/admin-users/admin-user-controller-get-customer-company';
import { adminCustomerGroupControllerUpdateCustomerGroup as updateCustomerGroup } from '../../api/fn/admin-users/admin-customer-group-controller-update-customer-group';
import { userEnabledAdminControllerToggleEnabled as toggleEnabled } from '../../api/fn/admin-users/user-enabled-admin-controller-toggle-enabled';
import { adminAccountErasureControllerEraseCustomer as eraseCustomer } from '../../api/fn/admin-users/admin-account-erasure-controller-erase-customer';
import { AdminAccountErasureRequest, AdminMfaDisableRequest, CreateStaffRequest } from '../../api/models';
import { staffAccountAdminControllerCreateStaff as createStaffRequest } from '../../api/fn/admin-users/staff-account-admin-controller-create-staff';
import { staffAccountAdminControllerDisableMfa as disableMfaRequest } from '../../api/fn/admin-users/staff-account-admin-controller-disable-mfa';
import { adminUserControllerSetCustomerKybStatus as setCustomerKybStatus } from '../../api/fn/admin-users/admin-user-controller-set-customer-kyb-status';
import { orderAdminControllerSearch as search } from '../../api/fn/admin-orders/order-admin-controller-search';
import { orderAdminControllerSetAutoShipEnabled as setAutoShipEnabled } from '../../api/fn/admin-orders/order-admin-controller-set-auto-ship-enabled';
import { orderAdminControllerValidate as validateOrder } from '../../api/fn/admin-orders/order-admin-controller-validate';
import { orderPaymentControllerPay as payOrderAdmin } from '../../api/fn/orders/order-payment-controller-pay';
import { orderAdminControllerPack as packOrder } from '../../api/fn/admin-orders/order-admin-controller-pack';
import { orderAdminControllerShip as shipOrder } from '../../api/fn/admin-orders/order-admin-controller-ship';
import { orderAdminControllerDeliver as deliverOrder } from '../../api/fn/admin-orders/order-admin-controller-deliver';
import { orderAdminControllerClose as closeOrder } from '../../api/fn/admin-orders/order-admin-controller-close';
import { orderAdminControllerHold as holdOrder } from '../../api/fn/admin-orders/order-admin-controller-hold';
import { orderAdminControllerRelease as releaseOrder } from '../../api/fn/admin-orders/order-admin-controller-release';
import { orderAdminControllerPick as pickOrder } from '../../api/fn/admin-orders/order-admin-controller-pick';
import { adminOrderStatusControllerGetAllowedTransitions as getAllowedTransitions } from '../../api/fn/admin-order-status/admin-order-status-controller-get-allowed-transitions';
import { adminOrderStatusControllerTransitionStatus as transitionOrderStatus } from '../../api/fn/admin-order-status/admin-order-status-controller-transition-status';
import { orderAdminControllerListMessages as listAdminOrderMessages } from '../../api/fn/admin-orders/order-admin-controller-list-messages';
import { orderAdminControllerPostMessage as postAdminOrderMessage } from '../../api/fn/admin-orders/order-admin-controller-post-message';
import { orderAdminControllerGetReturns as getAdminReturns } from '../../api/fn/admin-orders/order-admin-controller-get-returns';
import { orderAdminControllerGetExchanges as getAdminExchanges } from '../../api/fn/admin-orders/order-admin-controller-get-exchanges';
import { orderAdminControllerApproveReturn as approveReturn } from '../../api/fn/admin-orders/order-admin-controller-approve-return';
import { orderAdminControllerRejectReturn as rejectReturn } from '../../api/fn/admin-orders/order-admin-controller-reject-return';
import { orderAdminControllerApproveExchange as approveExchange } from '../../api/fn/admin-orders/order-admin-controller-approve-exchange';
import { orderAdminControllerRejectExchange as rejectExchange } from '../../api/fn/admin-orders/order-admin-controller-reject-exchange';
import { orderAdminControllerReceiveReturn as receiveReturn } from '../../api/fn/admin-orders/order-admin-controller-receive-return';
import { orderAdminControllerRefundReturn as refundReturn } from '../../api/fn/admin-orders/order-admin-controller-refund-return';
import { orderAdminControllerProcessExchange as processExchange } from '../../api/fn/admin-orders/order-admin-controller-process-exchange';
import { orderAdminControllerShipExchange as shipExchange } from '../../api/fn/admin-orders/order-admin-controller-ship-exchange';
import { orderAdminControllerCompleteExchange as completeExchange } from '../../api/fn/admin-orders/order-admin-controller-complete-exchange';
import { orderAdminControllerCancelExchange as cancelExchange } from '../../api/fn/admin-orders/order-admin-controller-cancel-exchange';
import { emailResendControllerResendOrderConfirmation as resendOrderConfirmation } from '../../api/fn/admin-orders/email-resend-controller-resend-order-confirmation';
import { emailResendControllerResendInvoice as resendInvoice } from '../../api/fn/admin-orders/email-resend-controller-resend-invoice';
import { emailResendControllerGetAllowedEmailTypes as getAllowedEmailTypes } from '../../api/fn/admin-orders/email-resend-controller-get-allowed-email-types';
import { emailResendControllerResendEmail as resendEmail } from '../../api/fn/admin-orders/email-resend-controller-resend-email';
import { orderAdminControllerRefund as refundOrder } from '../../api/fn/admin-orders/order-admin-controller-refund';
import { orderAdminControllerManualReview as manualReviewOrder } from '../../api/fn/admin-orders/order-admin-controller-manual-review';
import { shipmentAdminControllerListOrderShipments as listOrderShipments } from '../../api/fn/admin-shipments/shipment-admin-controller-list-order-shipments';
import { shipmentAdminControllerGetTracking as getOrderTracking } from '../../api/fn/admin-shipments/shipment-admin-controller-get-tracking';
import { shipmentAdminControllerSyncTracking as syncShipmentTracking } from '../../api/fn/admin-shipments/shipment-admin-controller-sync-tracking';
import { orderAdminControllerPartialShip as partialShipOrder } from '../../api/fn/admin-orders/order-admin-controller-partial-ship';
import { orderAdminControllerPartialRefund as partialRefundOrder } from '../../api/fn/admin-orders/order-admin-controller-partial-refund';
import { orderAdminControllerFraudReview as fraudReviewOrder } from '../../api/fn/admin-orders/order-admin-controller-fraud-review';
import { shipmentAdminControllerGetShipment as getShipment } from '../../api/fn/admin-shipments/shipment-admin-controller-get-shipment';
import { shipmentAdminControllerUpdateShipment as updateShipment } from '../../api/fn/admin-shipments/shipment-admin-controller-update-shipment';
import { shipmentAdminControllerVoidShipment as voidShipment } from '../../api/fn/admin-shipments/shipment-admin-controller-void-shipment';
import { shipmentAdminControllerAddTrackingEvent as addTrackingEvent } from '../../api/fn/admin-shipments/shipment-admin-controller-add-tracking-event';
import { shipmentAdminControllerQuoteRates as quoteShippingRates } from '../../api/fn/admin-shipments/shipment-admin-controller-quote-rates';
import { shipmentAdminControllerListShippingProviders as listShippingProvidersFn } from '../../api/fn/admin-shipments/shipment-admin-controller-list-shipping-providers';
import { shippingConfigControllerList as listShippingConfig } from '../../api/fn/shipping-config/shipping-config-controller-list';
import { shippingConfigControllerUpsert as upsertShippingConfig } from '../../api/fn/shipping-config/shipping-config-controller-upsert';
import { boxtalAdminControllerGetConfig as getBoxtalConfig } from '../../api/fn/admin-boxtal/boxtal-admin-controller-get-config';
import { boxtalAdminControllerTestConnection as testBoxtalConnection } from '../../api/fn/admin-boxtal/boxtal-admin-controller-test-connection';
import { boxtalAdminControllerSyncRelays as syncBoxtalRelays } from '../../api/fn/admin-boxtal/boxtal-admin-controller-sync-relays';
import { boxtalAdminControllerListShipments as listBoxtalShipmentsFn } from '../../api/fn/admin-boxtal/boxtal-admin-controller-list-shipments';
import { boxtalAdminControllerRefreshShipments as refreshBoxtalShipmentsFn } from '../../api/fn/admin-boxtal/boxtal-admin-controller-refresh-shipments';
import { shippingControllerGetRelays as listRelays } from '../../api/fn/shipping/shipping-controller-get-relays';
import { pickupRelayAdminControllerListAll as listAdminPickupRelays } from '../../api/fn/pickup-relays-admin/pickup-relay-admin-controller-list-all';
import { pickupRelayAdminControllerCreate as createPickupRelayRequest } from '../../api/fn/pickup-relays-admin/pickup-relay-admin-controller-create';
import { pickupRelayAdminControllerUpdate as updatePickupRelayRequest } from '../../api/fn/pickup-relays-admin/pickup-relay-admin-controller-update';
import { pickupRelayAdminControllerSetActive as setPickupRelayActiveRequest } from '../../api/fn/pickup-relays-admin/pickup-relay-admin-controller-set-active';
import { userRoleAdminControllerListUsers as listUsersForRoles } from '../../api/fn/admin-users/user-role-admin-controller-list-users';
import { userRoleAdminControllerUpdateRole as updateUserRole } from '../../api/fn/admin-users/user-role-admin-controller-update-role';
import { adminSiteSettingsControllerGet as getAdminSiteSettings } from '../../api/fn/site-settings/admin-site-settings-controller-get';
import { adminSiteSettingsControllerUpdate as updateAdminSiteSettings } from '../../api/fn/site-settings/admin-site-settings-controller-update';
import { emailResendControllerResendShipmentNotification as resendShipmentNotification } from '../../api/fn/admin-orders/email-resend-controller-resend-shipment-notification';
import { emailResendControllerResendRefundNotification as resendRefundNotification } from '../../api/fn/admin-orders/email-resend-controller-resend-refund-notification';
import { orderControllerGetRefunds as getOrderRefunds } from '../../api/fn/orders/order-controller-get-refunds';

import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor } from '../utils/format';

export type KybStatus = KybStatusUpdateRequest["kybStatus"];
export type CustomerGroup = UpdateCustomerGroupRequest["customerGroup"];

@Injectable({ providedIn: "root" })
export class AdminB2bService {
  private readonly api = inject(Api);

  readonly negotiatedPrices = signal<NegotiatedPriceDto[]>([]);
  readonly groupPrices = signal<CustomerGroupPriceDto[]>([]);
  readonly promotions = signal<PromotionDto[]>([]);
  readonly promotionPage = signal(0);
  readonly promotionTotalPages = signal(1);
  readonly promotionTotalElements = signal(0);
  readonly currencyRates = signal<CurrencyRateDto[]>([]);
  readonly multiPrices = signal<MultiPriceDto[]>([]);
  readonly adminPickupRelays = signal<PickupRelayDto[]>([]);
  readonly multiPricePage = signal(0);
  readonly multiPriceTotalPages = signal(1);
  readonly multiPriceTotalElements = signal(0);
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
      error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Tarifs négociés indisponibles.")))
    });
    this.api.invoke(listCustomerGroupPrices, { page: 0, size: 100 }).subscribe({
      next: (result) => this.groupPrices.set(result.content ?? []),
      error: () => undefined
    });
    this.api
      .invoke(listUsers, { page: 0, size: 100, sort: ["name,asc"] })
      .subscribe({
        next: (result: PagedModelUserDto) => this.users.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(listAllQuotes, { page: 0, size: 100, sort: ["createdAt,desc"] })
      .subscribe({
        next: (result: PagedModelQuoteDto) => this.quotes.set(result.content ?? []),
        error: () => undefined
      });
    this.api
      .invoke(search, {
        page: 0,
        size: 100,
        sort: ["createdAt,desc"],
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

  /** GDPR erasure of a customer on request (super admin only on the backend). */
  eraseCustomer(userId: string, body: AdminAccountErasureRequest): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(eraseCustomer, { userId, body }).pipe(
      tap(() => this.users.update((items) => items.filter((item) => item.id !== userId))),
      finalize(() => this.saving.set(false))
    );
  }

  /** Creates a staff member (super admin only). The member gets an e-mail to choose a password. */
  createStaff(body: CreateStaffRequest): Observable<UserDto> {
    this.saving.set(true);
    return this.api.invoke(createStaffRequest, { body }).pipe(
      tap((user) => this.users.update((items) => [user, ...items])),
      finalize(() => this.saving.set(false))
    );
  }

  /** Disables the MFA of a user who lost the device (super admin only). */
  disableUserMfa(userId: string, body: AdminMfaDisableRequest): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(disableMfaRequest, { userId, body }).pipe(
      tap(() => this.users.update((items) => items.map((item) => (item.id === userId ? { ...item, isMfaEnabled: false } : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  /** Full user record for the admin detail drawer (never uses ambiguous PUT /users). */
  loadUser(userId: string): Observable<UserDto> {
    return this.api.invoke(getUserById, { id: userId });
  }

  revalidateVat(userId: string): Observable<B2BCompanyProfileDto> {
    return this.api.invoke(revalidateVat, { userId });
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

  loadOrderAllowedTransitions(orderId: string) {
    return this.api.invoke(getAllowedTransitions, { orderId });
  }

  /** Admin-only contract path: records a manual payment and moves the order to PAID. */
  markOrderPaid(
    orderId: string,
    method: 'WIRE_TRANSFER' | 'INVOICE' | 'NET_30' | 'NET_60' | 'OTHER'
  ): Observable<OrderDto> {
    this.saving.set(true);
    return this.api
      .invoke(payOrderAdmin, {
        id: orderId,
        'Idempotency-Key': randomUuid(),
        body: { method }
      })
      .pipe(
        tap((order) => {
          this.orders.update((items) => items.map((item) => (item.id === order.id ? order : item)));
        }),
        finalize(() => this.saving.set(false))
      );
  }

  listShippingProviders(): Observable<ShippingProviderOptionDto[]> {
    return this.api.invoke(listShippingProvidersFn, {});
  }

  runOrderAction(orderId: string, action: "validate" | "pick" | "pack" | "ship" | "deliver" | "close" | "hold" | "release", payload?: { reason?: string; carrier?: string; trackingNumber?: string; trackingUrl?: string; provider?: string }) {
    this.saving.set(true);
    let req$: Observable<any>;
    switch (action) {
      case 'validate': req$ = this.api.invoke(validateOrder, { id: orderId }); break;
      case 'pick': req$ = this.api.invoke(pickOrder, { id: orderId }); break;
      case 'pack': req$ = this.api.invoke(packOrder, { id: orderId }); break;
      case 'ship': req$ = this.api.invoke(shipOrder, { id: orderId, body: { carrier: payload?.carrier, trackingNumber: payload?.trackingNumber, trackingUrl: payload?.trackingUrl, provider: payload?.provider } }); break;
      case 'deliver': req$ = this.api.invoke(deliverOrder, { id: orderId }); break;
      case 'close': req$ = this.api.invoke(closeOrder, { id: orderId }); break;
      case 'hold': req$ = this.api.invoke(holdOrder, { id: orderId, body: { reason: payload?.reason || tr("Mise en attente back-office") } }); break;
      case 'release': req$ = this.api.invoke(releaseOrder, { id: orderId }); break;
    }
    return req$.pipe(
      tap((order: any) => {
        if (order && order.id) this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  cancelOrder(orderId: string, reason?: string): Observable<void> {
    this.saving.set(true);
    return this.api
      .invoke(transitionOrderStatus, {
        orderId,
        body: { targetStatus: 'CANCELLED', reason: reason?.trim() || undefined }
      })
      .pipe(
        map(() => undefined),
        finalize(() => this.saving.set(false))
      );
  }

  /**
   * Resolves a fraud review without leaking raw endpoint paths into components.
   * Approve lifts the review (and validates the order when payment already succeeded),
   * reject puts it back on hold, cancel terminates it — all through the documented
   * admin status contract so superadmins get the same behaviour as any admin.
   */
  resolveFraudReview(
    orderId: string,
    decision: "approve" | "reject" | "cancel",
    reason?: string
  ): Observable<OrderDto | void> {
    this.saving.set(true);
    let req$!: Observable<OrderDto | void>;

    switch (decision) {
      case 'approve':
        req$ = this.api.invoke(releaseOrder, { id: orderId }).pipe(
          switchMap((released) => {
            if ((released?.status ?? '').toUpperCase() === 'PAID') {
              return this.api.invoke(validateOrder, { id: orderId }).pipe(map(() => released));
            }
            return of(released);
          })
        );
        break;
      case 'reject':
        req$ = this.api.invoke(transitionOrderStatus, {
          orderId,
          body: { targetStatus: 'ON_HOLD', reason: reason?.trim() || tr("Revue fraude rejetée") }
        });
        break;
      case 'cancel':
        req$ = this.api.invoke(transitionOrderStatus, {
          orderId,
          body: { targetStatus: 'CANCELLED', reason: reason?.trim() || tr("Revue fraude annulée") }
        });
        break;
    }

    return req$.pipe(
      tap((order) => {
        if (order && order.id) {
          this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)));
        }
      }),
      finalize(() => this.saving.set(false))
    );
  }

  listOrderMessages(orderId: string) { return this.api.invoke(listAdminOrderMessages, { id: orderId, page: 0, size: 100, sort: ["createdAt,asc"] }); }
  postOrderMessage(orderId: string, message: string) { return this.api.invoke(postAdminOrderMessage, { id: orderId, body: { message } }); }
  listOrderReturns(orderId: string) { return this.api.invoke(getAdminReturns, { id: orderId }); }
  listOrderExchanges(orderId: string) { return this.api.invoke(getAdminExchanges, { id: orderId }); }
  approveReturn(id: string) { return this.api.invoke(approveReturn, { id }); }
  rejectReturn(id: string) { return this.api.invoke(rejectReturn, { id }); }
  receiveReturn(id: string) { return this.api.invoke(receiveReturn, { id }); }
  refundReturn(id: string) { return this.api.invoke(refundReturn, { id, 'Idempotency-Key': randomUuid() }); }
  approveExchange(id: string) { return this.api.invoke(approveExchange, { id }); }
  rejectExchange(id: string) { return this.api.invoke(rejectExchange, { id }); }
  processExchange(id: string) { return this.api.invoke(processExchange, { id }); }
  shipExchange(id: string) { return this.api.invoke(shipExchange, { id }); }
  completeExchange(id: string) { return this.api.invoke(completeExchange, { id }); }
  cancelExchange(id: string) { return this.api.invoke(cancelExchange, { id }); }
  resendOrderConfirmation(orderId: string) { return this.api.invoke(resendOrderConfirmation, { orderId }); }
  resendInvoice(orderId: string) { return this.api.invoke(resendInvoice, { orderId }); }
  resendEmail(orderId: string, emailType: any) { return this.api.invoke(resendEmail, { orderId, body: { emailType } }); }
  getAllowedEmailTypes(orderId: string) { return this.api.invoke(getAllowedEmailTypes, { orderId }); }
  resendShipmentNotification(orderId: string) { return this.api.invoke(resendShipmentNotification, { orderId }); }
  listOrderShipments(orderId: string) { return this.api.invoke(listOrderShipments, { id: orderId }); }
  getOrderTracking(orderId: string) { return this.api.invoke(getOrderTracking, { id: orderId }); }
  syncShipmentTracking(shipmentId: string) { return this.api.invoke(syncShipmentTracking, { shipmentId }); }
  partialShip(orderId: string, body: any) { return this.api.invoke(partialShipOrder, { id: orderId, body }); }
  partialRefund(orderId: string, body: any) { return this.api.invoke(partialRefundOrder, { id: orderId, 'Idempotency-Key': randomUuid(), body }); }
  fraudReview(orderId: string, reason: string) { return this.api.invoke(fraudReviewOrder, { id: orderId, body: { reason } }); }
  getShipment(shipmentId: string) { return this.api.invoke(getShipment, { shipmentId }); }
  updateShipment(shipmentId: string, body: any) { return this.api.invoke(updateShipment, { shipmentId, body }); }
  voidShipment(shipmentId: string) { return this.api.invoke(voidShipment, { shipmentId }); }
  addTrackingEvent(shipmentId: string, body: any) { return this.api.invoke(addTrackingEvent, { shipmentId, body }); }
  quoteShippingRates(orderId: string, body?: any) { return this.api.invoke(quoteShippingRates, { id: orderId, body }); }
  listShippingConfig(): Observable<ShippingConfigDto[]> { return this.api.invoke(listShippingConfig, {}); }
  saveShippingConfig(body: ShippingConfigDtoRequest[]): Observable<ShippingConfigDto[]> {
    this.saving.set(true);
    return this.api.invoke(upsertShippingConfig, { body }).pipe(finalize(() => this.saving.set(false)));
  }
  getBoxtalConfig(): Observable<BoxtalConfigDto> { return this.api.invoke(getBoxtalConfig, {}); }
  testBoxtalConnection(): Observable<any> {
    this.saving.set(true);
    return this.api.invoke(testBoxtalConnection, {}).pipe(finalize(() => this.saving.set(false)));
  }
  syncBoxtalRelays(body: BoxtalRelaySyncRequest): Observable<Record<string, any>> {
    this.saving.set(true);
    return this.api.invoke(syncBoxtalRelays, { body }).pipe(finalize(() => this.saving.set(false)));
  }

  listBoxtalShipments(): Observable<BoxtalShipmentDto[]> {
    return this.api.invoke(listBoxtalShipmentsFn, {});
  }

  refreshBoxtalShipments(): Observable<BoxtalShipmentRefreshResultDto> {
    return this.api.invoke(refreshBoxtalShipmentsFn, {});
  }
  listPickupRelays(params?: { countryCode?: string; postalCode?: string }): Observable<PickupRelayDto[]> {
    return this.api.invoke(listRelays, params ?? {});
  }
  shipOrderWithRate(orderId: string, body: ShipOrderRequest) {
    this.saving.set(true);
    return this.api.invoke(shipOrder, { id: orderId, body }).pipe(
      tap((order: any) => {
        if (order?.id) this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)));
      }),
      finalize(() => this.saving.set(false))
    );
  }
  listUsersForRoles() { return this.api.invoke(listUsersForRoles, { page: 0, size: 100, sort: ["name,asc"] }); }
  changeUserRole(userId: string, role: any) { return this.api.invoke(updateUserRole, { userId, body: { role } }); }
  loadAdminSiteSettings() { return this.api.invoke(getAdminSiteSettings, {}); }
  saveAdminSiteSettings(body: any) { return this.api.invoke(updateAdminSiteSettings, { body }); }
  refundOrder(orderId: string, body: RefundRequest) {
    this.saving.set(true);
    return this.api.invoke(refundOrder, { id: orderId, 'Idempotency-Key': randomUuid(), body }).pipe(
      tap((order) => this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)))),
      finalize(() => this.saving.set(false))
    );
  }
  listOrderRefunds(orderId: string) { return this.api.invoke(getOrderRefunds, { id: orderId }); }
  resendRefundNotification(orderId: string) { return this.api.invoke(resendRefundNotification, { orderId }); }
  loadPromotions(page = this.promotionPage()) {
    this.promotionPage.set(Math.max(0, page));
    this.api.invoke(listPromotionsPage, { page: this.promotionPage(), size: 20, sort: ["startsAt,desc"] }).subscribe({
      next: (res) => {
        this.promotions.set(res.content ?? []);
        this.promotionTotalPages.set(res.page?.totalPages ?? 1);
        this.promotionTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.promotions.set([])
    });
  }

  createPromotion(body: CreatePromotionRequest): Observable<PromotionDto> {
    this.saving.set(true);
    return this.api.invoke(createPromotionRequest, { body }).pipe(
      tap(() => this.loadPromotions(this.promotionPage())),
      finalize(() => this.saving.set(false))
    );
  }

  loadCurrencyRates() {
    this.api.invoke(listCurrencyRates, {}).subscribe({
      next: (rates) => this.currencyRates.set(rates ?? []),
      error: () => this.currencyRates.set([])
    });
  }

  loadMultiPrices(page = this.multiPricePage()) {
    this.multiPricePage.set(Math.max(0, page));
    this.api.invoke(listMultiPricesPage, { page: this.multiPricePage(), size: 20 }).subscribe({
      next: (res) => {
        this.multiPrices.set(res.content ?? []);
        this.multiPriceTotalPages.set(res.page?.totalPages ?? 1);
        this.multiPriceTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.multiPrices.set([])
    });
  }

  exportOrders(format: "csv" | "xlsx" | "json", filter: OrderFilterRequest = {}): Observable<Blob> {
    // The generated client sends "filter" as a single query parameter, which the
    // backend ignores (it binds OrderFilterRequest fields individually); exports
    // therefore cover all orders. Documented in the roadmap.
    const response$ =
      format === "xlsx"
        ? this.api.invoke(exportOrdersXlsx, { format, filter })
        : format === "json"
          ? this.api.invoke(exportOrdersJson, { format, filter })
          : this.api.invoke(exportOrdersCsv, { format, filter });
    return response$.pipe(map((blob) => blob as unknown as Blob));
  }

  loadAdminPickupRelays() {
    this.api.invoke(listAdminPickupRelays, {}).subscribe({
      next: (relays) => this.adminPickupRelays.set(relays ?? []),
      error: () => this.adminPickupRelays.set([])
    });
  }

  createPickupRelay(body: PickupRelayRequest): Observable<PickupRelayDto> {
    this.saving.set(true);
    return this.api.invoke(createPickupRelayRequest, { body }).pipe(
      tap(() => this.loadAdminPickupRelays()),
      finalize(() => this.saving.set(false))
    );
  }

  updatePickupRelay(id: string, body: PickupRelayRequest): Observable<PickupRelayDto> {
    this.saving.set(true);
    return this.api.invoke(updatePickupRelayRequest, { id, body }).pipe(
      tap((updated) => this.adminPickupRelays.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  setPickupRelayActive(id: string, active: boolean): Observable<PickupRelayDto> {
    this.saving.set(true);
    return this.api.invoke(setPickupRelayActiveRequest, { id, active }).pipe(
      tap((updated) => this.adminPickupRelays.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  setAutoShipEnabled(orderId: string, enabled: boolean): Observable<OrderDto> {
    this.saving.set(true);
    return this.api.invoke(setAutoShipEnabled, { id: orderId, enabled }).pipe(
      tap((order) => this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)))),
      finalize(() => this.saving.set(false))
    );
  }

  manualReview(orderId: string, reason: string) {
    this.saving.set(true);
    return this.api.invoke(manualReviewOrder, { id: orderId, body: { reason } }).pipe(
      tap((order) => this.orders.update((items) => items.map((it) => (it.id === order.id ? order : it)))),
      finalize(() => this.saving.set(false))
    );
  }
}

# Holeye API — Remaining Items

Based on `api-docs_20261205_10.json` (December 6, 2026).

## Priority 1 — Security and reliability

- [x] **Webhook contract (shipping, fraud):** HMAC only. `X-Webhook-Timestamp`, `X-Webhook-Signature` and `X-Webhook-Event-Id` are required; the legacy `X-Webhook-Secret` header and query parameter are removed from the contract and rejected at runtime.
- [x] **Webhook tests (expect 401):** covered in `WebhookAuthenticationTest` (no headers, wrong signature, stale timestamp, legacy secret alone) and replay handling in the webhook services.
- [ ] **Webhook secret in logs:** check Nginx/Apache/proxy logs for any secret; rotate it if found. *(Blocked: production host is unreachable from the build environment.)*
- [x] **Refund amount unit:** `RefundRequest` and `PartialRefundRequest` accept `amountMinor` + `currency`; legacy `amount` stays deprecated for compatibility. `RefundHistoryDto` exposes `amountMinor`/`refundedAmountMinor`.
- [x] **`*Minor` constraints:** every `*Minor` property has `minimum: 0` and a minor-unit/currency description in the OpenAPI schema.
- [x] **Unbounded lists:** `/orders/my`, `/admin/orders`, `/admin/disputes`, `/inventory/reconciliation/snapshots`, `/admin/warehouse/waves`, `/inventory/replenishment/recommendations`, `/users/admins`, `/admin/pricing/multi-prices`, `/admin/sla/configs` and `/admin/taxes` now expose paginated `/page` variants; the array versions are deprecated with removal on 2027-06-30.
- [x] **Page size cap:** `maximum: 100` on `size` in the spec and `spring.data.web.pageable.max-page-size=100`; new page endpoints whitelist `sort` fields and apply a deterministic default sort.
- [x] **`PageImplDtoProductDto`:** replaced by Spring `PagedModel` (`@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)`); `PageImplDto` was removed.
- [ ] **Unsubscribe:** confirm the email link opens an Angular page that calls `POST /emails/unsubscribe`; add `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058).
- [ ] **Deprecated endpoints:** confirm Angular no longer calls them; remove at the scheduled date (2027-06-30). Cart calls were migrated to the canonical `addItem` / `removeItem` / `emptyItems` endpoints.

## Priority 2 — Contract consistency

- [x] **Guest cart:** only `X-Guest-Session-Id` is used (the `sessionId` query parameter is gone); `POST /cart/items` and `/cart/guest/items` take the JSON `AddCartItemRequest` body.
- [ ] **Roles:** enums have 5 values; confirm whether the 6th role of the hierarchy is intentionally hidden or add it. Confirm the 138 operations without `x-required-roles` (55 public) are meant as "any authenticated user". Test a login with each role against the generated Angular client. *(Requires staging.)*
- [x] **Health endpoints:** `/actuator/health` remains the single public minimal probe; `/api/v1/health` stays detailed and super-admin only.
- [x] **Product search:** `/products/search` supports `published`, `categoryId`, `name`, `query` and the existing storefront filters.
- [ ] **Email in query string:** remove `GET /users/search-by-mail`, `/search-by-mail/page`, `/get-by-mail` at the scheduled date; use `POST /users/search`.

## Priority 3 — Schemas and metadata

- [x] Object schemas without `required`: response-only schemas now list all properties as required; request schemas keep bean-validation-driven required fields (including nested request DTOs).
- [x] Free-form strings without a length bound: strings now receive a documented `maxLength` (enums excluded).
- [x] Statuses/types still typed as `string`: `QuoteDto.status`, `RefundHistoryDto.status`, `ShipmentTrackingEventDto.status`, `QuickOrderItemResult.status` and notification preference types now use enums. Quote conversion now persists the terminal `CONVERTED` status.
- [x] `ErrorResponse.retryAfterSeconds`: typed as `integer`.
- [x] 401/403 from Spring Security return the same `ErrorResponse` shape through `AuthenticationEntryPoint` / `AccessDeniedHandler`.
- [x] `info.version` is `1.0.0` (release version from `pom.xml`).
- [ ] Verify `/v3/api-docs` is not publicly reachable in production. *(Requires production access.)*

## Tests before production

- [ ] **Schemathesis** against staging: `schemathesis run api-docs_20261205_10.json --base-url https://api.holeye.com -H "Authorization: Bearer $TOKEN" --checks all` (look for 500s on invalid input, undocumented codes, bodies not matching `ErrorResponse`).
- [ ] **IDOR with two customer accounts (A/B)**, expect 403/404: `/orders/{id}` and its `refunds`, `returns`, `exchanges`, `compliance-documents`; `/invoices/{id}/pdf`; `/invoices/order/{orderId}/pdf`; `/tickets/{ticketId}`; `/quotes/{id}`; `/profile/addresses/{id}`; `/checkout/session/{sessionId}`; `/cart/{cartId}/tax-preview`.
- [ ] **Roles:** for each role, call sample `/admin/*` endpoints and compare 403s with `x-required-roles` (cache deletion, product import/sync, refunds, `orders/{id}/pay`, `stock/adjust`, `kyb-status`).
- [ ] **Idempotency:** same key twice on orders, pay, confirm, stock reserve/adjust and each refund → one effect only; two simultaneous requests → one processed; no key → 400.
- [ ] **Load:** remaining array endpoints with ≥ 10,000 rows; `/products/search` with facets (k6 or Gatling).

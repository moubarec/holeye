# Holeye API — Remaining Items

Based on `api-docs_20261205_10.json` (December 6, 2026).

## Priority 1 — Security and reliability

- [ ] **Webhook contract (shipping, fraud):** all four headers are `required: true` but the description says "HMAC **or** legacy `X-Webhook-Secret`". Pick one mechanism (HMAC), require only its headers, and remove the legacy secret (no replay protection, not bound to the body).
- [ ] **Webhook tests (expect 401):** no headers, wrong signature, timestamp > 5 min, legacy secret alone. Replayed `X-Webhook-Event-Id` must be processed once.
- [ ] **Webhook secret in logs:** check Nginx/Apache/proxy logs for any secret; rotate it if found.
- [ ] **Refund amount unit:** `RefundRequest.amount` is a decimal `number` (min 0.01) while orders use `*Minor` integers. Check `PartialRefundRequest` and every DTO carrying an amount; use one convention (e.g. `amountMinor` + `currency`).
- [ ] **`*Minor` constraints:** only 1 of 61 fields has a `minimum`; add `minimum: 0` (or 1) and document the currency.
- [ ] **Unbounded lists:** paginate `/orders/my`, `/admin/orders` (deprecate the array version, `/page` exists), `/admin/disputes`, `/inventory/reconciliation/snapshots`, `/admin/warehouse/waves`, `/inventory/replenishment/recommendations`, `/users/admins`; check volume of `/admin/pricing/multi-prices`, `/admin/sla/configs`, `/admin/taxes`.
- [ ] **Page size cap:** add `maximum: 100` on `size` in the spec and `spring.data.web.pageable.max-page-size=100`; whitelist `sort` fields.
- [ ] **`PageImplDtoProductDto`:** replace with `PagedModel` (`@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)`).
- [ ] **Unsubscribe:** confirm the email link opens an Angular page that calls `POST /emails/unsubscribe`; add `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058).
- [ ] **Deprecated endpoints:** confirm Angular no longer calls them; remove at the scheduled date (2027-06-30).

## Priority 2 — Contract consistency

- [ ] **Guest cart:** keep only the `X-Guest-Session-Id` header (drop `sessionId` query param); move `productId`, `quantity`, `productVariantId` of `POST /cart/items` and `/cart/guest/items` to a JSON body.
- [ ] **Roles:** enums have 5 values; confirm whether the 6th role of the hierarchy is intentionally hidden or add it. Confirm the 138 operations without `x-required-roles` (55 public) are meant as "any authenticated user". Test a login with each role against the generated Angular client.
- [ ] **Health endpoints:** keep one public minimal endpoint between `/api/v1/health` and `/actuator/health`.
- [ ] **Product search:** confirm `/products/search` covers all storefront filters (published, category, name).
- [ ] **Email in query string:** remove `GET /users/search-by-mail`, `/search-by-mail/page`, `/get-by-mail` at the scheduled date; use `POST /users/search`.

## Priority 3 — Schemas and metadata

- [ ] 126 object schemas without `required`: add `@NotNull`/`@NotBlank` (requests) or `@Schema(requiredMode = REQUIRED)` (responses).
- [ ] About 300 of 467 free-form strings without a length bound: add `@Size(max = …)`.
- [ ] Statuses/types still typed as `string`: switch to enums.
- [ ] `ErrorResponse.retryAfterSeconds`: add `type: integer`.
- [ ] 401/403 from Spring Security must return the same `ErrorResponse` (`AuthenticationEntryPoint`, `AccessDeniedHandler`).
- [ ] `info.version` is `1.0-SNAPSHOT`: use a release version from `pom.xml`.
- [ ] Verify `/v3/api-docs` is not publicly reachable in production.

## Tests before production

- [ ] **Schemathesis** against staging: `schemathesis run api-docs_20261205_10.json --base-url https://api.holeye.com -H "Authorization: Bearer $TOKEN" --checks all` (look for 500s on invalid input, undocumented codes, bodies not matching `ErrorResponse`).
- [ ] **IDOR with two customer accounts (A/B)**, expect 403/404: `/orders/{id}` and its `refunds`, `returns`, `exchanges`, `compliance-documents`; `/invoices/{id}/pdf`; `/invoices/order/{orderId}/pdf`; `/tickets/{ticketId}`; `/quotes/{id}`; `/profile/addresses/{id}`; `/checkout/session/{sessionId}`; `/cart/{cartId}/tax-preview`.
- [ ] **Roles:** for each role, call sample `/admin/*` endpoints and compare 403s with `x-required-roles` (cache deletion, product import/sync, refunds, `orders/{id}/pay`, `stock/adjust`, `kyb-status`).
- [ ] **Idempotency:** same key twice on orders, pay, confirm, stock reserve/adjust and each refund → one effect only; two simultaneous requests → one processed; no key → 400.
- [ ] **Load:** remaining array endpoints with ≥ 10,000 rows; `/products/search` with facets (k6 or Gatling).

# Holeye API — Remaining Items (V3)

Based on `api-docs_20261205_11.json` (December 7, 2026: 334 paths, 415 operations, 221 schemas).
Items marked "test" cannot be verified from the spec and need to be run against a staging environment.

## Priority 1 — Schema correctness

- [x] **`maxLength` applied to non-string properties.** 447 properties of type `integer`, `number` or `boolean` carry a `maxLength` (e.g. `ProductVariantDto.price`, `OrderDto.fraudScore`, `AddCartItemRequest.quantity`), which has no meaning in OpenAPI and trips strict validators and generators.
  - Restrict the customizer (or annotation scanning) to `type: string` properties without a `format` (no uuid, date, date-time, email, uri).
  - Done in `OpenApiConfig`: `maxLength` is only emitted for plain string schemas (no `format`, `$ref`, enum or composition). Verified: 0 non-string properties carry it.
- [x] **Uniform `maxLength: 4000` is not a real limit.** 583 string properties share the same value. Set real bounds per field with `@Size(max = …)` (names ~255, references ~100, notes/descriptions as needed, ISO codes fixed-length) and keep 4000 only for genuinely free text.
  - Done in `OpenApiConfig` with name-based bounds (currency 3, country 2, email 254, phone 32, SKU/barcode 64, slug 255, URL 2048, token 4096, references/IDs 100, free text 4000, default 255). Verified: 128 bounded strings, 22 distinct limits, only 3 `4000` values left.
- [x] **Over-broad `required` lists.** 148 of 220 schemas mark **all** properties as required. Example: `OrderDto` requires 50 fields including `trackingNumber`, `buyerSiret`, `shippingLabelUrl`, `exchangeSourceOrderId`, `estimatedDeliveryStart`, `pickupRelay`. A strictly typed generated Angular client will treat them as non-null.
  - Restrict `required` to fields that are always present and non-null.
  - Done: response schemas now derive `required` from the Java DTO (primitives, collections, maps, arrays plus `@NotNull`/`@NotBlank`/`@NotEmpty`/`@NonNull`/`@Schema(requiredMode = REQUIRED)`). Request schemas keep their explicit lists. `OrderDto` now requires 8 properties instead of ~50; `trackingNumber`, `pickupRelay`, `buyerSiret` etc. are optional.
- [x] **Nullability is never declared.** No property in the spec is nullable. Declare it with `type: ["string", "null"]` (OpenAPI 3.1) or `@Schema(nullable = true)` / `@Nullable`, starting with response DTOs (`OrderDto`, `ShipmentDto`, `StockDto`, `ProductDto`).
  - Check whether Jackson omits nulls (`default-property-inclusion=non_null`): if it does, those fields should be optional rather than required.
  - Done: every non-required response property is emitted as `anyOf: [<schema>, {"type": "null"}]` (747 properties), which `ng-openapi-gen` renders as `prop?: T | null`. Request DTOs, `ErrorResponse`, `AuthResponse` and `SystemHealthDto` are excluded.
- [x] **Regenerate the Angular client** from the corrected spec and confirm `tsc --strict` passes against real responses (an unshipped order, an order without a pickup relay, a product without variants).
  - Done: regenerated from the live `/v3/api-docs`; `npm run build`, `npm run build:prod` and `npm test` (10 tests) all pass. Frontend call sites now coerce nullable status/payment/price fields explicitly.

## Priority 2 — Security and reliability (tests)

These checks require a staging deployment; the production URL is unreachable from the current environment.

- [ ] **Webhooks (shipping, fraud) — expect 401** on: no headers, wrong signature, timestamp older than 5 min, and the old `X-Webhook-Secret` header alone.
- [ ] **Webhook replay:** the same `X-Webhook-Event-Id` sent twice is acknowledged but processed once (check that only one tracking event / fraud decision is stored).
- [ ] **Webhook secret in logs:** search Nginx/Apache/proxy logs for any secret value; rotate it if found.
- [ ] **Idempotency:** same `Idempotency-Key` twice on `POST /orders`, `/orders/{id}/pay`, `/payments/{orderId}/intent`, `/checkout/session/{sessionId}/confirm`, stock reserve/adjust and the three refund endpoints → one effect only (one charge/refund on Stripe). Two simultaneous requests with the same key → one processed. No key → 400.
- [ ] **Refund units:** refund with `amountMinor` + `currency` and verify the Stripe amount matches; confirm the deprecated `amount` (major unit) still behaves identically until it is removed.
- [ ] **Unsubscribe flow:** the email link opens an Angular page that calls `POST /emails/unsubscribe`; outgoing emails include `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058) and the matching POST works.

## Priority 3 — Spec and contract details

- [x] **`size` without `maximum`** on `GET /products/search` and `GET /orders/{id}/history`: add `maximum: 100`. Confirm the server-side cap (`spring.data.web.pageable.max-page-size=100`) and the whitelist of `sort` fields.
  - Done: both endpoints now expose `size` with `minimum: 1` and `maximum: 100`; `sort` is added when Springdoc already expanded the pageable.
- [x] **`ErrorResponse.retryAfterSeconds`:** add `type: integer` (it currently has only `format: int32`).
  - Done: both `ErrorResponse` definitions emit `type: integer`, `format: int32`.
- [x] **Spring Security errors:** 401/403 produced by the filter chain return the same `ErrorResponse` (`AuthenticationEntryPoint`, `AccessDeniedHandler`).
  - Verified in `SecurityConfig`: both handlers write `ErrorResponse(code, message, Instant.now())` as JSON.
- [ ] **Health endpoints:** keep one minimal public endpoint between `/api/v1/health` and `/actuator/health`.
  - Both endpoints are present in the spec; production exposure still needs to be confirmed on staging.
- [ ] **Roles:** the enums contain 5 values (`ROLE_SUPER_ADMIN`, `ROLE_ADMIN`, `ROLE_MODERATOR`, `ROLE_SUPPORT`, `ROLE_BUSINESS`). If the role hierarchy has 6, confirm the missing one is intentionally hidden or add it. Confirm the 139 operations without `x-required-roles` (55 public) are meant as "any authenticated user", and test a login with each role against the regenerated client.
- [ ] **Spec exposure:** verify `/v3/api-docs` is not publicly reachable in production.
  - Blocked: production URL is unreachable from this environment.

## Priority 4 — Cleanup at the scheduled date (2027-06-30)

- [ ] Confirm Angular no longer calls any of the 38 deprecated operations (paginated replacements, `*/search-published`, `*/published`, `*/nameOrCategory`, `/cart/guest/add|remove-product|empty`, `/categories/root|roots`, `/admin/system/health`, `/users/get-by-mail`, `/users/search-by-mail`, `GET /emails/unsubscribe`, `GET /auth/verify-email`).
- [ ] Remove them, and remove the deprecated major-unit fields (`amount`, `total`, `subtotal`, …) in favor of the `*Minor` fields.

## Tests before production

- [ ] **Schemathesis** against staging: `schemathesis run api-docs_20261205_11.json --base-url https://api.holeye.com -H "Authorization: Bearer $TOKEN" --checks all`. Watch for 500s on invalid input, undocumented status codes, response bodies that do not match the schema (especially null values now that nullability is being declared).
- [ ] **IDOR with two customer accounts (A/B)**, expect 403/404: `/orders/{id}` and its `refunds`, `returns`, `exchanges`, `compliance-documents`; `/orders/my/page`; `/invoices/{id}/pdf`; `/invoices/order/{orderId}/pdf`; `/tickets/{ticketId}`; `/quotes/{id}`; `/profile/addresses/{id}`; `/checkout/session/{sessionId}`; `/cart/{cartId}/tax-preview`.
- [ ] **Roles:** for each role, call sample `/admin/*` endpoints and compare the 403s with `x-required-roles` (cache deletion, product import/sync, refunds, `orders/{id}/pay`, `stock/adjust`, `kyb-status`).
- [ ] **Load:** the paginated list endpoints with ≥ 10,000 rows, and `/products/search` with facets (k6 or Gatling).

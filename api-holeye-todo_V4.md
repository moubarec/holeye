# Holeye API — Remaining Items (V4)

Based on `api-docs_20261205_12.json` (December 8, 2026: 334 paths, 415 operations, 221 schemas).
Items marked "test" cannot be verified from the spec and need to be run against a staging environment.

## Priority 1 — Response schema `required` and nullability

- [x] **Always-present fields are not marked required in response DTOs.** `required` follows validation annotations rather than what the API actually returns, so generated clients get optional fields that are never missing. Mark the following as required (`@Schema(requiredMode = REQUIRED)` or `@NotNull` when the database guarantees it):
  - `AuthResponse`: `accessToken`, `refreshToken`, `role` (currently no `required` list at all)
  - `ErrorResponse`: `code`, `message`, `timestamp` (no `required` list)
  - `UserDto`: `id`, `role`, `enabled` (only `email`, `firstName`, `lastName`, `name` are required)
  - `OrderDto`: `id`, `status`, `createdAt`, `totalMinor`, `currency` (currently nullable **and** optional)
  - `CartDto`: `id` (nullable)
  - `ProductDto`: `id`, `status` (optional)
  - Review the other response DTOs the same way (about 88 schemas have no `required` list).
  - Done: `OpenApiConfig.ALWAYS_REQUIRED_FIELDS` enforces the six DTOs above, and response-only schemas now also require their `id`, `status`, `createdAt`, `enabled` and `role` properties. `AuthResponse`, `ErrorResponse`, `UserDto`, `OrderDto`, `CartDto` and `ProductDto` all expose the expected `required` lists; schemas without a `required` list dropped from 88 to 70 (remaining ones are paged wrappers, health/metrics payloads and line DTOs without identity fields).
- [x] **Keep nullability for fields that really are null** (`trackingNumber`, `buyerSiret`, `shippingLabelUrl`, `exchangeSourceOrderId`, `estimatedDeliveryStart`, `pickupRelay`, …) and remove it from fields that never are: 747 of 1499 properties are nullable, which is too many (e.g. `OrderDto.id`, `OrderDto.status`).
  - Done: nullable properties dropped from 747 to 663. `OrderDto.id/status/createdAt/currency/totalMinor`, `CartDto.id`, `ProductDto.id/status`, `UserDto.id/role/enabled` and the other always-present response fields are plain non-null schemas; genuinely optional fields (`trackingNumber`, `pickupRelay`, …) keep their `anyOf` null branch.
- [x] **Constraints now sit inside the nullable `anyOf` branch** (e.g. `OrderDto.totalMinor`: `minimum` and `description` are inside `anyOf[0]`). Some generators and validators ignore them there. Once the field is non-null, the constraints go back at property level.
  - Done for all fields promoted to required: e.g. `OrderDto.totalMinor` is now `type: integer, format: int64` with `minimum`/`description` at property level. Genuinely nullable fields keep constraints in their non-null branch.
- [x] **`PartialRefundRequest` has no required field**, unlike `RefundRequest` (`reason`, `reference`). Require `reason` and `reference`, and at least `items` or `amountMinor` (document the either/or in the description).
  - Done: `reason`/`reference` now carry `@NotBlank` and are required; the schema description documents that either `items` or `amountMinor` must be supplied.
- [x] **Regenerate the Angular client** from the corrected spec and run `tsc --strict` against real responses (an unshipped order, an empty cart, a product without variants, an error response). Check that the `anyOf [T, null]` unions do not turn into `any` or empty classes with your generator; if they do, switch generator or its OpenAPI 3.1 option.
  - Done: regenerated (221 models, 61 services). `anyOf [T, null]` becomes `prop?: (T | null)` (verified on `OrderDto.pickupRelay`, `trackingNumber`, `buyerSiret`). `npm run build`, `npm run build:prod` and `npm test` pass, without warnings.

## Priority 2 — Security and reliability (tests)

These checks require a staging deployment; the production URL is unreachable from the current environment.

- [ ] **Webhooks (shipping, fraud) — expect 401** on: no headers, wrong signature, timestamp older than 5 min, and the old `X-Webhook-Secret` header alone.
- [ ] **Webhook replay:** the same `X-Webhook-Event-Id` sent twice is acknowledged but processed once (only one tracking event / fraud decision stored).
- [ ] **Webhook secret in logs:** search Nginx/Apache/proxy logs for any secret value; rotate it if found.
- [ ] **Idempotency:** same `Idempotency-Key` twice on `POST /orders`, `/orders/{id}/pay`, `/payments/{orderId}/intent`, `/checkout/session/{sessionId}/confirm`, stock reserve/adjust and the three refund endpoints → one effect only (one charge/refund on Stripe). Two simultaneous requests with the same key → one processed. No key → 400.
- [ ] **Refund units:** refund with `amountMinor` + `currency` and verify the Stripe amount matches; confirm the deprecated `amount` (major unit) behaves identically until it is removed.
- [ ] **Unsubscribe flow:** the email link opens an Angular page that calls `POST /emails/unsubscribe`; outgoing emails include `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058) and the matching POST works.
- [x] **Spring Security errors:** 401/403 produced by the filter chain return the same `ErrorResponse` (`AuthenticationEntryPoint`, `AccessDeniedHandler`).
  - Verified in `SecurityConfig`: both handlers write `ErrorResponse(code, message, Instant.now())` as JSON.
- [x] **Page size cap:** `size=100000` on a paginated endpoint is clamped to 100 server-side (`spring.data.web.pageable.max-page-size=100`); `sort` accepts only whitelisted fields.
  - Verified statically: `application.yml` sets `max-page-size: 100` and `PageableSortValidator` rejects non-whitelisted sort properties. Runtime clamp still needs the staging load test.

## Priority 3 — Spec and contract details

- [x] **Health endpoints:** `/api/v1/health` and `/actuator/health` are both public. Keep one minimal public endpoint (status only) and restrict the other.
  - Done: `/actuator/health` is the only public probe and now returns `{"status": "UP|DOWN"}` only; `/api/v1/health` was removed from the public matchers and stays admin-only (`SUPER_ADMIN`).
- [ ] **Roles:** the enums contain 5 values (`ROLE_SUPER_ADMIN`, `ROLE_ADMIN`, `ROLE_MODERATOR`, `ROLE_SUPPORT`, `ROLE_BUSINESS`). If the role hierarchy has 6, confirm the missing one is intentionally hidden or add it. Confirm the 139 operations without `x-required-roles` (55 public) are meant as "any authenticated user", and test a login with each role against the regenerated client.
- [ ] **Spec exposure:** verify `/v3/api-docs` is not publicly reachable in production.

## Priority 4 — Cleanup at the scheduled date (2027-06-30)

- [ ] Confirm Angular no longer calls any of the 38 deprecated operations (paginated replacements, `*/search-published`, `*/published`, `*/nameOrCategory`, `/cart/guest/add|remove-product|empty`, `/categories/root|roots`, `/admin/system/health`, `/users/get-by-mail`, `/users/search-by-mail`, `GET /emails/unsubscribe`, `GET /auth/verify-email`).
- [ ] Remove them, and remove the deprecated major-unit fields (`amount`, `total`, `subtotal`, …) in favor of the `*Minor` fields.

## Tests before production

Blocked: these suites need a staging environment or production access, which are unreachable from the current environment.

- [ ] **Schemathesis** against staging: `schemathesis run api-docs_20261205_12.json --base-url https://api.holeye.com -H "Authorization: Bearer $TOKEN" --checks all`. Watch for 500s on invalid input, undocumented status codes, and response bodies that do not match the schema (especially `null` values in fields that are not declared nullable, and missing fields that are declared required).
- [ ] **IDOR with two customer accounts (A/B)**, expect 403/404: `/orders/{id}` and its `refunds`, `returns`, `exchanges`, `compliance-documents`; `/orders/my/page`; `/invoices/{id}/pdf`; `/invoices/order/{orderId}/pdf`; `/tickets/{ticketId}`; `/quotes/{id}`; `/profile/addresses/{id}`; `/checkout/session/{sessionId}`; `/cart/{cartId}/tax-preview`.
- [ ] **Roles:** for each role, call sample `/admin/*` endpoints and compare the 403s with `x-required-roles` (cache deletion, product import/sync, refunds, `orders/{id}/pay`, `stock/adjust`, `kyb-status`).
- [ ] **Load:** the paginated list endpoints with ≥ 10,000 rows, and `/products/search` with facets (k6 or Gatling).

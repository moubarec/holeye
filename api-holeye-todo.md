# Holeye API — Remaining Work

Status as of December 6, 2026, based on the latest OpenAPI spec (`api-docs_20261205_9.json`: 319 paths, 398 operations, 214 schemas).
Some items are verified by testing the running API rather than by reading the spec.

> **Implementation status (December 6, 2026).** Priority 1, 2 and 3 implementation items are done:
> webhook signatures are enforced and documented as required; non-paginated lists are deprecated with
> a 2027-06-30 removal date and paginated alternatives exist; unsubscribe is POST-only in the UI with
> RFC 8058 headers; roles use `ROLE_*` everywhere; duplicate product, cart, category and health
> endpoints are consolidated/deprecated; sensitive operations have functional descriptions; request
> DTOs have validation bounds; and the OpenAPI metadata is configured from `application.yml`.
> The generated contract now has 325 paths / 216 schemas, and the backend suite passes
> (259 tests). The external verification suites below (A–F) still need to be run against staging.

---

## Priority 1 — Security and reliability

### 1. Verify that webhooks without a valid signature are rejected
- [ ] The headers `X-Webhook-Secret`, `X-Webhook-Timestamp`, `X-Webhook-Signature` and `X-Webhook-Event-Id` are `required: false` on:
  - `POST /api/v1/webhooks/shipping/tracking`
  - `POST /api/v1/webhooks/fraud/{orderId}`
- [ ] Test each case; expected result is **401**:
  1. no headers at all;
  2. wrong signature;
  3. timestamp outside the tolerance window (> 5 min);
  4. same `X-Webhook-Event-Id` replayed (expected: processed only once).
- [ ] Once rejection is confirmed, set the headers to `required: true` in the spec.
- [ ] Check that no webhook secret appears in Nginx/Apache/proxy logs; if one does, **rotate it**.

### 2. Pagination: close the unbounded lists
- [ ] 60 GET endpoints still return a bare array. Non-paginated variants remain callable and are not deprecated. Priority list:
  - `/admin/pricing/customer-group-prices`, `/admin/pricing/negotiated-prices`, `/admin/pricing/promotions`
  - `/admin/reports/schedules`
  - `/inventory/cycle-counts`, `/inventory/purchase-orders`
  - `/moderation/messages`
  - `/support/orders`, `/support/orders/{orderId}/returns`, `/support/orders/{orderId}/exchanges`
  - `/users/search-by-mail`
- [ ] Mark the non-paginated paths `deprecated: true` (or replace them with the paginated version) and set a removal date.
- [ ] Cap `size` server-side: `spring.data.web.pageable.max-page-size=100`.
- [ ] Replace `PageImplDtoProductDto` with `PagedModel`:
  `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)`.
- [ ] Whitelist the fields allowed in `sort`.

### 3. Email unsubscribe: GET still active
- [ ] `GET /emails/unsubscribe?token=` is not deprecated. Email link scanners can consume the token before the user clicks.
- [ ] Point the email link to an Angular page that calls `POST /emails/unsubscribe` on click.
- [ ] Add `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058) to outgoing emails.
- [ ] Mark the GET `deprecated: true`, then remove it.

---

## Priority 2 — Contract consistency

### 4. Roles: align enums, hierarchy and `x-required-roles`
- [ ] The role enums (`UserDto.role`, `UpdateRoleRequest.role`, `AuthResponse.role`) contain 5 values: `SUPER_ADMIN`, `ADMIN`, `MODERATOR`, `SUPPORT`, `BUSINESS`.
- [ ] `x-required-roles` additionally references `ROLE_STAFF` and `ROLE_WAREHOUSE_MANAGER`, which are in none of the enums.
- [ ] No enum contains a customer role (USER or CUSTOMER).
- [ ] `AuthResponse.role` has no `ROLE_` prefix, unlike the other two enums.
- [ ] Pick one convention (with or without `ROLE_`) and apply it everywhere.
- [ ] Complete the enums with every role actually issued, or document why some are not exposed.
- [ ] Verify that a login with each role works with the generated Angular client (strict typing).

### 5. Consolidate duplicate endpoints
- [ ] **Products:** merge `/products/search`, `/products/search-published`, `/products/published` and `/products/nameOrCategory` into `GET /products?q=&status=&categoryId=&page=` (keep `/products/search/facets`).
- [ ] **Cart:** `/cart/add`, `/cart/remove-product`, `/cart/empty-cart` and their `/cart/guest/*` equivalents → `POST /cart/items`, `DELETE /cart/items/{id}`, `DELETE /cart/items`.
- [ ] **Guest cart:** pass the guest session identifier in a header instead of the query string.
- [ ] **Categories:** `POST /categories/root` and `GET /categories/roots` are easy to confuse; use `POST /categories` with a null `parentId`.
- [ ] **Health:** keep one minimal public endpoint (`UP/DOWN`) and one detailed admin-only endpoint among `/actuator/health`, `/api/v1/health` and `/api/v1/admin/system/health`.
- [ ] For each removal: `deprecated: true` for one version, then delete.

### 5b. Email in query strings
- [ ] `GET /users/search-by-mail`, `GET /users/get-by-mail` and `GET /users/search-by-mail/page`: check that the email is not sent in the query string, otherwise it ends up in logs. Use `POST /users/search`.

---

## Priority 3 — Documentation and schemas

### 6. Meaningful descriptions
- [ ] The operation `description` fields are generated boilerplate (e.g. "Opération create du contrôleur Order.") and carry no information. Replace them at least on sensitive endpoints:
  - `POST /orders`, `/orders/{id}/pay`, `/payments/{orderId}/intent`, `/checkout/session/{sessionId}/confirm`
  - the 3 refund endpoints, `/inventory/stock/adjust`, `/inventory/stock/reserve`
  - the 3 webhooks
- [ ] State the business effect, accepted states, possible 409/422 errors and `Idempotency-Key` usage.
- [ ] Use a single language for `summary` and `description` (currently English and French are mixed).

### 7. Schema validation
- [ ] 126 object schemas have no `required` list: add `@NotNull`/`@NotBlank` on request DTOs, or `@Schema(requiredMode = REQUIRED)` on responses.
- [ ] 340 of 469 free-form strings have no length bound: add `@Size(max = …)`.
- [ ] `*Minor` amount fields: add `minimum: 0` where negative amounts make no sense, and document the associated currency.
- [ ] Statuses and types still typed as `string`: switch to enums for a strictly typed client.
- [ ] Give `ErrorResponse.retryAfterSeconds` an explicit `integer` type.
- [ ] Check that 401/403 produced by Spring Security return the same `ErrorResponse` (`AuthenticationEntryPoint` and `AccessDeniedHandler`).

### 8. Spec metadata
- [ ] `servers[0].url` is `https://tooraan.ddns.net:8888` ("Production server"): use the final URL (e.g. `https://api.holeye.com`).
- [ ] `info.title` and `info.description` are generic and `info.version` is `1.0`: set the product name and a version injected from `pom.xml`.
- [ ] Verify that `/v3/api-docs` is not publicly reachable in production.

---

## Tests to run before production

### A. Contract vs. behavior (Schemathesis)
```bash
pip install schemathesis
schemathesis run api-docs_20261205_9.json \
  --base-url https://<staging-env> \
  -H "Authorization: Bearer $TOKEN" \
  --checks all
```
Watch for: 500 responses on invalid input, undocumented status codes, error bodies that do not match `ErrorResponse`.

### B. Webhooks
See item 1: 4 cases on shipping and fraud, plus a replay test on Stripe.

### C. Authorization (IDOR) with two customer accounts, A and B
A token from A must **never** access B's resources (expected 403 or 404):
- [ ] `GET /orders/{id}`, `POST /orders/{id}/pay`
- [ ] `GET /invoices/{id}/pdf`, `GET /invoices/order/{orderId}/pdf`
- [ ] `GET /tickets/{ticketId}`, `GET /quotes/{id}`
- [ ] `PUT/DELETE /profile/addresses/{id}`
- [ ] `GET /checkout/session/{sessionId}` and the session confirm/payment endpoints
- [ ] `GET /cart/{cartId}/tax-preview`

### D. Permissions per role
For each role (SUPPORT, MODERATOR, ADMIN, SUPER_ADMIN, BUSINESS, customer), call a sample of `/admin/*` endpoints and check that the 403 responses match `x-required-roles`. Prioritize:
- [ ] `DELETE /admin/cache/all`, `DELETE /admin/system/caches`
- [ ] `POST /products/import`, `POST /products/sync`
- [ ] refunds (`/support/orders/{id}/refund`, `/admin/orders/{id}/refund`, `/admin/orders/{id}/partial-refund`)
- [ ] `PATCH /profile/company/admin/users/{userId}/kyb-status`

### E. Idempotency
- [ ] Send `POST /orders` twice with the same `Idempotency-Key`: only one order is created.
- [ ] Same test on `pay`, `confirm` and each refund: only one charge/refund on the Stripe side.
- [ ] Two **simultaneous** requests with the same key: only one is processed, the other gets 409.
- [ ] Request without `Idempotency-Key`: rejected with 400.

### F. Load on list endpoints
- [ ] Call the non-paginated lists against a large dataset (≥ 10,000 rows) and measure response time and memory, before and after deprecation.
- [ ] Load-test `/products/search` with facets (k6 or Gatling).

---

## Suggested order of execution

| Step | Content | Estimated effort |
|---|---|---|
| 1 | Webhook tests (item 1), then `required: true` | 1–2 h |
| 2 | Role alignment (item 4) | 2–3 h |
| 3 | Deprecate non-paginated lists + cap `size` (item 2) | 1 day |
| 4 | Two-step unsubscribe (item 3) | 2 h |
| 5 | Meaningful descriptions on sensitive endpoints (item 6) | half a day |
| 6 | Spec metadata (item 8) | 30 min |
| 7 | Schemathesis + IDOR + roles + idempotency (tests A–E) | 1–2 days |
| 8 | Duplicate consolidation and schema validation (items 5 and 7) | 2–3 days, in batches |

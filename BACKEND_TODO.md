# Backend Remaining Work — Holyeye B2B Portal

> **Audience:** backend / API team  
> **Frontend:** Angular 19 B2B portal, already implemented against `api-docs.json`  
> **Source contract:** `api-docs.json` (OpenAPI 3.1)  
> **Current state:** the production build runs with `demoMode: true` because the real backend
> (`https://tooraan.ddns.net:8888`) is not reachable from the delivery environment.
> The items below are what remains before the frontend can run in production against the real API.

---

## 1. Priority summary

| # | Area | Current contract | Backend work | Priority |
|---|------|------------------|--------------|----------|
| 1 | Admin negotiated / group prices | `GET` + `POST` only | Add `PUT` / `DELETE`, validation, conflict semantics | **P0** |
| 2 | Admin quote repricing and sending | Status update only | Add quote line update, admin quote creation, real send/PDF | **P0** |
| 3 | Admin customer / company / KYB read model | `UserDto` has no company fields or `kybStatus` | Add admin customer DTO + company/KYB endpoints | **P0** |
| 4 | Customer group mutation | `customerGroup` is readable but not mutable | Add explicit admin mutation endpoint | **P0** |
| 5 | Checkout request completeness | PO / relay fields missing from session requests | Add fields to create/update requests and persist them | **P1** |
| 6 | Server-side business rules | Partly implemented | Enforce MOQ, step, price priority, VAT, idempotency | **P1** |
| 7 | Binary invoice / document responses | Ambiguous `*/*` media types | Return real PDF/binary with correct headers | **P1** |
| 8 | Auth, MFA, refresh, RBAC | Mostly present, login response untyped | Type contract, rotate refresh tokens, enforce roles | **P1** |
| 9 | CORS / TLS / reachability | Unknown | Allow frontend origins, valid TLS, browser reachability | **P1** |
| 10 | OpenAPI contract quality | 389 wildcard content blocks | Use concrete media types; remove frontend normalizer | **P2** |
| 11 | Cart mutation responses | `void` on add/remove/empty | Return updated `CartDto` | **P2** |
| 12 | Audit / concurrency / pagination | Not specified | Add audit fields, optimistic locking, limits | **P2** |

---

## 2. P0 — Required to remove the documented limitations

### 2.1 Admin pricing CRUD

**Current endpoints**

```http
GET    /api/v1/admin/pricing/negotiated-prices
POST   /api/v1/admin/pricing/negotiated-prices
GET    /api/v1/admin/pricing/customer-group-prices
POST   /api/v1/admin/pricing/customer-group-prices
```

The portal can create and list prices, but cannot edit or delete them. The current UI explicitly
states that a new rule does not replace the old one.

**Required endpoints**

```http
PUT    /api/v1/admin/pricing/negotiated-prices/{id}
DELETE /api/v1/admin/pricing/negotiated-prices/{id}
PUT    /api/v1/admin/pricing/customer-group-prices/{id}
DELETE /api/v1/admin/pricing/customer-group-prices/{id}
```

`PUT` should accept the same payload as the corresponding `POST` request and return the updated
`NegotiatedPriceDto` / `CustomerGroupPriceDto`. `DELETE` should return `204 No Content` (or the
deleted DTO if soft-deleted).

**Validation rules**

- `price > 0`, `minQuantity >= 1`, `currency` is a valid ISO code.
- `validUntil` may be `null`; when present it must be a valid ISO-8601 date-time.
- If `variantId` is present, the variant must exist and belong to `productId`.
- For `NegotiatedPrice`, `userId` must reference an existing business account.
- For `CustomerGroupPrice`, `customerGroup` must be `B2B` or `WHOLESALE`.
- Do not trust `productReferenceValid` from the client; validate the product server-side.
- Both product-level (`variantId = null`) and variant-level rules must be supported.

**Conflict semantics**

The backend must define what happens when an active rule already exists for the same
`productId` + `variantId` + target (`userId` or `customerGroup`) + currency:

- either reject with `409 Conflict` and return the existing rule ID,
- or perform an explicit upsert and document it.

The frontend must be able to distinguish “created” from “replaced”. Do not silently create
overlapping active rules with undefined precedence.

**Deletion semantics**

Prefer soft deletion (`active = false`, `deletedAt`, `deletedBy`) so historical pricing remains
auditable and effective-price resolution ignores deleted rules. If hard deletion is used, document
that the rule disappears immediately from the effective-price calculation.

**Acceptance criteria**

- Create a product-level negotiated price; list and effective price reflect it.
- Create a variant-level negotiated price; variant price wins over product price.
- Create group prices for `B2B` and `WHOLESALE`.
- Update price, MOQ, `validUntil`, and `active`; the list and effective price reflect the change.
- Delete or deactivate a rule; the effective price falls back to the next rule or catalogue.
- Duplicate creation returns a documented `409` or performs a documented upsert.
- A non-admin receives `403`; invalid variants receive `400`/`422`.

---

### 2.2 Admin quote repricing, creation, and sending

**Current endpoints**

```http
GET  /api/v1/admin/quotes
GET  /api/v1/quotes
POST /api/v1/quotes
GET  /api/v1/quotes/{id}
PUT  /api/v1/admin/quotes/{id}/status?status=SENT|ACCEPTED|DECLINED
POST /api/v1/quotes/{id}/add-to-cart
POST /api/v1/quotes/{id}/convert-to-order
```

The admin can only change the status. Quote line prices entered in the admin UI are local and are
not persisted. There is also no endpoint to create a quote on behalf of a customer.

**Required endpoints (recommended shape)**

```http
PUT  /api/v1/admin/quotes/{id}/items
POST /api/v1/admin/quotes
POST /api/v1/admin/quotes/{id}/send
GET  /api/v1/admin/quotes/{id}/pdf
```

`PUT /api/v1/admin/quotes/{id}/items` request:

```json
{
  "notes": "Remise volume appliquée",
  "validUntil": "2026-12-31T23:59:59Z",
  "items": [
    {
      "id": "existing-quote-item-id",
      "quantity": 25,
      "unitPrice": 12.5
    },
    {
      "productId": "uuid",
      "variantId": "uuid-or-null",
      "quantity": 10,
      "unitPrice": 8.0
    }
  ]
}
```

Response: the updated `QuoteDto`, with server-recalculated totals and line totals.

`POST /api/v1/admin/quotes` request for an admin-created quote:

```json
{
  "userId": "customer-uuid",
  "currency": "EUR",
  "notes": "Proposition commerciale",
  "validUntil": "2026-12-31T23:59:59Z",
  "items": [
    {
      "productId": "uuid",
      "variantId": "uuid-or-null",
      "quantity": 25,
      "unitPrice": 12.5
    }
  ]
}
```

`POST /api/v1/admin/quotes/{id}/send` must:

- persist the `SENT` status,
- record `sentAt` and `sentBy`,
- generate or attach the quote PDF,
- send the quote to the customer by email (or document that `PUT status=SENT` triggers the email).

**Server-side rules**

- Recalculate all totals server-side; ignore client-provided totals.
- Validate quantity against MOQ and `quantityStep`; if the admin overrides a rule, require an
  explicit override flag and reason, and record it in the audit log.
- Reject quotes with no items, invalid products/variants, or unknown currencies.
- Validate status transitions (`REQUESTED` → `SENT` → `ACCEPTED` / `DECLINED`); return `409` for
  invalid transitions.
- When converting an accepted quote to an order, use the quoted unit prices. Document this rule.
- For a customer-created quote, keep `QuoteItemRequest.proposedPrice` and expose it to admins.

**DTO changes**

- `QuoteItemDto`: add `catalogUnitPrice`, `proposedPrice`, `lineTotal`, and keep `unitPrice`.
- `QuoteDto`: add `subtotal`, `taxAmount`, `total`, `sentAt`, `sentBy`, and optionally
  `customerCompanyName`, `customerEmail`.
- `QuoteDto.status`: document the allowed enum values.
- Add a typed `AdminQuoteUpdateRequest`, `AdminQuoteCreateRequest`, and `AdminQuoteItemRequest`
  instead of reusing the customer `CreateQuoteRequest`.

**Acceptance criteria**

- Admin changes a line price; after reload, the value is persisted and visible to the customer.
- Totals are recalculated by the backend and match the line items.
- Admin creates a quote for a selected customer; the customer sees it in `GET /quotes`.
- “Send” delivers an email and records `sentAt` / `sentBy`.
- Invalid status transitions return `409`.
- Quote PDF is downloadable and contains the quoted prices.

---

### 2.3 Admin customer, company, and KYB read model

**Current state**

- The admin list uses `GET /api/v1/admin/users/roles`, which returns `PagedModelUserDto`.
- `UserDto` contains `id`, name, email, phone, role, `enabled`, `customerGroup`, `isMfaEnabled`,
  language, currency, auth provider, and addresses — but **no** `companyName`, `siret`,
  `vatNumber`, `vatValidated`, or `kybStatus`.
- `PATCH /api/v1/profile/company/admin/users/{userId}/kyb-status` exists, but there is no endpoint
  to read another user’s company profile.
- The frontend currently falls back to `billingAddress.addressName` for the company name and keeps
  KYB status locally after an update.

**Required admin read model**

Option A — dedicated admin list DTO (recommended):

```http
GET /api/v1/admin/users?page=0&size=100&sort=name,asc&role=ROLE_BUSINESS&query=...&enabled=true&customerGroup=B2B&kybStatus=VERIFIED
```

```json
{
  "content": [
    {
      "id": "uuid",
      "email": "contact@example.fr",
      "firstName": "Camille",
      "lastName": "Dubois",
      "name": "Camille Dubois",
      "phone": "+33...",
      "role": "ROLE_BUSINESS",
      "enabled": true,
      "customerGroup": "B2B",
      "companyName": "Atelier Lumière",
      "siret": "12345678901234",
      "vatNumber": "FR12345678901",
      "vatValidated": true,
      "kybStatus": "VERIFIED",
      "createdAt": "2026-01-15T10:00:00Z",
      "lastLoginAt": "2026-12-01T09:30:00Z"
    }
  ],
  "page": { "size": 100, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

Option B — extend `UserDto` with `companyName`, `siret`, `vatNumber`, `vatValidated`, and
`kybStatus`. This is simpler for the frontend but couples user and company data.

**Additional endpoint**

```http
GET /api/v1/admin/users/{userId}/company
```

Returns `B2bCompanyProfileDto` for the selected user. This lets the admin open a complete KYB file
without relying on local cache.

**KYB update endpoint**

Keep the existing path as an alias, but add a typed admin endpoint:

```http
PATCH /api/v1/admin/users/{userId}/kyb-status
Content-Type: application/json

{
  "kybStatus": "VERIFIED",
  "reason": "Documents vérifiés",
  "notes": "SIRET et TVA contrôlés"
}
```

Response: `B2bCompanyProfileDto`.

- Define `kybStatus` as an enum: `NOT_STARTED`, `PENDING`, `IN_REVIEW`, `VERIFIED`, `REJECTED`.
- Default to `NOT_STARTED` or `PENDING` when no company profile exists.
- Persist the reason/notes and the admin identity for audit.
- Return the updated profile so the frontend can refresh the row.

**Acceptance criteria**

- Admin list shows company name, SIRET, VAT number, VAT status, and KYB status without local cache.
- Filters by role, KYB status, customer group, and enabled state work server-side.
- Opening a customer shows the complete company profile from the API.
- Validating or rejecting KYB persists and is visible after reload.
- Non-admin access returns `403`.

---

### 2.4 Customer group mutation

**Current state**

`UserDto.customerGroup` is present, but there is no documented admin endpoint to change it.
`PUT /api/v1/users` exists without a path parameter or summary; its semantics are ambiguous and it
must not be used to mutate another user’s group without an explicit contract.

**Required endpoint**

```http
PATCH /api/v1/admin/users/{userId}/customer-group
Content-Type: application/json

{ "customerGroup": "B2B" }
```

or:

```json
{ "customerGroup": "WHOLESALE" }
```

Response: the updated `UserDto` or the admin customer DTO.

**Rules**

- Only `ROLE_ADMIN` / `ROLE_SUPER_ADMIN` may call it.
- Validate the enum (`B2B`, `WHOLESALE`).
- Record the change in an audit log (actor, target, old value, new value, timestamp).
- Invalidate or refresh any cached effective prices; the next price lookup must use the new group.
- If `PUT /api/v1/users` is intended to support this, document it explicitly as an admin mutation
  by body `id` and add role protection. Otherwise, keep it out of the frontend flow.

**Acceptance criteria**

- Admin changes a customer from `B2B` to `WHOLESALE`; the next effective-price call returns the
  wholesale price.
- A customer cannot change their own group through the profile endpoints.
- Invalid values return `400`/`422`; non-admin returns `403`.
- The change is visible in the admin list and audit log.

---

## 3. P1 — Required for production-grade checkout and compliance

### 3.1 Checkout session fields: PO number, delivery mode, relay

`CheckoutRequest` already contains `customerPoNumber`, `deliveryMode`, `pickupRelayCode`,
`pickupRelayId`, and `quoteId`, but the session endpoints do not expose all of them:

- `CreateCheckoutSessionRequest` lacks `customerPoNumber`, `deliveryMode`, `pickupRelayCode`,
  `pickupRelayId`, and `quoteId`.
- `UpdateShippingRequest` lacks `deliveryMode`, `pickupRelayCode`, and `pickupRelayId`.
- `UpdatePaymentRequest` lacks `customerPoNumber`.
- `CheckoutSessionView` and `OrderDto` already expose `customerPoNumber`.

**Required**

- Add the missing fields to `CreateCheckoutSessionRequest`, `UpdateShippingRequest`, and
  `UpdatePaymentRequest` as appropriate.
- Persist `customerPoNumber` on the checkout session and copy it to the created order.
- Persist `deliveryMode` and relay identifiers; require a relay when `deliveryMode=RELAY_PICKUP`.
- Include `customerPoNumber` in the invoice PDF.
- Return the persisted values in `CheckoutSessionView` and `OrderDto`.
- Document which step owns each field (shipping vs payment vs review).

> Frontend follow-up: send these fields from the checkout component once the contract accepts them.

### 3.2 Effective price resolution

The backend must implement the priority defined in the functional specification:

```text
Negotiated variant
  > Negotiated product
  > Customer group variant
  > Customer group product
  > Catalogue
```

Requirements:

- `GET /api/v1/products/{productId}/effective-price` must accept `variantId`, `quantity`, and
  `currency` and apply the correct rule for the requested quantity.
- `minQuantity` on a negotiated/group rule means the rule applies when `quantity >= minQuantity`.
- Expired (`validUntil` in the past) and inactive rules are ignored.
- A variant-level rule is only valid if the variant belongs to the product.
- Return a stable `priceSource` enum, for example:
  `CATALOG`, `NEGOTIATED_PRODUCT`, `NEGOTIATED_VARIANT`, `GROUP_PRODUCT`, `GROUP_VARIANT`,
  `PROMOTION`.
- If no rule applies, fall back to the catalogue price.
- Keep the price calculation deterministic when several rules match; define the tie-breaker
  (latest `updatedAt`, lowest price, or highest specificity) and document it.

**Acceptance criteria**

- Changing variant or quantity in the product page triggers a new effective-price call and the
  displayed price/source changes correctly.
- A variant negotiated price wins over a product negotiated price and over group prices.
- A group price wins over catalogue for the matching group.
- Expired/inactive rules are ignored.
- The same rules are used by cart, quick order, checkout, and quote conversion.

### 3.3 MOQ, quantity step, packaging, and cart validation

The frontend blocks invalid quantities, but the backend must enforce the same rules to prevent
bypassing the UI.

- `quantity >= minOrderQuantity` (product or variant).
- `quantity` is a multiple of `quantityStep`.
- `unitsPerPackaging` / `packagingLabel` are returned and documented.
- Applies to `POST /cart/add`, `POST /cart/remove-product`, `POST /cart/quick-order`,
  `POST /quotes`, admin quote updates, and checkout confirmation.
- Return a clear `422` with a machine-readable error code and the expected minimum/step, or
  explicitly adjust the quantity and return a warning. Do not silently clamp without a warning.
- Quick order should return one result per input line, including unknown SKU, adjusted quantity,
  and stock/price warnings.

### 3.4 VAT and reverse charge

- Compute `reverseChargeApplied` and `reverseChargeNotice` server-side for eligible intra-EU B2B
  customers with a validated VAT number.
- Set `taxAmount` / `totalTax` to zero when reverse charge applies.
- Return the legal mention on cart, checkout preview, order, and invoice PDF.
- Validate SIRET and VAT formats server-side; store the VIES consultation number and date.
- Use consistent rounding (2 decimals) and document whether tax is rounded per line or per total.

### 3.5 Checkout confirmation, reorder, and quote conversion

- `POST /checkout/session/{sessionId}/confirm` must be idempotent: a repeated confirmation must not
  create a duplicate order.
- The server must recalculate totals at confirmation, even if the preview was cached.
- Reject confirmation with an empty cart, invalid address, unavailable item, or invalid payment
  method.
- `POST /orders/{id}/reorder` must recalculate current prices and return warnings for unavailable
  products, MOQ adjustments, and price changes.
- `POST /quotes/{id}/convert-to-order` must use the quoted prices and document whether stock,
  MOQ, and current effective prices are revalidated.
- Order cancellation must validate the current status and return `409` for invalid transitions.

### 3.6 Binary invoice and document responses

- `GET /api/v1/invoices/order/{orderId}/pdf` must return `Content-Type: application/pdf`,
  `Content-Disposition: attachment; filename="..."`, and the real PDF bytes.
- The invoice must include SIRET, VAT numbers, reverse-charge mention, customer PO number, order
  reference, HT/TVA/TTC totals, and the legal issuer details.
- `GET /api/v1/media/{id}/file` must return the actual media bytes with the correct content type
  and `Content-Disposition`.
- `ProductDocumentDto.mediaId` must be populated for product, variant, and order compliance
  documents so the frontend can download the file via the media endpoint.
- `GET /api/v1/orders/{id}/compliance-documents` must return documents with usable `mediaId`s
  (or a direct download URL). Optionally add a consolidated ZIP/PDF endpoint if the business
  requires a single compliance dossier.
- Do not wrap binary responses in a JSON envelope.

### 3.7 Authentication, MFA, refresh, and RBAC

- Type the login response in OpenAPI. It is currently `{}`. Document the union:
  - `AuthResponse` for a successful login,
  - `{ "mfaRequired": true, "mfaToken": "..." }` when MFA is required.
- `POST /api/v1/auth/login/mfa` and `POST /api/v1/auth/refresh` already use `AuthResponse`; keep
  them consistent.
- Rotate refresh tokens on refresh and revoke the previous token. Reject reuse with `401`.
- `POST /api/v1/auth/logout` must revoke the refresh token.
- Return `401` for expired/invalid access tokens and `403` for role violations.
- Enforce `ROLE_ADMIN` / `ROLE_SUPER_ADMIN` on all `/api/v1/admin/**` endpoints.
- Keep the MFA challenge token short-lived and single-use.
- Optionally add `customerGroup` and `isMfaEnabled` to `AuthResponse` to avoid an extra profile
  call after login.

### 3.8 CORS, TLS, and deployment

The frontend calls the API directly in production. The backend must be reachable from the browser,
not only from the server.

- Allow the frontend origins (development `http://localhost:4200`, production origin).
- Allow `Authorization`, `Content-Type`, and the methods used by the portal.
- Expose `Content-Disposition` and `Content-Length` for PDF/document downloads.
- Handle `OPTIONS` preflight requests.
- Use a valid TLS certificate; the production URL currently uses
  `https://tooraan.ddns.net:8888`.
- Avoid mixed content (HTTPS frontend → HTTP API).
- Add a health endpoint (for example `/actuator/health`) for deployment checks.

---

## 4. P2 — Contract quality and robustness

### 4.1 OpenAPI media types

The source contract uses `*/*` for most responses. The frontend currently runs a custom
normalizer (`scripts/normalize-openapi.mjs`) that adjusts 389 content blocks so JSON responses are
generated as `json` and binary responses as `blob`. This should not be necessary in production.

- Replace `*/*` with `application/json` for JSON responses.
- Use `application/pdf` or `application/octet-stream` for binary responses.
- Mark binary schemas with `type: string`, `format: binary`.
- Ensure every endpoint has a concrete success response and documented error responses.
- Regenerate `api-docs.json` from the backend and verify `npm run api:generate` works without the
  normalizer.

### 4.2 Typed schemas

Add or improve:

- `LoginResponse` (`oneOf` `AuthResponse` / `MfaChallengeResponse`).
- `KybStatusUpdateRequest` with a `kybStatus` enum and optional `reason` / `notes`.
- `AdminCustomerDto` (or extend `UserDto`).
- `AdminQuoteUpdateRequest`, `AdminQuoteCreateRequest`, `AdminQuoteItemRequest`.
- `CheckoutSessionCreateRequest` / `UpdateShippingRequest` / `UpdatePaymentRequest` with the
  missing PO/relay fields.
- `ErrorResponse` with a stable shape.
- Enums for `QuoteStatus`, `KybStatus`, `PriceSource`, `CustomerGroup`, and order/payment statuses.

`PUT /api/v1/profile` currently returns `{}`; it should return `UserDto` for consistency.

### 4.3 Consistent error envelope

The frontend reads these fields from error payloads:

```json
{
  "status": 422,
  "error": "UNPROCESSABLE_ENTITY",
  "message": "Quantity below minimum order quantity",
  "details": ["Minimum: 50"],
  "errors": [
    { "field": "quantity", "defaultMessage": "Must be a multiple of 10" }
  ]
}
```

Use standard status codes:

- `400` malformed request,
- `401` missing/expired authentication,
- `403` insufficient role,
- `404` unknown resource,
- `409` conflict or invalid state transition,
- `422` business-rule violation (MOQ, price, VAT, quantity step),
- `429` rate limit,
- `5xx` server failure.

### 4.4 Cart mutation responses

`POST /cart/add`, `POST /cart/remove-product`, and `POST /cart/empty-cart` currently return no
body. Returning the updated `CartDto` would:

- remove the extra `GET /cart` round-trip,
- avoid race conditions after rapid quantity changes,
- let the frontend display server-adjusted quantities and totals immediately.

`POST /cart/quick-order` already returns `QuickOrderResponse`; keep per-line results and warnings.
Document that `POST /cart/remove-product` interprets `quantity` as the quantity to remove.

### 4.5 Pagination, filtering, and limits

- Add sensible defaults and a maximum `size` for all paginated endpoints.
- The frontend requests `size=100` for admin lists; cap it or document the limit.
- Add server-side filters for admin users (`role`, `enabled`, `customerGroup`, `kybStatus`,
  `query`) and admin orders/quotes where useful.
- Return stable sort fields and document default sorting.

### 4.6 Audit, concurrency, and history

Recommended for B2B pricing and compliance:

- `createdAt`, `updatedAt`, `createdBy`, `updatedBy` on pricing rules, quotes, and KYB updates.
- Optimistic locking (`version` or `updatedAt` precondition) for price updates and quote edits.
- Audit log for price changes, customer-group changes, KYB decisions, quote sends, and order
  cancellations.
- Soft deletion for pricing rules so historical orders remain explainable.

### 4.7 Optional backend features

These are not blocking the current frontend but would complete the B2B workflow:

- Customer-facing shipping rates / relay selection endpoint, to replace the hardcoded checkout
  shipping options. The contract already has `GET /api/v1/shipping/relays`,
  `GET/PUT /api/v1/admin/shipping-config`, and admin rate quoting; a customer-facing rate endpoint
  is still missing.
- Quote PDF for customers (`GET /api/v1/quotes/{id}/pdf`).
- KYB document upload/list (using the existing media endpoints) and rejection reasons.
- Customer group list endpoint if groups become configurable beyond `B2B` / `WHOLESALE`.
- Promotions / multi-price / currency-rate admin APIs already exist but are not exposed in the
  current frontend; no backend work is needed unless the business wants those screens.

---

## 5. Proposed endpoint additions — quick reference

| Method | Path | Purpose |
|--------|------|---------|
| `PUT` | `/api/v1/admin/pricing/negotiated-prices/{id}` | Update a negotiated price |
| `DELETE` | `/api/v1/admin/pricing/negotiated-prices/{id}` | Delete/deactivate a negotiated price |
| `PUT` | `/api/v1/admin/pricing/customer-group-prices/{id}` | Update a group price |
| `DELETE` | `/api/v1/admin/pricing/customer-group-prices/{id}` | Delete/deactivate a group price |
| `PUT` | `/api/v1/admin/quotes/{id}/items` | Update quote lines and prices |
| `POST` | `/api/v1/admin/quotes` | Create a quote for a customer |
| `POST` | `/api/v1/admin/quotes/{id}/send` | Persist SENT, generate PDF, email customer |
| `GET` | `/api/v1/admin/quotes/{id}/pdf` | Download the quote PDF |
| `GET` | `/api/v1/admin/users` | Paginated/filterable admin customer list |
| `GET` | `/api/v1/admin/users/{userId}/company` | Read a customer’s company profile |
| `PATCH` | `/api/v1/admin/users/{userId}/kyb-status` | Typed KYB status update |
| `PATCH` | `/api/v1/admin/users/{userId}/customer-group` | Change a customer’s pricing group |
| `GET` | `/api/v1/admin/customer-groups` | Optional: list pricing groups |
| `GET` | `/api/v1/checkout/shipping-options` | Optional: customer-facing shipping rates/relays |
| `GET` | `/api/v1/quotes/{id}/pdf` | Optional: customer quote PDF |

---

## 6. DTO changes — quick reference

| DTO | Add / change |
|-----|--------------|
| `AdminCustomerDto` | `id`, `email`, names, phone, `role`, `enabled`, `customerGroup`, `companyName`, `siret`, `vatNumber`, `vatValidated`, `kybStatus`, `createdAt`, `lastLoginAt` |
| `UserDto` | Optional: `companyName`, `siret`, `vatNumber`, `vatValidated`, `kybStatus` if no dedicated admin DTO |
| `QuoteItemDto` | `catalogUnitPrice`, `proposedPrice`, `lineTotal` |
| `QuoteDto` | `subtotal`, `taxAmount`, `total`, `sentAt`, `sentBy`, optional customer company/email |
| `NegotiatedPriceDto` | `active`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy` |
| `CustomerGroupPriceDto` | `active`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy` |
| `CreateCheckoutSessionRequest` | `customerPoNumber`, `deliveryMode`, `pickupRelayCode`, `pickupRelayId`, `quoteId` |
| `UpdateShippingRequest` | `deliveryMode`, `pickupRelayCode`, `pickupRelayId` |
| `UpdatePaymentRequest` | `customerPoNumber` |
| `AuthResponse` | Optional: `customerGroup`, `isMfaEnabled` |
| `LoginResponse` | Typed union of `AuthResponse` and MFA challenge |
| `KybStatusUpdateRequest` | `kybStatus` enum, `reason`, `notes` |
| `ErrorResponse` | Stable `status`, `error`, `message`, `details`, `errors[]` |

---

## 7. Acceptance test checklist

### Pricing

- [ ] Create a product-level negotiated price.
- [ ] Create a variant-level negotiated price; variant wins over product.
- [ ] Create group prices for `B2B` and `WHOLESALE`.
- [ ] Update price, MOQ, `validUntil`, and `active`.
- [ ] Delete/deactivate a rule; effective price falls back correctly.
- [ ] Duplicate scope returns a documented `409` or performs a documented upsert.
- [ ] Non-admin gets `403`; invalid variant gets `400`/`422`.
- [ ] Effective price respects quantity, currency, validity, and group.

### Quotes

- [ ] Admin updates line prices and quantities; values persist after reload.
- [ ] Backend recalculates totals and line totals.
- [ ] Admin creates a quote for a selected customer; customer sees it.
- [ ] Send quote updates status, records `sentAt`/`sentBy`, and sends an email.
- [ ] Invalid status transitions return `409`.
- [ ] Quote PDF is downloadable and contains the quoted prices.
- [ ] Accepted quote converts to an order using quoted prices.

### Customers / KYB

- [ ] Admin list shows company name, SIRET, VAT, and KYB status from the API.
- [ ] Filters by role, KYB status, customer group, and enabled state work.
- [ ] Company profile is readable for a selected customer.
- [ ] KYB validation/rejection persists and is visible after reload.
- [ ] Customer group change affects the next effective price.
- [ ] Non-admin gets `403`.

### Checkout / orders

- [ ] PO number persists on session and order and appears on the invoice.
- [ ] Relay delivery mode requires relay data and is persisted.
- [ ] MOQ and quantity step are enforced by the backend.
- [ ] Reverse charge sets zero tax and returns the legal notice.
- [ ] Repeated confirm does not create a duplicate order.
- [ ] Reorder returns warnings for unavailable or changed items.
- [ ] Invoice PDF and document downloads return real binary content.
- [ ] Cancellation validates order status.

### Platform

- [ ] Login response is typed and documented, including the MFA challenge.
- [ ] Refresh token rotation and logout revocation work.
- [ ] `401`/`403` semantics are consistent.
- [ ] CORS allows the frontend origin and exposes `Content-Disposition`.
- [ ] HTTPS certificate is valid and reachable from a browser.
- [ ] `npm run api:generate` works without `scripts/normalize-openapi.mjs`.
- [ ] `npm run build:prod` passes with the regenerated API layer.

---

## 8. Already supported — no backend action required

The following exist in the contract and are already used by the frontend. Do not duplicate them:

- Customer role mutation: `PUT /api/v1/admin/users/roles/{userId}`.
- User enable/disable: `PATCH /api/v1/admin/users/{userId}/enabled`.
- Company profile read/update and VAT validation.
- Address CRUD.
- Product/variant documents metadata.
- Order history, detail, cancel, reorder, tracking, compliance documents.
- Invoice PDF by order.
- Admin order search.
- Customer quote creation, add-to-cart, convert-to-order.
- Product search, facets, variants, primary media, effective price.
- Site settings, taxonomies, brands, categories.
- Media upload and binary file download (`GET /api/v1/media/{id}/file`).

> Note: the current frontend still generates placeholder text files for product/compliance
> documents. Once the backend confirms `mediaId` is populated and `GET /media/{id}/file` returns
> binary content, the frontend can switch to real downloads. This is a frontend follow-up, not a
> missing backend endpoint.

---

## 9. Suggested delivery order

1. **P0-1:** Admin pricing `PUT` / `DELETE` + validation + conflict semantics.
2. **P0-2:** Admin customer/company/KYB read model + customer-group mutation.
3. **P0-3:** Quote line repricing, admin quote creation, send/PDF.
4. **P1:** Checkout PO/relay fields, server-side MOQ/step/VAT, idempotent confirmation.
5. **P1:** Binary invoice/document responses, auth contract typing, CORS/TLS.
6. **P2:** OpenAPI cleanup, cart mutation responses, pagination, audit/concurrency.

After steps 1–3, the frontend can remove the three main documented limitations. After step 5, it
can switch `environment.production.ts` to `demoMode: false` and use the real API.

---

## 10. References

- `api-docs.json` — source OpenAPI contract.
- `README.md` — frontend setup, demo mode, and current limitations.
- `scripts/normalize-openapi.mjs` — temporary media-type workaround.
- `src/app/core/services/admin-b2b.service.ts` — admin pricing, users, quotes, orders.
- `src/app/features/admin/b2b-pricing/b2b-pricing.component.ts` — pricing UI.
- `src/app/features/admin/b2b-customers/b2b-customers.component.ts` — customer/KYB UI.
- `src/app/features/admin/b2b-quotes/b2b-quotes.component.ts` — quote repricing UI.
- `src/app/features/storefront/checkout/checkout.component.ts` — checkout fields.
- `src/app/core/services/checkout.service.ts` — checkout session calls.
- `src/app/core/services/order.service.ts` — invoice and compliance downloads.

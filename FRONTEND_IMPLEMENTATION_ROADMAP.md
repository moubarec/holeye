# Frontend implementation roadmap — Holyeye B2B portal vs V10 backend

**Last updated:** 2026-12-15  
**Authoritative contract:** `/home/aek/holeye/api-docs.json` (OpenAPI 3.1, 377 operations)  
**Generated client input:** `/home/aek/holeye/openapi/api-docs.json`  
**Generated client output:** `/home/aek/holeye/src/app/api` (never hand-edit)

## 1. Purpose

This document traces the remaining work required to align the Angular frontend with the backend OpenAPI contract and to implement missing frontend functionalities.

The current frontend covers a **B2B buyer + limited admin pricing/quote/order slice**. The backend exposes a much larger surface: catalog administration, support ticketing, finance, reports, inventory, warehouses, shipping, moderation, system tools, etc. Not every backend operation needs a UI, so the first step is to explicitly decide which domains are in scope, deferred, or backend-only.

## 2. Ground rules

1. **Spec first:** `api-docs.json` at the repo root is authoritative. Do not hand-edit the spec or generated client.
2. **Regenerate client when the spec changes:**
   ```bash
   cp api-docs.json openapi/api-docs.json
   npm run api:generate
   ```
3. **Money convention:** backend amounts are integer minor units (`*Minor`) with `currency`. Convert only at the UI boundary using helpers in `src/app/core/utils/format.ts` (`minorToMajor`, `majorToMinor`, `money`, `moneyMinor`). Never send major units to `*Minor` fields.
4. **Strict TypeScript/templates:** validate with:
   ```bash
   npx tsc --noEmit -p tsconfig.json
   npm run build
   npm test
   ```
   `strictTemplates` errors only appear during `ng build`.
5. **Real backend by default:** local dev now uses `demoMode: false` and proxies `/api` to `http://localhost:8888` via `proxy.conf.js`. Override the target with `BACKEND_URL=... npm start`. Set `demoMode: true` only for intentional in-memory demo use.
6. **SQL seed is manual:** demo/test data lives in `/home/aek/ecommerce-back/src/main/resources/db/demo/demo_holeye_seed.sql`. It is not a Flyway migration and must be kept aligned with the migrated schema.

## 3. Current baseline

### Already aligned in previous work

- API client regenerated from the current V10 spec (246 models, 60 services).
- Money fields migrated to `*Minor` DTOs.
- Endpoint mappings updated:
  - `order-controller-my-orders` → `orderControllerMyOrdersPage`
  - `category-hierarchy-controller-get-root-categories` → `categoryControllerList`
  - negotiated/customer-group pricing admin endpoints → `*Page` variants
- Demo fixtures/interceptor migrated to V10 routes and minor-unit fields.
- SQL migration test/category seed data cleaned; demo data extracted into a manual SQL script.
- Frontend build/tests passed after migration.

### Current routes in `src/app/app.routes.ts`

- Auth: `/verify-email`, `/auth/verify-email/request` (alias), `/unsubscribe`, `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/mfa-reset`
- Admin: `/admin/pricing`, `/admin/customers`, `/admin/quotes`, `/admin/orders`, `/admin/shipments`, `/admin/support`, `/admin/support-orders`, `/admin/users`, `/admin/settings`
- Storefront/account under `B2bShell`: `/`, `/catalog`, `/product/:id`, `/quick-order`, `/cart`, `/checkout`, `/contact`, `/account/company`, `/account/profile`, `/account/quotes`, `/account/quotes/:id`, `/account/orders`, `/account/orders/:id`, `/account/support`

### Implemented services

`src/app/core/services` contains 13 business services:
`admin-b2b.service.ts`, `admin-support.service.ts`, `auth.service.ts`, `cart.service.ts`, `catalog.service.ts`, `checkout.service.ts`, `company-profile.service.ts`, `media.service.ts`, `order.service.ts`, `payment.service.ts`, `pricing.service.ts`, `quote.service.ts`, `support-ticket.service.ts`, plus auth/utility services.

Roughly 50 API paths are referenced by services/features/demo interceptor out of 307 spec paths (Phase 1 added auth/profile/preference calls via `AuthService`; Phase 5/6 added admin order/shipment/user/settings and support-order coverage, but overall contract coverage is still narrow).

## 4. Contract coverage matrix

Status legend: ✅ implemented, ⚠ partial, ❌ missing, **N/A** backend-only or out of UI scope.

| Domain | Backend contract area | Frontend status | Notes / next action |
|---|---|---|---|
| Auth | `/auth/login`, MFA, refresh, logout | ✅ | Login + MFA + profile load |
| Auth | Register, password reset request/confirm, MFA reset, verification resend | ✅ (Phase 1) | Routes/forms added; wired via generated API fns through `AuthService`. Real-backend smoke test still pending. |
| Profile/account | `/profile`, notification preferences, MFA setup, password/email change | ⚠ (Phase 1 partial) | `/account/profile` added (profile patch, password/email change, MFA setup/enable/reset, notification prefs). Still missing `/profile` full GET/PATCH UX polish, `POST /profile/company`, address PATCH/bulk ops, KYB doc/status workflow. |
| Catalog public | products search, detail, categories, brands | ✅/⚠ | Search/detail works; no hierarchy, tags, attributes, SEO slugs, brand pages |
| Cart | authenticated cart, guest cart, validate, quick order, pricing preview | ⚠ | Guest cart wired (session header, login merge); pricing preview is authenticated-only (guests see the estimate after login). Legacy tax-preview endpoint remains unwired (untyped response, superseded by pricing preview). Quote conversion still defaults COLISSIMO/DOM-48. |
| Checkout | session create/update/confirm, pickup relays, payment intents | ⚠ | Stripe.js card/IBAN confirmation wired (gated by `environment.stripePublishableKey`); return URL reconciles the intent/order and polls until the backend webhook settles it. Shipping offers still simulated via repeated pricing-preview calls. |
| Quotes (customer/admin) | create, items, status, send, convert, PDF | ⚠ | Customer quote detail route added (`/account/quotes/:id`, view/add-to-cart/convert). Missing PDF, accept/decline, comments/attachments/history, server-side filters/pagination. |
| Orders (customer) | my orders, detail, cancel, reorder, invoice, tracking | ⚠ | `/account/orders/:id` detail page added (status/items/rich tracking/history/messages/returns/exchanges/refunds/invoice/reorder/cancel/pay). Online retry now creates/reuses a Stripe intent and mounts card/IBAN Elements when a publishable key is configured; manual payments show the admin-validation notice (the `/orders/{id}/pay` endpoint is admin-only, so customers no longer call it). Returns/exchanges support multi-line quantities, reason/notes, and replacement IDs. Server-side filters unavailable in contract. |
| Orders (admin) | lifecycle actions, messages, returns, refunds, shipments, email resend, manual pay validation | ⚠ | Admin panel: lifecycle (+ guards), messages, partial ship/refund, refund history + restock flags, fraud review, returns/exchanges lifecycle, email/resend-refund notification, shipments/tracking, auto-ship toggle. Admin payment validation via `POST /orders/{id}/pay` (WIRE_TRANSFER/INVOICE/NET_30/NET_60/OTHER, idempotent) added for payable orders. Dedicated `/admin/shipments` view added. |
| Admin B2B pricing | negotiated prices, customer-group prices, promotions, currency rates, multi-prices, users/KYB | ✅ | Main implemented admin area; promotions are create/list-only on the backend (no update/delete endpoints). Orders export (CSV/XLSX/JSON) is unfiltered — the generated client sends `filter` as one query param which the backend ignores (it binds filter fields individually). |
| Admin users | roles update, search, admins page, user get/update | ⚠ | `/admin/users` adds list/search/role change/enable toggle; user get/update full admin form still absent. |
| Support/CRM | tickets, admin tickets, support orders, `/contact` | ⚠ | `/contact`, `/account/support` (ticket list/detail/reply with server-side page/size/sort), `/admin/support` (inbox/detail/reply/status/assign with server-side page/size/sort) and `/admin/support-orders` (order dossier, customer, history, messages/reply, returns/exchanges, refund with restock flags, server-side page/size/sort controls) wired. Support/admin role policy added; real-backend validation pending. |
| Catalog admin | product/variant/category/brand/tag/attribute/media/document CRUD | ⚠ (Phase 7 partial) | `/admin/catalog` (admin-only): product publication management (publish/unpublish/archive/scheduling), category tree management (create root/child, edit, delete with optional subtree, move, sibling up/down reordering, per-category media panel), brand CRUD, tag-group/tag CRUD with up/down reordering, attribute sets/attributes (options edited inline; attribute update replaces the option list), product create/edit/delete (core fields), variant management (per-product panel), media/document management (per-product panel), and product export (CSV/XLSX/JSON + import template download). Product import upload is offered only to `ROLE_SUPER_ADMIN` (backend `SUPER_ADMIN`-only; section hidden otherwise); sync remains unwired (`SUPER_ADMIN`-only, no UI value yet). Restore is not offered (backend only accepts soft-deleted products, which the list does not return). Note: `GET /tags` is `hasRole('ADMIN')` on the real backend, so the storefront tag filter only populates for admins (it degrades gracefully to hidden otherwise). |
| Inventory/warehouse | inventory, warehouses, purchase orders, cycle counts, stock | ⚠ (Phase 7 partial) | `/admin/inventory` (admin-only, matching backend `hasRole('ADMIN')`): warehouse list, per-warehouse stock table (low-stock highlight), per-product lookup, stock adjustment (idempotency key), set-stock, transfers, purchase orders (paged list/create/receive with remaining-quantity caps) and cycle counts (create snapshot/complete with stock-adjust warning). Manual stock reservation (order UUID + lines resolved to full order items, idempotency key, auto-allocation/24 h expiry noted), per-row stock-policy updates, paged replenishment recommendations, the reconciliation report (totals + per-stock lines), the per-warehouse dashboard (wave/order counters + active waves for the selected warehouse), and picking-wave management (create sweeps all VALIDATED orders' unfulfilled lines — the backend does not filter by warehouse at creation, noted in UI — start/pick per-item with allocated caps/complete which packs picked orders/cancel, status-guarded in the UI) are wired. Customer-facing stock visibility stays limited to the aggregate `ProductDto.stock` because inventory reads are admin-only. |
| Shipping admin | shipping config, relays, Boxtal, shipments | ⚠ | `/admin/shipments`: get/list/update/void/add tracking event/quote rates, strategy-based rate selection, ship order with selected rate, plus shipping key/value config editor, Boxtal config/test-connection/relay-sync, relay lookup, and pickup-relay admin (create/edit/activate-toggle; no delete endpoint exists — relays are deactivated). Boxtal config is read-only in the contract (GET only); standalone label purchase has no dedicated endpoint. |
| Finance/reporting | disputes, finance, reports, exports, payments admin | ✅ (Phase 7 partial) | `/admin/finance` added with paged payments/disputes, dispute evidence submission, revenue/settlement/payout/dashboard/product/abandoned-cart reports, CSV/XLSX export, and paged report schedules (create/toggle/delete; backend job supports `dashboard`/`products`/`promotions` at daily/weekly/monthly frequencies). SLA admin lives on `/admin/system`. |
| SLA/moderation/system/cache | admin SLA, moderation, system, cache, health | ✅ (Phase 7 partial) | `/admin/system` (moderation guard: `ROLE_MODERATOR` + admins): health dashboard (`GET /health`), read-only moderation (paged orders + history, paged messages + detail), SLA configs/breaches (ADMIN-only section: CRUD configs, paged breaches, unresolved count, resolve with notes), and cache management restricted to `ROLE_SUPER_ADMIN` in UI and backend (hidden otherwise). |
| Taxes/site settings | taxes admin, site settings admin | ✅ | `/admin/settings` editor (site name/tagline/legal name/logo/favicon) and `/admin/taxes` CRUD (backend `hasRole('ADMIN')`; rate is percent points, e.g. 20 = 20 %). |
| Webhooks | Stripe/shipping/fraud webhooks | N/A | Backend-facing; no UI expected |

## 5. Concrete gaps in implemented areas

### Auth/session

Files: `src/app/core/services/auth.service.ts`, `src/app/features/auth/*`

- **Done (Phase 1):**
  - Register flow (`/auth/register`) wired to `POST /api/v1/auth/register`.
  - Password reset request/confirm (`/auth/forgot-password`, `/auth/reset-password`).
  - MFA reset request/confirm (`/auth/mfa-reset`, token confirm).
  - Email verification resend/request (`/verify-email` resend form) + confirm via generated API fn.
  - Login links added for forgot password/register/MFA reset/verification resend.
  - Demo interceptor handles the new auth endpoints for demo mode.
- **Remaining:**
  - No explicit registration policy decision (self-serve vs invite-only).
  - Real-backend smoke test pending for the full recovery/verification journey (no live backend in this environment).

### Account/profile

Files: `src/app/core/services/company-profile.service.ts`, `src/app/core/services/auth.service.ts`, `src/app/features/account/company-profile/*`, `src/app/features/account/profile-settings/*`

- **Done (Phase 1, partial):**
  - `/account/profile` route + settings page (`ProfileSettingsComponent`).
  - Profile patch (`PATCH /profile`) for personal info.
  - Password change, email-change request.
  - MFA setup/enable/reset (secret/otpauth URI shown; no QR rendering yet).
  - Notification preferences get/set.
  - Account nav links added (desktop/mobile).
- **Remaining:**
  - `POST /profile/company` create path wired in `CompanyProfileService.save()` when no existing profile; VAT validation call aligned to generated signature. (service-level; needs real-backend validation)
  - Address `PATCH` and bulk address operations are service-level and demo-aligned; default shipping/billing actions exposed in `/account/company` — real-backend validation pending.
  - KYB document workflow is not in the backend contract; reason/notes/review date/status are shown on `/account/company` and KYB status is admin-managed.
  - Profile UX polish (explicit email-verification confirmation state and preference load/error states) remains.

### Catalog/product discovery

Files: `src/app/core/services/catalog.service.ts`, storefront catalog/product components

- Only `/products/search` is used from the app.
- Missing:
  - tag-group filtering (single-tag filter by name is done; see below)
  - attribute/option filtering (variant attribute values already display on the detail page)
  - (done 2026-12-15) slug routes via public `GET /seo/slug/{slug}`: `/p/:slug` resolves the `SeoMetadataDto` and redirects to the product or to `/catalog?category={id}` (catalog now honors the `category` query param and uses the category's `seoMetadata.metaTitle/metaDescription` for the document title/meta when exactly one category is selected). Verified absent from the contract: saved carts/wishlist endpoints, quote accept/decline endpoints, and any payment confirm/capture endpoint (intent creation only).
  - warehouse/stock visibility (storefront: backend inventory reads are admin-only, so only aggregate `ProductDto.stock` is shown; admin inventory page added under Phase 7)
- Done (2026-12-15): brand pages at `/brand/:slug` via `GET /brands/slug/{slug}` (`CatalogService.loadBrand`): brand header (logo, description, website, published-product count, empty state) plus its published products (search by `brandId`, embedded primary media reused when present). The product detail brand name links to the brand page when the taxonomy lookup resolves a slug. Demo handler for `/brands/slug/{slug}` added.
- Done (2026-12-15): SEO basics — document titles on catalog ("Catalogue — Holyeye Pro"), product detail ("{product} — Holyeye Pro" + truncated description meta), and brand pages ("{brand} — Holyeye Pro"). Product SEO metadata (`seoMetadata` on categories) and slug-based product routes remain unwired.
- Done (2026-12-15): single-tag catalog filtering. `GET /tags` loads tag names (`CatalogService.tags`); the sidebar shows tag chips (plus "Tous"), the active tag appears as a removable chip, and search/facets send the `tag` parameter — which the backend matches against tag **name** (`ProductSearchRepository`), so the UI filters/sends by name, not id. Demo derives tags from product tag names and filters accordingly. Caveat (verified in `TagController`): `GET /tags` is `hasRole('ADMIN')`, so on the real backend the chips only load for admins and the section stays hidden for customers until the backend exposes a public tag list.
- Done (2026-12-15): product media gallery on the detail page via `GET /products/{productId}/media` (`CatalogService.media`, primary-first/display-order sorted). Images render from the backend-enriched signed `mediaAsset.url`, thumbnails switch the main view, variant media is preselected on variant change, captions are shown, and non-image media can be downloaded through the Media API. Demo mode returns local SVG placeholders plus media metadata/file handlers. Validation: `tsc`, tests, and build pass.
- Done (2026-12-15): category hierarchy navigation via `GET /categories/tree` (`CategoryHierarchyDto`). The catalog sidebar flattens the tree with depth indentation, falling back to the flat category list when the tree is empty/unavailable; the existing universe id filter is preserved when those ids exist and otherwise all categories are shown (so real-backend UUID categories are not hidden). Demo mode returns a small nested tree. Related products on the detail page load published products from the same category (`CatalogService.loadRelated`, excludes self, max 4) and reuse the embedded `productMedia` primary image when present.
- Demo interceptor handles `/products/search-published`, but the app never calls it; align or remove.

### Cart/quick order

Files: `src/app/core/services/cart.service.ts`, `cart.component.ts`, `quick-order.component.ts`

- Missing:
  - saved carts/lists (coupon: no validate endpoint exists — the code flows through the pricing preview/checkout session; the checkout summary now shows the promotion discount line whenever the preview reports one. Demo preview grants a flat 10% for any non-empty code.)
  - explicit validation gating before checkout (checkout route remains behind `authGuard`; guests are redirected to login)
- Done (2026-12-15): guest cart via `/cart/guest*` with an `X-Guest-Session-Id` UUID persisted in localStorage (`CartService` is mode-aware: load/add/set-quantity/clear/validate switch between guest and user endpoints; cart badge/summary work for guests). Catalog quick-add and product-detail add-to-cart no longer require login (quote requests still do). The pricing-preview endpoint requires authentication, so guests get no estimate until login. At login the guest lines are merged client-side (no backend merge endpoint exists): replayed into the user cart via `POST /cart/items`, then the guest cart is cleared and the session key removed. The cart page shows a guest-mode notice. Demo mode keeps a separate guest cart.
- Done (2026-12-15): cart pricing preview is now backend-driven (`SERVER` / `standard` / `STANDARD`, matching the checkout shipping-offers pattern; backend rate selection keys off `shippingMethod`). `CartService.fetchPricingPreview()` refreshes on load/add/set-quantity/quick-order/validate, and the cart summary shows the estimated shipping cost and estimated total labelled as a server estimate (final price at checkout). The legacy `GET /cart/{cartId}/tax-preview` is deliberately not wired: its OpenAPI response is an untyped `object` (generated as `{}`) returning legacy major-unit `CartTaxCalculation` fields, superseded by the typed minor-unit pricing preview. Quote-to-order conversion still defaults to `COLISSIMO` / `DOM-48` / `MANUAL` / `WIRE_TRANSFER`.
- Demo handles `/cart/empty-cart` but the service uses `DELETE /cart/items`; align demo and real contract.

### Checkout/payment

Files: `src/app/core/services/checkout.service.ts`, `payment.service.ts`, `payment-flow.service.ts`, `stripe.service.ts`, `checkout.component.ts`

- Payment execution is wired but configuration-dependent:
  - contract-backed intent creation via `POST /api/v1/payments/{orderId}/intent` (idempotency key reused per logical attempt);
  - `StripeService` lazily loads Stripe.js and mounts `card`/`iban` Elements, confirms with `redirect: 'if_required'`, and returns to `/checkout/payment-return?orderId=…` for 3DS/SEPA redirects;
  - `PaymentFlowService` reconciles the return, recreates/reuses the intent, polls order status until a terminal payment state, and never regresses a provider-confirmed success with a stale order read;
  - UI hides the Elements form (with an explanatory notice) when `environment.stripePublishableKey` is empty. Live Stripe confirmation still needs a real publishable/secret key pair and webhook; not exercised in this environment.
- Shipping offers are simulated by repeated pricing-preview calls with hardcoded methods.
- Coupon field exists but no apply/validation feedback.
- No `POST /orders` fallback or robust session recovery after refresh.

### Orders/quotes

Files: `src/app/core/services/order.service.ts`, `quote.service.ts`, account/admin components

- Customer orders:
  - **Done (partial):** dedicated `/account/orders/:id` route/page with status, items/totals, tracking refresh, compliance docs, invoice PDF download, reorder, cancel; basic history/messages (list+post), returns/exchanges/refunds lists, allowed-transitions display, and manual pay action (`WIRE_TRANSFER`) wired via `OrderService`.
  - **Done (2026-12-17):** online retry flow (Stripe/3DS/SEPA) via `PaymentFlowService` + Stripe Elements; manual orders show the admin-validation notice instead of calling the admin-only pay endpoint. **Missing:** live Stripe key/webhook validation, richer shipment timeline/page, exchange request form (return form is basic), server-side order filters beyond status chips (pagination now load-more 20/page).
- Customer quotes:
  - **Done (partial):** dedicated `/account/quotes/:id` detail route (view lines/totals, add to cart, convert to order with default shipping/payment payload); quotes list links to detail.
  - **Missing / contract-blocked:** customer quote PDF (no customer endpoint; only admin `GET /admin/quotes/{id}/pdf` exists), accept/decline, comments/attachments/history, server-side filters/pagination.
- Admin quotes create/edit load products via direct API calls in the component; centralize into a catalog service.

### Admin operations

Files: `src/app/core/services/admin-b2b.service.ts`, `src/app/features/admin/*`, `src/app/layout/admin-shell.component.ts`

- Admin shell only exposes pricing, customers, quotes, orders.
- Missing admin screens:
  - order lifecycle actions (validate, pack, ship, deliver, close, hold/release, review, partial ship/refund)
  - order messages, returns/exchanges, email resend
  - shipments/tracking admin
  - SLA (finance payments/disputes/reports/exports/report schedules now added in Phase 7)
  - taxes/shipping config/Boxtal/relays
  - inventory/warehouses/purchase orders/cycle counts
  - users roles/search/admins page
  - site settings editor
  - cache/system/moderation tools

## 6. Integration risks

1. **Demo interceptor drift:** it can mask real backend incompatibilities. Re-test all critical flows with `demoMode: false`. (Phase 1 added demo handlers for auth/profile/MFA/notification-preference endpoints; keep them aligned with real contract.)
2. **Idempotency coverage incomplete:** `src/app/core/http/idempotency.interceptor.ts` now covers selected checkout/cart/quote/admin order mutations, but still needs a full policy for remaining mutations (profile updates, auth actions where appropriate, admin CRUD, support actions).
3. **Direct component API calls:** `b2b-quotes.component.ts` still bypasses services/generated API patterns in places; centralize. (`verify-email` and `unsubscribe` now use service/generated API paths.)
4. **Backend pending work:** `BACKEND_TODO.md` / `FRONTEND_REMAINING.md` mention pricing CRUD semantics, quote repricing/send, KYB read model, checkout request completeness, binary responses/CORS/TLS. Confirm backend stability before wiring new UI.
5. **SQL seed script:** manual demo seed has been corrected iteratively; re-run against a freshly migrated DB and fix any remaining column mismatches before relying on it.

## 7. Roadmap

### Phase 0 — Scope freeze and endpoint matrix (P0)

**Goal:** decide what “implemented” means for this portal.

- Build an endpoint-to-screen matrix from `api-docs.json` (377 operations).
- Mark each tag/domain as `In UI`, `Deferred`, or `Backend-only`.
- Identify which roles can access each screen: buyer, admin, support, super-admin.
- Freeze the MVP scope before adding new generated API calls.

**Deliverables**
- `docs/endpoint-screen-matrix.md` (or a section in this file).
- Approved scope per role.

**Exit criteria**
- No ambiguity about which missing domains are expected in the frontend.

### Phase 1 — Auth and account self-service (P0) — **IN PROGRESS**

**Done (2026-12-14)**
- Added routes/components:
  - `/auth/register`
  - `/auth/forgot-password`
  - `/auth/reset-password`
  - `/auth/mfa-reset` (request + token confirm)
  - `/account/profile` (`ProfileSettingsComponent`)
- `AuthService` wired to generated API functions for register, verification request/confirm, password reset request/confirm, MFA reset request/confirm, profile patch, password change, email change, MFA setup/enable/reset, notification preferences get/set.
- Login UI now links to forgot password/register/MFA reset/verification resend.
- `verify-email` uses service/generated API and includes resend-verification action; `/auth/verify-email/request` route alias added.
- Demo interceptor extended for new auth endpoints and profile/MFA/notification-preference/address PATCH+bulk endpoints (demo-mode consistency).
- Idempotency interceptor extended for cart/quote/checkout mutations.
- Validation passed: `npx tsc --noEmit -p tsconfig.json`, `npm run build`, `npm test` (3 files / 10 tests).

**Remaining**
- `/auth/verify-email/request` route alias added (points to verify-email resend/confirm UI).
- `/account/settings` split (or keep merged into `/account/profile` by decision).
- `unsubscribe` now uses generated API function (`emailUnsubscribeControllerUnsubscribe`) via `Api.invoke`. (done)
- Real-backend validation for company create/VAT path; bulk address ops UI; KYB doc/status workflow.
- QR-code rendering for MFA setup (secret/URI shown).
- Real-backend smoke test (`demoMode: false`) for register/reset/verify/MFA/profile flows.

**Files touched**
`src/app/app.routes.ts`, `src/app/core/services/auth.service.ts`, `src/app/core/http/idempotency.interceptor.ts`, `src/app/core/demo/demo-backend.interceptor.ts`, `src/app/features/auth/*`, `src/app/features/account/profile-settings/*`, `src/app/layout/b2b-shell.component.ts`, `src/app/shared/components/icon.component.ts`.

**Acceptance (current)**
- UI flows compile and are wired to contract endpoints.
- Real-backend E2E confirmation still required.

### Phase 2 — Catalog discovery (P1)

- Add category tree navigation and root/child category pages.
- Add brand detail/slug page.
- Add tag/tag-group and attribute/option filters.
- Use media assets in product gallery; add variant-specific media.
- Use SEO slug/metadata where available.
- Align `/products/search-published` usage or remove demo-only route.

**Files**
`catalog.service.ts`, storefront catalog/product components, `app.routes.ts`, demo interceptor alignment.

**Acceptance**
- Product discovery works with real categories/brands/tags/attributes.
- No demo-only endpoint remains silently unmatched.

### Phase 3 — Cart, checkout and real payments (P0/P1)

- ~~Add guest cart support or explicit login gate~~ done (2026-12-15): mode-aware guest cart with login merge (see Cart section).
- ~~Wire coupon validation~~ done (2026-12-15) as far as the contract allows: no validate endpoint; couponCode already flows into pricing preview/checkout, and the checkout summary now displays the promotion discount. (Tax preview: legacy untyped endpoint deliberately skipped in favour of the typed pricing preview.)
- Replace hardcoded shipping/payment preview with user selection/backend offers.
- ~~Implement payment intent flow~~ done (2026-12-17, configuration-dependent): create/reuse intent, Stripe card/IBAN Elements confirmation with 3DS return URL, status polling, and return reconciliation. Live provider/webhook validation still requires real Stripe keys.
- Add checkout session recovery and idempotency for all mutations.

**Files**
`cart.service.ts`, `checkout.service.ts`, `payment.service.ts`, `checkout.component.ts`, `idempotency.interceptor.ts`.

**Acceptance**
- End-to-end checkout creates a validated order and payment with the real backend.
- Shipping/payment choices are not hardcoded.

### Phase 4 — Buyer post-purchase (P1) — **IN PROGRESS**

**Done (2026-12-15, partial)**
- Added customer order detail route `/account/orders/:id` (`OrderDetailComponent`) with status, line items/totals, tracking refresh, compliance documents, invoice PDF download, reorder, and cancel (allowed-status guard in UI).
- Orders list links to the detail page.
- `OrderService` expanded with contract-backed methods for history, messages (list/post), returns, exchanges, refunds, allowed transitions, manual pay (`WIRE_TRANSFER`), and return/exchange request creation.
- Return/exchange forms now select quantities per order line (clamped to the ordered quantity), accept reason/notes, and require a replacement product ID for each selected exchange line.

**Remaining (phase)**
- ~~Order history/messages/returns/exchanges/refunds list~~ basic UI added on order detail (history, messages post/list, returns/exchanges/refunds lists) — needs real-backend validation.
- ~~Pay/retry payment and backend-allowed transitions display~~ online Stripe/3DS/SEPA retry + allowed transitions display added; admin manual-payment validation added on `/admin/orders`. Live provider/webhook validation still pending.
- ~~Return request basic form added on order detail (first item / qty 1); exchange request service method added (no UI yet).~~ Replaced with per-line quantity selection for returns and exchanges, optional reason/notes, and per-exchange replacement product IDs; clamped to ordered quantities. Real-backend validation pending.
- ~~Shipment detail page / richer tracking timeline.~~ enriched customer tracking timeline (method, link, ETA, delivery date, last sync, status/location events) and `/admin/shipments` view.
- Server-side order filters remain unavailable in the customer contract (`GET /orders/my/page` supports only currency/page/size/sort); current status chips are client-side.
- Quote detail actions: PDF, accept/decline, comments, attachments, history; quote filters/pagination.

- Add `/account/orders/:id` detail route with timeline/status/allowed transitions.
- Add order history, messages thread, returns/exchanges requests, refunds list, pay/retry.
- Add shipment detail/tracking page.
- Add server-side filters/pagination.
- Add customer quote PDF, accept/decline, comments/attachments/history, detail route.

**Files**
`order.service.ts`, `quote.service.ts`, `features/account/orders/*`, `features/account/quotes/*`, `app.routes.ts`.

**Acceptance**
- Buyer can complete the full post-purchase journey without admin intervention.

### Phase 5 — Admin operations MVP (P1/P2) — **IN PROGRESS (partial)**

**Done (2026-12-15, partial)**
- `src/app/core/services/admin-b2b.service.ts`: added contract-backed order lifecycle actions (validate/pick/pack/ship/deliver/close/hold/release), allowed-transitions fetch, admin order messages (list/post), returns/exchanges list + lifecycle actions (return approve/reject/receive/refund; exchange approve/reject/process/ship/complete/cancel), email resend (order confirmation/invoice/shipment/allowed-types + generic resend by type), order refund, manual review, and admin shipments/tracking/sync.
- `src/app/features/admin/b2b-orders/b2b-orders.component.ts`: admin can load allowed transitions and run lifecycle actions (ship with carrier/tracking, hold/manual review), view/post order messages, resend confirmation/invoice/shipment/first-allowed-type, manage returns (approve/reject/receive/refund) and exchanges (approve/reject/process/ship/complete/cancel), view order shipments + sync tracking, trigger full order refund, and validate manual payments (`markOrderPaid`, method selectable via `ManualPaymentRequest`) on payable orders.
- `src/app/core/services/payment.service.ts`: added payment-intent creation wrapper (`POST /api/v1/payments/{orderId}/intent`). `payment-flow.service.ts`/`stripe.service.ts` now handle browser-side card/IBAN confirmation and status polling; customer order detail retries online payments through that flow instead of calling the admin-only `/orders/{id}/pay` endpoint.
- `src/app/core/services/admin-b2b.service.ts`: also added partial ship/refund, fraud review, shipment get/update/void/add-tracking-event/quote-rates, users roles list/change, and admin site-settings get/update.
- `src/app/features/admin/b2b-orders/b2b-orders.component.ts`: adds partial ship (line quantities + carrier/tracking), partial refund (amount/reason/reference), fraud review, dynamic email-type selection + arbitrary type resend, shipment void + add tracking event, and status-specific guards for lifecycle actions driven by allowed transitions (loaded on select).
- `src/app/features/admin/b2b-users/b2b-users.component.ts` (`/admin/users`): user search/filter, role change, enable/suspend toggle.
- `src/app/features/admin/b2b-settings/b2b-settings.component.ts` (`/admin/settings`): site-name/tagline/legal-name/logo/favicon editor using generated admin site-settings endpoints.
- `src/app/features/admin/b2b-shipments/b2b-shipments.component.ts` (`/admin/shipments`): dedicated shipment view (get by ID, list by order, update metadata, void, add tracking event). Rate quotes can be simulated with MANUAL/CHEAPEST/FASTEST strategy, inspected (provider, ETA, warehouse, split shipment), selected, and used to ship the order through `ShipOrderRequest.selectedRateId` / `rateSelectionStrategy`. Also includes a shipping key/value config editor, read-only Boxtal config, Boxtal connection test/relay sync, and relay lookup by country/postal code.
- Admin order returns/exchanges now show reason/notes/items/adjustment/replacement/restock info; each allowed e-mail type has a dedicated resend button.
- Admin refund history (`GET /api/v1/orders/{id}/refunds`) is shown per order with amount/status/reason/reference/date; full and partial refund forms expose contract-backed `restockToInventory` / `restockAsDamaged` flags, and `resend-refund-notification` is wired.
- `src/app/core/demo/demo-backend.interceptor.ts`: aligned demo handlers for admin order lifecycle/messages/resend/returns-exchanges/shipments/tracking/partial-ops/refund-history/payment-intent/users/roles/site-settings.

**Remaining**
- Refund history filters are contract-blocked (`GET /orders/{id}/refunds` accepts only `id`); return-refund restock flags are also unavailable because `POST /admin/orders/returns/{id}/refund` has no body.
- Label purchase as a separate action is contract-blocked (there is no dedicated label endpoint); the selected rate is applied through the existing order ship endpoint. Admin order messages polish remains.

**Files**
`admin-b2b.service.ts`, new admin services/components, `admin-shell.component.ts`, `app.routes.ts`.

**Acceptance**
- Admin can process an order from validation to shipment without leaving the portal.

### Phase 6 — Support/CRM (P2) — **IN PROGRESS (partial)**

**Done (2026-12-15, partial)**
- Contact page (`POST /api/v1/contact`) and authenticated ticket flows (`/account/support`) wired through `SupportTicketService`; ticket list uses the contract's `page`/`size`/`sort` parameters with sort/page-size selectors, navigation, and totals.
- Admin ticket inbox/thread/status/assign (`/admin/support`) wired through `AdminSupportService`; inbox now uses the contract's `page`/`size`/`sort` parameters with sort/page-size selectors, navigation, and totals.
- `src/app/features/admin/b2b-support-orders/b2b-support-orders.component.ts` (`/admin/support-orders`): contract-backed support order console built from generated `support-orders` endpoints — paged order list/search, order + customer detail, status history, order messages/reply, paged returns/exchanges, and refund (amount/currency/reason/reference + restock flags) with idempotency key.
- `src/app/core/services/admin-support.service.ts`: added support-order service methods/signals alongside ticket methods.
- Demo interceptor handlers added for all support-order endpoints; validation: `tsc`, `npm test`, `npm run build` pass.
- Support order list uses the contract's `page`/`size`/`sort` query parameters: sort selector, 10/20/50/100 page-size selector, previous/next navigation, page/total indicators, and refresh. Local search filters only the current page (the endpoint has no search parameter).
- `src/app/core/auth/role.guard.ts`: added `backOfficeGuard`/`supportGuard` plus shared `adminRoles`/`supportRoles`. Admin-only routes keep `adminGuard`; ticket and support-order routes accept `ROLE_SUPPORT` and admins. `AdminShellComponent` filters nav by role, labels the session role, and skips admin data loading for support users. `/admin` redirects admins to pricing and support users to tickets.

**Remaining**
- Real-backend smoke for support ticket/order flows; server-side search/filtering is contract-blocked for the support order list (`GET /support/orders/page` exposes only `page`, `size`, `sort`).
- ~~Confirm backend authority mapping for `ROLE_SUPPORT` on support-order endpoints~~ resolved (2026-12-15): `SupportOrderController` is class-level `@PreAuthorize("hasAnyRole('SUPPORT', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN')")`, matching the frontend support policy (the frontend additionally excludes moderators from support-order pages — stricter than the backend, harmless). Admin tickets (`AdminTicketController`) are `hasRole('ADMIN')`; empirically a `ROLE_SUPER_ADMIN` token gets 200 there too (backend authority mapping), and the frontend `adminGuard` covers both. Login rate-limiting note from smoke testing: repeated failed logins trigger a sticky `RATE_LIMITED` response.

**Files**
`support-ticket.service.ts`, `admin-support.service.ts`, `contact.component.ts`, `support-tickets.component.ts`, `b2b-support.component.ts`, `b2b-support-orders.component.ts`, `role.guard.ts`, `admin-home.component.ts`, `admin-shell.component.ts`, routes, nav entry.

**Acceptance**
- Support role can handle a ticket end-to-end.

### Phase 7 — Back-office breadth (P3) — **IN PROGRESS (partial)**

Implement only what the product scope requires:

- Catalog admin/CMS: products, variants, categories, brands, tags, attributes, media, documents, SEO.
- Inventory/warehouse: stock, warehouses, purchase orders, cycle counts.
- Shipping admin: config, relays, Boxtal, shipments.
- Finance: payments, disputes, reports, exports, SLA.
- Moderation, system, cache, health, taxes.

**Done (2026-12-15, partial)**
- `src/app/core/services/admin-finance.service.ts`: contract-backed wrappers for paged admin payments/disputes, dispute evidence submission, revenue/settlement/payout reports, dashboard/product/abandoned-cart reports, CSV/XLSX export, and paged report schedules (create/toggle/delete via generated admin-reports endpoints).
- `src/app/features/admin/b2b-finance/b2b-finance.component.ts` (`/admin/finance`): period-driven reports, dashboard/product/cart KPIs, paged payments and disputes, evidence key/value editor with submit flag, report download, and a schedule panel (report type restricted to the backend job's supported `dashboard`/`products`/`promotions`, frequency `daily`/`weekly`/`monthly`, recipient/format, active toggle, delete). All monetary values use minor-unit DTO fields formatted at the UI boundary.
- Pricing page (`/admin/pricing`) extended: promotions (paged list + create honoring backend rules — PERCENTAGE `value` 0–100, FIXED_AMOUNT `valueMinor`+currency, FREE_SHIPPING neither; backend has no promotion update/delete), read-only currency rates, paged multi-prices, and unfiltered orders export CSV/XLSX/JSON (generated client cannot transmit the backend's per-field filter binding — noted in UI and service code).
- `app.routes.ts`/`admin-shell.component.ts`: admin-only finance route and nav entry (card icon).
- Demo interceptor handlers added for all wired finance/report endpoints (including mutable demo schedules); validation: `tsc`, `npm test`, and `npm run build` pass.

**Remaining**
- `src/app/core/services/admin-inventory.service.ts` + `/admin/inventory` (`b2b-inventory.component.ts`, admin-only route/nav): read-only warehouses/stock views via generated inventory endpoints (list warehouses, warehouse stock, product stock).
- `src/app/core/services/admin-taxes.service.ts` + `/admin/taxes` (`b2b-taxes.component.ts`, admin-only route/nav): paged tax-rate table with create/edit/delete form (name, country/state/city, rate %, tax code, shipping applicability, active flag).
- Inventory mutations added: `adjustStock` (sends `Idempotency-Key`), `setProductStock`, and `transferStock` in `AdminInventoryService`, with per-row adjust panel (new quantity + required reason + optional reference) and set-stock/transfer forms on `/admin/inventory`. Demo stock rows are cached so mutations persist across reloads. Stock-policy updates (`PATCH /inventory/stock/{stockId}/policy`, per-row panel) and manual reservation (`POST /inventory/stock/reserve` with a fresh `Idempotency-Key`; the UI resolves each line's product/variant to build full `OrderItemDto`s — name/price/total — since the backend allocates the warehouse automatically and reservations expire after 24 h) are also wired, completing the inventory endpoint surface in the UI.
- Purchase orders + cycle counts added to `/admin/inventory`: paged PO list, create form (dynamic lines; unit cost entered in major units and converted to `unitCostMinor` at the boundary), receive panel grouped by product and capped at remaining quantity (backend rejects over-receipt; receiving also stocks-in at the PO warehouse). Cycle counts: create snapshots the warehouse stock, completion entry per line (expected vs counted + optional note) with an explicit warning that validation adjusts stock to counted quantities. Demo state (warehouses/stock/taxes/POs/cycle counts) moved to module scope so it persists across requests.
- `src/app/core/services/admin-catalog.service.ts` + `/admin/catalog` (`b2b-catalog.component.ts`, admin-only route/nav): paged product list (`GET /products`, page-local name/SKU filter since the endpoint has no search param) with publish/unpublish/archive and schedule publish/unpublish/clear-schedule actions (backend lifecycle transitions are unguarded except restore-on-deleted, so restore is deliberately not offered). Schedule panel uses `datetime-local` converted to ISO; status only changes when the server job runs.
- Categories/brands admin added to `/admin/catalog`: indented category tree with create (root via `POST /categories`, child via `POST /categories/{parentId}/children`), edit, delete (with explicit "also delete subcategories" confirm panel), and move (to root or another parent; the move picker excludes only the category itself, backend/descendant errors surface as toasts). Brands: create/edit/delete with required name+slug. Demo state is a mutable module-level category tree (flat `/categories` derives from it) plus brand CRUD on demo state.
- Tags/tag-groups admin added to `/admin/catalog`: grouped tag list (tags fetched via `GET /tags` and bucketed client-side by `groupId`; orphan tags shown separately), group create/edit/delete, tag create/edit/delete (group picker), and up/down reordering for both groups and tags within a group (`POST /tag-groups/reorder`, `POST /tags/group/{groupId}/reorder`). Demo state is a mutable two-group tag taxonomy seeded from demo product tag names.
- Attribute sets/attributes admin added to `/admin/catalog`: sets list (embedded attributes), create/edit via attribute checklist (≥1 required, backend rejects duplicates/unknown ids), delete; attributes table + form (name, type enum, display order, dynamic options editor with value/label/color-hex for COLOR/display-order/active — attribute update replaces the whole option list, verified in `AttributeService.update`). Contract nuance: the backend resolves set membership from attribute `id`s, but the generated `AttributeDtoRequest` type has no `id` field; the service includes ids in the runtime payload via a documented cast (backend controller deserializes full `AttributeDto`). Standalone attribute-option endpoints are not exposed separately since attribute update covers options. Demo seeds 3 attributes/2 sets with full CRUD handlers. Media attach flows in the product/category panels now offer a type-filtered media library picker (`GET /media/type/{type}` via `MediaApiService.listByType`) alongside the manual UUID input.
- Product create/edit/delete added to `/admin/catalog`: core-fields form (name/SKU/brand/status, currency, price & cost entered in major units → converted to `*Minor`, stock, MOQ/step, tax rate/code, description, attribute-set picker, categories multi-check, comma-separated tag names, dimensions/weight/packaging, featured/best-seller/new-arrival). Verified against `ProductService.update`: the endpoint **clears attribute values and translations when omitted**, so edit loads the full product and round-trips `attributeValues`/`translations`/`documents` unchanged; variants/media are mapper-ignored on update and stay intact. Delete is the backend soft-delete (blocked server-side when orders/cart lines reference the product). Import/sync endpoints are `SUPER_ADMIN`-only and deliberately not offered to ADMIN users.
- Variants admin added: per-product panel on `/admin/catalog` (button on each row) listing all variants (incl. inactive) with create/edit/delete and up/down reordering. Form: SKU/barcode, price (major → `priceMinor`; empty inherits product price — backend `effectivePrice` returns null), stock (synced to warehouse rows server-side), MOQ/step, weight, display order, active flag, and attribute rows constrained to the product's attribute set (value picker from options for DROPDOWN/COLOR/SIZE, free text otherwise; backend rejects duplicates, unknown options, and duplicate attribute combinations). Variant documents are mapper-ignored on variant write, so they are managed via the dedicated document endpoints: the variant edit panel now lists the editing variant's documents (add by type/title/code/mediaId with last-upload shortcut, download, delete), backed by `POST /product-variants/{variantId}/documents`. Demo handlers keep a per-variant document map (overlaid on the variant list). Catalog sync (`POST /products/sync`, SUPER_ADMIN) is also wired next to import, gated to `ROLE_SUPER_ADMIN` like the import section.
- Media & documents admin added: per-product "Médias" panel on `/admin/catalog` — gallery list (thumbnail/preview badge, caption inline edit, set-primary, up/down reorder, remove), multipart upload (`POST /media/upload`, ADMIN) with type/alt-text and optional immediate linking, attach-by-media-UUID, and product documents (list/download/delete; add by type/title/code/mediaId, with a shortcut to reuse the last uploaded file). Variant-level documents remain unwired (product-level only). Demo media/documents are persistent per-product maps seeded from the previous gallery/document fixtures; demo upload stores asset metadata from the multipart form.
- Product export added to `/admin/catalog`: CSV/XLSX/JSON downloads (`GET /products/export`, ADMIN) plus the import CSV template (`GET /products/import/template`) and **import upload** gated to `ROLE_SUPER_ADMIN` in the UI (backend `POST /products/import` is `SUPER_ADMIN`), showing imported/failed counts and per-line errors. Sync (`POST /products/sync`, SUPER_ADMIN) is wired beside import for `ROLE_SUPER_ADMIN` sessions.
- System/moderation page added: `AdminSystemService` + `/admin/system` (`b2b-system.component.ts`) behind a new `moderationGuard` (`ROLE_MODERATOR` + admins, matching `ModerationController`'s `@PreAuthorize`). Health dashboard from `GET /health` (status/version/environment/uptime, dependencies with latency/messages, JVM memory, order counters); moderation is read-only (paged orders with status-history detail, paged messages with full-text detail — no approve/reject actions exist in the controller). Caches use `CacheAdminController` (`SUPER_ADMIN` class-level): names list + per-cache/all eviction, section hidden unless the user has `ROLE_SUPER_ADMIN`. Demo: health payload, moderation from demo orders/messages, cache names/evict, and a `superadmin@…` demo login mapping to `ROLE_SUPER_ADMIN` so the cache section is reachable in demo mode.
- SLA admin added to `/admin/system` (visible only to ADMIN/SUPER_ADMIN; backend is class-level `hasRole('ADMIN')`): KPI cards (unresolved breach count, config/breach totals), paged config list + create/edit/delete form (order-status enum, threshold/escalation minutes, priority, active), paged breaches with resolve flow (optional notes → `POST /breaches/{id}/resolve`). Correction to an earlier note: SLA endpoints do exist (`/admin/sla/...`) — an initial keyword scan missed them.
- Real-backend smoke for finance/report exports, dispute evidence submission, and scheduled-report sending (job is gated by the backend `app.reports.enabled` flag).

**Acceptance**
- Each added domain has a service, route, nav entry, loading/empty/error states, and a documented role policy.

### Phase 8 — Hardening and E2E (continuous)

- Run `demoMode: false` E2E for auth, catalog, cart, checkout, orders, quotes, admin pricing/orders/shipments/users/settings, support tickets/support orders.
- Real-backend smoke (2026-12-15, API-level via curl + dev proxy, no browser automation): backend at `localhost:8888` with demo seed responded correctly for login (business + admin), profile, cart get/validate/pricing-preview, guest cart, public search/categories/tree/site-settings, admin products/modéré orders list, and SEO slug lookup (404 for unseeded slugs). Dev proxy verified: `BACKEND_URL=http://localhost:8888 npm start` serves the app and forwards `/api` correctly. Findings (backend-side, frontend already tolerant/gated): (1) adding a variant item returned `INTERNAL_ERROR` yet persisted the line, and cart validation then reported available stock 0 despite variant stock 420 — backend availability/allocation quirk to fix server-side; (2) `/api/v1/health` is `SUPER_ADMIN`-only (frontend health card now gated accordingly); (3) seeded DB has no warehouses, orders, tags, product media, or SEO entries — those admin pages show empty states until data is created; (4) `GET /tags` returns 403 for `ROLE_BUSINESS` (admin-only, already documented). A wider read-only sweep with the admin token returned 200 for every admin list endpoint the frontend uses (taxes, promotions, currency rates, multi-prices, SEO, SLA configs/breaches/count, moderation messages, replenishment, reconciliation, waves, pickup relays, media by type, reports dashboard, payments, disputes); business-token checks passed for brands/locales/currencies/facets. `ROLE_SUPPORT` mapping resolved from source (see Phase 6). Write-path smoke (2026-12-15, reversible test records, cleaned up afterwards): product create/delete 200; attribute create with nested options requires `active` on options (omitting it 409s — the frontend always sends it); attribute-set create/update requires **full nested attribute objects** (id-only payloads fail 422 on name/type validation — `AdminCatalogService` now sends the loaded attribute DTOs, verified live). SEO entries enforce metaTitle 30–60 and metaDescription 120–160 chars when present (frontend form now validates/hints accordingly). Second write-path smoke (2026-12-15, reversible test records cleaned up): SEO create→slug-resolve→delete, category create/child/delete, and checkout session create/get/review all returned 200 with the exact payloads the frontend sends; guest-cart variant add reproduces the same backend 500+persist/availability-0 quirk as the authenticated cart. Browser check (2026-12-15): headless Firefox screenshot of `/catalog` against the real backend shows the app shell and loading skeletons correctly, but Firefox captures at page load before API rendering completes, and no CDP/browser-automation tooling is available in this environment — data-state rendering is therefore verified at the API/proxy level (exact frontend search/facets/brands requests return 200 with content through the dev proxy) rather than visually. Full browser-driven E2E journeys still pending.
- Cart add/stock fix (2026-12-17, backend): the seeded catalog has `product_variant.stock` but no `stock` (warehouse) rows; `CartService` treated availability as 0 and returned `INVALID_STATE` (“Insufficient stock … Available: 0”) for `Créoles lisses 316L — 20 mm` and `Fermoir magnétique 316L — finition or`. Cart add/validate/quick-order now mirror `ProductMapper.resolveAvailableStock` and fall back to legacy variant stock when no warehouse rows exist (warehouse rows and reservation-aware availability remain authoritative when present). Also annotated cart add/remove methods `@Transactional` so the returned cart DTO is mapped inside an open session (previously a lazy-init `INTERNAL_ERROR` after the line was persisted). Smoke against `localhost:8888`: guest add 200 for both products, variant add 200, validate `valid:true`, over-limit add still 409. Added `CartServiceStockTest`; backend full suite 306 tests, 0 failures/errors, 1 skipped. Checkout still requires active warehouses + warehouse stock rows (seeded DB has none) — server-side allocation was intentionally not changed.
- Stripe/admin pay slice (2026-12-17): added lazy `StripeService` (Stripe.js `card`/`iban` Elements, `confirmPayment` with `if_required` redirect to `/checkout/payment-return?orderId=…`), extended `PaymentFlowService` (intent reuse per logical attempt, return reconciliation, polling, stale-success guard, element lifecycle), wired checkout + `/account/orders/:id` retry forms, and added admin manual-payment validation on `/admin/orders` via the contract's admin-only `POST /orders/{id}/pay` with selectable `ManualPaymentRequest.method`. Demo pay handler now records the selected method. `environment.stripePublishableKey` is empty by default, so the UI shows an explicit notice instead of a dead card form; real provider/webhook validation remains pending. Validation: `npx tsc --noEmit -p tsconfig.json`, `npm run build`, `npm test -- --watch=false` (52 tests) all pass.
- Remove or align demo-only endpoints. Audited (2026-12-15): an automated path-by-path comparison of demo interceptor handlers vs the V10 spec found no dead literal paths; two regex handlers were mismatched and fixed — generic email resend now matches the real `/admin/orders/{orderId}/emails/resend` (previously `/resend-email`, which would have 404'd in demo), dedicated resend-notification endpoints gained handlers, and a dead bare `GET /admin/quotes/{id}` handler (no such endpoint) was removed.
- Extend idempotency/error-handling policy to all mutations. Audited (2026-12-15): every backend `@Idempotent` endpoint (checkout confirm, order create/pay, payment intent, admin refunds ×3, support refund, stock reserve/adjust) is covered either by the interceptor path list or an explicit service-level `Idempotency-Key`; no gaps found.
- Add unit tests for service mappings and minor-unit conversions. Done partially (2026-12-15): `format.spec.ts` now covers zero-/three-decimal currencies (JPY/BHD), rounding, null handling, and unknown-currency fallback; the display formatter now uses the currency's real fraction digits instead of a hardcoded 2 (matching backend `Currency.getDefaultFractionDigits`) and falls back to EUR formatting on invalid codes instead of throwing. 38 tests pass overall (incl. guest-cart, role-guard, checkout, catalog-admin and storefront catalog logic tests).
- Add component tests for critical forms and error states. Service-level tests added for the guest-cart flow (`cart.service.spec.ts`: guest endpoints + session persistence, user endpoints when authenticated, guest pricing-preview skip, and login merge via a flushable fake effect scheduler — the app is zoneless and has no TestBed setup, so tests use a manual injector) and the role guards (`role.guard.spec.ts` with the real `AuthService` over seeded localStorage: login redirect with returnUrl, admin/support/moderation matrices), plus checkout shipping-offer mapping (`checkout.service.spec.ts`: SERVER standard/express offers with minor→major price conversion, relay offer in pickup mode, missing-address short-circuit, error state), catalog-admin category logic (`b2b-catalog.component.spec.ts`: tree flattening depths, root/child sibling reorder endpoint selection, boundary no-ops) and storefront catalog filtering (`catalog.component.spec.ts`: tree flattening, jewelry/beauty universe filtering, real-UUID fallback, flat-list fallback). 38 tests pass.
- Re-run:
  ```bash
  npx tsc --noEmit -p tsconfig.json
  npm run build
  npm test
  ```

## 8. File map

| Area | Key files |
|---|---|
| Contract | `/api-docs.json`, `/openapi/api-docs.json` |
| Generated client | `src/app/api/**` (regenerate, never hand-edit) |
| App wiring | `src/app/app.config.ts`, `src/app/app.routes.ts` |
| Config | `src/environments/*.ts`, `proxy.conf.js`, `angular.json` |
| Services | `src/app/core/services/*.ts` |
| HTTP concerns | `src/app/core/auth/auth.interceptor.ts`, `src/app/core/http/idempotency.interceptor.ts` |
| Demo | `src/app/core/demo/demo-data.ts`, `demo-backend.interceptor.ts` |
| Formatting/money | `src/app/core/utils/format.ts` |
| Features | `src/app/features/**` |
| Layout/nav | `src/app/layout/b2b-shell.component.ts`, `admin-shell.component.ts` |
| Existing notes | `FRONTEND_REMAINING.md`, `BACKEND_TODO.md` |

## 9. Decisions needed (Phase 1 follow-up / next phases)

1. Is self-registration allowed for B2B users, or invite-only via admin?
2. Which payment methods are truly supported in production (card, SEPA, manual transfer)?
3. Is guest checkout in scope?
4. Which admin domains are required for the first ops release?
5. Should the admin portal include a dashboard/overview, and which KPIs?
6. Are ticket/support screens in scope for this frontend or handled by a separate tool?

## 10. Definition of done for any new frontend implementation

- Generated API function used; no raw URL unless absolutely necessary.
- Service method added instead of direct component API calls.
- DTO fields match the current spec, including `*Minor` money fields and `currency`.
- Loading, empty, error, and unauthorized states implemented.
- Role-based access matches the backend.
- Demo interceptor/fixtures updated if the route/shape is used in demo mode.
- `tsc`, `ng build` (strict templates), and `npm test` pass.
- Real-backend smoke test documented with request/response examples.

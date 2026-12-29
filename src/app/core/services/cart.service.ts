import { tr } from '../i18n/translation.service';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Observable, catchError, finalize, forkJoin, of, switchMap, tap } from "rxjs";
import { AuthService } from './auth.service';
import { LocaleService } from './locale.service';
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  CartDto,
  CartValidationResult,
  CheckoutPricingPreviewDto,
  QuickOrderItemResult,
  QuickOrderResponse
} from '../../api/models';
import { cartControllerAddItem as addItem } from '../../api/fn/cart/cart-controller-add-item';
import { cartControllerEmptyItems as emptyItems } from '../../api/fn/cart/cart-controller-empty-items';
import { cartControllerGetUserCart as getUserCart } from '../../api/fn/cart/cart-controller-get-user-cart';
import { cartControllerPreviewPricing as previewPricing } from '../../api/fn/cart/cart-controller-preview-pricing';
import { cartControllerQuickOrder as quickOrder } from '../../api/fn/cart/cart-controller-quick-order';
import { cartControllerRemoveItem as removeItem } from '../../api/fn/cart/cart-controller-remove-item';
import { cartControllerValidateCart as validateCart } from '../../api/fn/cart/cart-controller-validate-cart';
import { cartControllerGetGuestCart as getGuestCart } from '../../api/fn/cart/cart-controller-get-guest-cart';
import { cartControllerAddItemGuest as addItemGuest } from '../../api/fn/cart/cart-controller-add-item-guest';
import { cartControllerRemoveItemGuest as removeItemGuest } from '../../api/fn/cart/cart-controller-remove-item-guest';
import { cartControllerEmptyItemsGuest as emptyItemsGuest } from '../../api/fn/cart/cart-controller-empty-items-guest';
import { cartControllerValidateGuestCart as validateGuestCart } from '../../api/fn/cart/cart-controller-validate-guest-cart';
import { productVariantControllerGetById as getById } from '../../api/fn/product-variants/product-variant-controller-get-by-id';
import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor } from '../utils/format';
import { CartLineView, QuickOrderFeedback } from '../models/ui.models';

const GUEST_SESSION_KEY = "holyeye_guest_session_id";
const COUPON_KEY = "holyeye_cart_coupon";

@Injectable({ providedIn: "root" })
export class CartService {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly locale = inject(LocaleService);
  private currencyCode(): string {
    return this.locale.currency() || 'EUR';
  }
  private readonly cartMode = signal<"guest" | "user">("guest");

  readonly cart = signal<CartDto | null>(null);
  readonly loading = signal(false);
  readonly mutating = signal(false);
  readonly error = signal<string | null>(null);
  readonly validation = signal<CartValidationResult | null>(null);
  readonly preview = signal<CheckoutPricingPreviewDto | null>(null);
  /** Promotion code typed in the cart. It is kept for the tab session and used again in checkout. */
  readonly couponCode = signal<string>(readStoredCoupon());
  readonly couponError = signal<string | null>(null);
  readonly lastQuickOrder = signal<QuickOrderFeedback[]>([]);
  private readonly variantConstraints = signal<Record<string, { minOrderQuantity: number; quantityStep: number }>>({});

  readonly itemCount = computed(() =>
    (this.cart()?.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0)
  );
  readonly lineCount = computed(() => (this.cart()?.items ?? []).length);
  readonly isEmpty = computed(() => this.lineCount() === 0);
  readonly totalHt = computed(() =>
    minorToMajor(this.cart()?.totalMinor, this.cart()?.currency ?? undefined) ?? 0
  );
  readonly totalTtc = computed(() =>
    minorToMajor(this.cart()?.totalIncludingTaxMinor, this.cart()?.currency ?? undefined) ?? 0
  );
  readonly totalTax = computed(() =>
    minorToMajor(this.cart()?.totalTaxMinor, this.cart()?.currency ?? undefined) ?? 0
  );
  readonly reverseCharge = computed(() => Boolean(this.cart()?.reverseChargeApplied));
  readonly reverseChargeNotice = computed(() => this.cart()?.reverseChargeNotice ?? '');
  readonly lines = computed<CartLineView[]>(() =>
    (this.cart()?.items ?? []).map((item) => ({
      id: item.id ?? `${item.product?.id}-${item.productVariantId ?? "base"}`,
      productId: item.product?.id ?? '',
      variantId: item.productVariantId ?? undefined,
      name: item.name ?? item.product?.name ?? '',
      sku: item.product?.sku ?? '',
      quantity: item.quantity ?? 0,
      unitPrice: minorToMajor(item.priceMinor, item.currency ?? undefined) ?? 0,
      unitPriceIncludingTax:
        minorToMajor(item.priceIncludingTaxMinor, item.currency ?? undefined) ?? 0,
      subtotal: minorToMajor(item.subtotalMinor, item.currency ?? undefined) ?? 0,
      subtotalIncludingTax:
        minorToMajor(item.subtotalIncludingTaxMinor, item.currency ?? undefined) ?? 0,
      taxRate: item.taxRate ?? item.product?.taxRate ?? 20,
      minOrderQuantity: item.productVariantId
        ? item.minOrderQuantity ?? this.variantConstraints()[item.productVariantId]?.minOrderQuantity ?? item.product?.minOrderQuantity ?? 1
        : item.minOrderQuantity ?? item.product?.minOrderQuantity ?? 1,
      quantityStep: item.productVariantId
        ? item.quantityStep ?? this.variantConstraints()[item.productVariantId]?.quantityStep ?? item.product?.quantityStep ?? 1
        : item.quantityStep ?? item.product?.quantityStep ?? 1,
      imageTag: item.product?.brandName ?? tr("Holyeye"),
      stock: item.product?.stock ?? 0
    }))
  );

  constructor() {
    // Client-side merge at login: the contract has no merge endpoint, so guest
    // lines are replayed into the user cart, then the guest cart is cleared.
    let wasGuest = !this.auth.isAuthenticated();
    effect(() => {
      const authenticated = this.auth.isAuthenticated();
      if (authenticated && wasGuest) {
        wasGuest = false;
        this.migrateGuestCart();
      } else if (!authenticated) {
        wasGuest = true;
        // Déconnexion : ne jamais conserver le panier/aperçu de l'utilisateur précédent.
        untracked(() => {
          if (this.cartMode() === "user") {
            this.cart.set(null);
            this.preview.set(null);
            this.validation.set(null);
            this.cartMode.set("guest");
          }
        });
      }
    });
  }

  readonly isGuest = computed(() => !this.auth.isAuthenticated());

  private guestSessionId(create = true): string | null {
    try {
      const existing = localStorage.getItem(GUEST_SESSION_KEY);
      if (existing) return existing;
      if (!create) return null;
      const created = randomUuid();
      localStorage.setItem(GUEST_SESSION_KEY, created);
      return created;
    } catch {
      return create ? randomUuid() : null;
    }
  }

  private hasGuestSession(): boolean {
    try {
      return Boolean(localStorage.getItem(GUEST_SESSION_KEY));
    } catch {
      return false;
    }
  }

  private clearGuestSession(): void {
    try {
      localStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // storage unavailable: nothing to clear
    }
  }

  private applyCart(cart: CartDto, mode: "guest" | "user"): CartDto {
    const normalized = normalizeCart(cart);
    this.cartMode.set(mode);
    this.cart.set(normalized);
    this.hydrateVariantConstraints(normalized);
    this.fetchPricingPreview();
    return normalized;
  }

  private migrateGuestCart(): void {
    if (!this.hasGuestSession()) return;
    const sessionId = this.guestSessionId(false);
    if (!sessionId) return;
    const guestHeaders = { 'X-Guest-Session-Id': sessionId, currency: this.currencyCode() };
    let failed = 0;
    this.api.invoke(getGuestCart, guestHeaders).pipe(
      switchMap((guestCart) => {
        const items = (guestCart.items ?? []).filter((item) => item.product?.id);
        if (items.length === 0) return this.api.invoke(emptyItemsGuest, guestHeaders);
        // Chaque ligne est indépendante : une ligne rejouée avec succès est retirée du panier invité,
        // une ligne en échec y reste (rien n'est perdu) et l'utilisateur en est averti.
        return forkJoin(
          items.map((item) => {
            const productId = item.product?.id as string;
            const quantity = item.quantity ?? 1;
            const productVariantId = item.productVariantId || undefined;
            return this.api.invoke(addItem, { body: { productId, quantity, productVariantId } }).pipe(
              switchMap(() =>
                this.api
                  .invoke(removeItemGuest, { ...guestHeaders, productId, quantity, productVariantId })
                  .pipe(catchError(() => of(null)))
              ),
              catchError(() => {
                failed += 1;
                return of(null);
              })
            );
          })
        );
      })
    ).subscribe({
      next: () => {
        if (failed === 0) this.clearGuestSession();
        this.load(true);
        if (failed > 0) {
          this.error.set(
            tr("Certains articles de votre panier invité n’ont pas pu être transférés. Ils sont conservés, réessayez après connexion.")
          );
        }
      },
      error: () => this.load(true)
    });
  }

  /**
   * Re-reads the cart without any loading flag or error banner. Used to pick up changes made
   * from another device or tab (payment, empty cart). Skipped while a local change is running.
   */
  private ignoreRemoteUntil = 0;

  /**
   * The payment succeeded: the cart is emptied by the server when its webhook arrives, which
   * can take a few seconds. Show it empty right away and ignore background refreshes meanwhile.
   */
  clearAfterPayment(): void {
    this.ignoreRemoteUntil = Date.now() + 60_000;
    this.cart.set(null);
  }

  refreshQuietly(): void {
    if (this.mutating() || this.loading() || Date.now() < this.ignoreRemoteUntil) return;
    const mode = this.isGuest() ? "guest" : "user";
    if (mode === "guest") return; // a guest session only lives in this browser
    this.api.invoke(getUserCart, { currency: this.currencyCode() }).subscribe({
      next: (cart) => {
        if (!this.mutating()) this.applyCart(cart, mode);
      },
      error: () => undefined
    });
  }

  load(force = false): void {
    const mode = this.isGuest() ? "guest" : "user";
    if (this.cart() && !force && this.cartMode() === mode) return;
    if (!force && Date.now() < this.ignoreRemoteUntil) return;
    this.loading.set(true);
    this.error.set(null);
    const request$ = mode === "guest"
      ? this.api.invoke(getGuestCart, { 'X-Guest-Session-Id': this.guestSessionId() as string, currency: this.currencyCode() })
      : this.api.invoke(getUserCart, { currency: this.currencyCode() });
    request$
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (cart) => this.applyCart(cart, mode),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Le panier est indisponible.")))
      });
  }

  add(productId: string, quantity: number, productVariantId?: string): Observable<CartDto> {
    this.mutating.set(true);
    const mode = this.isGuest() ? "guest" : "user";
    const request$ = mode === "guest"
      ? this.api.invoke(addItemGuest, { 'X-Guest-Session-Id': this.guestSessionId() as string, currency: this.currencyCode(), body: { productId, quantity, productVariantId } })
      : this.api.invoke(addItem, { body: { productId, quantity, productVariantId } });
    return request$.pipe(
      tap((cart) => this.applyCart(cart, mode)),
      finalize(() => this.mutating.set(false))
    );
  }

  setQuantity(line: CartLineView, quantity: number): Observable<CartDto> {
    const delta = quantity - line.quantity;
    if (delta === 0) {
      return new Observable<CartDto>((subscriber) => {
        subscriber.next(this.cart() ?? ({} as CartDto));
        subscriber.complete();
      });
    }
    this.mutating.set(true);
    const mode = this.isGuest() ? "guest" : "user";
    const guestSession = mode === "guest" ? (this.guestSessionId() as string) : '';
    const request$ =
      delta > 0
        ? mode === "guest"
          ? this.api.invoke(addItemGuest, {
              'X-Guest-Session-Id': guestSession,
              currency: this.currencyCode(),
              body: { productId: line.productId, quantity: delta, productVariantId: line.variantId }
            })
          : this.api.invoke(addItem, {
              body: {
                productId: line.productId,
                quantity: delta,
                productVariantId: line.variantId
              }
            })
        : mode === "guest"
          ? this.api.invoke(removeItemGuest, {
              'X-Guest-Session-Id': guestSession,
              productId: line.productId,
              quantity: Math.abs(delta),
              productVariantId: line.variantId,
              currency: this.currencyCode()
            })
          : this.api.invoke(removeItem, {
              productId: line.productId,
              quantity: Math.abs(delta),
              productVariantId: line.variantId
            });
    return request$.pipe(
      tap((cart) => this.applyCart(cart, mode)),
      finalize(() => this.mutating.set(false))
    );
  }

  remove(line: CartLineView): Observable<CartDto> {
    return this.setQuantity(line, 0);
  }

  clear(): Observable<CartDto> {
    this.mutating.set(true);
    const mode = this.isGuest() ? "guest" : "user";
    const request$ = mode === "guest"
      ? this.api.invoke(emptyItemsGuest, { 'X-Guest-Session-Id': this.guestSessionId() as string, currency: this.currencyCode() })
      : this.api.invoke(emptyItems, {});
    return request$.pipe(
      tap((cart) => {
        this.cartMode.set(mode);
        this.cart.set(normalizeCart(cart));
        this.preview.set(null);
      }),
      finalize(() => this.mutating.set(false))
    );
  }

  validate(): void {
    const request$ = this.isGuest()
      ? this.api.invoke(validateGuestCart, { 'X-Guest-Session-Id': this.guestSessionId() as string })
      : this.api.invoke(validateCart, {});
    request$.subscribe({
      next: (result) => {
        this.validation.set(result);
        this.fetchPricingPreview();
      },
      error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Validation du panier impossible.")))
    });
  }

  runQuickOrder(items: Array<{ sku: string; quantity: number }>): Observable<QuickOrderResponse> {
    this.mutating.set(true);
    return this.api.invoke(quickOrder, { body: items }).pipe(
      tap((response) => {
        if (response.cart) {
          this.applyCart(response.cart, "user");
        }
        this.lastQuickOrder.set((response.results ?? []).map(toFeedback));
        this.fetchPricingPreview();
      }),
      finalize(() => this.mutating.set(false))
    );
  }

  private hydrateVariantConstraints(cart: CartDto): void {
    const ids = [...new Set((cart.items ?? [])
      .map((item) => item.productVariantId)
      .filter((id): id is string => Boolean(id)))];
    if (ids.length === 0) return;

    const missing = ids.filter((id) => !this.variantConstraints()[id]);
    if (missing.length === 0) return;

    // A variant that is no longer readable (archived product, 404) must not drop the constraints of the others.
    forkJoin(missing.map((id) => this.api.invoke(getById, { id }).pipe(catchError(() => of(null))))).subscribe({
      next: (variants) => {
        const updates: Record<string, { minOrderQuantity: number; quantityStep: number }> = {};
        variants.forEach((variant) => {
          if (!variant) return;
          if (variant.id) {
            updates[variant.id] = {
              minOrderQuantity: Math.max(1, variant.minOrderQuantity ?? 1),
              quantityStep: Math.max(1, variant.quantityStep ?? 1)
            };
          }
        });
        if (Object.keys(updates).length > 0) {
          this.variantConstraints.update((current) => ({ ...current, ...updates }));
        }
      },
      error: () => undefined
    });
  }

  applyCoupon(code: string): void {
    const clean = (code ?? '').trim().toUpperCase();
    if (!clean) {
      this.couponError.set(tr("Saisissez un code."));
      return;
    }
    this.couponError.set(null);
    this.setCoupon(clean);
    this.fetchPricingPreview();
  }

  clearCoupon(): void {
    const had = this.couponCode() !== '';
    this.couponError.set(null);
    this.setCoupon('');
    if (had) this.fetchPricingPreview();
  }

  private setCoupon(code: string): void {
    this.couponCode.set(code);
    try {
      if (code) sessionStorage.setItem(COUPON_KEY, code);
      else sessionStorage.removeItem(COUPON_KEY);
    } catch {
      // storage unavailable: the code stays in memory only
    }
  }

  fetchPricingPreview(): void {
    // Use the typed pricing preview only. The backend's legacy
    // GET /cart/{cartId}/tax-preview endpoint is intentionally not wired: its
    // response is untyped/legacy and may express amounts in major units.
    // The pricing preview endpoint requires authentication; guests see the
    // estimate only after login (checkout computes the definitive price).
    if (this.isGuest()) {
      this.preview.set(null);
      return;
    }
    this.api
      .invoke(previewPricing, {
        body: {
          shippingCarrier: 'SERVER',
          shippingMethod: "standard",
          shippingServiceCode: 'STANDARD',
          deliveryMode: 'HOME_DELIVERY',
          couponCode: this.couponCode() || undefined
        }
      })
      .subscribe({
        next: (preview) => this.preview.set(preview),
        error: (error: unknown) => {
          this.preview.set(null);
          if (this.couponCode()) {
            // A refused code (unknown, expired, not eligible) must not hide the normal estimate.
            this.couponError.set(apiErrorMessage(error, tr("Ce code promotionnel n’est pas valide.")));
            this.setCoupon('');
            this.fetchPricingPreview();
          }
        }
      });
  }
}

function readStoredCoupon(): string {
  try {
    return sessionStorage.getItem(COUPON_KEY) ?? '';
  } catch {
    return '';
  }
}

function normalizeCart(cart: CartDto): CartDto {
  return {
    ...cart,
    items: cart.items ?? []
  };
}

function toFeedback(result: QuickOrderItemResult): QuickOrderFeedback {
  const status = (result.status ?? '').toUpperCase();
  return {
    sku: result.sku ?? '',
    requestedQuantity: result.requestedQuantity ?? 0,
    appliedQuantity: result.appliedQuantity ?? 0,
    status: status === 'SUCCESS' ? "success" : status === 'NOT_FOUND' ? "error" : "warning",
    message: result.message ?? ''
  };
}

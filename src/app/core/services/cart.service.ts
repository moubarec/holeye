import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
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
import { productVariantControllerGetById as getById } from '../../api/fn/product-variants/product-variant-controller-get-by-id';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../utils/api-error';
import { minorToMajor } from '../utils/format';
import { CartLineView, QuickOrderFeedback } from '../models/ui.models';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(Api);

  readonly cart = signal<CartDto | null>(null);
  readonly loading = signal(false);
  readonly mutating = signal(false);
  readonly error = signal<string | null>(null);
  readonly validation = signal<CartValidationResult | null>(null);
  readonly preview = signal<CheckoutPricingPreviewDto | null>(null);
  readonly lastQuickOrder = signal<QuickOrderFeedback[]>([]);
  private readonly variantConstraints = signal<Record<string, { minOrderQuantity: number; quantityStep: number }>>({});

  readonly itemCount = computed(() =>
    (this.cart()?.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0)
  );
  readonly lineCount = computed(() => (this.cart()?.items ?? []).length);
  readonly isEmpty = computed(() => this.lineCount() === 0);
  readonly totalHt = computed(() =>
    minorToMajor(this.cart()?.totalMinor, this.cart()?.currency ?? undefined) ?? this.cart()?.total ?? 0
  );
  readonly totalTtc = computed(() =>
    minorToMajor(this.cart()?.totalIncludingTaxMinor, this.cart()?.currency ?? undefined)
      ?? this.cart()?.totalIncludingTax ?? 0
  );
  readonly totalTax = computed(() =>
    minorToMajor(this.cart()?.totalTaxMinor, this.cart()?.currency ?? undefined) ?? this.cart()?.totalTax ?? 0
  );
  readonly reverseCharge = computed(() => Boolean(this.cart()?.reverseChargeApplied));
  readonly reverseChargeNotice = computed(() => this.cart()?.reverseChargeNotice ?? '');
  readonly lines = computed<CartLineView[]>(() =>
    (this.cart()?.items ?? []).map((item) => ({
      id: item.id ?? `${item.product?.id}-${item.productVariantId ?? 'base'}`,
      productId: item.product?.id ?? '',
      variantId: item.productVariantId ?? undefined,
      name: item.name ?? item.product?.name ?? '',
      sku: item.product?.sku ?? '',
      quantity: item.quantity ?? 0,
      unitPrice: minorToMajor(item.priceMinor, item.currency ?? undefined) ?? item.price ?? 0,
      unitPriceIncludingTax:
        minorToMajor(item.priceIncludingTaxMinor, item.currency ?? undefined) ?? item.priceIncludingTax ?? 0,
      subtotal:
        minorToMajor(item.subtotalMinor, item.currency ?? undefined)
          ?? item.subtotal
          ?? (item.price ?? 0) * (item.quantity ?? 0),
      subtotalIncludingTax:
        minorToMajor(item.subtotalIncludingTaxMinor, item.currency ?? undefined) ?? item.subtotalIncludingTax ?? 0,
      taxRate: item.taxRate ?? item.product?.taxRate ?? 20,
      minOrderQuantity: item.productVariantId
        ? item.minOrderQuantity ?? this.variantConstraints()[item.productVariantId]?.minOrderQuantity ?? item.product?.minOrderQuantity ?? 1
        : item.minOrderQuantity ?? item.product?.minOrderQuantity ?? 1,
      quantityStep: item.productVariantId
        ? item.quantityStep ?? this.variantConstraints()[item.productVariantId]?.quantityStep ?? item.product?.quantityStep ?? 1
        : item.quantityStep ?? item.product?.quantityStep ?? 1,
      imageTag: item.product?.brandName ?? 'Holyeye',
      stock: item.product?.stock ?? 0
    }))
  );

  load(force = false): void {
    if (this.cart() && !force) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .invoke(getUserCart, { currency: 'EUR' })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (cart) => {
          const normalized = normalizeCart(cart);
          this.cart.set(normalized);
          this.hydrateVariantConstraints(normalized);
        },
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Le panier est indisponible.'))
      });
  }

  add(productId: string, quantity: number, productVariantId?: string): Observable<CartDto> {
    this.mutating.set(true);
    return this.api.invoke(addItem, { body: { productId, quantity, productVariantId } }).pipe(
      tap((cart) => {
        const normalized = normalizeCart(cart);
        this.cart.set(normalized);
        this.hydrateVariantConstraints(normalized);
      }),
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
    const request$ =
      delta > 0
        ? this.api.invoke(addItem, {
            body: {
              productId: line.productId,
              quantity: delta,
              productVariantId: line.variantId
            }
          })
        : this.api.invoke(removeItem, {
            productId: line.productId,
            quantity: Math.abs(delta),
            productVariantId: line.variantId
          });
    return request$.pipe(
      tap((cart) => {
        const normalized = normalizeCart(cart);
        this.cart.set(normalized);
        this.hydrateVariantConstraints(normalized);
      }),
      finalize(() => this.mutating.set(false))
    );
  }

  remove(line: CartLineView): Observable<CartDto> {
    return this.setQuantity(line, 0);
  }

  clear(): Observable<CartDto> {
    this.mutating.set(true);
    return this.api.invoke(emptyItems, {}).pipe(
      tap((cart) => {
        this.cart.set(normalizeCart(cart));
        this.preview.set(null);
      }),
      finalize(() => this.mutating.set(false))
    );
  }

  validate(): void {
    this.api.invoke(validateCart, {}).subscribe({
      next: (result) => this.validation.set(result),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Validation du panier impossible.'))
    });
  }

  runQuickOrder(items: Array<{ sku: string; quantity: number }>): Observable<QuickOrderResponse> {
    this.mutating.set(true);
    return this.api.invoke(quickOrder, { body: items }).pipe(
      tap((response) => {
        if (response.cart) {
          const normalized = normalizeCart(response.cart);
          this.cart.set(normalized);
          this.hydrateVariantConstraints(normalized);
        }
        this.lastQuickOrder.set((response.results ?? []).map(toFeedback));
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

    forkJoin(missing.map((id) => this.api.invoke(getById, { id }))).subscribe({
      next: (variants) => {
        const updates: Record<string, { minOrderQuantity: number; quantityStep: number }> = {};
        variants.forEach((variant) => {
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

  fetchPricingPreview(): void {
    this.api
      .invoke(previewPricing, {
        body: {
          shippingCarrier: 'COLISSIMO',
          shippingMethod: 'Domicile 48 h',
          shippingServiceCode: 'DOM-48',
          paymentMethod: 'MANUAL',
          manualPaymentMethod: 'WIRE_TRANSFER',
          deliveryMode: 'HOME_DELIVERY'
        }
      })
      .subscribe({
        next: (preview) => this.preview.set(preview),
        error: () => this.preview.set(null)
      });
  }
}

function normalizeCart(cart: CartDto): CartDto {
  return {
    ...cart,
    items: cart.items ?? [],
    total: cart.total ?? 0,
    totalTax: cart.totalTax ?? 0,
    totalIncludingTax: cart.totalIncludingTax ?? 0
  };
}

function toFeedback(result: QuickOrderItemResult): QuickOrderFeedback {
  const status = (result.status ?? '').toUpperCase();
  return {
    sku: result.sku ?? '',
    requestedQuantity: result.requestedQuantity ?? 0,
    appliedQuantity: result.appliedQuantity ?? 0,
    status: status === 'SUCCESS' ? 'success' : status === 'NOT_FOUND' ? 'error' : 'warning',
    message: result.message ?? ''
  };
}

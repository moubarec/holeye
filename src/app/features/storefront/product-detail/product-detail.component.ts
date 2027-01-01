import { tr } from '../../../core/i18n/translation.service';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { Subscription } from "rxjs";
import { CatalogService } from '../../../core/services/catalog.service';
import { MediaApiService } from '../../../core/services/media-api.service';
import { CartService } from '../../../core/services/cart.service';
import { QuoteService } from '../../../core/services/quote.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import {
  clampQuantity,
  downloadBlob,
  minorToMajor,
  money,
  numberFr,
  priceSourceLabel
} from '../../../core/utils/format';
import { ProductDocumentDto, ProductDto, ProductMediaDto, ProductVariantDto } from '../../../api/models';
import { IconComponent } from '../../../shared/components/icon.component';
import { QuantityStepperComponent } from '../../../shared/components/quantity-stepper.component';
import { ProductVisualComponent } from '../../../shared/components/product-visual.component';
import { PriceDisplayComponent } from '../../../shared/components/price-display.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import {
  AttributeSelection,
  attributeValuesOf,
  buildAttributeOptions,
  isAttributeValueAvailable as canSelectAttributeValue,
  resolveVariant
} from './variant-selection';

@Component({
  selector: "app-product-detail",
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IconComponent,
    QuantityStepperComponent,
    ProductVisualComponent,
    PriceDisplayComponent,
    EmptyStateComponent,
    TranslatePipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-5">
      <nav class="mb-4 flex items-center gap-1.5 text-xs text-ink-500" [attr.aria-label]="'nav.catalog' | translate">
        <a routerLink="/" class="hover:text-ink-900">{{ 'nav.home' | translate }}</a>
        <app-icon name="chevron-right" [size]="11" />
        <a routerLink="/catalog" class="hover:text-ink-900">{{ 'nav.catalog' | translate }}</a>
        @if (catalog.product(); as product) {
          <app-icon name="chevron-right" [size]="11" />
          <span class="truncate text-ink-800">{{ product.name }}</span>
        }
      </nav>

      @if (catalog.productLoading()) {
        <div class="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
          <div class="skeleton aspect-[4/3] w-full rounded-2xl"></div>
          <div class="space-y-3">
            <div class="skeleton h-4 w-1/4"></div>
            <div class="skeleton h-8 w-4/5"></div>
            <div class="skeleton h-4 w-1/2"></div>
            <div class="skeleton h-24 w-full"></div>
            <div class="skeleton h-10 w-2/3"></div>
          </div>
        </div>
      } @else if (!catalog.product()) {
        <app-empty-state
          icon="box"
          [title]="'empty.product_not_found' | translate"
          [message]="'empty.product_not_found_msg' | translate"
          [actionLabel]="'empty.back_to_catalog' | translate"
          (action)="goCatalog()"
        />
      } @else {
        @if (catalog.product(); as product) {
          <div class="grid gap-4 lg:grid-cols-[1.02fr_1fr] xl:gap-10">
            <!-- Visuel + conformité -->
            <div class="lg:sticky lg:top-24 lg:self-start">
              <div class="overflow-hidden rounded-3xl border border-ink-200/70 bg-gradient-to-br from-white via-ink-50/60 to-ink-100/60 p-3 shadow-lift ring-1 ring-ink-950/[0.03]">
                @if (selectedMediaImage(); as image) {
                  <img
                    [src]="image.url"
                    [alt]="image.altText || product.name"
                    class="aspect-[4/3] w-full rounded-2xl object-cover shadow-sm"
                  />
                } @else {
                  <app-product-visual [product]="product" ratio="4 / 3" rounded="xl" [showLabel]="true" />
                }
              </div>
              @if (galleryMedia().length > 1) {
                <div class="mt-2 flex flex-wrap gap-2">
                  @for (item of galleryMedia(); track item.id; let index = $index) {
                    <button
                      type="button"
                      class="h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-0.5 transition"
                      [class]="selectedMediaIndex() === index ? 'border-ink-900 shadow-sm ring-2 ring-ink-900/10' : 'border-ink-200 hover:border-ink-400 hover:shadow-sm'"
                      [attr.aria-label]="t('media.aria_label', { index: index + 1 })"
                      [attr.aria-pressed]="selectedMediaIndex() === index"
                      (click)="selectMedia(index)"
                    >
                      @if (item.mediaAsset.fileType === 'IMAGE' && item.mediaAsset.url) {
                        <img [src]="item.mediaAsset.url" [alt]="item.mediaAsset.altText || item.caption || ''" class="h-full w-full object-cover" />
                      } @else {
                        <span class="flex h-full w-full items-center justify-center bg-ink-100 text-ink-500">
                          <app-icon [name]="item.mediaAsset.fileType === 'VIDEO' ? 'box' : 'file'" [size]="18" />
                        </span>
                      }
                    </button>
                  }
                </div>
              }
              @if (selectedMedia(); as selected) {
                @if (selected.caption) {
                  <p class="mt-2 text-xs text-ink-500">{{ selected.caption }}</p>
                }
                @if (selected.mediaAsset.fileType !== 'IMAGE') {
                  <button type="button" class="btn-secondary btn-sm mt-2" (click)="downloadMedia(selected)">
                    <app-icon name="download" [size]="14" /> {{ 'compliance.download_file' | translate }}
                  </button>
                }
              }

              <div class="mt-3 grid grid-cols-3 gap-2">
                <div class="rounded-2xl border border-ink-200/70 bg-gradient-to-br from-white to-ink-50/70 px-3 py-2.5 shadow-sm">
                  <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'specs.moq' | translate }}</p>
                  <p class="mt-0.5 text-xs font-bold text-ink-900">{{ numberFr(minimumQuantity()) }}</p>
                </div>
                <div class="rounded-2xl border border-ink-200/70 bg-gradient-to-br from-white to-ink-50/70 px-3 py-2.5 shadow-sm">
                  <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'spec.stock' | translate }}</p>
                  <p class="mt-0.5 text-xs font-bold text-ink-900">{{ numberFr(selectedVariant()?.stock ?? product.stock) }} {{ 'spec.units' | translate }}</p>
                </div>
                <div class="rounded-2xl border border-ink-200/70 bg-gradient-to-br from-white to-ink-50/70 px-3 py-2.5 shadow-sm">
                  <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">{{ 'spec.vat' | translate }}</p>
                  <p class="mt-0.5 text-xs font-bold text-ink-900">{{ product.taxRate ?? defaultVatRate() }} %</p>
                </div>
              </div>

              <div class="card mt-4 rounded-3xl p-4">
                <div class="flex items-center justify-between">
                  <p class="section-title text-sm">{{ 'compliance.title' | translate }}</p>
                  <span class="badge bg-sage-100 text-sage-800">
                    <app-icon name="shield" [size]="11" /> {{ 'compliance.reach_ce' | translate }}
                  </span>
                </div>
                <p class="mt-1 text-xs leading-relaxed text-ink-500">
                  {{ 'compliance.desc' | translate }}
                </p>
                <div class="mt-3 space-y-1.5">
                  @for (document of catalog.documents(); track document.id) {
                    <button
                      type="button"
                      class="flex w-full items-center gap-2.5 rounded-lg border border-ink-200 px-3 py-2 text-left text-xs transition hover:border-ink-400 hover:bg-ink-50"
                      (click)="downloadDocument(document)"
                    >
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600">
                        <app-icon name="file" [size]="14" />
                      </span>
                      <span class="min-w-0 flex-1">
                        <span class="block truncate font-semibold text-ink-800">{{ document.title }}</span>
                        <span class="block text-[10px] uppercase tracking-[0.06em] text-ink-400">{{ document.type }}</span>
                      </span>
                      <app-icon name="download" [size]="15" class="shrink-0 text-ink-400" />
                    </button>
                  } @empty {
                    <p class="text-xs text-ink-400">{{ 'compliance.no_documents' | translate }}</p>
                  }
                </div>
              </div>
            </div>

            <!-- Informations & achat -->
            <div>
              <div class="flex flex-wrap items-center gap-2">
                @if (brandSlug(); as slug) {
                  <a [routerLink]="['/brand', slug]" class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500 hover:text-ink-900">{{ product.brandName }}</a>
                } @else {
                  <span class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">{{ product.brandName }}</span>
                }
                @if (product.bestSeller) {
                  <span class="badge bg-brass-100 text-brass-800">{{ 'badge.best_seller' | translate }}</span>
                }
                @if (product.newArrival) {
                  <span class="badge bg-sage-100 text-sage-800">{{ 'badge.new_arrival' | translate }}</span>
                }
                <span class="badge bg-ink-100 text-ink-600">{{ product.sku }}</span>
              </div>
              <h1 class="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-ink-900 sm:text-3xl">
                {{ product.name }}
              </h1>

              <!-- Prix -->
              <div class="card mt-5 overflow-hidden rounded-3xl">
                <div class="relative overflow-hidden bg-gradient-to-br from-ink-950 via-ink-900 to-[#18243b] px-5 py-4 text-white">
                  <div class="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p class="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-400">{{ 'price.effective_price' | translate }}</p>
                      <div class="mt-1 flex items-baseline gap-2">
                        <span class="font-display text-3xl font-black tabular-nums text-white">{{ formattedUnitPrice() }}</span>
                        <span class="text-[10px] font-bold uppercase tracking-[0.1em] text-brass-300">{{ 'price.ht_per_unit' | translate }}</span>
                      </div>
                      <p class="mt-0.5 text-xs text-ink-300">{{ formattedUnitTtc() }} {{ 'price.ttc' | translate }} · {{ 'spec.vat' | translate }} {{ product.taxRate ?? defaultVatRate() }} %</p>
                    </div>
                    @if (effective()?.priceSource) {
                      <span class="badge" [class]="sourceInfo().tone">{{ t(sourceInfo().key) }}</span>
                    }
                  </div>
                  @if (catalog.priceLoading()) {
                    <div class="mt-2 flex items-center gap-2 text-[11px] text-ink-400">
                      <span class="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-brass-300"></span>
                      {{ 'price.recalculating' | translate }}
                    </div>
                  } @else {
                    <p class="mt-2 text-[11px] text-ink-400">
                      {{ t('price.recalculated_for', { qty: numberFr(quantity()) }) }}
                    </p>
                  }
                </div>

                <div class="space-y-4 p-4">
                  @if (variants().length > 0) {
                    <div>
                      <p class="label">{{ 'variant.label' | translate }}</p>
                      @if (attributeOptions().length > 0) {
                        @for (option of attributeOptions(); track option.id) {
                          <div class="mt-3">
                            <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">{{ option.name }}</p>
                            <div class="mt-1 flex flex-wrap gap-1.5">
                              @for (value of option.values; track value) {
                                <button
                                  type="button"
                                  class="chip disabled:cursor-not-allowed disabled:opacity-40"
                                  [class.chip-active]="selectedAttributeValues()[option.id] === value"
                                  [attr.aria-pressed]="selectedAttributeValues()[option.id] === value"
                                  [disabled]="!isAttributeValueAvailable(option.id, value)"
                                  (click)="selectAttributeValue(option.id, value)"
                                >
                                  {{ value }}
                                </button>
                              }
                            </div>
                          </div>
                        }
                      } @else {
                        <div class="flex flex-wrap gap-1.5">
                          @for (variant of variants(); track variant.id) {
                            <button
                              type="button"
                              class="chip"
                              [class.chip-active]="selectedVariantId() === variant.id"
                              [attr.aria-pressed]="selectedVariantId() === variant.id"
                              (click)="selectVariant(variant)"
                            >
                              {{ variantLabel(variant) }}
                              @if (variant.stock === 0) {
                                <span class="text-[9px] opacity-70">{{ 'variant.out_of_stock' | translate }}</span>
                              }
                            </button>
                          }
                        </div>
                      }
                      @if (selectedVariant(); as variant) {
                        <p class="mt-2 text-[11px] text-ink-500">{{ variantLabel(variant) === variant.sku ? t('variant.selected_sku', { sku: variant.sku }) : t('variant.selected', { label: variantLabel(variant), sku: variant.sku }) }}</p>
                      }
                    </div>
                  }

                  <div class="flex flex-wrap items-end gap-4">
                    <app-quantity-stepper
                      [value]="quantity()"
                      [minimum]="minimumQuantity()"
                      [step]="stepQuantity()"
                      [maximum]="maxQuantity()"
                      label="{{ 'qty.label' | translate }}"
                      (valueChange)="onQuantityChange($event)"
                    />
                    <div class="flex-1">
                      <p class="label">{{ 'qty.line_total' | translate }}</p>
                      <p class="font-display text-xl font-black tabular-nums text-ink-900">{{ formattedLineTotal() }} <span class="text-[10px] font-bold uppercase text-ink-400">{{ 'price.ht' | translate }}</span></p>
                      <p class="text-[11px] text-ink-500">{{ formattedLineTotalTtc() }} {{ 'price.ttc' | translate }}</p>
                    </div>
                  </div>

                  @if (moqNotice()) {
                    <div class="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">
                      <app-icon name="alert" [size]="14" class="mt-0.5 shrink-0" />
                      <span>{{ moqNotice() }}</span>
                    </div>
                  }

                  <div class="flex flex-col gap-2 sm:flex-row">
                    <button type="button" class="btn-primary flex-1 py-3" [disabled]="adding()" (click)="addToCart()">
                      @if (adding()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                        {{ 'btn.adding' | translate }}
                      } @else {
                        <app-icon name="cart" [size]="17" /> {{ 'btn.add_to_cart' | translate }}
                      }
                    </button>
                    <button type="button" class="btn-outline py-3" [disabled]="requestingQuote()" (click)="requestQuote()">
                      @if (requestingQuote()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                      } @else {
                        <app-icon name="file" [size]="16" /> {{ 'btn.request_quote' | translate }}
                      }
                    </button>
                  </div>

                  <div class="grid grid-cols-2 gap-2 border-t border-ink-100 pt-3 text-[11px] text-ink-500">
                    <span class="flex items-center gap-1.5"><app-icon name="truck" [size]="13" /> {{ 'shipping.express' | translate }}</span>
                    <span class="flex items-center gap-1.5"><app-icon name="shield" [size]="13" /> {{ 'payment.secure' | translate }}</span>
                    <span class="flex items-center gap-1.5"><app-icon name="box" [size]="13" /> {{ t('packaging.label', { label: product.packagingLabel }) }}</span>
                    <span class="flex items-center gap-1.5"><app-icon name="file" [size]="13" /> {{ 'invoice.pdf' | translate }}</span>
                  </div>
                </div>
              </div>

              @if (product.description || (product.tags?.length ?? 0) > 0) {
                <div class="card mt-4 rounded-3xl p-4">
                  @if (product.description) {
                    <p class="section-title text-sm">{{ 'Description' | translate }}</p>
                    <p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600" [class.line-clamp-4]="!descriptionExpanded() && hasLongDescription()">{{ product.description }}</p>
                    @if (hasLongDescription()) {
                      <button type="button" class="btn-outline btn-xs mt-3" [attr.aria-expanded]="descriptionExpanded()" (click)="descriptionExpanded.set(!descriptionExpanded())">
                        {{ (descriptionExpanded() ? 'Réduire' : 'Lire la suite') | translate }}
                      </button>
                    }
                  }
                  @if ((product.tags?.length ?? 0) > 0) {
                    <div class="flex flex-wrap gap-1.5" [class.mt-3]="product.description" [class.border-t]="product.description" [class.border-ink-100]="product.description" [class.pt-3]="product.description">
                      @for (tag of product.tags ?? []; track tag) {
                        <span class="chip cursor-default">{{ tag }}</span>
                      }
                    </div>
                  }
                </div>
              }

              <!-- Spécifications -->
              <div class="card mt-4 p-4">
                <p class="section-title text-sm">{{ 'specs.title' | translate }}</p>
                <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                    <dt class="text-ink-500">{{ 'specs.reference' | translate }}</dt>
                    <dd class="font-semibold text-ink-900">{{ product.sku }}</dd>
                  </div>
                  <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                    <dt class="text-ink-500">{{ 'specs.brand' | translate }}</dt>
                    <dd class="font-semibold text-ink-900">{{ product.brandName }}</dd>
                  </div>
                  <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                    <dt class="text-ink-500">{{ 'specs.moq' | translate }}</dt>
                    <dd class="font-semibold text-ink-900">{{ numberFr(minimumQuantity()) }}</dd>
                  </div>
                  <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                    <dt class="text-ink-500">{{ 'specs.order_step' | translate }}</dt>
                    <dd class="font-semibold text-ink-900">{{ numberFr(stepQuantity()) }}</dd>
                  </div>
                  <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                    <dt class="text-ink-500">{{ 'specs.packaging' | translate }}</dt>
                    <dd class="font-semibold text-ink-900">{{ product.packagingLabel }}</dd>
                  </div>
                  @if (product.weightKg) {
                    <div class="flex justify-between gap-2 border-b border-ink-100 pb-1.5">
                      <dt class="text-ink-500">{{ 'specs.weight' | translate }}</dt>
                      <dd class="font-semibold text-ink-900">{{ product.weightKg + ' ' + ('specs.kg' | translate) }}</dd>
                    </div>
                  }
                </dl>
              </div>
            </div>
          </div>

          @if (catalog.related().length > 0) {
            <section class="mt-7 lg:col-span-2">
              <div class="flex items-end justify-between gap-3">
                <div>
                  <p class="eyebrow">{{ 'Catalogue' | translate }}</p>
                  <h2 class="mt-1 font-display text-xl font-black tracking-tight text-ink-900">{{ 'related.title' | translate }}</h2>
                  <p class="mt-1 text-xs text-ink-500">{{ 'related.desc' | translate }}</p>
                </div>
              </div>
              <div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                @for (related of catalog.related(); track related.id) {
                  <a [routerLink]="['/product', related.id]" class="product-card group">
                    <div class="product-card-media">
                      @if (primaryMediaUrl(related); as imageUrl) {
                        <img [src]="imageUrl" [alt]="related.name" class="aspect-[4/3] w-full rounded-xl object-cover" />
                      } @else {
                        <app-product-visual [product]="related" ratio="4 / 3" />
                      }
                    </div>
                    <div class="p-3">
                      <p class="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">{{ related.brandName }}</p>
                      <p class="mt-0.5 line-clamp-2 min-h-[2.2rem] text-sm font-bold leading-snug text-ink-900 transition group-hover:text-brass-700">{{ related.name }}</p>
                      <p class="mt-0.5 font-mono text-[10px] text-ink-400">{{ related.sku }}</p>
                      <app-price-display
                        class="mt-2 block"
                        [amount]="minorToMajor(related.priceMinor, related.currency) ?? 0"
                        [amountTtc]="minorToMajor(related.priceIncludingTaxMinor, related.currency) ?? null"
                        [currency]="related.currency || 'EUR'"
                        size="sm"
                      />
                    </div>
                  </a>
                }
              </div>
            </section>
          }
        }
      }
    </div>
  `
})
export class ProductDetailComponent {
  readonly catalog = inject(CatalogService);
  readonly translation = inject(TranslationService);
  private readonly mediaApi = inject(MediaApiService);
  private readonly cart = inject(CartService);
  private readonly quotes = inject(QuoteService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly pageTitle = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly money = money;
  readonly minorToMajor = minorToMajor;
  readonly numberFr = numberFr;

  readonly quantity = signal(1);
  readonly descriptionExpanded = signal(false);
  readonly hasLongDescription = computed(() => {
    const description = this.catalog.product()?.description ?? '';
    return description.length > 260 || description.split('\n').length > 4;
  });
  readonly selectedVariantId = signal('');
  readonly selectedAttributeValues = signal<AttributeSelection>({});
  readonly selectedMediaIndex = signal(0);
  readonly effective = signal<{ priceMinor?: number | null; priceSource?: string | null; currency?: string | null } | null>(null);
  readonly adding = signal(false);
  readonly requestingQuote = signal(false);

  private activeProductId = '';
  private variantInitialized = false;
  private priceRequest?: Subscription;

  readonly variants = computed(() => {
    const loaded = this.catalog.variants();
    return loaded.length > 0 ? loaded : this.catalog.product()?.variants ?? [];
  });

  /** Variant attributes grouped by id, with backend attribute names when available. */
  readonly attributeOptions = computed(() =>
    buildAttributeOptions(this.variants(), this.catalog.attributes())
  );

  readonly selectedVariant = computed<ProductVariantDto | undefined>(() =>
    this.variants().find((variant) => variant.id === this.selectedVariantId())
  );

  readonly brandSlug = computed(() => {
    const brandId = this.catalog.product()?.brandId;
    if (!brandId) return null;
    return this.catalog.brands().find((brand) => brand.id === brandId)?.slug ?? null;
  });

  readonly galleryMedia = computed(() => this.catalog.media().filter((item) => Boolean(item.mediaAsset)));

  readonly selectedMedia = computed<ProductMediaDto | undefined>(() => {
    const items = this.galleryMedia();
    if (items.length === 0) return undefined;
    return items[Math.min(this.selectedMediaIndex(), items.length - 1)];
  });

  readonly selectedMediaImage = computed(() => {
    const media = this.selectedMedia()?.mediaAsset;
    return media?.fileType === 'IMAGE' && media.url ? media : null;
  });

  readonly unitPrice = computed(() => {
    const currency =
      this.effective()?.currency ?? this.catalog.product()?.currency ?? 'EUR';
    const minor =
      this.effective()?.priceMinor ??
      this.selectedVariant()?.priceMinor ??
      this.catalog.product()?.priceMinor;
    return minorToMajor(minor, currency) ?? 0;
  });

  readonly defaultVatRate = computed(() => {
    const rate = Number(tr('site.default_vat_rate'));
    return Number.isFinite(rate) && rate > 0 ? rate : 20;
  });

  readonly unitTtc = computed(() => {
    const rate = this.catalog.product()?.taxRate ?? this.defaultVatRate();
    return Math.round(this.unitPrice() * (1 + rate / 100) * 100) / 100;
  });

  private readonly displayCurrency = computed(
    () => this.effective()?.currency ?? this.catalog.product()?.currency ?? 'EUR'
  );
  readonly formattedUnitPrice = computed(() => money(this.unitPrice(), this.displayCurrency()));
  readonly formattedUnitTtc = computed(() => money(this.unitTtc(), this.displayCurrency()));
  readonly formattedLineTotal = computed(() => money(this.unitPrice() * this.quantity(), this.displayCurrency()));
  readonly formattedLineTotalTtc = computed(() => money(this.unitTtc() * this.quantity(), this.displayCurrency()));

  readonly minimumQuantity = computed(
    () =>
      this.selectedVariant()?.minOrderQuantity ??
      this.catalog.product()?.minOrderQuantity ??
      1
  );
  readonly stepQuantity = computed(
    () => this.selectedVariant()?.quantityStep ?? this.catalog.product()?.quantityStep ?? 1
  );
  readonly maxQuantity = computed(() => this.selectedVariant()?.stock ?? this.catalog.product()?.stock ?? null);
  readonly sourceInfo = computed(() => priceSourceLabel(this.effective()?.priceSource ?? undefined));
  readonly moqNotice = computed(() => {
    const min = this.minimumQuantity();
    const step = this.stepQuantity();
    if (min <= 1 && step <= 1) return '';
    return this.t('moq.notice', { min: numberFr(min), step: numberFr(step) });
  });

  constructor() {
    this.catalog.loadTaxonomy();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = params.get('id');
      if (!id) return;
      this.priceRequest?.unsubscribe();
      this.activeProductId = '';
      this.variantInitialized = false;
      this.selectedVariantId.set('');
      this.selectedAttributeValues.set({});
      this.selectedMediaIndex.set(0);
      this.descriptionExpanded.set(false);
      this.effective.set(null);
      this.quantity.set(1);
      this.catalog.loadProduct(id);
    });

    effect(() => {
      const product = this.catalog.product();
      if (!product?.id) return;
      if (this.activeProductId !== product.id) {
        this.activeProductId = product.id;
        this.variantInitialized = false;
        this.selectedAttributeValues.set({});
        this.selectedMediaIndex.set(0);
        this.quantity.set(product.minOrderQuantity ?? 1);
        this.pageTitle.setTitle(`${product.name} ${tr("— Holyeye Pro")}`);
        const description = (product.description ?? '').replace(/\s+/g, ' ').trim();
        if (description) {
          this.meta.updateTag({ name: "description", content: description.length > 160 ? `${description.slice(0, 157)}…` : description });
        }
      }
    });

    effect(() => {
      const product = this.catalog.product();
      if (!product?.id || this.variantInitialized) return;
      if (!this.catalog.variantsLoaded()) return;
      const list = this.variants();
      const first = list[0];
      if (first) {
        this.selectedVariantId.set(first.id ?? '');
        this.selectedAttributeValues.set(attributeValuesOf(first));
        this.quantity.set(first.minOrderQuantity ?? product.minOrderQuantity ?? 1);
      } else {
        this.selectedVariantId.set('');
        this.selectedAttributeValues.set({});
        this.quantity.set(product.minOrderQuantity ?? 1);
      }
      this.variantInitialized = true;
      this.refreshPrice();
    });
  }

  primaryMediaUrl(product: ProductDto): string | null {
    const items = product.productMedia ?? [];
    const image = items.find((item) => item.isPrimary && item.mediaAsset?.fileType === 'IMAGE' && item.mediaAsset.url)
      ?? items.find((item) => item.mediaAsset?.fileType === 'IMAGE' && item.mediaAsset.url);
    return image?.mediaAsset.url ?? null;
  }

  variantLabel(variant: ProductVariantDto): string {
    const values = (variant.attributeValues ?? [])
      .map((attribute) => attribute.attributeValue)
      .filter(Boolean);
    return values.length > 0 ? values.join(' · ') : variant.sku ?? '—';
  }

  t(key: string, params?: Record<string, string | number | null | undefined>): string {
    return this.translation.translate(key, params);
  }

  isAttributeValueAvailable(attributeId: string, value: string): boolean {
    return canSelectAttributeValue(this.variants(), this.selectedAttributeValues(), attributeId, value);
  }

  selectAttributeValue(attributeId: string, value: string): void {
    const selected = { ...this.selectedAttributeValues(), [attributeId]: value };
    const match = resolveVariant(this.variants(), selected);
    if (!match) return;
    this.selectedAttributeValues.set(selected);
    this.selectVariant(match);
  }

  selectVariant(variant: ProductVariantDto): void {
    this.selectedVariantId.set(variant.id ?? '');
    this.selectedAttributeValues.set(attributeValuesOf(variant));
    const minimum = variant.minOrderQuantity ?? 1;
    const step = variant.quantityStep ?? 1;
    this.quantity.set(clampQuantity(Math.max(this.quantity(), minimum), minimum, step));
    this.catalog.loadVariantDocuments(variant.id ?? '');
    const variantMediaIndex = this.galleryMedia().findIndex((item) => item.variantId === variant.id);
    if (variantMediaIndex >= 0) this.selectedMediaIndex.set(variantMediaIndex);
    this.refreshPrice();
  }

  selectMedia(index: number): void {
    this.selectedMediaIndex.set(index);
  }

  downloadMedia(item: ProductMediaDto): void {
    const media = item.mediaAsset;
    this.mediaApi
      .getMetadata(media.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (metadata) => {
          this.mediaApi.downloadNamed(media.id, metadata.fileName || media.fileName).subscribe({
            next: ({ blob, filename }) => {
              if (!downloadBlob(blob, filename)) {
                this.toast.error(this.t('toast.doc_unavailable_title'), this.t('toast.doc_empty_msg'));
              }
            },
            error: (error: unknown) => this.toast.error(this.t('toast.doc_unavailable_title'), apiErrorMessage(error))
          });
        },
        error: (error: unknown) => this.toast.error(this.t('toast.doc_unavailable_title'), apiErrorMessage(error))
      });
  }

  onQuantityChange(value: number): void {
    this.quantity.set(clampQuantity(value, this.minimumQuantity(), this.stepQuantity()));
    this.refreshPrice();
  }

  addToCart(): void {
    const product = this.catalog.product();
    if (!product?.id || this.adding()) return;
    const variantId = this.selectedVariantId();
    // Un produit à variantes ne peut pas être ajouté sans variante valide.
    if (this.variants().length > 0 && !this.variants().some((variant) => variant.id === variantId)) {
      this.toast.error(this.t('toast.add_failed_title'), tr("Sélectionnez une variante avant d’ajouter au panier."));
      return;
    }
    const quantity = this.quantity();
    this.adding.set(true);
    this.cart
      .add(product.id, quantity, variantId || undefined)
      .subscribe({
        next: () => {
          this.adding.set(false);
          this.toast.success(this.t('toast.added_to_cart_title'), `${numberFr(quantity)} × ${product.name}`);
        },
        error: (error: unknown) => {
          this.adding.set(false);
          this.toast.error(this.t('toast.add_failed_title'), apiErrorMessage(error));
        }
      });
  }

  requestQuote(): void {
    const product = this.catalog.product();
    if (!product?.id) return;
    if (!this.ensureAuthenticated()) return;
    this.requestingQuote.set(true);
    this.quotes
      .requestQuote([
        {
          productId: product.id,
          variantId: this.selectedVariantId() || undefined,
          quantity: this.quantity(),
          proposedPrice: this.unitPrice()
        }
      ], '', this.displayCurrency())
      .subscribe({
        next: (quote) => {
          this.requestingQuote.set(false);
          this.toast.success(this.t('toast.quote_sent_title'), this.t('toast.quote_sent_msg', { id: quote.id }));
          void this.router.navigate(['/account/quotes']);
        },
        error: (error: unknown) => {
          this.requestingQuote.set(false);
          this.toast.error(this.t('toast.quote_failed_title'), apiErrorMessage(error));
        }
      });
  }

  downloadDocument(document: ProductDocumentDto): void {
    if (document.mediaId) {
      this.mediaApi
        .getMetadata(document.mediaId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (media) => {
            const extension = this.fileExtension(media.mimeType ?? undefined, media.fileName ?? undefined);
            const baseName = document.code ?? document.title ?? "document";
            this.mediaApi.downloadNamed(document.mediaId as string, `${baseName}${extension}`).subscribe({
              next: ({ blob, filename }) => {
                if (!downloadBlob(blob, filename)) {
                  this.toast.error(this.t('toast.doc_unavailable_title'), this.t('toast.doc_empty_msg'));
                }
              },
              error: (error: unknown) =>
                this.toast.error(this.t('toast.doc_unavailable_title'), apiErrorMessage(error))
            });
          },
          error: (error: unknown) =>
            this.toast.error(this.t('toast.doc_unavailable_title'), apiErrorMessage(error))
        });
      return;
    }
    this.toast.error(
      this.t('toast.doc_unavailable_title'),
      this.t('toast.doc_no_binary_msg')
    );
  }

  private fileExtension(mimeType: string | undefined, fileName: string | undefined): string {
    const nameExtension = fileName?.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '';
    if (nameExtension) return nameExtension;
    const mimeExtensions: Record<string, string> = {
      'application/pdf': ".pdf",
      'application/msword': ".doc",
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ".docx"
    };
    return mimeType ? mimeExtensions[mimeType] ?? '' : '';
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }

  private refreshPrice(): void {
    const product = this.catalog.product();
    if (!product?.id) return;
    this.priceRequest?.unsubscribe();
    this.effective.set(null);
    this.priceRequest = this.catalog
      .fetchEffectivePrice(product.id, this.selectedVariantId() || undefined, this.quantity())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (price) => this.effective.set(price),
        error: () => this.effective.set(null)
      });
  }

  private ensureAuthenticated(): boolean {
    if (this.auth.isAuthenticated()) return true;
    this.toast.info(this.t('auth.required_title'), this.t('auth.required_msg'));
    void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
    return false;
  }
}

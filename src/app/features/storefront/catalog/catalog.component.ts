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
import { CatalogService, DEFAULT_FILTERS } from '../../../core/services/catalog.service';
import { CartService } from '../../../core/services/cart.service';
import { LocaleService } from '../../../core/services/locale.service';
import { UniverseService } from '../../../core/services/universe.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { minorToMajor, money } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { PriceDisplayComponent } from '../../../shared/components/price-display.component';
import { ProductVisualComponent } from '../../../shared/components/product-visual.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { ProductDto, ProductVariantDto, TagDto } from '../../../api/models';
import { CatalogFilters } from '../../../core/models/ui.models';

@Component({
  selector: "app-catalog",
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IconComponent,
    PriceDisplayComponent,
    ProductVisualComponent,
    EmptyStateComponent,
    TranslatePipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Hero -->
    <section class="relative overflow-hidden bg-gradient-to-br from-[#080d17] via-ink-950 to-[#162238] text-white">
      <div class="absolute inset-0 opacity-[0.08] bg-grid-fade [background-size:28px_28px]"></div>
      <div class="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-brass-500/20 blur-3xl"></div>
      <div class="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-steel-500/15 blur-3xl"></div>
      <div class="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brass-400/35 to-transparent"></div>
      <div class="container-page relative grid gap-8 py-10 lg:grid-cols-[1.35fr_1fr] lg:items-center lg:py-14">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full border border-brass-400/30 bg-brass-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brass-300">
              {{ 'universe.' + universe.universe() + '.short_label' | translate }}
            </span>
            <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-300">
              {{ 'catalog.professional_prices' | translate }}
            </span>
          </div>
          <h1 class="mt-4 max-w-2xl bg-gradient-to-r from-white via-white to-brass-200 bg-clip-text font-display text-3xl font-black leading-[1.05] tracking-tight text-transparent sm:text-4xl">
            {{ 'universe.' + universe.universe() + '.label' | translate }}
          </h1>
          <p class="mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            {{ 'universe.' + universe.universe() + '.description' | translate }} {{ 'catalog.hero_tagline' | translate }}
          </p>
          <div class="mt-4 flex flex-wrap gap-2.5">
            <a routerLink="/quick-order" class="btn-accent">
              <app-icon name="clipboard" [size]="16" /> {{ 'catalog.order_by_sku' | translate }}
            </a>
            <a routerLink="/cart" class="btn inline-flex border border-white/15 bg-white/5 text-white backdrop-blur-sm hover:border-white/25 hover:bg-white/10">
              <app-icon name="cart" [size]="16" /> {{ 'catalog.view_cart' | translate }}
            </a>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2.5 lg:gap-3">
          <div class="stat-card">
            <p class="font-display text-2xl font-black text-brass-300">{{ catalog.pageInfo().totalElements }}</p>
            <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'catalog.references' | translate }}</p>
          </div>
          <div class="stat-card">
            <p class="font-display text-2xl font-black text-brass-300">{{ 'catalog.shipping_48h' | translate }}</p>
            <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'catalog.shipping' | translate }}</p>
          </div>
          <div class="stat-card">
            <p class="font-display text-2xl font-black text-brass-300">{{ 'catalog.reach' | translate }}</p>
            <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'catalog.compliance' | translate }}</p>
          </div>
          <div class="col-span-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[11px] text-ink-300 backdrop-blur">
            <app-icon name="shield" [size]="14" class="shrink-0 text-brass-300" />
            {{ 'catalog.certificates_desc' | translate }}
          </div>
        </div>
      </div>
    </section>

    <div class="container-page py-6">
      <div class="grid gap-4 lg:grid-cols-[15rem_1fr] xl:grid-cols-[17rem_1fr]">
        <!-- Filtres -->
        <aside class="lg:sticky lg:top-20 lg:self-start">
          <button
            type="button"
            class="btn-outline mb-3 w-full justify-between lg:hidden"
            [attr.aria-expanded]="filtersOpen()"
            aria-controls="catalog-filters"
            (click)="filtersOpen.set(!filtersOpen())"
          >
            <span class="flex items-center gap-2"><app-icon name="settings" [size]="15" /> {{ 'catalog.filters' | translate }}</span>
            @if (catalog.activeFilterCount() > 0) {
              <span class="rounded-full bg-ink-900 px-1.5 py-0.5 text-[10px] font-bold text-white">{{ catalog.activeFilterCount() }}</span>
            }
            <app-icon [name]="filtersOpen() ? 'chevron-down' : 'chevron-right'" [size]="14" />
          </button>

          <div id="catalog-filters" class="card hidden p-4 lg:block" [style.display]="filtersOpen() ? 'block' : null">
            <div class="mb-4 h-1 w-10 rounded-full bg-gradient-to-r from-brass-400 to-brass-200"></div>
            <div class="flex items-center justify-between">
              <p class="section-title text-sm">{{ 'catalog.filters' | translate }}</p>
              @if (catalog.activeFilterCount() > 0) {
                <button type="button" class="text-[11px] font-semibold text-brass-700 hover:text-brass-800" (click)="resetFilters()">
                  {{ 'catalog.reset_filters' | translate }}
                </button>
              }
            </div>

            <form class="mt-4" (submit)="applySearch($event)">
              <label class="label" for="sideSearch">{{ 'catalog.search' | translate }}</label>
              <div class="relative">
                <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="14" /></span>
                <input
                  id="sideSearch"
                  class="input input-sm pl-8"
                  placeholder="{{ 'catalog.search_placeholder' | translate }}"
                  [ngModel]="query()"
                  (ngModelChange)="query.set($event)"
                  name="query"
                />
              </div>
            </form>

            <div class="mt-5 border-t border-ink-100 pt-4">
              <p class="label">{{ 'catalog.categories' | translate }}</p>
              <div class="space-y-1">
                @for (category of visibleCategories(); track category.id) {
                  <button
                    type="button"
                    class="flex w-full items-center justify-between rounded-lg py-1.5 pr-2 text-left text-xs font-medium transition"
                    [style.padding-left.px]="8 + category.depth * 14"
                    [attr.aria-pressed]="isCategorySelected(category.id)"
                    [class]="isCategorySelected(category.id) ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-50'"
                    (click)="toggleCategory(category.id)"
                  >
                    <span class="truncate">{{ category.name }}</span>
                    <span class="ml-2 text-[10px] opacity-70">{{ categoryCount(category.id) }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="mt-5 border-t border-ink-100 pt-4">
              <p class="label">{{ 'catalog.brands' | translate }}</p>
              <div class="space-y-1">
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium"
                  [attr.aria-pressed]="!catalog.filters().brandId"
                  [class]="!catalog.filters().brandId ? 'bg-ink-100 text-ink-900' : 'text-ink-600 hover:bg-ink-50'"
                  (click)="setBrand('')"
                >
                  {{ 'catalog.all_brands' | translate }}
                </button>
                @for (brand of catalog.brands(); track brand.id) {
                  <button
                    type="button"
                    class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium transition"
                    [attr.aria-pressed]="catalog.filters().brandId === brand.id"
                    [class]="catalog.filters().brandId === brand.id ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-50'"
                    (click)="setBrand(brand.id)"
                  >
                    <span class="truncate">{{ brand.name }}</span>
                  </button>
                }
              </div>
            </div>

            @if (tagGroups().length > 0) {
              <div class="mt-5 border-t border-ink-100 pt-4">
                <p class="label">{{ 'catalog.tags' | translate }}</p>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    class="chip"
                    [class.chip-active]="!catalog.filters().tag"
                    [attr.aria-pressed]="!catalog.filters().tag"
                    (click)="setTag('')"
                  >
                    {{ 'catalog.all_tags' | translate }}
                  </button>
                </div>
                @for (group of tagGroups(); track group.id) {
                  <div class="mt-3">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">{{ group.name }}</p>
                    <div class="mt-1 flex flex-wrap gap-1.5">
                      @for (tag of group.tags; track tag.id) {
                        <button
                          type="button"
                          class="chip"
                          [class.chip-active]="catalog.filters().tag === tag.name"
                          [attr.aria-pressed]="catalog.filters().tag === tag.name"
                          (click)="setTag(tag.name)"
                        >
                          {{ tag.name }}
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }

            <div class="mt-5 border-t border-ink-100 pt-4">
              <p class="label">{{ 'catalog.price_ht' | translate }}</p>
              <div class="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  class="input input-sm tabular-nums"
                  placeholder="{{ 'catalog.price_min' | translate }}"
                  [attr.aria-label]="'catalog.price_min' | translate"
                  [ngModel]="minPrice()"
                  (ngModelChange)="minPrice.set($event === '' ? null : +$event)"
                  name="minPrice"
                />
                <span class="text-ink-400">—</span>
                <input
                  type="number"
                  min="0"
                  class="input input-sm tabular-nums"
                  placeholder="{{ 'catalog.price_max' | translate }}"
                  [attr.aria-label]="'catalog.price_max' | translate"
                  [ngModel]="maxPrice()"
                  (ngModelChange)="maxPrice.set($event === '' ? null : +$event)"
                  name="maxPrice"
                />
              </div>
              <button type="button" class="btn-outline btn-sm mt-2 w-full" (click)="applyPrice()">{{ 'catalog.apply' | translate }}</button>
              @if (catalog.facets()?.priceRange; as range) {
                <p class="hint">{{ facetPriceLabel(range) }}</p>
              }
            </div>

            <div class="mt-5 border-t border-ink-100 pt-4">
              <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
                <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="catalog.filters().featured" (change)="toggleFeatured()" />
                {{ 'catalog.featured_selection' | translate }}
              </label>
            </div>

            <div class="mt-5 rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
              <p class="flex items-center gap-1.5 font-semibold text-ink-700"><app-icon name="shield" [size]="13" /> {{ 'catalog.compliance' | translate }}</p>
              <p class="mt-1">{{ 'catalog.compliance_desc' | translate }}</p>
            </div>
          </div>
        </aside>

        <!-- Résultats -->
        <section class="min-w-0">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200/70 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-sm">
            <div>
              <p class="text-sm font-bold text-ink-900">
                {{ t('catalog.references_count', { count: catalog.pageInfo().totalElements }) }}
              </p>
              <p class="text-xs text-ink-500">
                {{ catalog.filters().query ? ('common.search' | translate) + ' « ' + catalog.filters().query + ' »' : ('catalog.featured_selection' | translate) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <label class="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500" for="sort">{{ 'catalog.sort' | translate }}</label>
              <select id="sort" class="input input-sm w-auto" [ngModel]="catalog.filters().sort" (ngModelChange)="changeSort($event)" name="sort">
                <option value="featured,desc">{{ 'sort.featured' | translate }}</option>
                <option value="price,asc">{{ 'sort.price_asc' | translate }}</option>
                <option value="price,desc">{{ 'sort.price_desc' | translate }}</option>
                <option value="name,asc">{{ 'sort.name_asc' | translate }}</option>
                <option value="createdAt,desc">{{ 'sort.new_arrivals' | translate }}</option>
              </select>
            </div>
          </div>

          @if (catalog.activeFilterCount() > 0) {
            <div class="mb-4 flex flex-wrap items-center gap-1.5">
              @if (catalog.filters().query) {
                <button type="button" class="chip chip-active" (click)="clearQuery()">
                  « {{ catalog.filters().query }} » <app-icon name="x" [size]="11" />
                </button>
              }
              @for (category of selectedCategoryLabels(); track category.id) {
                <button type="button" class="chip chip-active" (click)="toggleCategory(category.id)">
                  {{ category.name }} <app-icon name="x" [size]="11" />
                </button>
              }
              @if (catalog.filters().brandId) {
                <button type="button" class="chip chip-active" (click)="setBrand('')">
                  {{ brandName(catalog.filters().brandId) }} <app-icon name="x" [size]="11" />
                </button>
              }
              @if (catalog.filters().tag) {
                <button type="button" class="chip chip-active" (click)="setTag('')">
                  {{ catalog.filters().tag }} <app-icon name="x" [size]="11" />
                </button>
              }
              @if (catalog.filters().minPrice != null || catalog.filters().maxPrice != null) {
                <button type="button" class="chip chip-active" (click)="clearPrice()">
                  {{ priceLabel() }} <app-icon name="x" [size]="11" />
                </button>
              }
              @if (catalog.filters().featured) {
                <button type="button" class="chip chip-active" (click)="toggleFeatured()">{{ 'Mise en avant' | translate }}<app-icon name="x" [size]="11" />
                </button>
              }
            </div>
          }

          @if (catalog.loading()) {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              @for (i of [1, 2, 3, 4, 5, 6]; track i) {
                <div class="card overflow-hidden p-3">
                  <div class="skeleton aspect-[4/3] w-full rounded-xl"></div>
                  <div class="skeleton mt-3 h-3 w-1/3"></div>
                  <div class="skeleton mt-2 h-4 w-4/5"></div>
                  <div class="skeleton mt-3 h-6 w-1/2"></div>
                </div>
              }
            </div>
          } @else if (catalog.error()) {
            <div class="card p-6 text-center">
              <p class="font-semibold text-ink-900">{{ 'catalog.unavailable' | translate }}</p>
              <p class="mt-1 text-sm text-ink-500">{{ catalog.error() }}</p>
              <button type="button" class="btn-primary mt-4" (click)="reload()">{{ 'catalog.retry' | translate }}</button>
            </div>
          } @else if (catalog.visibleProducts().length === 0) {
            <app-empty-state
              icon="search"
              [title]="'empty.no_products' | translate"
              [message]="'empty.no_products_msg' | translate"
              [actionLabel]="'empty.reset_filters' | translate"
              (action)="resetFilters()"
            />
          } @else {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              @for (product of catalog.visibleProducts(); track product.id) {
                <article class="product-card group">
                  <a [routerLink]="['/product', product.id]" class="product-card-media">
                    @if (catalog.primaryMediaUrl(product); as imageUrl) {
                      <img [src]="imageUrl" [alt]="product.name" class="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                    } @else {
                      <app-product-visual [product]="product" [showLabel]="true" ratio="4 / 3" />
                    }
                  </a>
                  <div class="flex flex-1 flex-col p-3.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">{{ product.brandName }}</span>
                      @if (product.bestSeller) {
                        <span class="badge bg-brass-100 text-brass-800">{{ 'badge.best_seller' | translate }}</span>
                      } @else if (product.newArrival) {
                        <span class="badge bg-sage-100 text-sage-800">{{ 'badge.new_arrival' | translate }}</span>
                      }
                    </div>
                    <a [routerLink]="['/product', product.id]" class="mt-1 line-clamp-2 min-h-[2.4rem] text-sm font-bold leading-snug text-ink-900 hover:text-brass-700">
                      {{ product.name }}
                    </a>
                    <p class="mt-1 font-mono text-[10px] text-ink-400">{{ cardVariant(product)?.sku ?? product.sku }}</p>

                    @if (activeVariants(product).length > 1) {
                      <label class="mt-2 block">
                        <span class="sr-only">{{ 'variant.label' | translate }}</span>
                        <select
                          class="input input-sm w-full"
                          [attr.aria-label]="'variant.label' | translate"
                          [ngModel]="cardVariant(product)?.id"
                          (ngModelChange)="chooseVariant(product, $event)"
                          [name]="'variant-' + product.id"
                        >
                          @for (variant of activeVariants(product); track variant.id) {
                            <option [value]="variant.id">{{ variantLabel(variant) }}{{ variant.stock === 0 ? ' ' + t('variant.out_of_stock') : '' }}</option>
                          }
                        </select>
                      </label>
                    }

                    <div class="mt-3 flex items-end justify-between gap-2">
                      <app-price-display
                        [amount]="minorToMajor(cardPriceMinor(product), product.currency) ?? 0"
                        [amountTtc]="minorToMajor(cardPriceIncludingTaxMinor(product), product.currency) ?? null"
                        [currency]="product.currency || 'EUR'"
                        size="md"
                        [caption]="t('caption.moq', { min: product.minOrderQuantity ?? 1, step: product.quantityStep ?? 1 })"
                      />
                      @if (product.stock && product.stock > 0) {
                        <span class="flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> {{ 'stock.in_stock' | translate }}
                        </span>
                      } @else {
                        <span class="text-[10px] font-semibold text-amber-700">{{ 'stock.on_order' | translate }}</span>
                      }
                    </div>

                    <div class="mt-3 flex gap-1.5">
                      <a [routerLink]="['/product', product.id]" class="btn-outline btn-sm flex-1">{{ 'btn.detail' | translate }}</a>
                      <button
                        type="button"
                        class="btn-primary btn-sm flex-1"
                        [disabled]="adding() === product.id"
                        (click)="quickAdd(product)"
                      >
                        @if (adding() === product.id) {
                          <span class="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                        } @else {
                          <app-icon name="plus" [size]="13" /> {{ 'btn.add' | translate }}
                        }
                      </button>
                    </div>
                  </div>
                </article>
              }
            </div>

            @if (catalog.pageInfo().page + 1 < catalog.pageInfo().totalPages) {
              <div class="mt-4 flex justify-center">
                <button type="button" class="btn-outline" [disabled]="catalog.loadingMore()" (click)="catalog.loadMore()">
                  @if (catalog.loadingMore()) {
                    <span class="h-4 w-4 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900"></span>
                  } @else {
                    {{ 'catalog.load_more' | translate }}
                  }
                  <span class="text-[11px] text-ink-400">{{ catalog.visibleProducts().length }} / {{ catalog.pageInfo().totalElements }}</span>
                </button>
              </div>
            }
          }
        </section>
      </div>
    </div>
  `
})
export class CatalogComponent {
  readonly catalog = inject(CatalogService);
  readonly translation = inject(TranslationService);
  readonly minorToMajor = minorToMajor;
  readonly universe = inject(UniverseService);
  private readonly locale = inject(LocaleService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly filtersOpen = signal(false);
  readonly adding = signal<string | null>(null);
  private readonly chosenVariants = signal<Record<string, string>>({});
  readonly query = signal('');
  readonly minPrice = signal<number | null>(null);
  readonly maxPrice = signal<number | null>(null);

  readonly visibleCategories = computed(() => {
    const flat: Array<{ id: string; name: string; depth: number }> = [];
    const tree = this.catalog.categoryTree();
    if (tree.length > 0) {
      const walk = (nodes: Array<{ id: string; name: string; children?: Array<any> | null }>, depth: number): void => {
        for (const node of nodes) {
          if (node.id) flat.push({ id: node.id, name: node.name ?? '', depth });
          if (node.children?.length) walk(node.children, depth + 1);
        }
      };
      walk(tree as Array<{ id: string; name: string; children?: Array<any> | null }>, 0);
    } else {
      for (const category of this.catalog.categories()) {
        if (category.id) flat.push({ id: category.id, name: category.name ?? '', depth: 0 });
      }
    }
    const universe = this.universe.universe();
    const ids =
      universe === "jewelry"
        ? new Set(["c-fermoirs", "c-chaines", "c-bijoux"])
        : new Set(["c-outillage", "c-consommables", "c-kits"]);
    const filtered = flat.filter((category) => ids.has(category.id));
    return filtered.length > 0 ? filtered : flat;
  });

  readonly selectedCategoryLabels = computed(() =>
    this.catalog
      .categories()
      .filter((category) => category.id && this.catalog.filters().categoryIds.includes(category.id))
  );

  /** Tags grouped by their backend tag group, preserving backend display order. */
  readonly tagGroups = computed(() => {
    const groups = new Map<string, { id: string; name: string; tags: TagDto[] }>();
    for (const tag of [...this.catalog.tags()].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))) {
      const id = tag.groupId || '';
      const group = groups.get(id) ?? { id, name: tag.groupName || tr("Autres"), tags: [] };
      group.tags.push(tag);
      groups.set(id, group);
    }
    return [...groups.values()];
  });

  private appliedQueryKey = '';

  private readonly pageTitle = inject(Title);
  private readonly meta = inject(Meta);

  constructor() {
    this.pageTitle.setTitle(this.t('page_title.catalog'));
    effect(() => {
      const categoryIds = this.catalog.filters().categoryIds;
      const category = categoryIds.length === 1 ? this.catalog.categories().find((item) => item.id === categoryIds[0]) : undefined;
      const seo = category?.seoMetadata;
      if (seo?.metaTitle) {
        this.pageTitle.setTitle(`${seo.metaTitle} ${tr("— Holyeye Pro")}`);
      } else if (category) {
        this.pageTitle.setTitle(`${category.name ?? this.t('nav.catalog')} ${tr("— Holyeye Pro")}`);
      } else {
        this.pageTitle.setTitle(this.t('page_title.catalog'));
      }
      if (seo?.metaDescription) {
        this.meta.updateTag({ name: "description", content: seo.metaDescription });
      }
    });
    this.catalog.loadTaxonomy();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const universeParam = params.get('universe');
      if (universeParam === "jewelry" || universeParam === "beauty") {
        this.universe.setUniverse(universeParam);
      }
      const patch = {
        universe: this.universe.universe(),
        query: params.get('q') ?? '',
        categoryIds: (params.get('category') ?? '').split(',').filter(Boolean),
        brandId: params.get('brand') ?? '',
        tag: params.get('tag') ?? '',
        minPrice: this.parseNumberParam(params.get('minPrice')),
        maxPrice: this.parseNumberParam(params.get('maxPrice')),
        featured: params.get('featured') === '1' || params.get('featured') === 'true',
        sort: params.get('sort') || DEFAULT_FILTERS.sort
      };
      const key = this.filtersQueryKey({ ...this.catalog.filters(), ...patch });
      const changed = key !== this.appliedQueryKey;
      this.appliedQueryKey = key;
      this.query.set(patch.query);
      this.minPrice.set(patch.minPrice);
      this.maxPrice.set(patch.maxPrice);
      this.catalog.patchFilters(patch);
      // Avoid a second search when the change was produced by syncQueryParams().
      if (changed) {
        this.catalog.search();
        this.catalog.loadFacets();
      }
    });
  }

  categoryCount(id: string | undefined): number {
    if (!id) return 0;
    return this.catalog.products().filter((product) => (product.categoryIds ?? []).includes(id)).length;
  }

  isCategorySelected(id: string | undefined): boolean {
    return Boolean(id && this.catalog.filters().categoryIds.includes(id));
  }

  toggleCategory(id: string | undefined): void {
    if (!id) return;
    const current = this.catalog.filters().categoryIds;
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    this.catalog.patchFilters({ categoryIds: next });
    this.refresh();
    this.filtersOpen.set(false);
  }

  setBrand(id: string | undefined): void {
    this.catalog.patchFilters({ brandId: id ?? '' });
    this.refresh();
    this.filtersOpen.set(false);
  }

  setTag(name: string): void {
    this.catalog.patchFilters({ tag: name });
    this.refresh();
    this.filtersOpen.set(false);
  }

  applyPrice(): void {
    this.catalog.patchFilters({ minPrice: this.minPrice(), maxPrice: this.maxPrice() });
    this.refresh();
    this.filtersOpen.set(false);
  }

  clearPrice(): void {
    this.minPrice.set(null);
    this.maxPrice.set(null);
    this.catalog.patchFilters({ minPrice: null, maxPrice: null });
    this.refresh();
  }

  toggleFeatured(): void {
    this.catalog.patchFilters({ featured: !this.catalog.filters().featured });
    this.refresh();
  }

  changeSort(sort: string): void {
    this.catalog.patchFilters({ sort: sort || "featured,desc" });
    this.refresh();
  }

  applySearch(event: Event): void {
    event.preventDefault();
    this.catalog.patchFilters({ query: this.query() });
    this.refresh();
    this.filtersOpen.set(false);
  }

  clearQuery(): void {
    this.query.set('');
    this.catalog.patchFilters({ query: '' });
    this.refresh();
  }

  resetFilters(): void {
    this.catalog.resetFilters(this.universe.universe());
    this.query.set('');
    this.minPrice.set(null);
    this.maxPrice.set(null);
    this.refresh();
  }

  reload(): void {
    this.refresh();
  }

  brandName(id: string): string {
    return this.catalog.brands().find((brand) => brand.id === id)?.name ?? id;
  }

  priceLabel(): string {
    const { minPrice, maxPrice } = this.catalog.filters();
    const currency = this.locale.currency();
    if (minPrice != null && maxPrice != null) return `${money(minPrice, currency)} — ${money(maxPrice, currency)}`;
    if (minPrice != null) return `≥ ${money(minPrice, currency)}`;
    return `≤ ${money(maxPrice, currency)}`;
  }

  facetPriceLabel(range: { min: number; max: number }): string {
    const currency = this.locale.currency();
    return `${money(range.min, currency)} — ${money(range.max, currency)}`;
  }

  t(key: string, params?: Record<string, string | number | null | undefined>): string {
    return this.translation.translate(key, params);
  }

  /** Variants a customer can buy. Inactive ones are hidden. */
  activeVariants(product: ProductDto): ProductVariantDto[] {
    return (product.variants ?? []).filter((variant) => variant.isActive !== false);
  }

  /** The variant chosen on the card. Default: the first one in stock, else the first one. */
  cardVariant(product: ProductDto): ProductVariantDto | undefined {
    const list = this.activeVariants(product);
    if (list.length === 0) return undefined;
    const chosen = product.id ? this.chosenVariants()[product.id] : undefined;
    return list.find((variant) => variant.id === chosen)
      ?? list.find((variant) => (variant.stock ?? 0) > 0)
      ?? list[0];
  }

  chooseVariant(product: ProductDto, variantId: string): void {
    if (!product.id) return;
    this.chosenVariants.update((current) => ({ ...current, [product.id as string]: variantId }));
  }

  variantLabel(variant: ProductVariantDto): string {
    const values = (variant.attributeValues ?? []).map((attribute) => attribute.attributeValue).filter(Boolean);
    return values.length > 0 ? values.join(' · ') : variant.sku ?? '—';
  }

  /** Variant price when it is in the same currency as the card; otherwise the product price. */
  cardPriceMinor(product: ProductDto): number | null | undefined {
    const variant = this.cardVariant(product);
    if (variant?.priceMinor != null && (!variant.currency || variant.currency === product.currency)) {
      return variant.priceMinor;
    }
    return product.priceMinor;
  }

  cardPriceIncludingTaxMinor(product: ProductDto): number | null | undefined {
    const price = this.cardPriceMinor(product);
    if (price === product.priceMinor || price == null || !product.priceMinor || product.priceIncludingTaxMinor == null) {
      return product.priceIncludingTaxMinor;
    }
    return Math.round(price * (product.priceIncludingTaxMinor / product.priceMinor));
  }

  quickAdd(product: ProductDto): void {
    if (!product.id) return;
    // The back refuses a product that has variants unless one is given.
    const variant = this.cardVariant(product);
    this.adding.set(product.id);
    const quantity = variant?.minOrderQuantity ?? product.minOrderQuantity ?? 1;
    this.cart
      .add(product.id, quantity, variant?.id)
      .subscribe({
        next: () => {
          this.adding.set(null);
          this.toast.success(this.t('toast.added_to_cart_title'), `${quantity} × ${product.name}`);
        },
        error: (error: unknown) => {
          this.adding.set(null);
          this.toast.error(this.t('toast.add_failed_title'), apiErrorMessage(error));
        }
      });
  }

  private parseNumberParam(value: string | null): number | null {
    if (value == null || value.trim() === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private filtersQueryKey(filters: CatalogFilters): string {
    return JSON.stringify({
      universe: filters.universe,
      q: filters.query.trim(),
      category: [...filters.categoryIds].sort(),
      brand: filters.brandId,
      tag: filters.tag,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      featured: filters.featured,
      sort: filters.sort
    });
  }

  /** Keeps filter state shareable and restores it on back/forward navigation. */
  private syncQueryParams(): void {
    const filters = this.catalog.filters();
    const key = this.filtersQueryKey(filters);
    if (key === this.appliedQueryKey) return;
    this.appliedQueryKey = key;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        universe: filters.universe,
        q: filters.query.trim() || null,
        category: filters.categoryIds.length ? filters.categoryIds.join(',') : null,
        brand: filters.brandId || null,
        tag: filters.tag || null,
        minPrice: filters.minPrice != null ? String(filters.minPrice) : null,
        maxPrice: filters.maxPrice != null ? String(filters.maxPrice) : null,
        featured: filters.featured ? '1' : null,
        sort: filters.sort !== DEFAULT_FILTERS.sort ? filters.sort : null
      },
      queryParamsHandling: "merge",
      replaceUrl: true
    });
  }

  private refresh(): void {
    this.syncQueryParams();
    this.catalog.search();
    this.catalog.loadFacets();
  }
}

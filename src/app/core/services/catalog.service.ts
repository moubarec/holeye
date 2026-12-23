import { tr } from '../i18n/translation.service';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Observable, Subscription, finalize, tap } from "rxjs";
import { Api } from '../../api/api';
import {
  AttributeDto,
  BrandDto,
  CategoryDto,
  CategoryHierarchyDto,
  EffectivePriceResponse,
  PagedModelProductDto,
  ProductDocumentDto,
  ProductDto,
  ProductMediaDto,
  ProductSearchFacets,
  ProductVariantDto,
  SeoMetadataDto,
  TagDto
} from '../../api/models';
import { attributeControllerGetAll as getAttributes } from '../../api/fn/product-attributes/attribute-controller-get-all';
import { brandControllerGetAll as getAll } from '../../api/fn/brands/brand-controller-get-all';
import { brandControllerGetBySlug as getBrandBySlug } from '../../api/fn/brands/brand-controller-get-by-slug';
import { categoryControllerList as list4 } from '../../api/fn/categories/category-controller-list';
import { categoryHierarchyControllerGetCategoryTree as getCategoryTree } from '../../api/fn/category-hierarchy/category-hierarchy-controller-get-category-tree';
import { tagControllerList as listTags } from '../../api/fn/tags/tag-controller-list';
import { seoMetadataControllerGetByUrlSlug as getSeoBySlug } from '../../api/fn/seo-metadata/seo-metadata-controller-get-by-url-slug';
import { quoteControllerGetEffectivePrice as getEffectivePrice } from '../../api/fn/quotes/quote-controller-get-effective-price';
import { productControllerGetById as getById3 } from '../../api/fn/products/product-controller-get-by-id';
import { productSearchControllerGetFacets as getFacets } from '../../api/fn/product-search/product-search-controller-get-facets';
import {
  ProductSearchControllerSearch$Params,
  productSearchControllerSearch as search1
} from '../../api/fn/product-search/product-search-controller-search';
import { productVariantControllerGetActiveVariants as getActiveVariants } from '../../api/fn/product-variants/product-variant-controller-get-active-variants';
import { productDocumentControllerListByProduct as listByProduct } from '../../api/fn/product-documents/product-document-controller-list-by-product';
import { productDocumentControllerListByVariant as listByVariant } from '../../api/fn/product-documents/product-document-controller-list-by-variant';
import { productMediaControllerGetProductMedia as getProductMedia } from '../../api/fn/product-media/product-media-controller-get-product-media';
import { apiErrorMessage } from '../utils/api-error';
import { CatalogFilters, Universe } from '../models/ui.models';
import { UniverseService } from './universe.service';
import { LocaleService } from './locale.service';
import { TranslationService } from '../i18n/translation.service';

export const DEFAULT_FILTERS: CatalogFilters = {
  query: '',
  categoryIds: [],
  brandId: '',
  tag: '',
  minPrice: null,
  maxPrice: null,
  featured: false,
  sort: "featured,desc",
  page: 0,
  size: 12,
  universe: "jewelry"
};

export interface ProductPage {
  content: ProductDto[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

@Injectable({ providedIn: "root" })
export class CatalogService {
  private readonly api = inject(Api);
  private readonly universeService = inject(UniverseService);
  private readonly locale = inject(LocaleService);
  private readonly translation = inject(TranslationService);

  readonly filters = signal<CatalogFilters>({ ...DEFAULT_FILTERS });
  readonly products = signal<ProductDto[]>([]);
  readonly categories = signal<CategoryDto[]>([]);
  readonly categoryTree = signal<CategoryHierarchyDto[]>([]);
  readonly brands = signal<BrandDto[]>([]);
  readonly tags = signal<TagDto[]>([]);
  readonly attributes = signal<AttributeDto[]>([]);
  readonly facets = signal<ProductSearchFacets | null>(null);
  readonly pageInfo = signal({ totalElements: 0, totalPages: 0, page: 0, size: 12 });
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);

  readonly product = signal<ProductDto | null>(null);
  readonly variants = signal<ProductVariantDto[]>([]);
  readonly variantsLoaded = signal(false);
  readonly documents = signal<ProductDocumentDto[]>([]);
  readonly media = signal<ProductMediaDto[]>([]);
  readonly related = signal<ProductDto[]>([]);
  readonly brand = signal<BrandDto | null>(null);
  readonly brandProducts = signal<ProductDto[]>([]);
  readonly brandLoading = signal(false);
  readonly effectivePrice = signal<EffectivePriceResponse | null>(null);
  readonly productLoading = signal(false);
  readonly priceLoading = signal(false);

  readonly activeFilterCount = computed(() => {
    const filters = this.filters();
    let count = 0;
    if (filters.query.trim()) count += 1;
    if (filters.categoryIds.length > 0) count += 1;
    if (filters.brandId) count += 1;
    if (filters.tag) count += 1;
    if (filters.minPrice != null || filters.maxPrice != null) count += 1;
    if (filters.featured) count += 1;
    return count;
  });

  readonly visibleProducts = computed(() => {
    const universe = this.universeService.universe();
    return this.products().filter((product) => this.universeService.matchesUniverse(product, universe));
  });

  private taxonomyLoaded = false;
  private searchSub?: Subscription;
  private productSubs: Subscription[] = [];
  private lastLanguage: string | null = null;

  constructor() {
    effect(() => {
      const language = this.locale.language();
      if (this.lastLanguage === null) {
        this.lastLanguage = language;
        return;
      }
      if (this.lastLanguage === language) return;
      this.lastLanguage = language;
      untracked(() => this.reloadLocalizedContent());
    });
  }

  private reloadLocalizedContent(): void {
    this.taxonomyLoaded = false;
    this.loadTaxonomy();
    const currentProduct = this.product();
    if (currentProduct?.id) this.loadProduct(currentProduct.id);
    if (this.products().length > 0) this.search();
    const currentBrand = this.brand();
    if (currentBrand?.slug) this.loadBrand(currentBrand.slug);
    if (this.facets()) this.loadFacets();
  }

  loadTaxonomy(): void {
    if (this.taxonomyLoaded) return;
    this.taxonomyLoaded = true;
    this.api.invoke(list4, { locale: this.locale.language() }).subscribe({
      next: (categories) => this.categories.set(categories ?? []),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, this.translation.translate('catalog.error.categories')))
    });
    this.api.invoke(getAll, {}).subscribe({
      next: (brands) => this.brands.set(brands.filter((brand) => brand.active !== false)),
      error: () => this.brands.set([])
    });
    this.api.invoke(getCategoryTree, { locale: this.locale.language() }).subscribe({
      next: (tree) => this.categoryTree.set(tree ?? []),
      error: () => this.categoryTree.set([])
    });
    this.api.invoke(listTags, {}).subscribe({
      next: (tags) => this.tags.set(Array.isArray(tags) ? tags : []),
      error: () => this.tags.set([])
    });
    // Attribute metadata is used by the product detail page to group variant
    // values under their human-readable attribute names.
    this.api.invoke(getAttributes, {}).subscribe({
      next: (attributes) => this.attributes.set(Array.isArray(attributes) ? attributes : []),
      error: () => this.attributes.set([])
    });
  }

  loadFacets(): void {
    const filters = this.filters();
    this.api
      .invoke(getFacets, {
        query: filters.query || undefined,
        categoryId: filters.categoryIds.length ? filters.categoryIds : undefined,
        brandId: filters.brandId || undefined,
        tag: filters.tag || undefined,
        minPrice: filters.minPrice ?? undefined,
        maxPrice: filters.maxPrice ?? undefined,
        featured: filters.featured || undefined,
        status: 'PUBLISHED'
      })
      .subscribe({
        next: (facets) => this.facets.set(facets),
        error: () => this.facets.set(null)
      });
  }

  patchFilters(patch: Partial<CatalogFilters>, resetPage = true): void {
    this.filters.update((current) => ({
      ...current,
      ...patch,
      page: resetPage ? 0 : patch.page ?? current.page
    }));
  }

  resetFilters(universe?: Universe): void {
    this.filters.set({ ...DEFAULT_FILTERS, universe: universe ?? this.universeService.universe() });
  }

  /**
   * Canonical storefront search. The backend has no separate
   * `/products/search-published` route; published-only results are requested
   * from `/products/search` with "published=true" (and "status=PUBLISHED" for
   * older backend versions). Admin screens keep using full search directly.
   */
  private searchPublished(params: ProductSearchControllerSearch$Params): Observable<PagedModelProductDto> {
    return this.api.invoke(search1, {
      ...params,
      published: true,
      status: 'PUBLISHED',
      locale: this.locale.language()
    });
  }

  search(append = false): void {
    const filters = this.filters();
    const page = append ? filters.page + 1 : 0;
    // Annule la recherche précédente : évite qu'une réponse tardive écrase la plus récente.
    this.searchSub?.unsubscribe();
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
    }
    this.error.set(null);

    this.searchSub = this.searchPublished({
      query: filters.query.trim() || undefined,
      categoryId: filters.categoryIds.length ? filters.categoryIds : undefined,
      brandId: filters.brandId || undefined,
      tag: filters.tag || undefined,
      minPrice: filters.minPrice ?? undefined,
      maxPrice: filters.maxPrice ?? undefined,
      featured: filters.featured || undefined,
      sort: filters.sort || undefined,
      currency: this.locale.currency() || undefined,
      page,
      size: filters.size
    })
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.loadingMore.set(false);
        })
      )
      .subscribe({
        next: (result: PagedModelProductDto) => {
          const content = result.content ?? [];
          this.products.update((current) => (append ? [...current, ...content] : content));
          const totalElements = result.page?.totalElements ?? content.length;
          const totalPages = result.page?.totalPages ?? 1;
          this.pageInfo.set({ totalElements, totalPages, page, size: filters.size });
          this.filters.update((current) => ({ ...current, page }));
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, this.translation.translate('catalog.error.unavailable')));
          if (!append) this.products.set([]);
        }
      });
  }

  loadMore(): void {
    const { page, totalPages } = this.pageInfo();
    if (page + 1 >= totalPages) return;
    this.search(true);
  }

  loadProduct(id: string): void {
    // Annule les requêtes du produit précédent (navigation rapide entre fiches).
    this.productSubs.forEach((subscription) => subscription.unsubscribe());
    this.productSubs = [];
    this.productLoading.set(true);
    this.product.set(null);
    this.variants.set([]);
    this.variantsLoaded.set(false);
    this.documents.set([]);
    this.media.set([]);
    this.related.set([]);
    this.effectivePrice.set(null);
    const productSub = this.api
      .invoke(getById3, { id, locale: this.locale.language() })
      .pipe(finalize(() => this.productLoading.set(false)))
      .subscribe({
        next: (product) => {
          this.product.set(product);
          this.documents.set(product.documents ?? []);
          this.loadRelated(product);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, this.translation.translate('catalog.error.product_unavailable')));
          this.product.set(null);
        }
      });
    // variantsLoaded doit passer à true aussi en cas d'erreur, sinon la fiche produit
    // n'initialise jamais la quantité/le prix (complete n'est pas émis sur erreur).
    const variantsSub = this.api.invoke(getActiveVariants, { productId: id }).subscribe({
      next: (variants) => this.variants.set((variants ?? []).filter((variant) => variant.isActive !== false)),
      error: () => {
        this.variants.set([]);
        this.variantsLoaded.set(true);
      },
      complete: () => this.variantsLoaded.set(true)
    });
    const docsSub = this.api.invoke(listByProduct, { productId: id }).subscribe({
      next: (documents) => this.documents.set(documents),
      error: () => undefined
    });
    const mediaSub = this.api.invoke(getProductMedia, { productId: id }).subscribe({
      next: (media) =>
        this.media.set(
          [...(media ?? [])].sort((a, b) => {
            const primary = Number(b.isPrimary ?? false) - Number(a.isPrimary ?? false);
            return primary !== 0 ? primary : (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
          })
        ),
      error: () => this.media.set([])
    });
    this.productSubs = [productSub, variantsSub, docsSub, mediaSub];
  }

  resolveSlug(slug: string): Observable<SeoMetadataDto> {
    return this.api.invoke(getSeoBySlug, { slug });
  }

  loadBrand(slug: string): void {
    this.brandLoading.set(true);
    this.brand.set(null);
    this.brandProducts.set([]);
    this.api
      .invoke(getBrandBySlug, { slug })
      .pipe(finalize(() => this.brandLoading.set(false)))
      .subscribe({
        next: (brand) => {
          this.brand.set(brand);
          if (!brand.id) return;
          this.searchPublished({ brandId: brand.id, currency: this.locale.currency() || undefined, page: 0, size: 24 })
            .subscribe({
              next: (result) => this.brandProducts.set(result.content ?? []),
              error: () => this.brandProducts.set([])
            });
        },
        error: () => {
          this.brand.set(null);
          this.brandProducts.set([]);
        }
      });
  }

  primaryMediaUrl(product: ProductDto): string | null {
    const items = product.productMedia ?? [];
    const image =
      items.find((item) => item.isPrimary && item.mediaAsset?.fileType === 'IMAGE' && item.mediaAsset.url) ??
      items.find((item) => item.mediaAsset?.fileType === 'IMAGE' && item.mediaAsset.url);
    return image?.mediaAsset.url ?? null;
  }

  loadRelated(product: ProductDto): void {
    const categoryIds = (product.categoryIds ?? []).filter(Boolean) as string[];
    if (categoryIds.length === 0) {
      this.related.set([]);
      return;
    }
    this.searchPublished({ categoryId: categoryIds, currency: this.locale.currency() || undefined, page: 0, size: 8 })
      .subscribe({
        next: (result) =>
          this.related.set((result.content ?? []).filter((item) => item.id !== product.id).slice(0, 4)),
        error: () => this.related.set([])
      });
  }

  loadVariantDocuments(variantId: string): void {
    this.api.invoke(listByVariant, { variantId }).subscribe({
      next: (documents) => {
        if (documents.length > 0) this.documents.set(documents);
      },
      error: () => undefined
    });
  }

  fetchEffectivePrice(productId: string, variantId: string | undefined, quantity: number): Observable<EffectivePriceResponse> {
    this.priceLoading.set(true);
    return this.api
      .invoke(getEffectivePrice, {
        productId,
        variantId: variantId || undefined,
        quantity: Math.max(1, quantity),
        currency: this.locale.currency() || 'EUR'
      })
      .pipe(
        tap((price) => this.effectivePrice.set(price)),
        finalize(() => this.priceLoading.set(false))
      );
  }

  categoriesForUniverse(): CategoryDto[] {
    const products = this.products();
    const ids = new Set<string>();
    const universe = this.universeService.universe();
    for (const product of products) {
      if (!this.universeService.matchesUniverse(product, universe)) continue;
      for (const id of product.categoryIds ?? []) ids.add(id);
    }
    return this.categories().filter((category) => ids.size === 0 || ids.has(category.id ?? ''));
  }
}

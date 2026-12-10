import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Api } from '../../api/api';
import {
  BrandDto,
  CategoryDto,
  EffectivePriceResponse,
  PagedModelProductDto,
  ProductDocumentDto,
  ProductDto,
  ProductSearchFacets,
  ProductVariantDto
} from '../../api/models';
import { brandControllerGetAll as getAll } from '../../api/fn/brands/brand-controller-get-all';
import { categoryHierarchyControllerGetRootCategories as list4 } from '../../api/fn/category-hierarchy/category-hierarchy-controller-get-root-categories';
import { quoteControllerGetEffectivePrice as getEffectivePrice } from '../../api/fn/quotes/quote-controller-get-effective-price';
import { productControllerGetById as getById3 } from '../../api/fn/products/product-controller-get-by-id';
import { productSearchControllerGetFacets as getFacets } from '../../api/fn/product-search/product-search-controller-get-facets';
import { productSearchControllerSearch as search1 } from '../../api/fn/product-search/product-search-controller-search';
import { productVariantControllerGetActiveVariants as getActiveVariants } from '../../api/fn/product-variants/product-variant-controller-get-active-variants';
import { productDocumentControllerListByProduct as listByProduct } from '../../api/fn/product-documents/product-document-controller-list-by-product';
import { productDocumentControllerListByVariant as listByVariant } from '../../api/fn/product-documents/product-document-controller-list-by-variant';
import { apiErrorMessage } from '../utils/api-error';
import { CatalogFilters, Universe } from '../models/ui.models';
import { UniverseService } from './universe.service';

export const DEFAULT_FILTERS: CatalogFilters = {
  query: '',
  categoryIds: [],
  brandId: '',
  minPrice: null,
  maxPrice: null,
  featured: false,
  sort: 'featured,desc',
  page: 0,
  size: 12,
  universe: 'jewelry'
};

export interface ProductPage {
  content: ProductDto[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly api = inject(Api);
  private readonly universeService = inject(UniverseService);

  readonly filters = signal<CatalogFilters>({ ...DEFAULT_FILTERS });
  readonly products = signal<ProductDto[]>([]);
  readonly categories = signal<CategoryDto[]>([]);
  readonly brands = signal<BrandDto[]>([]);
  readonly facets = signal<ProductSearchFacets | null>(null);
  readonly pageInfo = signal({ totalElements: 0, totalPages: 0, page: 0, size: 12 });
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);

  readonly product = signal<ProductDto | null>(null);
  readonly variants = signal<ProductVariantDto[]>([]);
  readonly variantsLoaded = signal(false);
  readonly documents = signal<ProductDocumentDto[]>([]);
  readonly effectivePrice = signal<EffectivePriceResponse | null>(null);
  readonly productLoading = signal(false);
  readonly priceLoading = signal(false);

  readonly activeFilterCount = computed(() => {
    const filters = this.filters();
    let count = 0;
    if (filters.query.trim()) count += 1;
    if (filters.categoryIds.length > 0) count += 1;
    if (filters.brandId) count += 1;
    if (filters.minPrice != null || filters.maxPrice != null) count += 1;
    if (filters.featured) count += 1;
    return count;
  });

  readonly visibleProducts = computed(() => {
    const universe = this.universeService.universe();
    return this.products().filter((product) => this.universeService.matchesUniverse(product, universe));
  });

  private taxonomyLoaded = false;

  loadTaxonomy(): void {
    if (this.taxonomyLoaded) return;
    this.taxonomyLoaded = true;
    this.api.invoke(list4, {}).subscribe({
      next: (categories) => this.categories.set(categories.map((category) => ({
        id: category.id ?? '',
        name: category.name,
        description: category.description ?? '',
        displayOrder: category.displayOrder ?? 0,
        seoMetadata: {
          entityId: category.id ?? '',
          entityType: 'CATEGORY' as const,
          urlSlug: category.id ?? ''
        },
        translations: category.translations ?? []
      } as unknown as CategoryDto))),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Catégories indisponibles.'))
    });
    this.api.invoke(getAll, {}).subscribe({
      next: (brands) => this.brands.set(brands.filter((brand) => brand.active !== false)),
      error: () => this.brands.set([])
    });
  }

  loadFacets(): void {
    const filters = this.filters();
    this.api
      .invoke(getFacets, {
        query: filters.query || undefined,
        categoryId: filters.categoryIds.length ? filters.categoryIds : undefined,
        brandId: filters.brandId || undefined,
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

  search(append = false): void {
    const filters = this.filters();
    const page = append ? filters.page + 1 : 0;
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
    }
    this.error.set(null);

    this.api
      .invoke(search1, {
        query: filters.query.trim() || undefined,
        categoryId: filters.categoryIds.length ? filters.categoryIds : undefined,
        brandId: filters.brandId || undefined,
        minPrice: filters.minPrice ?? undefined,
        maxPrice: filters.maxPrice ?? undefined,
        featured: filters.featured || undefined,
        sort: filters.sort || undefined,
        status: 'PUBLISHED',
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
          this.error.set(apiErrorMessage(error, 'Le catalogue est momentanément indisponible.'));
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
    this.productLoading.set(true);
    this.product.set(null);
    this.variants.set([]);
    this.variantsLoaded.set(false);
    this.documents.set([]);
    this.effectivePrice.set(null);
    this.api
      .invoke(getById3, { id })
      .pipe(finalize(() => this.productLoading.set(false)))
      .subscribe({
        next: (product) => {
          this.product.set(product);
          this.documents.set(product.documents ?? []);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Fiche produit indisponible.'));
          this.product.set(null);
        }
      });
    this.api.invoke(getActiveVariants, { productId: id }).subscribe({
      next: (variants) => this.variants.set((variants ?? []).filter((variant) => variant.isActive !== false)),
      error: () => this.variants.set([]),
      complete: () => this.variantsLoaded.set(true)
    });
    this.api.invoke(listByProduct, { productId: id }).subscribe({
      next: (documents) => this.documents.set(documents),
      error: () => undefined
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
        currency: 'EUR'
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

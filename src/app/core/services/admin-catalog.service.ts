import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, map, tap } from "rxjs";
import { Api } from '../../api/api';
import {
  AttributeDto,
  AttributeDtoRequest,
  AttributeSetDto,
  AttributeSetDtoRequest,
  MediaAssetDto,
  BrandDto,
  BrandDtoRequest,
  CategoryHierarchyDto,
  CategoryHierarchyDtoRequest,
  CategoryMediaDto,
  ProductDocumentDto,
  ImportResultDto,
  ProductDto,
  ProductDtoRequest,
  ProductMediaDto,
  ProductPriceTierDto,
  Tier,
  ProductVariantDto,
  ProductVariantDtoRequest,
  SeoMetadataDto,
  SeoMetadataDtoRequest,
  TagDto,
  TagDtoRequest,
  TagGroupDto,
  TagGroupDtoRequest
} from '../../api/models';
import { productControllerProducts as listProducts } from '../../api/fn/products/product-controller-products';
import { productControllerGetById as getProductById } from '../../api/fn/products/product-controller-get-by-id';
import { productControllerCreate as createProductRequest } from '../../api/fn/products/product-controller-create';
import { productControllerUpdate as updateProductRequest } from '../../api/fn/products/product-controller-update';
import { productControllerDelete as deleteProductRequest } from '../../api/fn/products/product-controller-delete';
import { productControllerExportProducts$Csv as exportProductsCsv } from '../../api/fn/products/product-controller-export-products-csv';
import { productControllerExportProducts$Json as exportProductsJson } from '../../api/fn/products/product-controller-export-products-json';
import { productControllerExportProducts$VndOpenxmlformatsOfficedocumentSpreadsheetmlSheet as exportProductsXlsx } from '../../api/fn/products/product-controller-export-products-vnd-openxmlformats-officedocument-spreadsheetml-sheet';
import { productControllerImportTemplate as importTemplate } from '../../api/fn/products/product-controller-import-template';
import { productControllerImportProducts as importProductsRequest } from '../../api/fn/products/product-controller-import-products';
import { productVariantControllerGetByProductId as listVariantsByProduct } from '../../api/fn/product-variants/product-variant-controller-get-by-product-id';
import { productVariantControllerCreate as createVariantRequest } from '../../api/fn/product-variants/product-variant-controller-create';
import { productVariantControllerUpdate as updateVariantRequest } from '../../api/fn/product-variants/product-variant-controller-update';
import { productVariantControllerDelete as deleteVariantRequest } from '../../api/fn/product-variants/product-variant-controller-delete';
import { productVariantControllerReorder as reorderVariantsRequest } from '../../api/fn/product-variants/product-variant-controller-reorder';
import { productMediaControllerGetProductMedia as listProductMedia } from '../../api/fn/product-media/product-media-controller-get-product-media';
import { productMediaControllerAddMediaToProduct as addMediaToProductRequest } from '../../api/fn/product-media/product-media-controller-add-media-to-product';
import { productMediaControllerUpdateProductMedia as updateProductMediaRequest } from '../../api/fn/product-media/product-media-controller-update-product-media';
import { productMediaControllerRemoveMediaFromProduct as removeProductMediaRequest } from '../../api/fn/product-media/product-media-controller-remove-media-from-product';
import { productMediaControllerReorderMedia as reorderProductMediaRequest } from '../../api/fn/product-media/product-media-controller-reorder-media';
import { mediaControllerUploadFile as uploadMediaFile } from '../../api/fn/media-assets/media-controller-upload-file';
import { productDocumentControllerListByProduct as listProductDocuments } from '../../api/fn/product-documents/product-document-controller-list-by-product';
import { productDocumentControllerAddToProduct as addProductDocumentRequest } from '../../api/fn/product-documents/product-document-controller-add-to-product';
import { productDocumentControllerDelete as deleteProductDocumentRequest } from '../../api/fn/product-documents/product-document-controller-delete';
import { productDocumentControllerAddToVariant as addVariantDocumentRequest } from '../../api/fn/product-documents/product-document-controller-add-to-variant';
import { productPriceTierControllerList as listPriceTiersRequest } from '../../api/fn/product-price-tiers/product-price-tier-controller-list';
import { productPriceTierControllerReplace as replacePriceTiersRequest } from '../../api/fn/product-price-tiers/product-price-tier-controller-replace';
import { productControllerSyncNow as syncProductsRequest } from '../../api/fn/products/product-controller-sync-now';
import { seoMetadataControllerList as listSeoEntries } from '../../api/fn/seo-metadata/seo-metadata-controller-list';
import { seoMetadataControllerCreate as createSeoRequest } from '../../api/fn/seo-metadata/seo-metadata-controller-create';
import { seoMetadataControllerUpdate as updateSeoRequest } from '../../api/fn/seo-metadata/seo-metadata-controller-update';
import { seoMetadataControllerDelete as deleteSeoRequest } from '../../api/fn/seo-metadata/seo-metadata-controller-delete';
import { seoMetadataControllerGenerateSlug as generateSlug } from '../../api/fn/seo-metadata/seo-metadata-controller-generate-slug';
import { productPublishControllerPublish as publishProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-publish';
import { productPublishControllerUnpublish as unpublishProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-unpublish';
import { productPublishControllerArchive as archiveProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-archive';
import { productPublishControllerSchedulePublish as schedulePublishProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-schedule-publish';
import { productPublishControllerScheduleUnpublish as scheduleUnpublishProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-schedule-unpublish';
import { productPublishControllerClearSchedule as clearScheduleProduct } from '../../api/fn/product-publish-lifecycle/product-publish-controller-clear-schedule';
import { categoryHierarchyControllerGetCategoryTree as getCategoryTree } from '../../api/fn/category-hierarchy/category-hierarchy-controller-get-category-tree';
import { categoryControllerCreate as createRootCategory } from '../../api/fn/categories/category-controller-create';
import { categoryHierarchyControllerCreateChildCategory as createChildCategory } from '../../api/fn/category-hierarchy/category-hierarchy-controller-create-child-category';
import { categoryHierarchyControllerUpdate as updateCategoryRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-update';
import { categoryHierarchyControllerDelete as deleteCategoryRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-delete';
import { categoryHierarchyControllerMoveToRoot as moveToRootRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-move-to-root';
import { categoryHierarchyControllerMoveToParent as moveToParentRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-move-to-parent';
import { categoryHierarchyControllerReorderRoots as reorderRootsRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-reorder-roots';
import { categoryHierarchyControllerReorderChildren as reorderChildrenRequest } from '../../api/fn/category-hierarchy/category-hierarchy-controller-reorder-children';
import { categoryMediaControllerGetCategoryMedia as listCategoryMedia } from '../../api/fn/category-media/category-media-controller-get-category-media';
import { categoryMediaControllerAddMediaToCategory as addCategoryMediaRequest } from '../../api/fn/category-media/category-media-controller-add-media-to-category';
import { categoryMediaControllerUpdateCategoryMedia as updateCategoryMediaRequest } from '../../api/fn/category-media/category-media-controller-update-category-media';
import { categoryMediaControllerRemoveMediaFromCategory as removeCategoryMediaRequest } from '../../api/fn/category-media/category-media-controller-remove-media-from-category';
import { categoryMediaControllerReorderMedia as reorderCategoryMediaRequest } from '../../api/fn/category-media/category-media-controller-reorder-media';
import { brandControllerGetAll as listBrands } from '../../api/fn/brands/brand-controller-get-all';
import { brandControllerCreate as createBrandRequest } from '../../api/fn/brands/brand-controller-create';
import { brandControllerUpdate as updateBrandRequest } from '../../api/fn/brands/brand-controller-update';
import { brandControllerDelete as deleteBrandRequest } from '../../api/fn/brands/brand-controller-delete';
import { tagGroupControllerList as listTagGroups } from '../../api/fn/tag-groups/tag-group-controller-list';
import { tagGroupControllerCreate as createTagGroupRequest } from '../../api/fn/tag-groups/tag-group-controller-create';
import { tagGroupControllerUpdate as updateTagGroupRequest } from '../../api/fn/tag-groups/tag-group-controller-update';
import { tagGroupControllerDelete as deleteTagGroupRequest } from '../../api/fn/tag-groups/tag-group-controller-delete';
import { tagGroupControllerReorder as reorderTagGroupsRequest } from '../../api/fn/tag-groups/tag-group-controller-reorder';
import { tagControllerList as listTags } from '../../api/fn/tags/tag-controller-list';
import { tagControllerCreate as createTagRequest } from '../../api/fn/tags/tag-controller-create';
import { tagControllerUpdate as updateTagRequest } from '../../api/fn/tags/tag-controller-update';
import { tagControllerDelete as deleteTagRequest } from '../../api/fn/tags/tag-controller-delete';
import { tagControllerReorder as reorderTagsRequest } from '../../api/fn/tags/tag-controller-reorder';
import { attributeSetControllerGetAll as listAttributeSets } from '../../api/fn/product-attribute-sets/attribute-set-controller-get-all';
import { attributeSetControllerCreate as createAttributeSetRequest } from '../../api/fn/product-attribute-sets/attribute-set-controller-create';
import { attributeSetControllerUpdate as updateAttributeSetRequest } from '../../api/fn/product-attribute-sets/attribute-set-controller-update';
import { attributeSetControllerDelete as deleteAttributeSetRequest } from '../../api/fn/product-attribute-sets/attribute-set-controller-delete';
import { attributeControllerGetAll as listAttributes } from '../../api/fn/product-attributes/attribute-controller-get-all';
import { attributeControllerCreate as createAttributeRequest } from '../../api/fn/product-attributes/attribute-controller-create';
import { attributeControllerUpdate as updateAttributeRequest } from '../../api/fn/product-attributes/attribute-controller-update';
import { attributeControllerDelete as deleteAttributeRequest } from '../../api/fn/product-attributes/attribute-controller-delete';

@Injectable({ providedIn: "root" })
export class AdminCatalogService {
  private readonly api = inject(Api);

  readonly products = signal<ProductDto[]>([]);
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly totalElements = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly categoryTree = signal<CategoryHierarchyDto[]>([]);
  readonly brands = signal<BrandDto[]>([]);
  readonly tagGroups = signal<TagGroupDto[]>([]);
  readonly tags = signal<TagDto[]>([]);
  readonly attributeSets = signal<AttributeSetDto[]>([]);
  readonly attributes = signal<AttributeDto[]>([]);
  readonly variantProductId = signal('');
  readonly variants = signal<ProductVariantDto[]>([]);
  readonly mediaProductId = signal('');
  readonly productMedia = signal<ProductMediaDto[]>([]);
  readonly productDocuments = signal<ProductDocumentDto[]>([]);
  readonly seoEntries = signal<SeoMetadataDto[]>([]);
  readonly categoryMediaCategoryId = signal('');
  readonly categoryMedia = signal<CategoryMediaDto[]>([]);
  readonly seoPage = signal(0);
  readonly seoTotalPages = signal(1);
  readonly seoTotalElements = signal(0);

  load(page = this.page()): void {
    this.page.set(Math.max(0, page));
    this.loading.set(true);
    this.api
      .invoke(listProducts, { page: this.page(), size: 20, sort: ["name,asc"] })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.products.set(res.content ?? []);
          this.totalPages.set(res.page?.totalPages ?? 1);
          this.totalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
        },
        error: () => this.products.set([])
      });
  }

  exportProducts(format: "csv" | "xlsx" | "json"): Observable<Blob> {
    const response$ =
      format === "xlsx"
        ? this.api.invoke(exportProductsXlsx, { format })
        : format === "json"
          ? this.api.invoke(exportProductsJson, { format })
          : this.api.invoke(exportProductsCsv, { format });
    return response$.pipe(map((blob) => blob as unknown as Blob));
  }

  loadSeoEntries(page = this.seoPage()): void {
    this.seoPage.set(Math.max(0, page));
    this.api.invoke(listSeoEntries, { page: this.seoPage(), size: 20 }).subscribe({
      next: (res) => {
        this.seoEntries.set(res.content ?? []);
        this.seoTotalPages.set(res.page?.totalPages ?? 1);
        this.seoTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.seoEntries.set([])
    });
  }

  createSeoEntry(body: SeoMetadataDtoRequest): Observable<SeoMetadataDto> {
    this.saving.set(true);
    return this.api.invoke(createSeoRequest, { body }).pipe(
      tap(() => this.loadSeoEntries(this.seoPage())),
      finalize(() => this.saving.set(false))
    );
  }

  updateSeoEntry(id: string, body: SeoMetadataDtoRequest): Observable<SeoMetadataDto> {
    this.saving.set(true);
    return this.api.invoke(updateSeoRequest, { id, body }).pipe(
      tap((updated) => this.seoEntries.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteSeoEntry(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteSeoRequest, { id }).pipe(
      tap(() => this.loadSeoEntries(this.seoPage())),
      finalize(() => this.saving.set(false))
    );
  }

  generateSeoSlug(name: string): Observable<string> {
    return this.api.invoke(generateSlug, { name });
  }

  syncProducts(): Observable<string> {
    this.saving.set(true);
    return this.api.invoke(syncProductsRequest, {}).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }

  importProducts(file: File): Observable<ImportResultDto> {
    this.saving.set(true);
    return this.api.invoke(importProductsRequest, { body: { file } }).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }

  exportImportTemplate(): Observable<Blob> {
    return this.api.invoke(importTemplate, {}).pipe(map((blob) => blob as unknown as Blob));
  }

  getProduct(id: string): Observable<ProductDto> {
    return this.api.invoke(getProductById, { id });
  }

  createProduct(body: ProductDtoRequest): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(createProductRequest, { body }).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }

  updateProduct(id: string, body: ProductDtoRequest): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(updateProductRequest, { id, body }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  deleteProduct(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteProductRequest, { id }).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }

  private applyUpdated(updated: ProductDto): void {
    this.products.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }

  publish(id: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(publishProduct, { id }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  unpublish(id: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(unpublishProduct, { id }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  archive(id: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(archiveProduct, { id }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  schedulePublish(id: string, scheduledAt: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(schedulePublishProduct, { id, body: { scheduledAt } }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  scheduleUnpublish(id: string, scheduledAt: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(scheduleUnpublishProduct, { id, body: { scheduledAt } }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  clearSchedule(id: string): Observable<ProductDto> {
    this.saving.set(true);
    return this.api.invoke(clearScheduleProduct, { id }).pipe(
      tap((updated) => this.applyUpdated(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  reorderCategoryRoots(orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderRootsRequest, { body: orderedIds }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  reorderCategoryChildren(parentId: string, orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderChildrenRequest, { parentId, body: orderedIds }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  loadCategoryMedia(categoryId: string): void {
    this.categoryMediaCategoryId.set(categoryId);
    this.categoryMedia.set([]);
    if (!categoryId) return;
    this.api.invoke(listCategoryMedia, { categoryId }).subscribe({
      next: (media) =>
        this.categoryMedia.set(
          [...(media ?? [])].sort((a, b) => {
            const primary = Number(b.isPrimary ?? false) - Number(a.isPrimary ?? false);
            return primary !== 0 ? primary : (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
          })
        ),
      error: () => this.categoryMedia.set([])
    });
  }

  addCategoryMedia(categoryId: string, mediaAssetId: string, options: { isPrimary?: boolean; caption?: string } = {}): Observable<CategoryMediaDto> {
    this.saving.set(true);
    return this.api.invoke(addCategoryMediaRequest, { categoryId, mediaAssetId, isPrimary: options.isPrimary, caption: options.caption || undefined }).pipe(
      tap((added) => {
        if (added.isPrimary) {
          this.categoryMedia.update((items) => items.map((item) => ({ ...item, isPrimary: item.id === added.id })));
        } else {
          this.categoryMedia.update((items) => [...items, added]);
        }
      }),
      finalize(() => this.saving.set(false))
    );
  }

  updateCategoryMedia(id: string, options: { isPrimary?: boolean; caption?: string; displayOrder?: number }): Observable<CategoryMediaDto> {
    this.saving.set(true);
    return this.api.invoke(updateCategoryMediaRequest, { id, ...options }).pipe(
      tap((updated) => {
        this.categoryMedia.update((items) =>
          items.map((item) => {
            if (item.id === updated.id) return updated;
            return updated.isPrimary ? { ...item, isPrimary: false } : item;
          })
        );
      }),
      finalize(() => this.saving.set(false))
    );
  }

  removeCategoryMedia(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(removeCategoryMediaRequest, { id }).pipe(
      tap(() => this.categoryMedia.update((items) => items.filter((item) => item.id !== id))),
      finalize(() => this.saving.set(false))
    );
  }

  reorderCategoryMedia(categoryId: string, orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderCategoryMediaRequest, { categoryId, body: orderedIds }).pipe(
      tap(() => {
        const byId = new Map(this.categoryMedia().map((item) => [item.id, item]));
        const ordered: CategoryMediaDto[] = [];
        orderedIds.forEach((id, index) => {
          const item = byId.get(id);
          if (item) ordered.push({ ...item, displayOrder: index });
        });
        const rest = this.categoryMedia().filter((item) => !orderedIds.includes(item.id));
        this.categoryMedia.set([...ordered, ...rest]);
      }),
      finalize(() => this.saving.set(false))
    );
  }

  loadCategoryTree(): void {
    this.api.invoke(getCategoryTree, {}).subscribe({
      next: (tree) => this.categoryTree.set(tree ?? []),
      error: () => this.categoryTree.set([])
    });
  }

  createCategory(body: CategoryHierarchyDtoRequest): Observable<CategoryHierarchyDto> {
    this.saving.set(true);
    const request$ = body.parentId
      ? this.api.invoke(createChildCategory, { parentId: body.parentId, body })
      : this.api.invoke(createRootCategory, { body });
    return request$.pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  updateCategory(id: string, body: CategoryHierarchyDtoRequest): Observable<CategoryHierarchyDto> {
    this.saving.set(true);
    return this.api.invoke(updateCategoryRequest, { id, body }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  deleteCategory(id: string, deleteChildren = false): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteCategoryRequest, { id, deleteChildren }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  moveCategoryToRoot(id: string): Observable<CategoryHierarchyDto> {
    this.saving.set(true);
    return this.api.invoke(moveToRootRequest, { id }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  moveCategoryToParent(id: string, newParentId: string): Observable<CategoryHierarchyDto> {
    this.saving.set(true);
    return this.api.invoke(moveToParentRequest, { id, newParentId }).pipe(
      tap(() => this.loadCategoryTree()),
      finalize(() => this.saving.set(false))
    );
  }

  loadBrands(): void {
    this.api.invoke(listBrands, {}).subscribe({
      next: (brands) => this.brands.set(brands ?? []),
      error: () => this.brands.set([])
    });
  }

  createBrand(body: BrandDtoRequest): Observable<BrandDto> {
    this.saving.set(true);
    return this.api.invoke(createBrandRequest, { body }).pipe(
      tap(() => this.loadBrands()),
      finalize(() => this.saving.set(false))
    );
  }

  updateBrand(id: string, body: BrandDtoRequest): Observable<BrandDto> {
    this.saving.set(true);
    return this.api.invoke(updateBrandRequest, { id, body }).pipe(
      tap((updated) => this.brands.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteBrand(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteBrandRequest, { id }).pipe(
      tap(() => this.loadBrands()),
      finalize(() => this.saving.set(false))
    );
  }

  loadTagGroups(): void {
    this.api.invoke(listTagGroups, {}).subscribe({
      next: (groups) => this.tagGroups.set(groups ?? []),
      error: () => this.tagGroups.set([])
    });
  }

  loadTags(): void {
    this.api.invoke(listTags, {}).subscribe({
      next: (tags) => this.tags.set(tags ?? []),
      error: () => this.tags.set([])
    });
  }

  createTagGroup(body: TagGroupDtoRequest): Observable<TagGroupDto> {
    this.saving.set(true);
    return this.api.invoke(createTagGroupRequest, { body }).pipe(
      tap(() => this.loadTagGroups()),
      finalize(() => this.saving.set(false))
    );
  }

  updateTagGroup(id: string, body: TagGroupDtoRequest): Observable<TagGroupDto> {
    this.saving.set(true);
    return this.api.invoke(updateTagGroupRequest, { id, body }).pipe(
      tap((updated) => this.tagGroups.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteTagGroup(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteTagGroupRequest, { id }).pipe(
      tap(() => {
        this.loadTagGroups();
        this.loadTags();
      }),
      finalize(() => this.saving.set(false))
    );
  }

  reorderTagGroups(orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderTagGroupsRequest, { body: orderedIds }).pipe(
      tap(() => {
        const byId = new Map(this.tagGroups().map((group) => [group.id, group]));
        this.tagGroups.set(orderedIds.map((id) => byId.get(id)).filter((group): group is TagGroupDto => Boolean(group)));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  createTag(body: TagDtoRequest): Observable<TagDto> {
    this.saving.set(true);
    return this.api.invoke(createTagRequest, { body }).pipe(
      tap(() => this.loadTags()),
      finalize(() => this.saving.set(false))
    );
  }

  updateTag(id: string, body: TagDtoRequest): Observable<TagDto> {
    this.saving.set(true);
    return this.api.invoke(updateTagRequest, { id, body }).pipe(
      tap((updated) => this.tags.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteTag(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteTagRequest, { id }).pipe(
      tap(() => this.loadTags()),
      finalize(() => this.saving.set(false))
    );
  }

  loadProductMedia(productId: string): void {
    this.mediaProductId.set(productId);
    this.productMedia.set([]);
    this.productDocuments.set([]);
    if (!productId) return;
    this.api.invoke(listProductMedia, { productId }).subscribe({
      next: (media) =>
        this.productMedia.set(
          [...(media ?? [])].sort((a, b) => {
            const primary = Number(b.isPrimary ?? false) - Number(a.isPrimary ?? false);
            return primary !== 0 ? primary : (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
          })
        ),
      error: () => this.productMedia.set([])
    });
    this.api.invoke(listProductDocuments, { productId }).subscribe({
      next: (documents) => this.productDocuments.set(documents ?? []),
      error: () => this.productDocuments.set([])
    });
  }

  uploadMedia(file: File, type: MediaAssetDto["fileType"], altText?: string): Observable<MediaAssetDto> {
    this.saving.set(true);
    return this.api.invoke(uploadMediaFile, { type, altText: altText || undefined, body: { file } }).pipe(
      finalize(() => this.saving.set(false))
    );
  }

  addMediaToProduct(productId: string, mediaAssetId: string, options: { isPrimary?: boolean; caption?: string } = {}): Observable<ProductMediaDto> {
    this.saving.set(true);
    return this.api
      .invoke(addMediaToProductRequest, { productId, body: { mediaAssetId, isPrimary: options.isPrimary, caption: options.caption || undefined } })
      .pipe(
        tap((added) => {
          if (added.isPrimary) {
            this.productMedia.update((items) => items.map((item) => ({ ...item, isPrimary: item.id === added.id })));
          } else {
            this.productMedia.update((items) => [...items, added]);
          }
        }),
        finalize(() => this.saving.set(false))
      );
  }

  updateProductMedia(id: string, options: { isPrimary?: boolean; caption?: string; displayOrder?: number }): Observable<ProductMediaDto> {
    this.saving.set(true);
    return this.api.invoke(updateProductMediaRequest, { id, body: { ...options } }).pipe(
      tap((updated) => {
        this.productMedia.update((items) =>
          items.map((item) => {
            if (item.id === updated.id) return updated;
            return updated.isPrimary ? { ...item, isPrimary: false } : item;
          })
        );
      }),
      finalize(() => this.saving.set(false))
    );
  }

  removeProductMedia(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(removeProductMediaRequest, { id }).pipe(
      tap(() => this.productMedia.update((items) => items.filter((item) => item.id !== id))),
      finalize(() => this.saving.set(false))
    );
  }

  reorderProductMedia(productId: string, orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderProductMediaRequest, { productId, body: orderedIds }).pipe(
      tap(() => {
        const byId = new Map(this.productMedia().map((item) => [item.id, item]));
        const ordered: ProductMediaDto[] = [];
        orderedIds.forEach((id, index) => {
          const item = byId.get(id);
          if (item) ordered.push({ ...item, displayOrder: index });
        });
        const rest = this.productMedia().filter((item) => !orderedIds.includes(item.id));
        this.productMedia.set([...ordered, ...rest]);
      }),
      finalize(() => this.saving.set(false))
    );
  }

  addProductDocument(
    productId: string,
    document: { type: ProductDocumentDto["type"]; code?: string; title: string; mediaId: string }
  ): Observable<ProductDocumentDto> {
    this.saving.set(true);
    return this.api.invoke(addProductDocumentRequest, { productId, body: { ...document, code: document.code || undefined } }).pipe(
      tap((added) => this.productDocuments.update((items) => [...items, added])),
      finalize(() => this.saving.set(false))
    );
  }

  deleteProductDocument(documentId: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteProductDocumentRequest, { documentId }).pipe(
      tap(() => this.productDocuments.update((items) => items.filter((item) => item.id !== documentId))),
      finalize(() => this.saving.set(false))
    );
  }

  addVariantDocument(
    variantId: string,
    document: { type: ProductDocumentDto["type"]; code?: string; title: string; mediaId: string }
  ): Observable<ProductDocumentDto> {
    this.saving.set(true);
    return this.api.invoke(addVariantDocumentRequest, { variantId, body: { ...document, code: document.code || undefined } }).pipe(
      tap(() => {
        if (this.variantProductId()) this.loadVariants(this.variantProductId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  deleteVariantDocument(documentId: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteProductDocumentRequest, { documentId }).pipe(
      tap(() => {
        if (this.variantProductId()) this.loadVariants(this.variantProductId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  listPriceTiers(productId: string): Observable<ProductPriceTierDto[]> {
    return this.api.invoke(listPriceTiersRequest, { productId });
  }

  /** Replaces all the volume price tiers of a product. */
  replacePriceTiers(productId: string, tiers: Tier[]): Observable<ProductPriceTierDto[]> {
    this.saving.set(true);
    return this.api.invoke(replacePriceTiersRequest, { productId, body: { tiers } }).pipe(finalize(() => this.saving.set(false)));
  }

  loadVariants(productId: string): void {
    this.variantProductId.set(productId);
    this.variants.set([]);
    if (!productId) return;
    this.api.invoke(listVariantsByProduct, { productId }).subscribe({
      next: (variants) => this.variants.set(variants ?? []),
      error: () => this.variants.set([])
    });
  }

  createVariant(productId: string, body: ProductVariantDtoRequest): Observable<ProductVariantDto> {
    this.saving.set(true);
    return this.api.invoke(createVariantRequest, { productId, body }).pipe(
      tap(() => this.loadVariants(productId)),
      finalize(() => this.saving.set(false))
    );
  }

  updateVariant(id: string, body: ProductVariantDtoRequest): Observable<ProductVariantDto> {
    this.saving.set(true);
    return this.api.invoke(updateVariantRequest, { id, body }).pipe(
      tap((updated) => this.variants.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteVariant(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteVariantRequest, { id }).pipe(
      tap(() => this.variants.update((items) => items.filter((item) => item.id !== id))),
      finalize(() => this.saving.set(false))
    );
  }

  reorderVariants(productId: string, orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderVariantsRequest, { productId, body: orderedIds }).pipe(
      tap(() => {
        const byId = new Map(this.variants().map((variant) => [variant.id, variant]));
        this.variants.set(orderedIds.map((id) => byId.get(id)).filter((variant): variant is ProductVariantDto => Boolean(variant)));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  loadAttributeSets(): void {
    this.api.invoke(listAttributeSets, {}).subscribe({
      next: (sets) => this.attributeSets.set(sets ?? []),
      error: () => this.attributeSets.set([])
    });
  }

  loadAttributes(): void {
    this.api.invoke(listAttributes, {}).subscribe({
      next: (attributes) => this.attributes.set(attributes ?? []),
      error: () => this.attributes.set([])
    });
  }

  // The backend resolves set membership from attribute IDs but validates each
  // nested AttributeDto (@NotBlank name, @NotNull type), and the generated
  // AttributeDtoRequest type has no id field — so the runtime payload sends the
  // full loaded attribute objects (verified live: id-only payloads get 422).
  private setAttributesPayload(attributeIds: string[]): AttributeDtoRequest[] {
    return attributeIds.map((id) => {
      const attribute = this.attributes().find((item) => item.id === id);
      return (attribute ? { ...attribute } : { id }) as unknown as AttributeDtoRequest;
    });
  }

  createAttributeSet(name: string, description: string | null, attributeIds: string[]): Observable<AttributeSetDto> {
    this.saving.set(true);
    const body: AttributeSetDtoRequest = {
      name,
      description,
      attributes: this.setAttributesPayload(attributeIds)
    };
    return this.api.invoke(createAttributeSetRequest, { body }).pipe(
      tap(() => this.loadAttributeSets()),
      finalize(() => this.saving.set(false))
    );
  }

  updateAttributeSet(id: string, name: string, description: string | null, attributeIds: string[]): Observable<AttributeSetDto> {
    this.saving.set(true);
    const body = {
      id,
      name,
      description,
      attributes: this.setAttributesPayload(attributeIds)
    } as unknown as AttributeSetDtoRequest;
    return this.api.invoke(updateAttributeSetRequest, { id, body }).pipe(
      tap((updated) => this.attributeSets.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteAttributeSet(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteAttributeSetRequest, { id }).pipe(
      tap(() => this.loadAttributeSets()),
      finalize(() => this.saving.set(false))
    );
  }

  createAttribute(body: AttributeDtoRequest): Observable<AttributeDto> {
    this.saving.set(true);
    return this.api.invoke(createAttributeRequest, { body }).pipe(
      tap(() => {
        this.loadAttributes();
        this.loadAttributeSets();
      }),
      finalize(() => this.saving.set(false))
    );
  }

  updateAttribute(id: string, body: AttributeDtoRequest): Observable<AttributeDto> {
    this.saving.set(true);
    return this.api.invoke(updateAttributeRequest, { id, body }).pipe(
      tap((updated) => {
        this.attributes.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.loadAttributeSets();
      }),
      finalize(() => this.saving.set(false))
    );
  }

  deleteAttribute(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteAttributeRequest, { id }).pipe(
      tap(() => {
        this.loadAttributes();
        this.loadAttributeSets();
      }),
      finalize(() => this.saving.set(false))
    );
  }

  reorderTags(groupId: string, orderedIds: string[]): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(reorderTagsRequest, { groupId, body: orderedIds }).pipe(
      tap(() => {
        const inGroup = new Map(this.tags().filter((tag) => tag.groupId === groupId).map((tag) => [tag.id, tag]));
        const outside = this.tags().filter((tag) => tag.groupId !== groupId);
        const ordered = orderedIds.map((id) => inGroup.get(id)).filter((tag): tag is TagDto => Boolean(tag));
        this.tags.set([...outside, ...ordered]);
      }),
      finalize(() => this.saving.set(false))
    );
  }
}

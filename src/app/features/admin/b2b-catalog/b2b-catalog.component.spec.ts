import { ConfirmService } from '../../../core/services/confirm.service';
import '@angular/compiler';
import { Injector, WritableSignal, runInInjectionContext, signal } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CategoryHierarchyDto, CategoryMediaDto } from '../../../api/models';
import { AdminCatalogService } from '../../../core/services/admin-catalog.service';
import { AuthService } from '../../../core/services/auth.service';
import { LocaleService } from '../../../core/services/locale.service';
import { MediaApiService } from '../../../core/services/media-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { B2bCatalogComponent } from './b2b-catalog.component';

function node(id: string, parentId: string | null, children: CategoryHierarchyDto[] = []): CategoryHierarchyDto {
  return { id, name: id, parentId, children, createdAt: '2026-01-01T00:00:00Z' } as CategoryHierarchyDto;
}

function setup(tree: CategoryHierarchyDto[]) {
  vi.stubGlobal('confirm', vi.fn(() => true));
  const categoryTree = signal(tree);
  const catalogStub: Record<string, unknown> = {
    categoryTree,
    brands: signal([]),
    tagGroups: signal([]),
    tags: signal([]),
    attributeSets: signal([]),
    attributes: signal([]),
    seoEntries: signal([]),
    seoPage: signal(0),
    seoTotalPages: signal(1),
    seoTotalElements: signal(0),
    variants: signal([]),
    productMedia: signal([]),
    productDocuments: signal([]),
    products: signal([]),
    page: signal(0),
    totalPages: signal(1),
    totalElements: signal(0),
    loading: signal(false),
    saving: signal(false),
    load: vi.fn(),
    loadCategoryTree: vi.fn(),
    loadBrands: vi.fn(),
    loadTagGroups: vi.fn(),
    loadTags: vi.fn(),
    loadAttributeSets: vi.fn(),
    loadAttributes: vi.fn(),
    loadSeoEntries: vi.fn(),
    reorderCategoryRoots: vi.fn(() => of(undefined)),
    reorderCategoryChildren: vi.fn(() => of(undefined)),
    loadVariants: vi.fn(),
    loadProductMedia: vi.fn(),
    variantProductId: signal(''),
    mediaProductId: signal(''),
    categoryMediaCategoryId: signal(''),
    categoryMedia: signal<CategoryMediaDto[]>([]),
    loadCategoryMedia: vi.fn(),
    updateCategoryMedia: vi.fn(() => of({})),
    removeCategoryMedia: vi.fn(() => of(undefined)),
    reorderCategoryMedia: vi.fn(() => of(undefined)),
    uploadMedia: vi.fn(() => of({ id: 'asset-1' })),
    addCategoryMedia: vi.fn(() => of({})),
    createCategory: vi.fn(() => of({})),
    updateCategory: vi.fn(() => of({})),
    createProduct: vi.fn(() => of({})),
    updateProduct: vi.fn(() => of({}))
  };
  const injector = Injector.create({
    providers: [
      { provide: AdminCatalogService, useValue: catalogStub },
      { provide: LocaleService, useValue: { locales: signal([{ code: 'en', name: 'English' }]), load: vi.fn() } },
      { provide: MediaApiService, useValue: { listByType: vi.fn(() => of([])), getMetadata: vi.fn(), download: vi.fn() } },
      { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() } },
      { provide: ConfirmService, useValue: { confirm: vi.fn(async () => true) } },
      { provide: AuthService, useValue: { hasAnyRole: () => false, isAuthenticated: () => true } }
    ]
  });
  const component = runInInjectionContext(injector, () => new B2bCatalogComponent());
  return { component, catalogStub, categoryTree };
}

describe('B2bCatalogComponent category tree', () => {
  it('flattens the tree with depths in display order', () => {
    const { component } = setup([
      node('a', null, [node('a1', 'a', [node('a1x', 'a1')]), node('a2', 'a')]),
      node('b', null)
    ]);

    expect(component.flatCategories().map((c) => `${c.id}@${c.depth}`)).toEqual(['a@0', 'a1@1', 'a1x@2', 'a2@1', 'b@0']);
  });

  it('reorders root categories through the roots endpoint with swapped ids', () => {
    const { component, catalogStub } = setup([node('a', null), node('b', null), node('c', null)]);

    component.moveCategorySibling({ ...node('b', null), depth: 0 }, -1);

    expect(catalogStub.reorderCategoryRoots).toHaveBeenCalledWith(['b', 'a', 'c']);
    expect(catalogStub.reorderCategoryChildren).not.toHaveBeenCalled();
  });

  it('reorders child categories through the children endpoint of their parent', () => {
    const { component, catalogStub } = setup([
      node('a', null, [node('a1', 'a'), node('a2', 'a'), node('a3', 'a')])
    ]);

    component.moveCategorySibling({ ...node('a3', 'a'), depth: 1 }, -1);

    expect(catalogStub.reorderCategoryChildren).toHaveBeenCalledWith('a', ['a1', 'a3', 'a2']);
    expect(catalogStub.reorderCategoryRoots).not.toHaveBeenCalled();
  });

  it('does nothing at the list boundaries', () => {
    const { component, catalogStub } = setup([node('a', null), node('b', null)]);

    component.moveCategorySibling({ ...node('a', null), depth: 0 }, -1);
    component.moveCategorySibling({ ...node('b', null), depth: 0 }, 1);

    expect(catalogStub.reorderCategoryRoots).not.toHaveBeenCalled();
    expect(catalogStub.reorderCategoryChildren).not.toHaveBeenCalled();
  });
});

describe('B2bCatalogComponent category media', () => {
  const media = (id: string, displayOrder: number) =>
    ({ id, categoryId: 'a', displayOrder, caption: '' }) as CategoryMediaDto;

  it('loads media for the selected category and reorders by display order', () => {
    const { component, catalogStub } = setup([node('a', null)]);
    (catalogStub.categoryMedia as WritableSignal<CategoryMediaDto[]>).set([
      media('cm-1', 0),
      media('cm-2', 1),
      media('cm-3', 2)
    ]);

    const category = node('a', null);
    component.openCategoryMedia(category);
    expect(catalogStub.loadCategoryMedia).toHaveBeenCalledWith('a');

    component.moveCategoryMedia('cm-2', -1);
    expect(catalogStub.reorderCategoryMedia).toHaveBeenCalledWith('a', ['cm-2', 'cm-1', 'cm-3']);
  });

  it('removes a media link and reports success', async () => {
    const { component, catalogStub } = setup([node('a', null)]);

    await component.removeCategoryMedia(media('cm-2', 1));

    expect(catalogStub.removeCategoryMedia).toHaveBeenCalledWith('cm-2');
  });

  it('sets a media as primary through the update endpoint', () => {
    const { component, catalogStub } = setup([node('a', null)]);

    component.setPrimaryCategoryMedia(media('cm-2', 1));

    expect(catalogStub.updateCategoryMedia).toHaveBeenCalledWith('cm-2', { isPrimary: true });
  });
});

describe('B2bCatalogComponent sections', () => {
  it('defaults to the products section and switches tabs', () => {
    const { component } = setup([node('a', null)]);

    expect(component.activeSection()).toBe('products');
    component.selectSection('categories');
    expect(component.activeSection()).toBe('categories');
    component.selectSection('seo');
    expect(component.activeSection()).toBe('seo');
  });
});

describe('B2bCatalogComponent translations', () => {
  it('loads category translation rows and submits them', () => {
    const { component, catalogStub } = setup([node('a', null)]);
    const category = {
      ...node('a', null),
      translations: [{ id: 'tr-1', locale: 'en', name: 'Clasps', description: 'English desc' }]
    } as CategoryHierarchyDto;

    component.editCategory(category);

    const enRow = component.catTranslations().find((row) => row.locale === 'en');
    expect(enRow).toEqual({ locale: 'en', name: 'Clasps', description: 'English desc' });

    component.updateCatTranslation('en', 'description', 'Updated desc');
    component.submitCategory();

    expect(catalogStub.updateCategory).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({
        translations: [{ locale: 'en', name: 'Clasps', description: 'Updated desc' }]
      })
    );
  });
});

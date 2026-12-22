import '@angular/compiler';
import { DestroyRef, Injector, runInInjectionContext, signal, ɵChangeDetectionScheduler as ChangeDetectionScheduler, ɵEffectScheduler as EffectScheduler } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { TagDto } from '../../../api/models';
import { LocaleService } from '../../../core/services/locale.service';
import { CartService } from '../../../core/services/cart.service';
import { CatalogService } from '../../../core/services/catalog.service';
import { ToastService } from '../../../core/services/toast.service';
import { UniverseService } from '../../../core/services/universe.service';
import { AuthService } from '../../../core/services/auth.service';
import { TranslationService } from '../../../core/i18n/translation.service';
import { CatalogComponent } from './catalog.component';

type TreeNode = { id: string; name: string; parentId: string | null; children: TreeNode[]; createdAt: string };

function node(id: string, parentId: string | null = null, children: TreeNode[] = []): TreeNode {
  return { id, name: id, parentId, children, createdAt: '2026-01-01T00:00:00Z' };
}

function setup(options: { tree?: TreeNode[]; flat?: Array<{ id: string; name: string }>; universe?: string; tags?: TagDto[]; currency?: string } = {}) {
  const filters = signal({
    query: '',
    categoryIds: [] as string[],
    brandId: '',
    tag: '',
    minPrice: null,
    maxPrice: null,
    featured: false,
    sort: 'featured,desc',
    page: 0,
    size: 12,
    universe: options.universe ?? 'jewelry'
  });
  const catalogStub: Record<string, unknown> = {
    categoryTree: signal(options.tree ?? []),
    categories: signal(options.flat ?? []),
    brands: signal([]),
    tags: signal([]),
    facets: signal(null),
    products: signal([]),
    filters,
    loadTaxonomy: vi.fn(),
    loadFacets: vi.fn(),
    search: vi.fn(),
    patchFilters: vi.fn((patch: Record<string, unknown>) => filters.update((current) => ({ ...current, ...patch })))
  };
  const tags = signal<TagDto[]>(options.tags ?? []);
  catalogStub.tags = tags;
  const universe = signal(options.universe ?? 'jewelry');
  const queryParams = new BehaviorSubject(convertToParamMap({}));
  const router = { url: '/catalog', navigate: vi.fn() };
  const injector = Injector.create({
    providers: [
      { provide: EffectScheduler, useValue: { add: () => undefined, schedule: () => undefined, remove: () => undefined, flush: () => undefined } },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: CatalogService, useValue: catalogStub },
      { provide: TranslationService, useValue: { translate: (key: string) => key } },
      { provide: LocaleService, useValue: { currency: signal(options.currency ?? 'EUR') } },
      { provide: CartService, useValue: { add: vi.fn(() => of({})) } },
      { provide: UniverseService, useValue: { universe, setUniverse: vi.fn((value: string) => universe.set(value)) } },
      { provide: AuthService, useValue: { isAuthenticated: signal(false) } },
      { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() } },
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { queryParamMap: queryParams } },
      { provide: Title, useValue: { setTitle: vi.fn() } },
      { provide: Meta, useValue: { updateTag: vi.fn() } },
      { provide: DestroyRef, useValue: { onDestroy: () => () => undefined } }
    ]
  });
  const component = runInInjectionContext(injector, () => new CatalogComponent());
  return { component, catalogStub, filters, universe, tags, router, queryParams };
}

describe('CatalogComponent.visibleCategories', () => {
  it('flattens the category tree with depths and applies the jewelry universe filter', () => {
    const { component } = setup({
      tree: [
        node('c-fermoirs', null, [node('c-bijoux', 'c-fermoirs')]),
        node('c-chaines'),
        node('c-outillage')
      ],
      universe: 'jewelry'
    });

    expect(component.visibleCategories().map((c) => `${c.id}@${c.depth}`)).toEqual(['c-fermoirs@0', 'c-bijoux@1', 'c-chaines@0']);
  });

  it('shows only beauty categories in the beauty universe', () => {
    const { component } = setup({
      tree: [node('c-fermoirs'), node('c-outillage'), node('c-consommables'), node('c-kits')],
      universe: 'beauty'
    });

    expect(component.visibleCategories().map((c) => c.id)).toEqual(['c-outillage', 'c-consommables', 'c-kits']);
  });

  it('falls back to every tree category when ids are not demo universe ids (real backend UUIDs)', () => {
    const { component } = setup({
      tree: [node('11111111-1111-4111-8111-111111111111'), node('22222222-2222-4222-8222-222222222222', null, [node('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222')])],
      universe: 'jewelry'
    });

    expect(component.visibleCategories().map((c) => c.id)).toHaveLength(3);
  });

  it('falls back to the flat category list when the tree is empty', () => {
    const { component } = setup({
      tree: [],
      flat: [
        { id: 'c-fermoirs', name: 'Fermoirs' },
        { id: 'c-outillage', name: 'Outillage' }
      ],
      universe: 'jewelry'
    });

    expect(component.visibleCategories()).toEqual([{ id: 'c-fermoirs', name: 'Fermoirs', depth: 0 }]);
  });
});

describe('CatalogComponent filters', () => {
  it('groups tags by their backend tag group', () => {
    const { component } = setup({
      tags: [
        { id: 't1', groupId: 'g1', groupName: 'Finitions', name: 'Poli', createdAt: '' },
        { id: 't2', groupId: 'g1', groupName: 'Finitions', name: 'Mat', createdAt: '' },
        { id: 't3', groupId: 'g2', groupName: 'Usage', name: 'Atelier', createdAt: '' }
      ]
    });

    expect(component.tagGroups().map((group) => `${group.name}:${group.tags.map((tag) => tag.name).join(',')}`)).toEqual([
      'Finitions:Poli,Mat',
      'Usage:Atelier'
    ]);
  });

  it('writes filter changes to shareable query params', () => {
    const { component, router } = setup();

    component.setTag('REACH');

    expect(router.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ tag: 'REACH', universe: 'jewelry' }),
        queryParamsHandling: 'merge',
        replaceUrl: true
      })
    );
  });

  it('restores filters from query params without re-running the unchanged search', () => {
    const { catalogStub, filters, queryParams, universe } = setup();
    expect(catalogStub.search).toHaveBeenCalledTimes(1);

    queryParams.next(
      convertToParamMap({
        q: 'argent',
        category: 'c1,c2',
        brand: 'b1',
        tag: 'REACH',
        minPrice: '10',
        featured: '1',
        sort: 'price,asc',
        universe: 'beauty'
      })
    );

    expect(filters()).toMatchObject({
      query: 'argent',
      categoryIds: ['c1', 'c2'],
      brandId: 'b1',
      tag: 'REACH',
      minPrice: 10,
      featured: true,
      sort: 'price,asc',
      universe: 'beauty'
    });
    expect(universe()).toBe('beauty');
    expect(catalogStub.search).toHaveBeenCalledTimes(2);
    expect(catalogStub.loadFacets).toHaveBeenCalledTimes(2);
  });
});

describe('CatalogComponent price labels', () => {
  it('formats the active price filter with the user currency, never a hardcoded euro sign', () => {
    const { component, filters } = setup({ currency: 'USD' });
    filters.update((f) => ({ ...f, minPrice: 10 as never, maxPrice: 20 as never }));
    const label = component.priceLabel();
    expect(label).toContain('$');
    expect(label).not.toContain('€');
    filters.update((f) => ({ ...f, minPrice: 10 as never, maxPrice: null as never }));
    expect(component.priceLabel().startsWith('≥')).toBe(true);
    filters.update((f) => ({ ...f, minPrice: null as never, maxPrice: 20 as never }));
    expect(component.priceLabel().startsWith('≤')).toBe(true);
  });

  it('formats the facet price range', () => {
    const { component } = setup({ currency: 'EUR' });
    const label = component.facetPriceLabel({ min: 5, max: 120 });
    expect(label).toContain('5');
    expect(label).toContain('120');
    expect(label).toContain('€');
  });
});

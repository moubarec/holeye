import '@angular/compiler';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { BrandDto, ProductDto } from '../../api/models';
import { productSearchControllerSearch as searchFn } from '../../api/fn/product-search/product-search-controller-search';
import { CatalogService } from './catalog.service';
import { UniverseService } from './universe.service';

function setup() {
  const calls: Array<{ path: string; params: any }> = [];
  const api = {
    invoke: vi.fn((fn: any, params: any) => {
      calls.push({ path: fn.PATH, params });
      if (fn.PATH === '/api/v1/brands/{slug}') {
        return of({ id: 'brand-1', name: 'Brand', active: true } as BrandDto);
      }
      return of({ content: [], page: { totalElements: 0, totalPages: 0 } });
    })
  };
  const injector = Injector.create({
    providers: [
      { provide: Api, useValue: api },
      {
        provide: UniverseService,
        useValue: { universe: signal('jewelry'), matchesUniverse: () => true }
      }
    ]
  });
  const service = runInInjectionContext(injector, () => new CatalogService());
  return { service, calls };
}

describe('CatalogService storefront search', () => {
  it('requests published-only results from the canonical search endpoint', () => {
    const { service, calls } = setup();

    service.search();

    expect(calls[0].path).toBe(searchFn.PATH);
    expect(calls[0].params).toMatchObject({ published: true, status: 'PUBLISHED' });
  });

  it('uses the same published filter for brand and related products', () => {
    const { service, calls } = setup();

    service.loadRelated({ id: 'product-1', categoryIds: ['category-1'] } as ProductDto);

    expect(calls).toHaveLength(1);
    expect(calls[0].params).toMatchObject({
      categoryId: ['category-1'],
      published: true,
      status: 'PUBLISHED'
    });
  });
});

import '@angular/compiler';
import { Injector, runInInjectionContext, signal, ɵChangeDetectionScheduler as ChangeDetectionScheduler, ɵEffectScheduler as EffectScheduler } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { BrandDto, ProductDto, MediaAssetDto, ProductMediaDto } from '../../api/models';
import { productSearchControllerSearch as searchFn } from '../../api/fn/product-search/product-search-controller-search';
import { CatalogService } from './catalog.service';
import { UniverseService } from './universe.service';
import { LocaleService } from './locale.service';
import { TranslationService } from '../i18n/translation.service';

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
      { provide: EffectScheduler, useValue: { add: () => undefined, schedule: () => undefined, remove: () => undefined, flush: () => undefined } },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: Api, useValue: api },
      {
        provide: LocaleService,
        useValue: {
          language: signal('en'),
          currency: signal('EUR')
        }
      },
      {
        provide: TranslationService,
        useValue: { translate: (key: string) => key }
      },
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
    expect(calls[0].params).toMatchObject({ published: true, status: 'PUBLISHED', locale: 'en' });
  });

  it('uses the same published filter for brand and related products', () => {
    const { service, calls } = setup();

    service.loadRelated({ id: 'product-1', categoryIds: ['category-1'] } as ProductDto);

    expect(calls).toHaveLength(1);
    expect(calls[0].params).toMatchObject({
      categoryId: ['category-1'],
      published: true,
      status: 'PUBLISHED',
      locale: 'en'
    });
  });
});

describe('CatalogService.primaryMediaUrl', () => {
  const mediaAsset = (url: string | null, fileType: MediaAssetDto['fileType'] = 'IMAGE', isPrimary: boolean = false): MediaAssetDto => ({
    id: 'media-1',
    fileName: 'image.webp',
    fileType,
    mimeType: 'image/webp',
    fileSize: 1000,
    storagePath: 'https://cdn.example.com/image.webp',
    width: 800,
    height: 600,
    duration: null,
    altText: 'Product image',
    createdBy: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    url
  });

  const productMedia = (mediaAsset: MediaAssetDto, isPrimary: boolean): ProductMediaDto => ({
    id: 'pm-1',
    productId: 'product-1',
    variantId: null,
    mediaAsset,
    displayOrder: 0,
    isPrimary,
    caption: null,
    createdAt: '2026-01-01T00:00:00Z'
  });

  it('returns the primary image url when set', () => {
    const { service } = setup();
    const product = {
      id: 'product-1',
      name: 'Test',
      productMedia: [
        productMedia(mediaAsset(null, 'IMAGE', false), false),
        productMedia(mediaAsset('https://cdn.example.com/primary.webp', 'IMAGE', true), true)
      ]
    } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBe('https://cdn.example.com/primary.webp');
  });

  it('falls back to the first image when no primary is set', () => {
    const { service } = setup();
    const product = {
      id: 'product-1',
      name: 'Test',
      productMedia: [
        productMedia(mediaAsset(null, 'IMAGE', false), false),
        productMedia(mediaAsset('https://cdn.example.com/first.webp', 'IMAGE', false), false)
      ]
    } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBe('https://cdn.example.com/first.webp');
  });

  it('returns null when productMedia is empty', () => {
    const { service } = setup();
    const product = { id: 'product-1', name: 'Test', productMedia: [] } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBeNull();
  });

  it('returns null when productMedia is undefined', () => {
    const { service } = setup();
    const product = { id: 'product-1', name: 'Test' } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBeNull();
  });

  it('skips non-image media', () => {
    const { service } = setup();
    const product = {
      id: 'product-1',
      name: 'Test',
      productMedia: [
        productMedia(mediaAsset('https://cdn.example.com/doc.pdf', 'DOCUMENT', true), true),
        productMedia(mediaAsset('https://cdn.example.com/image.webp', 'IMAGE', false), false)
      ]
    } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBe('https://cdn.example.com/image.webp');
  });

  it('returns null when media has no url', () => {
    const { service } = setup();
    const product = {
      id: 'product-1',
      name: 'Test',
      productMedia: [productMedia(mediaAsset(null, 'IMAGE', true), true)]
    } as unknown as ProductDto;

    expect(service.primaryMediaUrl(product)).toBeNull();
  });
});

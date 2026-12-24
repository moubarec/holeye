import { tr } from '../../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CatalogService } from '../../../core/services/catalog.service';
import { minorToMajor } from '../../../core/utils/format';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { PriceDisplayComponent } from '../../../shared/components/price-display.component';
import { ProductVisualComponent } from '../../../shared/components/product-visual.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

@Component({
  selector: "app-brand-detail",
  standalone: true,
  imports: [RouterLink, IconComponent, PriceDisplayComponent, ProductVisualComponent, EmptyStateComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-5">
      <nav class="mb-4 flex items-center gap-1.5 text-xs text-ink-500">
        <a routerLink="/" class="hover:text-ink-900">{{ 'nav.home' | translate }}</a>
        <app-icon name="chevron-right" [size]="11" />
        <a routerLink="/catalog" class="hover:text-ink-900">{{ 'nav.catalog' | translate }}</a>
        @if (catalog.brand(); as brand) {
          <app-icon name="chevron-right" [size]="11" />
          <span class="truncate text-ink-800">{{ brand.name }}</span>
        }
      </nav>

      @if (catalog.brandLoading()) {
        <div class="space-y-3">
          <div class="skeleton h-24 w-full rounded-2xl"></div>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            @for (placeholder of [1, 2, 3, 4]; track placeholder) {
              <div class="skeleton aspect-[4/3] w-full rounded-2xl"></div>
            }
          </div>
        </div>
      } @else if (!catalog.brand()) {
        <app-empty-state
          icon="tag"
          [title]="'empty.brand_not_found' | translate"
          [message]="'empty.brand_not_found_msg' | translate"
          [actionLabel]="'empty.view_catalog' | translate"
          (action)="goCatalog()"
        />
      } @else {
        @if (catalog.brand(); as brand) {
          <div class="card flex flex-wrap items-start gap-4 p-5">
            @if (brand.logoUrl) {
              <img [src]="brand.logoUrl" [alt]="brand.name" class="h-14 w-auto max-w-40 object-contain" />
            }
            <div class="min-w-0 flex-1">
              <p class="eyebrow">{{ 'brand.label' | translate }}</p>
              <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ brand.name }}</h1>
              @if (brand.description) {
                <p class="mt-1 max-w-2xl text-sm leading-relaxed text-ink-600">{{ brand.description }}</p>
              }
              <p class="mt-2 text-xs text-ink-500">
                {{ catalog.brandProducts().length }} {{ 'brand.products_published' | translate }}
                @if (brand.website) {
                  · <a [href]="brand.website" target="_blank" rel="noopener" class="font-semibold text-ink-800 underline decoration-ink-300 underline-offset-2 hover:text-ink-950">{{ 'brand.website_link' | translate }}</a>
                }
              </p>
            </div>
          </div>

          <h2 class="mt-6 font-display text-lg font-black tracking-tight text-ink-900">{{ 'brand.products_heading' | translate }}</h2>
          @if (catalog.brandProducts().length > 0) {
            <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              @for (product of catalog.brandProducts(); track product.id) {
                <a [routerLink]="['/product', product.id]" class="card group block overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-lift">
                  @if (catalog.primaryMediaUrl(product); as imageUrl) {
                    <img [src]="imageUrl" [alt]="product.name" class="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                  } @else {
                    <app-product-visual [product]="product" ratio="4 / 3" />
                  }
                  <div class="p-3">
                    <p class="mt-0.5 line-clamp-2 min-h-[2.2rem] text-sm font-bold leading-snug text-ink-900">{{ product.name }}</p>
                    <p class="mt-0.5 font-mono text-[10px] text-ink-400">{{ product.sku }}</p>
                    <app-price-display
                      class="mt-2 block"
                      [amount]="minorToMajor(product.priceMinor, product.currency) ?? 0"
                      [amountTtc]="minorToMajor(product.priceIncludingTaxMinor, product.currency) ?? null"
                      [currency]="product.currency || 'EUR'"
                      size="sm"
                    />
                  </div>
                </a>
              }
            </div>
          } @else {
            <div class="card mt-3 p-6 text-center text-sm text-ink-500">{{ 'brand.no_products' | translate }}</div>
          }
        }
      }
    </div>
  `
})
export class BrandDetailComponent {
  readonly catalog = inject(CatalogService);
  readonly translation = inject(TranslationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly minorToMajor = minorToMajor;

  private readonly pageTitle = inject(Title);

  constructor() {
    effect(() => {
      const brand = this.catalog.brand();
      if (brand) this.pageTitle.setTitle(`${brand.name} ${tr("— Holyeye Pro")}`);
    });
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (slug) this.catalog.loadBrand(slug);
    });
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }

  t(key: string, params?: Record<string, string>): string {
    return this.translation.translate(key, params);
  }
}

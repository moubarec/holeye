import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CatalogService } from '../../../core/services/catalog.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

@Component({
  selector: "app-seo-redirect",
  standalone: true,
  imports: [TranslatePipe, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-5">
      @if (notFound()) {
        <app-empty-state
          icon="search"
          [title]="t('Lien introuvable')"
          [message]="t('Ce lien raccourci ne correspond à aucun produit ni aucune catégorie. Parcourez le catalogue pour retrouver votre référence.')"
          [actionLabel]="t('Voir le catalogue')"
          (action)="goCatalog()"
        />
      } @else {
        <div class="flex items-center gap-2 text-sm text-ink-500">
          <span class="h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-ink-700"></span>{{ 'Résolution du lien…' | translate }}</div>
      }
    </div>
  `
})
export class SeoRedirectComponent {
  readonly t = tr;
  private readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly notFound = signal(false);

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (!slug) {
        this.notFound.set(true);
        return;
      }
      this.catalog.resolveSlug(slug).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (seo) => {
          if (seo.entityType === 'PRODUCT') {
            void this.router.navigate(['/product', seo.entityId], { replaceUrl: true });
          } else if (seo.entityType === 'CATEGORY') {
            void this.router.navigate(['/catalog'], { queryParams: { category: seo.entityId }, replaceUrl: true });
          } else {
            this.notFound.set(true);
          }
        },
        error: () => this.notFound.set(true)
      });
    });
  }

  goCatalog(): void {
    void this.router.navigate(['/catalog']);
  }
}

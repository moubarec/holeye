import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { validatePriceTiers } from '../../../core/utils/price-tiers';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IconComponent, IconName } from '../../../shared/components/icon.component';
import { AdminCatalogService } from '../../../core/services/admin-catalog.service';
import { AuthService } from '../../../core/services/auth.service';
import { LocaleService } from '../../../core/services/locale.service';
import { MediaApiService } from '../../../core/services/media-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { downloadBlob, formatDate, majorToMinor, minorToMajor, moneyMinor, numberFr } from '../../../core/utils/format';
import { AttributeDto, AttributeSetDto, BrandDto, CategoryHierarchyDto, CategoryMediaDto, ImportResultDto, MediaAssetDto, ProductDocumentDto, ProductDto, ProductMediaDto, ProductVariantDto, SeoMetadataDto, SeoMetadataDtoRequest, TagDto, TagGroupDto } from '../../../api/models';

type AttributeOptionDraft = { value: string; label: string; colorHex: string; displayOrder: number | null; active: boolean };
type AttributeType = AttributeDto["type"];
type CatalogSectionId = 'products' | 'categories' | 'brands' | 'tags' | 'attributes' | 'seo';
interface CatalogSection {
  id: CatalogSectionId;
  label: string;
  icon: IconName;
}
type TranslationRow = { locale: string; name: string; description: string };
const FALLBACK_LOCALES: Array<{ code: string; name: string }> = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'it', name: 'Italiano' },
  { code: 'nl', name: 'Nederlands' }
];

@Component({
  selector: "app-b2b-catalog",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Catalogue — publication' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Statuts de publication et programmations des produits.' | translate }}</p>
      </div>

      <div class="sticky top-[4.25rem] z-20 flex flex-wrap gap-1 rounded-xl border border-ink-200/80 bg-white/90 p-1.5 shadow-card backdrop-blur">
        @for (section of sections; track section.id) {
          <button
            type="button"
            class="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition"
            [class]="activeSection() === section.id ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'"
            (click)="selectSection(section.id)"
          >
            <app-icon [name]="section.icon" [size]="14" />
            {{ section.label | translate }}
            @if (sectionCount(section.id) > 0) {
              <span
                class="rounded-full px-1.5 py-0.5 text-[10px] font-black"
                [class]="activeSection() === section.id ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600'"
              >{{ sectionCount(section.id) }}</span>
            }
          </button>
        }
      </div>

      @if (activeSection() === 'products') {
      <div class="card flex flex-col md:flex-row items-end gap-4 p-4">
        <div class="flex flex-col md:flex-row items-end gap-3 w-full md:w-auto">
          <div class="min-w-[14rem] block">
            <span class="label">{{ 'Filtrer la page (nom ou SKU)' | translate }}</span>
            <input class="input input-sm mt-1 w-full" [placeholder]="t('Rechercher dans la page courante…')" [ngModel]="query()" (ngModelChange)="query.set($event)" name="catalogQuery" />
          </div>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.page() === 0" (click)="catalog.load(catalog.page() - 1)">{{ 'Précédent' | translate }}</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.page() + 1 >= catalog.totalPages()" (click)="catalog.load(catalog.page() + 1)">{{ 'Suivant' | translate }}</button>
          </span>
        </div>
        <div class="flex flex-wrap gap-2 md:ml-auto">
          <button class="btn-primary btn-sm" type="button" (click)="startCreateProduct()">{{ 'Nouveau produit' | translate }}</button>
          <span class="flex flex-wrap gap-1">
            <button class="btn-outline btn-sm" type="button" (click)="exportProducts('csv')">{{ 'Export CSV' | translate }}</button>
            <button class="btn-outline btn-sm" type="button" (click)="exportProducts('xlsx')">{{ 'Export XLSX' | translate }}</button>
            <button class="btn-outline btn-sm" type="button" (click)="exportProducts('json')">{{ 'Export JSON' | translate }}</button>
            <button class="btn-ghost btn-sm" type="button" (click)="exportTemplate()">{{ 'Modèle d’import CSV' | translate }}</button>
          </span>
        </div>
      </div>

      @if (isSuperAdmin()) {
        <div class="card p-4">
          <p class="section-title text-sm">{{ 'Import de produits (SUPER_ADMIN)' | translate }}</p>
          <p class="mt-1 text-[11px] text-ink-500">{{ 'Import CSV via le modèle ci-dessus. Réservé au rôle SUPER_ADMIN côté serveur.' | translate }}</p>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <input type="file" accept=".csv" class="input input-sm max-w-xs" (change)="onImportFileChange($event)" />
            <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !importFile()" (click)="submitImport()">{{ 'Importer' | translate }}</button>
            <button class="btn-outline btn-sm" type="button" [disabled]="catalog.saving()" (click)="syncProducts()">{{ 'Synchroniser le catalogue' | translate }}</button>
          </div>
          @if (importResult(); as result) {
            <p class="mt-2 text-xs text-ink-700">{{ result.imported }} {{ 'importé(s) ·' | translate }} {{ result.failed }} {{ 'échec(s)' | translate }}</p>
            @if (result.errors?.length) {
              <ul class="mt-1 list-disc pl-5 text-[11px] text-red-600">
                @for (error of result.errors; track $index) { <li>{{ error }}</li> }
              </ul>
            }
          }
        </div>
      }

      <div class="card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full min-w-[52rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">{{ 'Produit' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Marque' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Prix HT' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Stock' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Statut' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Programmation' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (product of visibleProducts(); track product.id) {
                <tr>
                  <td class="px-4 py-2">
                    <a [routerLink]="['/product', product.id]" class="font-medium text-ink-900 hover:underline">{{ product.name }}</a>
                    <span class="block font-mono text-[10px] text-ink-400">{{ product.sku || product.id }}</span>
                  </td>
                  <td class="px-4 py-2 text-ink-600">{{ product.brandName || '—' }}</td>
                  <td class="px-4 py-2 text-right tabular-nums">{{ moneyMinor(product.priceMinor, product.currency) }}</td>
                  <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(product.stock ?? 0) }}</td>
                  <td class="px-4 py-2"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="statusClass(product.status)">{{ statusLabel(product.status) }}</span></td>
                  <td class="px-4 py-2 text-ink-500">
                    @if (product.scheduledPublishAt) { <span class="block">{{ 'Publication le' | translate }} {{ formatDate(product.scheduledPublishAt) }}</span> }
                    @if (product.scheduledUnpublishAt) { <span class="block">{{ 'Dépublication le' | translate }} {{ formatDate(product.scheduledUnpublishAt) }}</span> }
                    @if (!product.scheduledPublishAt && !product.scheduledUnpublishAt) { <span>—</span> }
                  </td>
                  <td class="px-4 py-2">
                    <div class="flex min-w-[21rem] flex-wrap items-center justify-end gap-x-1 gap-y-0.5">
                      <button class="btn-ghost btn-xs" type="button" (click)="startEditProduct(product)">{{ 'Modifier' | translate }}</button>
                      <button class="btn-ghost btn-xs" type="button" (click)="openVariants(product)">{{ 'Variantes' | translate }}</button>
                      <button class="btn-ghost btn-xs" type="button" (click)="openPriceTiers(product)">{{ 'Paliers' | translate }}</button>
                      <button class="btn-ghost btn-xs" type="button" (click)="openMedia(product)">{{ 'Médias' | translate }}</button>
                      @if (product.status !== 'PUBLISHED') {
                        <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="runAction(product, 'publish')">{{ 'Publier' | translate }}</button>
                      }
                      @if (product.status === 'PUBLISHED') {
                        <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="runAction(product, 'unpublish')">{{ 'Dépublier' | translate }}</button>
                      }
                      @if (product.status !== 'ARCHIVED') {
                        <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="runAction(product, 'archive')">{{ 'Archiver' | translate }}</button>
                      }
                      <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteProduct(product)">{{ 'Supprimer' | translate }}</button>
                      @if (product.scheduledPublishAt || product.scheduledUnpublishAt) {
                        <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="runAction(product, 'clear')">{{ 'Annuler la programmation' | translate }}</button>
                      } @else {
                        <button class="btn-ghost btn-xs" type="button" (click)="selectSchedule(product)">{{ 'Programmer…' | translate }}</button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="px-4 py-4 text-ink-500">{{ catalog.loading() ? t('Chargement des produits…') : t('Aucun produit sur cette page.') }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ catalog.page() + 1 }} / {{ catalog.totalPages() }} · {{ catalog.totalElements() }} {{ 'produits' | translate }}</p>
      </div>

      @if (productFormOpen()) {
        <div id="product-form" class="card p-4 scroll-mt-4">
          <p class="section-title text-sm">{{ productEditingId() ? t('Modifier le produit') : t('Nouveau produit') }}</p>
          <p class="mt-1 text-[11px] text-ink-500">{{ 'Variantes, médias et documents ne sont pas modifiés par ce formulaire (endpoints dédiés). En modification, les valeurs d’attributs, traductions et documents existants sont conservés.' | translate }}</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="prodName()" (ngModelChange)="prodName.set($event)" name="prodName" /></label>
            <label class="block"><span class="label">SKU</span><input class="input input-sm mt-1" [ngModel]="prodSku()" (ngModelChange)="prodSku.set($event)" name="prodSku" /></label>
            <label class="block">
              <span class="label">{{ 'Marque' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="prodBrandId" [ngModel]="prodBrandId()" (ngModelChange)="prodBrandId.set($event)">
                <option value="">{{ '— Aucune —' | translate }}</option>
                @for (brand of catalog.brands(); track brand.id) { <option [value]="brand.id">{{ brand.name }}</option> }
              </select>
            </label>
            <label class="block">
              <span class="label">{{ 'Statut' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="prodStatus" [ngModel]="prodStatus()" (ngModelChange)="prodStatus.set($event)">
                <option value="DRAFT">{{ 'Brouillon' | translate }}</option>
                <option value="PUBLISHED">{{ 'Publié' | translate }}</option>
                <option value="ARCHIVED">{{ 'Archivé' | translate }}</option>
              </select>
            </label>
            <label class="block"><span class="label">{{ 'Devise' | translate }}</span><input class="input input-sm mt-1 uppercase" maxlength="3" [ngModel]="prodCurrency()" (ngModelChange)="prodCurrency.set($event)" name="prodCurrency" /></label>
            <label class="block"><span class="label">{{ 'Prix HT (€) *' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [ngModel]="prodPriceMajor()" (ngModelChange)="prodPriceMajor.set($event)" name="prodPriceMajor" /></label>
            <label class="block"><span class="label">{{ 'Coût HT (€)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [ngModel]="prodCostMajor()" (ngModelChange)="prodCostMajor.set($event)" name="prodCostMajor" /></label>
            <label class="block"><span class="label">{{ 'Code taxe' | translate }}</span><input class="input input-sm mt-1" placeholder="FR-STANDARD" [ngModel]="prodTaxCode()" (ngModelChange)="prodTaxCode.set($event)" name="prodTaxCode" /></label>
            <label class="block"><span class="label">{{ 'Stock' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="prodStock()" (ngModelChange)="prodStock.set($event)" name="prodStock" /></label>
            <label class="block"><span class="label">{{ 'Quantité min.' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="prodMinOrderQuantity()" (ngModelChange)="prodMinOrderQuantity.set($event)" name="prodMinOrderQuantity" /></label>
            <label class="block"><span class="label">{{ 'Pas de commande' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="prodQuantityStep()" (ngModelChange)="prodQuantityStep.set($event)" name="prodQuantityStep" /></label>
            <label class="block"><span class="label">{{ 'Taux TVA (%)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.1" [ngModel]="prodTaxRate()" (ngModelChange)="prodTaxRate.set($event)" name="prodTaxRate" /></label>
            <label class="block sm:col-span-2 lg:col-span-4"><span class="label">{{ 'Description' | translate }}</span><textarea class="input input-sm mt-1" rows="2" [ngModel]="prodDescription()" (ngModelChange)="prodDescription.set($event)" name="prodDescription"></textarea></label>
            <label class="block">
              <span class="label">{{ 'Set d’attributs' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="prodAttributeSetId" [ngModel]="prodAttributeSetId()" (ngModelChange)="prodAttributeSetId.set($event)">
                <option value="">{{ '— Aucun —' | translate }}</option>
                @for (set of catalog.attributeSets(); track set.id) { <option [value]="set.id">{{ set.name }}</option> }
              </select>
            </label>
            <label class="block"><span class="label">{{ 'Tags (séparés par des virgules)' | translate }}</span><input class="input input-sm mt-1" [placeholder]="t('acier 316l, fermoir')" [ngModel]="prodTags()" (ngModelChange)="prodTags.set($event)" name="prodTags" /></label>
            <label class="block"><span class="label">{{ 'Poids (kg)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.001" [ngModel]="prodWeightKg()" (ngModelChange)="prodWeightKg.set($event)" name="prodWeightKg" /></label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="prodDisplayOrder()" (ngModelChange)="prodDisplayOrder.set($event)" name="prodDisplayOrder" /></label>
            <label class="block"><span class="label">{{ 'Conditionnement (unité)' | translate }}</span><input class="input input-sm mt-1" placeholder="UNIT" [ngModel]="prodPackagingUnit()" (ngModelChange)="prodPackagingUnit.set($event)" name="prodPackagingUnit" /></label>
            <label class="block"><span class="label">{{ 'Libellé conditionnement' | translate }}</span><input class="input input-sm mt-1" [ngModel]="prodPackagingLabel()" (ngModelChange)="prodPackagingLabel.set($event)" name="prodPackagingLabel" /></label>
            <label class="block"><span class="label">{{ 'Unités par conditionnement' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="prodUnitsPerPackaging()" (ngModelChange)="prodUnitsPerPackaging.set($event)" name="prodUnitsPerPackaging" /></label>
            <label class="block"><span class="label">{{ 'Dimensions L×l×H (cm)' | translate }}</span>
              <span class="mt-1 flex gap-1">
                <input class="input input-sm tabular-nums" type="number" min="0" step="0.1" placeholder="L" [ngModel]="prodWidthCm()" (ngModelChange)="prodWidthCm.set($event)" name="prodWidthCm" />
                <input class="input input-sm tabular-nums" type="number" min="0" step="0.1" placeholder="l" [ngModel]="prodDepthCm()" (ngModelChange)="prodDepthCm.set($event)" name="prodDepthCm" />
                <input class="input input-sm tabular-nums" type="number" min="0" step="0.1" placeholder="H" [ngModel]="prodHeightCm()" (ngModelChange)="prodHeightCm.set($event)" name="prodHeightCm" />
              </span>
            </label>
          </div>
          <div class="mt-4 rounded-xl border border-ink-200 bg-ink-50/40 p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="label">{{ 'admin.translations' | translate }}</p>
              <span class="text-[11px] text-ink-500">{{ 'admin.translations_hint' | translate }}</span>
            </div>
            <div class="mt-2 space-y-2">
              @for (row of prodTranslations(); track row.locale) {
                <div class="grid gap-2 sm:grid-cols-[7rem_1fr_1.5fr] sm:items-center">
                  <span class="rounded-md bg-white px-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-600">{{ row.locale }}</span>
                  <input class="input input-sm" [placeholder]="t('admin.translation_name')" [ngModel]="row.name" (ngModelChange)="updateProdTranslation(row.locale, 'name', $event)" [name]="'prod-tr-name-' + row.locale" />
                  <input class="input input-sm" [placeholder]="t('admin.translation_description')" [ngModel]="row.description" (ngModelChange)="updateProdTranslation(row.locale, 'description', $event)" [name]="'prod-tr-desc-' + row.locale" />
                </div>
              }
            </div>
          </div>
          <p class="label mt-3">{{ 'Catégories' | translate }}</p>
          <div class="mt-1.5 flex flex-wrap gap-2">
            @for (category of flatCategories(); track category.id) {
              <label class="flex items-center gap-1.5 rounded-lg border border-ink-200 px-2 py-1 text-xs text-ink-700">
                <input type="checkbox" [checked]="prodCategoryIds().includes(category.id)" (change)="toggleProdCategory(category.id, $any($event.target).checked)" />
                {{ category.name }}
              </label>
            } @empty {
              <p class="text-xs text-ink-500">{{ 'Aucune catégorie disponible.' | translate }}</p>
            }
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-4 text-xs text-ink-700">
            <label class="flex items-center gap-1.5"><input type="checkbox" [checked]="prodFeatured()" (change)="prodFeatured.set($any($event.target).checked)" />{{ 'Mise en avant' | translate }}</label>
            <label class="flex items-center gap-1.5"><input type="checkbox" [checked]="prodBestSeller()" (change)="prodBestSeller.set($any($event.target).checked)" />{{ 'Best-seller' | translate }}</label>
            <label class="flex items-center gap-1.5"><input type="checkbox" [checked]="prodNewArrival()" (change)="prodNewArrival.set($any($event.target).checked)" />{{ 'Nouveauté' | translate }}</label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !prodName().trim() || prodPriceMajor() == null" (click)="submitProduct()">{{ productEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            <button class="btn-ghost btn-sm" type="button" (click)="resetProductForm()">{{ 'Annuler' | translate }}</button>
          </div>
        </div>
      }

      @if (tierProduct(); as product) {
        <div id="tiers-panel" class="card overflow-hidden scroll-mt-4">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Paliers de prix —' | translate }} {{ product.name }}</p>
            <button class="btn-ghost btn-xs" type="button" (click)="closePriceTiers()">{{ 'Fermer' | translate }}</button>
          </div>
          <div class="space-y-3 p-4">
            <p class="text-[11px] text-ink-500">{{ 'À partir d’une quantité, le prix unitaire baisse du pourcentage indiqué. Une quantité plus grande doit donner une remise plus grande. Un prix négocié ou un prix de groupe reste prioritaire.' | translate }}</p>
            @for (row of tierRows(); track $index) {
              <div class="flex flex-wrap items-end gap-3">
                <label class="block"><span class="label">{{ 'À partir de (quantité)' | translate }}</span><input class="input input-sm mt-1 w-32 tabular-nums" type="number" min="2" step="1" [ngModel]="row.minQuantity" (ngModelChange)="setTierField($index, 'minQuantity', $event)" name="tierQty{{ $index }}" /></label>
                <label class="block"><span class="label">{{ 'Remise (%)' | translate }}</span><input class="input input-sm mt-1 w-28 tabular-nums" type="number" min="0.01" max="90" step="0.01" [ngModel]="row.discountPercent" (ngModelChange)="setTierField($index, 'discountPercent', $event)" name="tierPct{{ $index }}" /></label>
                <button class="btn-ghost btn-xs text-red-600" type="button" (click)="removeTierRow($index)">{{ 'Supprimer' | translate }}</button>
              </div>
            } @empty {
              <p class="text-xs text-ink-500">{{ 'Aucun palier : le prix reste le même quelle que soit la quantité.' | translate }}</p>
            }
            @if (tierError()) { <p class="text-xs text-red-600" role="alert">{{ tierError() }}</p> }
            <div class="flex gap-2">
              <button class="btn-ghost btn-sm" type="button" [disabled]="tierRows().length >= 10" (click)="addTierRow()">{{ 'Ajouter un palier' | translate }}</button>
              <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving()" (click)="savePriceTiers()">{{ 'Enregistrer les paliers' | translate }}</button>
            </div>
          </div>
        </div>
      }

      @if (variantProduct(); as product) {
        <div id="variants-panel" class="card overflow-hidden scroll-mt-4">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Variantes —' | translate }} {{ product.name }}</p>
            <button class="btn-ghost btn-xs" type="button" (click)="closeVariants()">{{ 'Fermer' | translate }}</button>
          </div>
          @if (!product.attributeSetId) {
            <p class="border-b border-ink-100 px-4 py-2 text-[11px] text-amber-700">{{ 'Ce produit n’a pas de set d’attributs : définissez-en un via « Modifier » avant de créer des variantes avec attributs.' | translate }}</p>
          }
          <div class="divide-y divide-ink-100">
            @for (variant of sortedVariants(); track variant.id; let index = $index) {
              <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-xs">
                <span class="min-w-36 flex-1">
                  <span class="block truncate font-medium text-ink-900">{{ variant.sku }}</span>
                  <span class="block truncate text-ink-500">{{ variantAttributesLabel(variant) }}</span>
                </span>
                <span class="tabular-nums text-ink-600">{{ variant.priceMinor != null ? moneyMinor(variant.priceMinor, variant.currency || product.currency) : ('prix produit' | translate) }}</span>
                <span class="tabular-nums text-ink-600">{{ 'stock' | translate }} {{ numberFr(variant.stock ?? 0) }}</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="variant.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ variant.isActive ? t('Active') : t('Inactive') }}</span>
                <span class="flex gap-1">
                  <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === 0" (click)="moveVariant(variant.id, -1)">↑</button>
                  <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === sortedVariants().length - 1" (click)="moveVariant(variant.id, 1)">↓</button>
                  <button class="btn-ghost btn-xs" type="button" (click)="editVariant(variant)">{{ 'Modifier' | translate }}</button>
                  <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteVariant(variant)">{{ 'Supprimer' | translate }}</button>
                </span>
              </div>
            } @empty {
              <p class="p-4 text-xs text-ink-500">{{ 'Aucune variante pour ce produit.' | translate }}</p>
            }
          </div>
          <div class="border-t border-ink-100 p-4">
            <p class="label">{{ varEditingId() ? t('Modifier la variante') : t('Nouvelle variante') }}</p>
            <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label class="block"><span class="label">{{ 'SKU *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="varSku()" (ngModelChange)="varSku.set($event)" name="varSku" /></label>
              <label class="block"><span class="label">{{ 'Code-barres' | translate }}</span><input class="input input-sm mt-1" [ngModel]="varBarcode()" (ngModelChange)="varBarcode.set($event)" name="varBarcode" /></label>
              <label class="block"><span class="label">{{ 'Prix HT (€, vide = prix produit)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [ngModel]="varPriceMajor()" (ngModelChange)="varPriceMajor.set($event)" name="varPriceMajor" /></label>
              <label class="block"><span class="label">{{ 'Stock' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="varStock()" (ngModelChange)="varStock.set($event)" name="varStock" /></label>
              <label class="block"><span class="label">{{ 'Quantité min.' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="varMinOrderQuantity()" (ngModelChange)="varMinOrderQuantity.set($event)" name="varMinOrderQuantity" /></label>
              <label class="block"><span class="label">{{ 'Pas de commande' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="varQuantityStep()" (ngModelChange)="varQuantityStep.set($event)" name="varQuantityStep" /></label>
              <label class="block"><span class="label">{{ 'Poids (kg)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.001" [ngModel]="varWeightKg()" (ngModelChange)="varWeightKg.set($event)" name="varWeightKg" /></label>
              <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="varDisplayOrder()" (ngModelChange)="varDisplayOrder.set($event)" name="varDisplayOrder" /></label>
              <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="varIsActive()" (change)="varIsActive.set($any($event.target).checked)" />{{ 'Active' | translate }}</label>
            </div>
            <p class="label mt-3">{{ 'Attributs de la variante (ceux du set du produit)' | translate }}</p>
            <div class="mt-1.5 space-y-1.5">
              @for (row of varAttrs(); track $index; let index = $index) {
                <div class="flex flex-wrap items-center gap-2">
                  <select class="input input-sm w-44" [name]="'var-attr-' + index" [ngModel]="row.attributeId" (ngModelChange)="setVarAttr(index, 'attributeId', $event)">
                    <option value="">{{ '— Attribut —' | translate }}</option>
                    @for (attribute of variantSetAttributes(); track attribute.id) { <option [value]="attribute.id">{{ attribute.name }}</option> }
                  </select>
                  @if (optionsForAttribute(row.attributeId).length > 0) {
                    <select class="input input-sm w-44" [name]="'var-attr-value-' + index" [ngModel]="row.value" (ngModelChange)="setVarAttr(index, 'value', $event)">
                      <option value="">{{ '— Valeur —' | translate }}</option>
                      @for (option of optionsForAttribute(row.attributeId); track option.id) { <option [value]="option.value">{{ option.label || option.value }}</option> }
                    </select>
                  } @else {
                    <input class="input input-sm w-44" [placeholder]="t('Valeur')" [ngModel]="row.value" (ngModelChange)="setVarAttr(index, 'value', $event)" [name]="'var-attr-value-' + index" />
                  }
                  <button class="btn-ghost btn-xs text-red-600" type="button" (click)="removeVarAttr(index)">{{ 'Retirer' | translate }}</button>
                </div>
              }
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <button class="btn-ghost btn-xs" type="button" (click)="addVarAttr()">{{ '+ Attribut' | translate }}</button>
              <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !varSku().trim()" (click)="submitVariant(product)">{{ varEditingId() ? t('Enregistrer') : t('Créer') }}</button>
              @if (varEditingId()) {
                <button class="btn-ghost btn-sm" type="button" (click)="resetVariantForm()">{{ 'Annuler' | translate }}</button>
              }
            </div>

            @if (editingVariant(); as variant) {
              <div class="mt-4 border-t border-ink-100 pt-3">
                <p class="label">{{ 'Documents de la variante (' | translate }}{{ variant.sku }})</p>
                <div class="mt-2 space-y-1.5">
                  @for (document of variant.documents ?? []; track document.id) {
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      <span class="min-w-40 flex-1 truncate font-medium text-ink-800">{{ document.title }}</span>
                      <span class="text-ink-500">{{ document.type }}@if (document.code) { · {{ document.code }} }</span>
                      <span class="flex gap-1">
                        <button class="btn-ghost btn-xs" type="button" (click)="downloadDocument(document)">{{ 'Télécharger' | translate }}</button>
                        <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteVariantDocument(document)">{{ 'Supprimer' | translate }}</button>
                      </span>
                    </div>
                  } @empty {
                    <p class="text-xs text-ink-500">{{ 'Aucun document sur cette variante.' | translate }}</p>
                  }
                </div>
                <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label class="block">
                    <span class="label">{{ 'Type' | translate }}</span>
                    <select class="input input-sm mt-1 w-full" name="vdocType" [ngModel]="vdocType()" (ngModelChange)="vdocType.set($event)">
                      <option value="COMPLIANCE_CERTIFICATE">{{ 'Certificat de conformité' | translate }}</option>
                      <option value="SAFETY_DATA_SHEET">{{ 'Fiche de sécurité (FDS)' | translate }}</option>
                      <option value="TECHNICAL_SHEET">{{ 'Fiche technique' | translate }}</option>
                      <option value="MANUAL">{{ 'Manuel' | translate }}</option>
                    </select>
                  </label>
                  <label class="block"><span class="label">{{ 'Titre *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="vdocTitle()" (ngModelChange)="vdocTitle.set($event)" name="vdocTitle" /></label>
                  <label class="block"><span class="label">{{ 'Code' | translate }}</span><input class="input input-sm mt-1" [ngModel]="vdocCode()" (ngModelChange)="vdocCode.set($event)" name="vdocCode" /></label>
                  <label class="block">
                    <span class="label">{{ 'Fichier (mediaId) *' | translate }}</span>
                    <span class="mt-1 flex gap-1">
                      <input class="input input-sm flex-1 font-mono" [ngModel]="vdocMediaId()" (ngModelChange)="vdocMediaId.set($event)" name="vdocMediaId" />
                      @if (lastUploaded()) {
                        <button class="btn-ghost btn-xs" type="button" (click)="vdocMediaId.set(lastUploaded()!.id)">{{ 'Dernier upload' | translate }}</button>
                      }
                    </span>
                  </label>
                </div>
                <button class="btn-primary btn-sm mt-3" type="button" [disabled]="catalog.saving() || !vdocTitle().trim() || !vdocMediaId().trim()" (click)="submitVariantDocument(variant)">{{ 'Ajouter le document' | translate }}</button>
              </div>
            }
          </div>
        </div>
      }

      @if (mediaProduct(); as product) {
        <div id="media-panel" class="card overflow-hidden scroll-mt-4">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Médias & documents —' | translate }} {{ product.name }}</p>
            <button class="btn-ghost btn-xs" type="button" (click)="closeMedia()">{{ 'Fermer' | translate }}</button>
          </div>
          <div class="divide-y divide-ink-100">
            @for (item of catalog.productMedia(); track item.id; let index = $index) {
              <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-xs">
                @if (item.mediaAsset.fileType === 'IMAGE' && item.mediaAsset.url) {
                  <img [src]="item.mediaAsset.url" [alt]="item.mediaAsset.altText || item.caption || ''" class="h-12 w-16 rounded-md border border-ink-200 object-cover" />
                } @else {
                  <span class="flex h-12 w-16 items-center justify-center rounded-md border border-ink-200 bg-ink-100 text-ink-500"><app-icon name="file" [size]="16" /></span>
                }
                <span class="min-w-36 flex-1">
                  <span class="block truncate font-medium text-ink-900">{{ item.mediaAsset.fileName }}</span>
                  <span class="block text-[10px] text-ink-400">{{ item.mediaAsset.fileType }} · {{ item.mediaAsset.mimeType }}@if (item.isPrimary) { · principale }@if (item.variantId) { · variante {{ item.variantId }} }</span>
                </span>
                <input class="input input-sm w-44" [placeholder]="t('Légende')" [ngModel]="item.caption ?? ''" (change)="updateMediaCaption(item, $event)" [name]="'media-caption-' + item.id" />
                <span class="flex gap-1">
                  @if (!item.isPrimary) {
                    <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="setPrimaryMedia(item)">{{ 'Principale' | translate }}</button>
                  }
                  <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === 0" (click)="moveMedia(item.id, -1)">↑</button>
                  <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === catalog.productMedia().length - 1" (click)="moveMedia(item.id, 1)">↓</button>
                  <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="removeMedia(item)">{{ 'Supprimer' | translate }}</button>
                </span>
              </div>
            } @empty {
              <p class="p-4 text-xs text-ink-500">{{ 'Aucun média lié à ce produit.' | translate }}</p>
            }
          </div>

          <div class="border-t border-ink-100 p-4">
            <p class="label">{{ 'Téléverser un fichier' | translate }}</p>
            <div class="mt-2 flex flex-wrap items-end gap-2">
              <input type="file" class="input input-sm max-w-xs" (change)="onMediaFileChange($event)" />
              <label class="block">
                <span class="label">{{ 'Type' | translate }}</span>
                <select class="input input-sm mt-1 w-auto" name="uploadType" [ngModel]="uploadType()" (ngModelChange)="uploadType.set($event)">
                  <option value="IMAGE">{{ 'Image' | translate }}</option>
                  <option value="VIDEO">{{ 'Vidéo' | translate }}</option>
                  <option value="DOCUMENT">{{ 'Document' | translate }}</option>
                  <option value="AUDIO">{{ 'Audio' | translate }}</option>
                </select>
              </label>
              <label class="block">
                <span class="label">{{ 'Texte alternatif' | translate }}</span>
                <input class="input input-sm mt-1" [ngModel]="uploadAlt()" (ngModelChange)="uploadAlt.set($event)" name="uploadAlt" />
              </label>
              <label class="flex items-center gap-1.5 pb-1 text-xs text-ink-700"><input type="checkbox" [checked]="uploadLink()" (change)="uploadLink.set($any($event.target).checked)" />{{ 'Lier au produit' | translate }}</label>
              <label class="flex items-center gap-1.5 pb-1 text-xs text-ink-700"><input type="checkbox" [checked]="uploadPrimary()" (change)="uploadPrimary.set($any($event.target).checked)" />{{ 'Principale' | translate }}</label>
              <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !selectedFile()" (click)="submitUpload(product)">{{ 'Téléverser' | translate }}</button>
            </div>
            @if (lastUploaded(); as uploaded) {
              <p class="mt-2 text-[11px] text-ink-500">{{ 'Dernier téléversement :' | translate }}<span class="font-mono">{{ uploaded.fileName }}</span> ({{ uploaded.id }})</p>
            }
            <div class="mt-3 flex flex-wrap items-end gap-2 border-t border-ink-100 pt-3">
              <label class="block">
                <span class="label">{{ 'Bibliothèque' | translate }}</span>
                <select class="input input-sm mt-1 w-auto" name="libraryTypeProduct" [ngModel]="libraryType()" (ngModelChange)="libraryType.set($event); loadMediaLibrary()">
                  <option value="IMAGE">{{ 'Images' | translate }}</option>
                  <option value="VIDEO">{{ 'Vidéos' | translate }}</option>
                  <option value="DOCUMENT">{{ 'Documents' | translate }}</option>
                  <option value="AUDIO">{{ 'Audio' | translate }}</option>
                </select>
              </label>
              <label class="min-w-56 flex-1 block">
                <span class="label">{{ 'Choisir dans la bibliothèque' | translate }}</span>
                <select class="input input-sm mt-1 w-full" name="libraryAttachProduct" [ngModel]="attachMediaId()" (ngModelChange)="attachMediaId.set($event)">
                  <option value="">{{ '— Sélectionner un fichier —' | translate }}</option>
                  @for (asset of mediaLibrary(); track asset.id) { <option [value]="asset.id">{{ mediaLibraryLabel(asset) }}</option> }
                </select>
              </label>
              <label class="min-w-48 flex-1 block">
                <span class="label">{{ 'Ou lier un média existant (UUID)' | translate }}</span>
                <input class="input input-sm mt-1 font-mono" [ngModel]="attachMediaId()" (ngModelChange)="attachMediaId.set($event)" name="attachMediaId" />
              </label>
              <label class="block">
                <span class="label">{{ 'Légende' | translate }}</span>
                <input class="input input-sm mt-1" [ngModel]="attachCaption()" (ngModelChange)="attachCaption.set($event)" name="attachCaption" />
              </label>
              <label class="flex items-center gap-1.5 pb-1 text-xs text-ink-700"><input type="checkbox" [checked]="attachPrimary()" (change)="attachPrimary.set($any($event.target).checked)" />{{ 'Principale' | translate }}</label>
              <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !attachMediaId().trim()" (click)="submitAttach(product)">{{ 'Lier' | translate }}</button>
            </div>
          </div>

          <div class="border-t border-ink-100 p-4">
            <p class="label">{{ 'Documents du produit' | translate }}</p>
            <div class="mt-2 space-y-1.5">
              @for (document of catalog.productDocuments(); track document.id) {
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="min-w-40 flex-1 truncate font-medium text-ink-800">{{ document.title }}</span>
                  <span class="text-ink-500">{{ document.type }}@if (document.code) { · {{ document.code }} }</span>
                  <span class="flex gap-1">
                    <button class="btn-ghost btn-xs" type="button" (click)="downloadDocument(document)">{{ 'Télécharger' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteDocument(document)">{{ 'Supprimer' | translate }}</button>
                  </span>
                </div>
              } @empty {
                <p class="text-xs text-ink-500">{{ 'Aucun document lié.' | translate }}</p>
              }
            </div>
            <div class="mt-3 grid gap-3 border-t border-ink-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <label class="block">
                <span class="label">{{ 'Type' | translate }}</span>
                <select class="input input-sm mt-1 w-full" name="docType" [ngModel]="docType()" (ngModelChange)="docType.set($event)">
                  <option value="COMPLIANCE_CERTIFICATE">{{ 'Certificat de conformité' | translate }}</option>
                  <option value="SAFETY_DATA_SHEET">{{ 'Fiche de sécurité (FDS)' | translate }}</option>
                  <option value="TECHNICAL_SHEET">{{ 'Fiche technique' | translate }}</option>
                  <option value="MANUAL">{{ 'Manuel' | translate }}</option>
                </select>
              </label>
              <label class="block"><span class="label">{{ 'Titre *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="docTitle()" (ngModelChange)="docTitle.set($event)" name="docTitle" /></label>
              <label class="block"><span class="label">{{ 'Code' | translate }}</span><input class="input input-sm mt-1" [ngModel]="docCode()" (ngModelChange)="docCode.set($event)" name="docCode" /></label>
              <label class="block">
                <span class="label">{{ 'Fichier (mediaId) *' | translate }}</span>
                <span class="mt-1 flex gap-1">
                  <input class="input input-sm flex-1 font-mono" [ngModel]="docMediaId()" (ngModelChange)="docMediaId.set($event)" name="docMediaId" />
                  @if (lastUploaded()) {
                    <button class="btn-ghost btn-xs" type="button" (click)="docMediaId.set(lastUploaded()!.id)">{{ 'Dernier upload' | translate }}</button>
                  }
                </span>
              </label>
            </div>
            <button class="btn-primary btn-sm mt-3" type="button" [disabled]="catalog.saving() || !docTitle().trim() || !docMediaId().trim()" (click)="submitDocument(product)">{{ 'Ajouter le document' | translate }}</button>
          </div>
        </div>
      }

      @if (scheduleProduct(); as product) {
        <div class="card p-4">
          <p class="section-title text-sm">{{ 'Programmer —' | translate }} {{ product.name }}</p>
          <p class="mt-1 text-[11px] text-ink-500">{{ 'La tâche serveur applique le changement à la date choisie ; en attendant, le statut actuel ne change pas.' | translate }}</p>
          <div class="mt-3 flex flex-wrap items-end gap-2">
            <label class="block">
              <span class="label">{{ 'Date et heure' | translate }}</span>
              <input class="input input-sm mt-1" type="datetime-local" [ngModel]="scheduledAt()" (ngModelChange)="scheduledAt.set($event)" name="scheduledAt" />
            </label>
            @if (product.status !== 'PUBLISHED') {
              <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !scheduledAt()" (click)="submitSchedule(product, 'publish')">{{ 'Programmer la publication' | translate }}</button>
            }
            @if (product.status === 'PUBLISHED') {
              <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !scheduledAt()" (click)="submitSchedule(product, 'unpublish')">{{ 'Programmer la dépublication' | translate }}</button>
            }
            <button class="btn-ghost btn-sm" type="button" (click)="scheduleProduct.set(null)">{{ 'Annuler' | translate }}</button>
          </div>
        </div>
      }

      }

      @if (activeSection() === 'categories') {
      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Catégories' | translate }}</p></div>
        <div class="divide-y divide-ink-100">
          @for (category of flatCategories(); track category.id) {
            <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-xs" [style.padding-left.px]="16 + category.depth * 18">
              <span class="min-w-40 flex-1 truncate font-medium text-ink-900">{{ category.name }}</span>
              <span class="max-w-64 flex-1 truncate text-ink-500">{{ category.description || '—' }}</span>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="moveCategorySibling(category, -1)">↑</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="moveCategorySibling(category, 1)">↓</button>
                <button class="btn-ghost btn-xs" type="button" (click)="editCategory(category)">{{ 'Modifier' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" (click)="addChildCategory(category)">{{ '+ Sous-catégorie' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" (click)="selectMoveCategory(category)">{{ 'Déplacer' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" (click)="openCategoryMedia(category)">{{ 'Médias' | translate }}</button>
                <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="selectDeleteCategory(category)">{{ 'Supprimer' | translate }}</button>
              </span>
            </div>
          } @empty {
            <p class="p-4 text-xs text-ink-500">{{ 'Aucune catégorie.' | translate }}</p>
          }
        </div>

        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ catEditingId() ? t('Modifier la catégorie') : catParentId() ? t('Nouvelle sous-catégorie') : t('Nouvelle catégorie racine') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-4">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="catName()" (ngModelChange)="catName.set($event)" name="catName" /></label>
            <label class="block sm:col-span-2"><span class="label">{{ 'Description' | translate }}</span><input class="input input-sm mt-1" [ngModel]="catDescription()" (ngModelChange)="catDescription.set($event)" name="catDescription" /></label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="catDisplayOrder()" (ngModelChange)="catDisplayOrder.set($event)" name="catDisplayOrder" /></label>
          </div>
          <div class="mt-3 rounded-xl border border-ink-200 bg-ink-50/40 p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="label">{{ 'admin.translations' | translate }}</p>
              <span class="text-[11px] text-ink-500">{{ 'admin.translations_hint' | translate }}</span>
            </div>
            <div class="mt-2 space-y-2">
              @for (row of catTranslations(); track row.locale) {
                <div class="grid gap-2 sm:grid-cols-[7rem_1fr_1.5fr] sm:items-center">
                  <span class="rounded-md bg-white px-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-600">{{ row.locale }}</span>
                  <input class="input input-sm" [placeholder]="t('admin.translation_name')" [ngModel]="row.name" (ngModelChange)="updateCatTranslation(row.locale, 'name', $event)" [name]="'cat-tr-name-' + row.locale" />
                  <input class="input input-sm" [placeholder]="t('admin.translation_description')" [ngModel]="row.description" (ngModelChange)="updateCatTranslation(row.locale, 'description', $event)" [name]="'cat-tr-desc-' + row.locale" />
                </div>
              }
            </div>
          </div>
          @if (!catEditingId()) {
            <label class="mt-3 block max-w-xs">
              <span class="label">{{ 'Parent (vide = racine)' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="catParentId" [ngModel]="catParentId()" (ngModelChange)="catParentId.set($event)">
                <option value="">{{ '— Racine —' | translate }}</option>
                @for (category of flatCategories(); track category.id) {
                  <option [value]="category.id">{{ '—'.repeat(category.depth + 1) }} {{ category.name }}</option>
                }
              </select>
            </label>
          }
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !catName().trim()" (click)="submitCategory()">{{ catEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (catEditingId() || catParentId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetCategoryForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>

        @if (moveCategory(); as category) {
          <div class="border-t border-ink-200 p-4">
            <p class="label">{{ 'Déplacer «' | translate }} {{ category.name }} »</p>
            <div class="mt-2 flex flex-wrap items-end gap-2">
              <label class="block">
                <span class="label">{{ 'Nouveau parent' | translate }}</span>
                <select class="input input-sm mt-1 w-auto" name="moveParentId" [ngModel]="moveParentId()" (ngModelChange)="moveParentId.set($event)">
                  <option value="">{{ '— Racine —' | translate }}</option>
                  @for (candidate of flatCategories(); track candidate.id) {
                    @if (candidate.id !== category.id) {
                      <option [value]="candidate.id">{{ '—'.repeat(candidate.depth + 1) }} {{ candidate.name }}</option>
                    }
                  }
                </select>
              </label>
              <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving()" (click)="submitMoveCategory(category)">{{ 'Déplacer' | translate }}</button>
              <button class="btn-ghost btn-sm" type="button" (click)="moveCategory.set(null)">{{ 'Annuler' | translate }}</button>
            </div>
          </div>
        }

        @if (deleteCategoryTarget(); as category) {
          <div class="border-t border-ink-200 p-4">
            <p class="label">{{ 'Supprimer «' | translate }} {{ category.name }} » ?</p>
            <label class="mt-2 flex items-center gap-1.5 text-xs text-ink-700">
              <input type="checkbox" [checked]="deleteChildren()" (change)="deleteChildren.set($any($event.target).checked)" />{{ 'Supprimer aussi les sous-catégories' | translate }}</label>
            <div class="mt-2 flex gap-2">
              <button class="btn-primary btn-sm bg-red-600" type="button" [disabled]="catalog.saving()" (click)="submitDeleteCategory(category)">{{ 'Supprimer' | translate }}</button>
              <button class="btn-ghost btn-sm" type="button" (click)="deleteCategoryTarget.set(null)">{{ 'Annuler' | translate }}</button>
            </div>
          </div>
        }

        @if (mediaCategory(); as category) {
          <div class="border-t border-ink-200 p-4">
            <div class="flex items-center justify-between">
              <p class="label">{{ 'Médias de la catégorie —' | translate }} {{ category.name }}</p>
              <button class="btn-ghost btn-xs" type="button" (click)="closeCategoryMedia()">{{ 'Fermer' | translate }}</button>
            </div>
            <div class="mt-2 divide-y divide-ink-100">
              @for (item of catalog.categoryMedia(); track item.id; let index = $index) {
                <div class="flex flex-wrap items-center gap-2 py-1.5 text-xs">
                  @if (item.mediaAsset?.fileType === 'IMAGE' && item.mediaAsset?.url) {
                    <img [src]="item.mediaAsset?.url" [alt]="item.mediaAsset?.altText || item.caption || ''" class="h-10 w-14 rounded border border-ink-200 object-cover" />
                  } @else {
                    <span class="flex h-10 w-14 items-center justify-center rounded border border-ink-200 bg-ink-100 text-ink-500"><app-icon name="file" [size]="14" /></span>
                  }
                  <span class="min-w-36 flex-1">
                    <span class="block truncate font-medium text-ink-900">{{ item.mediaAsset?.fileName || item.id }}</span>
                    <span class="block text-[10px] text-ink-400">{{ item.mediaAsset?.fileType || '—' }}@if (item.isPrimary) { · principale }</span>
                  </span>
                  <input class="input input-sm w-40" [placeholder]="t('Légende')" [ngModel]="item.caption ?? ''" (change)="updateCategoryMediaCaption(item, $event)" [name]="'cm-caption-' + item.id" />
                  <span class="flex gap-1">
                    @if (!item.isPrimary) {
                      <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving()" (click)="setPrimaryCategoryMedia(item)">{{ 'Principale' | translate }}</button>
                    }
                    <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === 0" (click)="moveCategoryMedia(item.id, -1)">↑</button>
                    <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === catalog.categoryMedia().length - 1" (click)="moveCategoryMedia(item.id, 1)">↓</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="removeCategoryMedia(item)">{{ 'Supprimer' | translate }}</button>
                  </span>
                </div>
              } @empty {
                <p class="py-2 text-xs text-ink-500">{{ 'Aucun média lié à cette catégorie.' | translate }}</p>
              }
            </div>
            <div class="mt-3 border-t border-ink-100 pt-3">
              <p class="label">{{ 'Téléverser puis lier' | translate }}</p>
              <div class="mt-2 flex flex-wrap items-end gap-2">
                <input type="file" class="input input-sm max-w-xs" (change)="onCategoryMediaFileChange($event)" />
                <label class="block">
                  <span class="label">{{ 'Type' | translate }}</span>
                  <select class="input input-sm mt-1 w-auto" name="cmUploadType" [ngModel]="cmUploadType()" (ngModelChange)="cmUploadType.set($event)">
                    <option value="IMAGE">{{ 'Image' | translate }}</option>
                    <option value="VIDEO">{{ 'Vidéo' | translate }}</option>
                    <option value="DOCUMENT">{{ 'Document' | translate }}</option>
                    <option value="AUDIO">{{ 'Audio' | translate }}</option>
                  </select>
                </label>
                <label class="block">
                  <span class="label">{{ 'Légende' | translate }}</span>
                  <input class="input input-sm mt-1" [ngModel]="cmUploadCaption()" (ngModelChange)="cmUploadCaption.set($event)" name="cmUploadCaption" />
                </label>
                <label class="flex items-center gap-1.5 pb-1 text-xs text-ink-700"><input type="checkbox" [checked]="cmUploadPrimary()" (change)="cmUploadPrimary.set($any($event.target).checked)" />{{ 'Principale' | translate }}</label>
                <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !cmFile()" (click)="submitCategoryMediaUpload(category)">{{ 'Téléverser et lier' | translate }}</button>
              </div>
              <div class="mt-3 flex flex-wrap items-end gap-2 border-t border-ink-100 pt-3">
                <label class="block">
                  <span class="label">{{ 'Bibliothèque' | translate }}</span>
                  <select class="input input-sm mt-1 w-auto" name="libraryTypeCategory" [ngModel]="libraryType()" (ngModelChange)="libraryType.set($event); loadMediaLibrary()">
                    <option value="IMAGE">{{ 'Images' | translate }}</option>
                    <option value="VIDEO">{{ 'Vidéos' | translate }}</option>
                    <option value="DOCUMENT">{{ 'Documents' | translate }}</option>
                    <option value="AUDIO">{{ 'Audio' | translate }}</option>
                  </select>
                </label>
                <label class="min-w-56 flex-1 block">
                  <span class="label">{{ 'Choisir dans la bibliothèque' | translate }}</span>
                  <select class="input input-sm mt-1 w-full" name="libraryAttachCategory" [ngModel]="cmAttachId()" (ngModelChange)="cmAttachId.set($event)">
                    <option value="">{{ '— Sélectionner un fichier —' | translate }}</option>
                    @for (asset of mediaLibrary(); track asset.id) { <option [value]="asset.id">{{ mediaLibraryLabel(asset) }}</option> }
                  </select>
                </label>
                <label class="min-w-48 flex-1 block">
                  <span class="label">{{ 'Ou lier un média existant (UUID)' | translate }}</span>
                  <input class="input input-sm mt-1 font-mono" [ngModel]="cmAttachId()" (ngModelChange)="cmAttachId.set($event)" name="cmAttachId" />
                </label>
                <label class="block">
                  <span class="label">{{ 'Légende' | translate }}</span>
                  <input class="input input-sm mt-1" [ngModel]="cmAttachCaption()" (ngModelChange)="cmAttachCaption.set($event)" name="cmAttachCaption" />
                </label>
                <label class="flex items-center gap-1.5 pb-1 text-xs text-ink-700"><input type="checkbox" [checked]="cmAttachPrimary()" (change)="cmAttachPrimary.set($any($event.target).checked)" />{{ 'Principale' | translate }}</label>
                <button class="btn-secondary btn-sm" type="button" [disabled]="catalog.saving() || !cmAttachId().trim()" (click)="submitCategoryMediaAttach(category)">{{ 'Lier' | translate }}</button>
              </div>
            </div>
          </div>
        }
      </div>

      }

      @if (activeSection() === 'brands') {
      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Marques' | translate }}</p></div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[40rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">{{ 'Marque' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Slug' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Statut' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Site web' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (brand of catalog.brands(); track brand.id) {
                <tr>
                  <td class="px-4 py-2 font-medium text-ink-900">{{ brand.name }}</td>
                  <td class="px-4 py-2 font-mono text-[10px] text-ink-500">{{ brand.slug }}</td>
                  <td class="px-4 py-2"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="brand.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ brand.active ? t('Active') : t('Inactive') }}</span></td>
                  <td class="max-w-48 truncate px-4 py-2 text-ink-500">{{ brand.website || '—' }}</td>
                  <td class="px-4 py-2 text-right">
                    <button class="btn-ghost btn-xs" type="button" (click)="editBrand(brand)">{{ 'Modifier' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteBrand(brand)">{{ 'Supprimer' | translate }}</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-4 py-4 text-ink-500">{{ 'Aucune marque.' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ brandEditingId() ? t('Modifier la marque') : t('Nouvelle marque') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="brandName()" (ngModelChange)="brandName.set($event)" name="brandName" /></label>
            <label class="block"><span class="label">{{ 'Slug *' | translate }}</span><input class="input input-sm mt-1" [placeholder]="'ma-marque' | translate" [ngModel]="brandSlug()" (ngModelChange)="brandSlug.set($event)" name="brandSlug" /></label>
            <label class="block"><span class="label">{{ 'Site web' | translate }}</span><input class="input input-sm mt-1" [ngModel]="brandWebsite()" (ngModelChange)="brandWebsite.set($event)" name="brandWebsite" /></label>
            <label class="block"><span class="label">{{ 'Logo (URL)' | translate }}</span><input class="input input-sm mt-1" [ngModel]="brandLogoUrl()" (ngModelChange)="brandLogoUrl.set($event)" name="brandLogoUrl" /></label>
            <label class="block sm:col-span-2"><span class="label">{{ 'Description' | translate }}</span><input class="input input-sm mt-1" [ngModel]="brandDescription()" (ngModelChange)="brandDescription.set($event)" name="brandDescription" /></label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="brandDisplayOrder()" (ngModelChange)="brandDisplayOrder.set($event)" name="brandDisplayOrder" /></label>
            <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="brandActive()" (change)="brandActive.set($any($event.target).checked)" />{{ 'Active' | translate }}</label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !brandName().trim() || !brandSlug().trim()" (click)="submitBrand()">{{ brandEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (brandEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetBrandForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>

      }

      @if (activeSection() === 'tags') {
      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Groupes de tags' | translate }}</p></div>
        <div class="divide-y divide-ink-100">
          @for (group of sortedGroups(); track group.id; let index = $index) {
            <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-xs">
              <span class="min-w-40 flex-1 truncate font-medium text-ink-900">{{ group.name }}</span>
              <span class="font-mono text-[10px] text-ink-500">{{ group.slug }}</span>
              <span class="tabular-nums text-ink-500">{{ tagsOfGroup(group.id).length }} {{ 'tag(s)' | translate }}</span>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === 0" (click)="moveGroup(group.id, -1)">↑</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === sortedGroups().length - 1" (click)="moveGroup(group.id, 1)">↓</button>
                <button class="btn-ghost btn-xs" type="button" (click)="editTagGroup(group)">{{ 'Modifier' | translate }}</button>
                <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteTagGroup(group)">{{ 'Supprimer' | translate }}</button>
              </span>
            </div>
          } @empty {
            <p class="p-4 text-xs text-ink-500">{{ 'Aucun groupe de tags.' | translate }}</p>
          }
        </div>
        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ groupEditingId() ? t('Modifier le groupe') : t('Nouveau groupe') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-3">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="groupName()" (ngModelChange)="groupName.set($event)" name="groupName" /></label>
            <label class="block"><span class="label">{{ 'Slug *' | translate }}</span><input class="input input-sm mt-1" [placeholder]="'finitions' | translate" [ngModel]="groupSlug()" (ngModelChange)="groupSlug.set($event)" name="groupSlug" /></label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="groupDisplayOrder()" (ngModelChange)="groupDisplayOrder.set($event)" name="groupDisplayOrder" /></label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !groupName().trim() || !groupSlug().trim()" (click)="submitTagGroup()">{{ groupEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (groupEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetGroupForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Tags' | translate }}</p></div>
        @for (group of sortedGroups(); track group.id) {
          <div class="border-b border-ink-100 px-4 py-2">
            <p class="label">{{ group.name }}</p>
            <div class="mt-1.5 space-y-1">
              @for (tag of tagsOfGroup(group.id); track tag.id; let index = $index) {
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="min-w-40 flex-1 truncate font-medium text-ink-800">{{ tag.name }}</span>
                  <span class="font-mono text-[10px] text-ink-400">{{ tag.slug || '—' }}</span>
                  <span class="flex gap-1">
                    <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === 0" (click)="moveTag(group.id, tag.id, -1)">↑</button>
                    <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.saving() || index === tagsOfGroup(group.id).length - 1" (click)="moveTag(group.id, tag.id, 1)">↓</button>
                    <button class="btn-ghost btn-xs" type="button" (click)="editTag(tag)">{{ 'Modifier' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteTag(tag)">{{ 'Supprimer' | translate }}</button>
                  </span>
                </div>
              } @empty {
                <p class="text-[11px] text-ink-400">{{ 'Aucun tag dans ce groupe.' | translate }}</p>
              }
            </div>
          </div>
        }
        @for (tag of orphanTags(); track tag.id) {
          <div class="flex flex-wrap items-center gap-2 border-b border-ink-100 px-4 py-2 text-xs">
            <span class="min-w-40 flex-1 truncate font-medium text-ink-800">{{ tag.name }}</span>
            <span class="text-[10px] text-amber-700">{{ 'groupe inconnu (' | translate }}{{ tag.groupId }})</span>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" (click)="editTag(tag)">{{ 'Modifier' | translate }}</button>
              <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteTag(tag)">{{ 'Supprimer' | translate }}</button>
            </span>
          </div>
        }
        <div class="p-4">
          <p class="label">{{ tagEditingId() ? t('Modifier le tag') : t('Nouveau tag') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="tagName()" (ngModelChange)="tagName.set($event)" name="tagName" /></label>
            <label class="block"><span class="label">{{ 'Slug' | translate }}</span><input class="input input-sm mt-1" [ngModel]="tagSlug()" (ngModelChange)="tagSlug.set($event)" name="tagSlug" /></label>
            <label class="block">
              <span class="label">{{ 'Groupe *' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="tagGroupId" [ngModel]="tagGroupId()" (ngModelChange)="tagGroupId.set($event)">
                <option value="">{{ '— Choisir —' | translate }}</option>
                @for (group of sortedGroups(); track group.id) { <option [value]="group.id">{{ group.name }}</option> }
              </select>
            </label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="tagDisplayOrder()" (ngModelChange)="tagDisplayOrder.set($event)" name="tagDisplayOrder" /></label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !tagName().trim() || !tagGroupId()" (click)="submitTag()">{{ tagEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (tagEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetTagForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>

      }

      @if (activeSection() === 'attributes') {
      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Sets d’attributs' | translate }}</p></div>
        <div class="divide-y divide-ink-100">
          @for (set of catalog.attributeSets(); track set.id) {
            <div class="px-4 py-2.5 text-xs">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-ink-900">{{ set.name }}</span>
                <span class="flex gap-1">
                  <button class="btn-ghost btn-xs" type="button" (click)="editAttributeSet(set)">{{ 'Modifier' | translate }}</button>
                  <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteAttributeSet(set)">{{ 'Supprimer' | translate }}</button>
                </span>
              </div>
              @if (set.description) { <p class="mt-0.5 text-ink-500">{{ set.description }}</p> }
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                @for (attribute of set.attributes; track attribute.id) {
                  <span class="chip cursor-default">{{ attribute.name }} <span class="opacity-60">{{ attribute.type }}</span></span>
                } @empty {
                  <span class="text-ink-400">{{ 'Aucun attribut' | translate }}</span>
                }
              </div>
            </div>
          } @empty {
            <p class="p-4 text-xs text-ink-500">{{ 'Aucun set d’attributs.' | translate }}</p>
          }
        </div>
        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ setEditingId() ? t('Modifier le set') : t('Nouveau set') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-2">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="setName()" (ngModelChange)="setName.set($event)" name="setName" /></label>
            <label class="block"><span class="label">{{ 'Description' | translate }}</span><input class="input input-sm mt-1" [ngModel]="setDescription()" (ngModelChange)="setDescription.set($event)" name="setDescription" /></label>
          </div>
          <p class="label mt-3">{{ 'Attributs membres * (au moins un)' | translate }}</p>
          <div class="mt-1.5 flex flex-wrap gap-2">
            @for (attribute of catalog.attributes(); track attribute.id) {
              <label class="flex items-center gap-1.5 rounded-lg border border-ink-200 px-2 py-1 text-xs text-ink-700">
                <input type="checkbox" [checked]="setAttributeIds().includes(attribute.id)" (change)="toggleSetAttribute(attribute.id, $any($event.target).checked)" />
                {{ attribute.name }} <span class="text-ink-400">{{ attribute.type }}</span>
              </label>
            } @empty {
              <p class="text-xs text-ink-500">{{ 'Aucun attribut disponible — créez-en un ci-dessous d’abord.' | translate }}</p>
            }
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !setName().trim() || setAttributeIds().length === 0" (click)="submitAttributeSet()">{{ setEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (setEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetSetForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Attributs' | translate }}</p></div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[40rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">{{ 'Nom' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Type' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Ordre' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Options' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (attribute of catalog.attributes(); track attribute.id) {
                <tr>
                  <td class="px-4 py-2 font-medium text-ink-900">{{ attribute.name }}</td>
                  <td class="px-4 py-2 text-ink-600">{{ attribute.type }}</td>
                  <td class="px-4 py-2 text-right tabular-nums">{{ attribute.displayOrder ?? 0 }}</td>
                  <td class="max-w-64 px-4 py-2 text-ink-500">
                    <span class="line-clamp-1">{{ optionsSummary(attribute) }}</span>
                  </td>
                  <td class="px-4 py-2 text-right">
                    <button class="btn-ghost btn-xs" type="button" (click)="editAttribute(attribute)">{{ 'Modifier' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteAttribute(attribute)">{{ 'Supprimer' | translate }}</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-4 py-4 text-ink-500">{{ 'Aucun attribut.' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ attrEditingId() ? t('Modifier l’attribut') : t('Nouvel attribut') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-3">
            <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="attrName()" (ngModelChange)="attrName.set($event)" name="attrName" /></label>
            <label class="block">
              <span class="label">{{ 'Type' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="attrType" [ngModel]="attrType()" (ngModelChange)="attrType.set($event)">
                <option value="DROPDOWN">{{ 'Liste déroulante' | translate }}</option>
                <option value="FREETEXT">{{ 'Texte libre' | translate }}</option>
                <option value="COLOR">{{ 'Couleur' | translate }}</option>
                <option value="SIZE">{{ 'Taille' | translate }}</option>
                <option value="NUMERIC">{{ 'Numérique' | translate }}</option>
              </select>
            </label>
            <label class="block"><span class="label">{{ 'Ordre d’affichage' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="attrDisplayOrder()" (ngModelChange)="attrDisplayOrder.set($event)" name="attrDisplayOrder" /></label>
          </div>
          <p class="label mt-3">Options @if (attrEditingId()) { <span class="font-normal text-ink-400">{{ '(l’enregistrement remplace la liste actuelle)' | translate }}</span> }</p>
          <div class="mt-1.5 space-y-1.5">
            @for (option of attrOptions(); track $index; let index = $index) {
              <div class="flex flex-wrap items-center gap-2">
                <input class="input input-sm w-36" [placeholder]="t('Valeur *')" [ngModel]="option.value" (ngModelChange)="setAttrOption(index, 'value', $event)" [name]="'attr-opt-value-' + index" />
                <input class="input input-sm w-36" [placeholder]="t('Libellé')" [ngModel]="option.label" (ngModelChange)="setAttrOption(index, 'label', $event)" [name]="'attr-opt-label-' + index" />
                @if (attrType() === 'COLOR') {
                  <input class="input input-sm w-28 font-mono" placeholder="#RRGGBB" [ngModel]="option.colorHex" (ngModelChange)="setAttrOption(index, 'colorHex', $event)" [name]="'attr-opt-color-' + index" />
                }
                <input class="input input-sm w-24 tabular-nums" type="number" min="0" [placeholder]="t('Ordre')" [ngModel]="option.displayOrder" (ngModelChange)="setAttrOption(index, 'displayOrder', $event)" [name]="'attr-opt-order-' + index" />
                <label class="flex items-center gap-1 text-[11px] text-ink-600"><input type="checkbox" [checked]="option.active" (change)="setAttrOption(index, 'active', $any($event.target).checked)" />{{ 'Active' | translate }}</label>
                <button class="btn-ghost btn-xs text-red-600" type="button" (click)="removeAttrOption(index)">{{ 'Retirer' | translate }}</button>
              </div>
            }
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-ghost btn-xs" type="button" (click)="addAttrOption()">{{ '+ Option' | translate }}</button>
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !attrName().trim()" (click)="submitAttribute()">{{ attrEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (attrEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetAttrForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>

      }

      @if (activeSection() === 'seo') {
      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">{{ 'SEO — slugs & métadonnées' | translate }}</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.seoPage() === 0" (click)="catalog.loadSeoEntries(catalog.seoPage() - 1)">{{ 'Précédent' | translate }}</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="catalog.seoPage() + 1 >= catalog.seoTotalPages()" (click)="catalog.loadSeoEntries(catalog.seoPage() + 1)">{{ 'Suivant' | translate }}</button>
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[44rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">{{ 'Slug' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Entité' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Titre meta' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Noindex' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (entry of catalog.seoEntries(); track entry.id) {
                <tr>
                  <td class="px-4 py-2 font-mono text-[11px] text-ink-800">/p/{{ entry.urlSlug }}</td>
                  <td class="px-4 py-2 text-ink-600">{{ entry.entityType }}<span class="block max-w-40 truncate font-mono text-[10px] text-ink-400">{{ entry.entityId }}</span></td>
                  <td class="max-w-56 truncate px-4 py-2 text-ink-600">{{ entry.metaTitle || '—' }}</td>
                  <td class="px-4 py-2 text-ink-600">{{ entry.noindex ? t('Oui') : t('Non') }}</td>
                  <td class="px-4 py-2 text-right">
                    <button class="btn-ghost btn-xs" type="button" (click)="editSeoEntry(entry)">{{ 'Modifier' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="catalog.saving()" (click)="deleteSeoEntry(entry)">{{ 'Supprimer' | translate }}</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-4 py-4 text-ink-500">{{ 'Aucune métadonnée SEO.' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ catalog.seoPage() + 1 }} / {{ catalog.seoTotalPages() }} · {{ catalog.seoTotalElements() }} {{ 'entrées — les slugs produits se résolvent via /p/' | translate }}{{ '{slug}' }}</p>
        <div class="border-t border-ink-100 p-4">
          <p class="label">{{ seoEditingId() ? t('Modifier l’entrée SEO') : t('Nouvelle entrée SEO') }}</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block">
              <span class="label">{{ 'Type d’entité *' | translate }}</span>
              <select class="input input-sm mt-1 w-full" name="seoEntityType" [ngModel]="seoEntityType()" (ngModelChange)="seoEntityType.set($event)">
                <option value="PRODUCT">{{ 'Produit' | translate }}</option>
                <option value="CATEGORY">{{ 'Catégorie' | translate }}</option>
              </select>
            </label>
            <label class="block"><span class="label">{{ 'ID entité (UUID) *' | translate }}</span><input class="input input-sm mt-1 font-mono" [ngModel]="seoEntityId()" (ngModelChange)="seoEntityId.set($event)" name="seoEntityId" /></label>
            <label class="block">
              <span class="label">{{ 'Slug *' | translate }}</span>
              <span class="mt-1 flex gap-1">
                <input class="input input-sm flex-1 font-mono" [ngModel]="seoSlug()" (ngModelChange)="seoSlug.set($event)" name="seoSlug" />
                <button class="btn-ghost btn-xs" type="button" [disabled]="!seoSlugSource().trim()" (click)="generateSeoSlug()">{{ 'Générer' | translate }}</button>
              </span>
            </label>
            <label class="block"><span class="label">{{ 'Nom source (génération slug)' | translate }}</span><input class="input input-sm mt-1" [placeholder]="t('Nom du produit…')" [ngModel]="seoSlugSource()" (ngModelChange)="seoSlugSource.set($event)" name="seoSlugSource" /></label>
            <label class="block"><span class="label">{{ 'Titre meta (30–60 car. si renseigné)' | translate }}</span><input class="input input-sm mt-1" [ngModel]="seoMetaTitle()" (ngModelChange)="seoMetaTitle.set($event)" name="seoMetaTitle" /></label>
            <label class="block sm:col-span-2"><span class="label">{{ 'Description meta (120–160 car. si renseignée)' | translate }}</span><input class="input input-sm mt-1" [ngModel]="seoMetaDescription()" (ngModelChange)="seoMetaDescription.set($event)" name="seoMetaDescription" /></label>
            <label class="block"><span class="label">{{ 'Mots-clés' | translate }}</span><input class="input input-sm mt-1" [ngModel]="seoKeywords()" (ngModelChange)="seoKeywords.set($event)" name="seoKeywords" /></label>
            <label class="block"><span class="label">{{ 'URL canonique' | translate }}</span><input class="input input-sm mt-1" [ngModel]="seoCanonicalUrl()" (ngModelChange)="seoCanonicalUrl.set($event)" name="seoCanonicalUrl" /></label>
            <label class="block sm:col-span-2"><span class="label">{{ 'Données structurées (JSON)' | translate }}</span><textarea class="input input-sm mt-1 font-mono" rows="2" [ngModel]="seoStructuredData()" (ngModelChange)="seoStructuredData.set($event)" name="seoStructuredData"></textarea></label>
            <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="seoNoindex()" (change)="seoNoindex.set($any($event.target).checked)" />{{ 'Noindex' | translate }}</label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="catalog.saving() || !seoEntityId().trim() || !seoSlug().trim()" (click)="submitSeoEntry()">{{ seoEditingId() ? t('Enregistrer') : t('Créer') }}</button>
            @if (seoEditingId()) {
              <button class="btn-ghost btn-sm" type="button" (click)="resetSeoForm()">{{ 'Annuler' | translate }}</button>
            }
          </div>
        </div>
      </div>
      }
    </div>
  `
})
export class B2bCatalogComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly catalog = inject(AdminCatalogService);
  readonly localeService = inject(LocaleService);
  private readonly auth = inject(AuthService);
  private readonly mediaApi = inject(MediaApiService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly query = signal('');
  readonly activeSection = signal<CatalogSectionId>('products');
  readonly sections: CatalogSection[] = [
    { id: 'products', label: 'Produits', icon: 'box' },
    { id: 'categories', label: 'Catégories', icon: 'file' },
    { id: 'brands', label: 'Marques', icon: 'tag' },
    { id: 'tags', label: 'Tags', icon: 'tag' },
    { id: 'attributes', label: 'Attributs', icon: 'settings' },
    { id: 'seo', label: 'SEO', icon: 'search' }
  ];
  readonly scheduleProduct = signal<ProductDto | null>(null);
  readonly scheduledAt = signal('');
  readonly catEditingId = signal('');
  readonly catName = signal('');
  readonly catDescription = signal('');
  readonly catDisplayOrder = signal<number | null>(null);
  readonly catParentId = signal('');
  readonly moveCategory = signal<CategoryHierarchyDto | null>(null);
  readonly moveParentId = signal('');
  readonly deleteCategoryTarget = signal<CategoryHierarchyDto | null>(null);
  readonly deleteChildren = signal(false);
  readonly brandEditingId = signal('');
  readonly brandName = signal('');
  readonly brandSlug = signal('');
  readonly brandDescription = signal('');
  readonly brandLogoUrl = signal('');
  readonly brandWebsite = signal('');
  readonly brandDisplayOrder = signal<number | null>(null);
  readonly brandActive = signal(true);
  readonly groupEditingId = signal('');
  readonly groupName = signal('');
  readonly groupSlug = signal('');
  readonly groupDisplayOrder = signal<number | null>(null);
  readonly tagEditingId = signal('');
  readonly tagName = signal('');
  readonly tagSlug = signal('');
  readonly tagGroupId = signal('');
  readonly tagDisplayOrder = signal<number | null>(null);
  readonly setEditingId = signal('');
  readonly setName = signal('');
  readonly setDescription = signal('');
  readonly setAttributeIds = signal<string[]>([]);
  readonly attrEditingId = signal('');
  readonly attrName = signal('');
  readonly attrType = signal<AttributeType>('DROPDOWN');
  readonly attrDisplayOrder = signal<number | null>(null);
  readonly attrOptions = signal<AttributeOptionDraft[]>([]);
  readonly seoEditingId = signal('');
  readonly seoEntityType = signal<SeoMetadataDtoRequest["entityType"]>('PRODUCT');
  readonly seoEntityId = signal('');
  readonly seoSlug = signal('');
  readonly seoSlugSource = signal('');
  readonly seoMetaTitle = signal('');
  readonly seoMetaDescription = signal('');
  readonly seoKeywords = signal('');
  readonly seoCanonicalUrl = signal('');
  readonly seoStructuredData = signal('');
  readonly seoNoindex = signal(false);
  readonly mediaCategory = signal<CategoryHierarchyDto | null>(null);
  readonly cmFile = signal<File | null>(null);
  readonly cmUploadType = signal<MediaAssetDto["fileType"]>('IMAGE');
  readonly cmUploadCaption = signal('');
  readonly cmUploadPrimary = signal(false);
  readonly cmAttachId = signal('');
  readonly cmAttachCaption = signal('');
  readonly cmAttachPrimary = signal(false);
  readonly productFormOpen = signal(false);
  readonly productEditingId = signal('');
  readonly prodName = signal('');
  readonly prodSku = signal('');
  readonly prodBrandId = signal('');
  readonly prodStatus = signal<ProductDto["status"]>('DRAFT');
  readonly prodCurrency = signal('EUR');
  readonly prodPriceMajor = signal<number | null>(null);
  readonly prodCostMajor = signal<number | null>(null);
  readonly prodTaxCode = signal('');
  readonly prodStock = signal<number | null>(null);
  readonly prodMinOrderQuantity = signal<number | null>(null);
  readonly prodQuantityStep = signal<number | null>(null);
  readonly prodTaxRate = signal<number | null>(null);
  readonly prodDescription = signal('');
  readonly prodAttributeSetId = signal('');
  readonly prodTags = signal('');
  readonly prodWeightKg = signal<number | null>(null);
  readonly prodDisplayOrder = signal<number | null>(null);
  readonly prodPackagingUnit = signal('');
  readonly prodPackagingLabel = signal('');
  readonly prodUnitsPerPackaging = signal<number | null>(null);
  readonly prodWidthCm = signal<number | null>(null);
  readonly prodDepthCm = signal<number | null>(null);
  readonly prodHeightCm = signal<number | null>(null);
  readonly prodCategoryIds = signal<string[]>([]);
  readonly prodFeatured = signal(false);
  readonly prodBestSeller = signal(false);
  readonly prodNewArrival = signal(false);
  private readonly preservedAttributeValues = signal<Array<{ attributeId: string; value: string }>>([]);
  readonly prodTranslations = signal<TranslationRow[]>([]);
  readonly catTranslations = signal<TranslationRow[]>([]);
  readonly translationLocales = computed(() => {
    const loaded = this.localeService.locales();
    return loaded.length ? loaded : FALLBACK_LOCALES;
  });
  private readonly preservedDocuments = signal<Array<{ mediaId: string; title: string; type: ProductDocumentDto["type"]; code?: string | null }>>([]);
  readonly variantProduct = signal<ProductDto | null>(null);
  readonly varEditingId = signal('');
  readonly varSku = signal('');
  readonly varBarcode = signal('');
  readonly varPriceMajor = signal<number | null>(null);
  readonly varStock = signal<number | null>(null);
  readonly varMinOrderQuantity = signal<number | null>(null);
  readonly varQuantityStep = signal<number | null>(null);
  readonly varWeightKg = signal<number | null>(null);
  readonly varDisplayOrder = signal<number | null>(null);
  readonly varIsActive = signal(true);
  readonly varAttrs = signal<Array<{ attributeId: string; value: string }>>([]);
  readonly mediaProduct = signal<ProductDto | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly uploadType = signal<MediaAssetDto["fileType"]>('IMAGE');
  readonly uploadAlt = signal('');
  readonly uploadCaption = signal('');
  readonly uploadLink = signal(true);
  readonly uploadPrimary = signal(false);
  readonly lastUploaded = signal<MediaAssetDto | null>(null);
  readonly attachMediaId = signal('');
  readonly attachCaption = signal('');
  readonly attachPrimary = signal(false);
  readonly docType = signal<ProductDocumentDto["type"]>('COMPLIANCE_CERTIFICATE');
  readonly docTitle = signal('');
  readonly docCode = signal('');
  readonly docMediaId = signal('');
  readonly mediaLibrary = signal<MediaAssetDto[]>([]);
  readonly libraryType = signal<MediaAssetDto["fileType"]>('IMAGE');
  readonly vdocType = signal<ProductDocumentDto["type"]>('COMPLIANCE_CERTIFICATE');
  readonly vdocTitle = signal('');
  readonly vdocCode = signal('');
  readonly vdocMediaId = signal('');

  readonly editingVariant = computed(() => this.catalog.variants().find((variant) => variant.id === this.varEditingId()) ?? null);
  readonly isSuperAdmin = computed(() => this.auth.hasAnyRole(['ROLE_SUPER_ADMIN']));
  readonly importFile = signal<File | null>(null);
  readonly importResult = signal<ImportResultDto | null>(null);

  readonly variantSetAttributes = computed(() => {
    const setId = this.variantProduct()?.attributeSetId;
    if (!setId) return [];
    return this.catalog.attributeSets().find((set) => set.id === setId)?.attributes ?? [];
  });

  readonly sortedVariants = computed(() =>
    [...this.catalog.variants()].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.sku.localeCompare(b.sku))
  );

  readonly sortedGroups = computed(() =>
    [...this.catalog.tagGroups()].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name))
  );

  readonly orphanTags = computed(() => {
    const ids = new Set(this.catalog.tagGroups().map((group) => group.id));
    return this.catalog.tags().filter((tag) => !ids.has(tag.groupId));
  });

  readonly flatCategories = computed(() => {
    const flat: Array<CategoryHierarchyDto & { depth: number }> = [];
    const walk = (nodes: CategoryHierarchyDto[], depth: number): void => {
      for (const node of nodes) {
        flat.push({ ...node, depth });
        if (node.children?.length) walk(node.children, depth + 1);
      }
    };
    walk(this.catalog.categoryTree(), 0);
    return flat;
  });

  readonly visibleProducts = computed(() => {
    const query = this.query().trim().toLowerCase();
    const items = this.catalog.products();
    if (!query) return items;
    return items.filter(
      (product) => product.name.toLowerCase().includes(query) || (product.sku ?? '').toLowerCase().includes(query)
    );
  });

  constructor() {
    this.localeService.load();
    this.catalog.load();
    this.catalog.loadCategoryTree();
    this.catalog.loadBrands();
    this.catalog.loadTagGroups();
    this.catalog.loadTags();
    this.catalog.loadAttributeSets();
    this.catalog.loadAttributes();
    this.catalog.loadSeoEntries();
  }

  private emptyTranslationRows(): TranslationRow[] {
    return this.translationLocales().map((locale) => ({ locale: locale.code, name: '', description: '' }));
  }

  private buildTranslationRows(
    translations?: Array<{ locale?: string | null; name?: string | null; description?: string | null }> | null
  ): TranslationRow[] {
    const rows = this.emptyTranslationRows();
    for (const row of rows) {
      const match = (translations ?? []).find(
        (item) => (item.locale ?? '').toLowerCase().split('-')[0] === row.locale.toLowerCase()
      );
      if (match) {
        row.name = match.name ?? '';
        row.description = match.description ?? '';
      }
    }
    for (const item of translations ?? []) {
      const code = (item.locale ?? '').trim();
      if (!code) continue;
      const language = code.toLowerCase().split('-')[0];
      if (!rows.some((row) => row.locale.toLowerCase().split('-')[0] === language)) {
        rows.push({ locale: language, name: item.name ?? '', description: item.description ?? '' });
      }
    }
    return rows;
  }

  private translationPayload(rows: TranslationRow[]): Array<{ locale: string; name: string; description: string | null }> {
    return rows
      .map((row) => ({
        locale: row.locale.trim(),
        name: row.name.trim(),
        description: row.description.trim() || null
      }))
      .filter((row) => row.locale && row.name);
  }

  updateProdTranslation(locale: string, field: 'name' | 'description', value: string): void {
    this.prodTranslations.update((rows) =>
      rows.map((row) => (row.locale === locale ? { ...row, [field]: value } : row))
    );
  }

  updateCatTranslation(locale: string, field: 'name' | 'description', value: string): void {
    this.catTranslations.update((rows) =>
      rows.map((row) => (row.locale === locale ? { ...row, [field]: value } : row))
    );
  }

  selectSection(id: CatalogSectionId): void {
    this.activeSection.set(id);
  }

  sectionCount(id: CatalogSectionId): number {
    switch (id) {
      case 'products':
        return this.catalog.totalElements();
      case 'categories':
        return this.flatCategories().length;
      case 'brands':
        return this.catalog.brands().length;
      case 'tags':
        return this.catalog.tags().length;
      case 'attributes':
        return this.catalog.attributes().length;
      case 'seo':
        return this.catalog.seoTotalElements();
    }
  }

  editSeoEntry(entry: SeoMetadataDto): void {
    this.seoEditingId.set(entry.id);
    this.seoEntityType.set(entry.entityType);
    this.seoEntityId.set(entry.entityId);
    this.seoSlug.set(entry.urlSlug);
    this.seoMetaTitle.set(entry.metaTitle ?? '');
    this.seoMetaDescription.set(entry.metaDescription ?? '');
    this.seoKeywords.set(entry.keywords ?? '');
    this.seoCanonicalUrl.set(entry.canonicalUrl ?? '');
    this.seoStructuredData.set(entry.structuredData ?? '');
    this.seoNoindex.set(entry.noindex ?? false);
  }

  resetSeoForm(): void {
    this.seoEditingId.set('');
    this.seoEntityType.set('PRODUCT');
    this.seoEntityId.set('');
    this.seoSlug.set('');
    this.seoSlugSource.set('');
    this.seoMetaTitle.set('');
    this.seoMetaDescription.set('');
    this.seoKeywords.set('');
    this.seoCanonicalUrl.set('');
    this.seoStructuredData.set('');
    this.seoNoindex.set(false);
  }

  generateSeoSlug(): void {
    const source = this.seoSlugSource().trim();
    if (!source) return;
    this.catalog.generateSeoSlug(source).subscribe({
      next: (slug) => this.seoSlug.set(slug),
      error: (error: unknown) => this.toast.error(tr("Génération impossible"), apiErrorMessage(error))
    });
  }

  submitSeoEntry(): void {
    if (!this.seoEntityId().trim() || !this.seoSlug().trim()) return;
    const metaTitle = this.seoMetaTitle().trim();
    const metaDescription = this.seoMetaDescription().trim();
    if (metaTitle && (metaTitle.length < 30 || metaTitle.length > 60)) {
      this.toast.error(tr("Titre meta invalide"), tr("30 à 60 caractères lorsqu’il est renseigné (validation serveur)."));
      return;
    }
    if (metaDescription && (metaDescription.length < 120 || metaDescription.length > 160)) {
      this.toast.error(tr("Description meta invalide"), tr("120 à 160 caractères lorsqu’elle est renseignée (validation serveur)."));
      return;
    }
    const body: SeoMetadataDtoRequest = {
      entityType: this.seoEntityType(),
      entityId: this.seoEntityId().trim(),
      urlSlug: this.seoSlug().trim(),
      metaTitle: this.seoMetaTitle().trim() || null,
      metaDescription: this.seoMetaDescription().trim() || null,
      keywords: this.seoKeywords().trim() || null,
      canonicalUrl: this.seoCanonicalUrl().trim() || null,
      structuredData: this.seoStructuredData().trim() || null,
      noindex: this.seoNoindex()
    };
    const editingId = this.seoEditingId();
    const request$ = editingId ? this.catalog.updateSeoEntry(editingId, body) : this.catalog.createSeoEntry(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Entrée SEO mise à jour.") : tr("Entrée SEO créée."));
        this.resetSeoForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteSeoEntry(entry: SeoMetadataDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer cette entrée SEO ?")))) return;
    this.catalog.deleteSeoEntry(entry.id).subscribe({
      next: () => {
        if (this.seoEditingId() === entry.id) this.resetSeoForm();
        this.toast.success(tr("Entrée SEO supprimée."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  optionsSummary(attribute: AttributeDto): string {
    const options = attribute.options ?? [];
    if (options.length === 0) return '—';
    return options.map((option) => option.label || option.value).join(', ');
  }

  editAttributeSet(set: AttributeSetDto): void {
    this.setEditingId.set(set.id);
    this.setName.set(set.name ?? '');
    this.setDescription.set(set.description ?? '');
    this.setAttributeIds.set((set.attributes ?? []).map((attribute) => attribute.id));
  }

  resetSetForm(): void {
    this.setEditingId.set('');
    this.setName.set('');
    this.setDescription.set('');
    this.setAttributeIds.set([]);
  }

  toggleSetAttribute(id: string, checked: boolean): void {
    this.setAttributeIds.update((ids) => (checked ? [...new Set([...ids, id])] : ids.filter((item) => item !== id)));
  }

  submitAttributeSet(): void {
    if (!this.setName().trim() || this.setAttributeIds().length === 0) return;
    const editingId = this.setEditingId();
    const request$ = editingId
      ? this.catalog.updateAttributeSet(editingId, this.setName().trim(), this.setDescription().trim() || null, this.setAttributeIds())
      : this.catalog.createAttributeSet(this.setName().trim(), this.setDescription().trim() || null, this.setAttributeIds());
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Set mis à jour.") : tr("Set créé."));
        this.resetSetForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteAttributeSet(set: AttributeSetDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce jeu d’attributs ?")))) return;
    this.catalog.deleteAttributeSet(set.id).subscribe({
      next: () => {
        if (this.setEditingId() === set.id) this.resetSetForm();
        this.toast.success(tr("Set supprimé."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  editAttribute(attribute: AttributeDto): void {
    this.attrEditingId.set(attribute.id);
    this.attrName.set(attribute.name ?? '');
    this.attrType.set(attribute.type);
    this.attrDisplayOrder.set(attribute.displayOrder ?? null);
    this.attrOptions.set(
      (attribute.options ?? []).map((option) => ({
        value: option.value ?? '',
        label: option.label ?? '',
        colorHex: option.colorHex ?? '',
        displayOrder: option.displayOrder ?? null,
        active: option.active ?? true
      }))
    );
  }

  resetAttrForm(): void {
    this.attrEditingId.set('');
    this.attrName.set('');
    this.attrType.set('DROPDOWN');
    this.attrDisplayOrder.set(null);
    this.attrOptions.set([]);
  }

  addAttrOption(): void {
    this.attrOptions.update((options) => [...options, { value: '', label: '', colorHex: '', displayOrder: null, active: true }]);
  }

  removeAttrOption(index: number): void {
    this.attrOptions.update((options) => options.filter((_, i) => i !== index));
  }

  setAttrOption(index: number, field: keyof AttributeOptionDraft, value: string | number | boolean): void {
    this.attrOptions.update((options) =>
      options.map((option, i) =>
        i === index
          ? { ...option, [field]: field === "displayOrder" ? (value === '' ? null : Number(value)) : value }
          : option
      )
    );
  }

  submitAttribute(): void {
    if (!this.attrName().trim()) return;
    const options = this.attrOptions()
      .filter((option) => option.value.trim())
      .map((option) => ({
        attributeId: this.attrEditingId() || '',
        value: option.value.trim(),
        label: option.label.trim() || null,
        colorHex: this.attrType() === 'COLOR' && option.colorHex.trim() ? option.colorHex.trim() : null,
        displayOrder: option.displayOrder ?? undefined,
        active: option.active
      }));
    const body = {
      name: this.attrName().trim(),
      type: this.attrType(),
      displayOrder: this.attrDisplayOrder() ?? undefined,
      options
    };
    const editingId = this.attrEditingId();
    const request$ = editingId ? this.catalog.updateAttribute(editingId, body) : this.catalog.createAttribute(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Attribut mis à jour.") : tr("Attribut créé."));
        this.resetAttrForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  exportProducts(format: "csv" | "xlsx" | "json"): void {
    this.catalog.exportProducts(format).subscribe({
      next: (blob) => downloadBlob(blob, `${"holyeye-produits."}${format}`),
      error: (error: unknown) => this.toast.error(tr("Export impossible"), apiErrorMessage(error))
    });
  }

  onImportFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.importFile.set(input.files?.[0] ?? null);
    this.importResult.set(null);
  }

  submitImport(): void {
    const file = this.importFile();
    if (!file) return;
    this.catalog.importProducts(file).subscribe({
      next: (result) => {
        this.importResult.set(result);
        this.importFile.set(null);
        this.toast.success(`${tr("Import terminé :")} ${result.imported} ${tr("produit(s).")}`);
      },
      error: (error: unknown) => this.toast.error(tr("Import impossible"), apiErrorMessage(error))
    });
  }

  exportTemplate(): void {
    this.catalog.exportImportTemplate().subscribe({
      next: (blob) => downloadBlob(blob, "holyeye-modele-import.csv"),
      error: (error: unknown) => this.toast.error(tr("Téléchargement impossible"), apiErrorMessage(error))
    });
  }

  startCreateProduct(): void {
    this.resetProductForm();
    this.productFormOpen.set(true);
    this.scrollToProductForm();
  }

  startEditProduct(product: ProductDto): void {
    if (!product.id) return;
    // Open immediately with row data so the action always gives visible feedback.
    this.populateProductForm(product);
    this.productFormOpen.set(true);
    this.scrollToProductForm();

    const requestedId = product.id;
    this.catalog.getProduct(requestedId).subscribe({
      next: (full) => {
        // Ignore stale responses if the user started editing another product.
        if (this.productEditingId() !== requestedId) return;
        this.populateProductForm(full);
        this.productFormOpen.set(true);
      },
      error: (error: unknown) => this.toast.error(tr("Chargement du produit impossible"), apiErrorMessage(error))
    });
  }

  private populateProductForm(product: ProductDto): void {
    this.productEditingId.set(product.id ?? '');
    this.prodName.set(product.name ?? '');
    this.prodSku.set(product.sku ?? '');
    this.prodBrandId.set(product.brandId ?? '');
    this.prodStatus.set(product.status ?? 'DRAFT');
    this.prodCurrency.set(product.currency ?? 'EUR');
    this.prodPriceMajor.set(minorToMajor(product.priceMinor, product.currency) ?? null);
    this.prodCostMajor.set(minorToMajor(product.costPriceMinor, product.currency) ?? null);
    this.prodTaxCode.set(product.taxCode ?? '');
    this.prodStock.set(product.stock ?? null);
    this.prodMinOrderQuantity.set(product.minOrderQuantity ?? null);
    this.prodQuantityStep.set(product.quantityStep ?? null);
    this.prodTaxRate.set(product.taxRate ?? null);
    this.prodDescription.set(product.description ?? '');
    this.prodAttributeSetId.set(product.attributeSetId ?? '');
    this.prodTags.set((product.tags ?? []).join(', '));
    this.prodWeightKg.set(product.weightKg ?? null);
    this.prodDisplayOrder.set(product.displayOrder ?? null);
    this.prodPackagingUnit.set(product.packagingUnit ?? '');
    this.prodPackagingLabel.set(product.packagingLabel ?? '');
    this.prodUnitsPerPackaging.set(product.unitsPerPackaging ?? null);
    this.prodWidthCm.set(product.widthCm ?? null);
    this.prodDepthCm.set(product.depthCm ?? null);
    this.prodHeightCm.set(product.heightCm ?? null);
    this.prodCategoryIds.set(product.categoryIds ?? []);
    this.prodFeatured.set(product.featured ?? false);
    this.prodBestSeller.set(product.bestSeller ?? false);
    this.prodNewArrival.set(product.newArrival ?? false);
    // The update endpoint clears attribute values / translations when the
    // payload omits them, so they are round-tripped unchanged. Only overwrite
    // these when the source payload actually includes them (detail GET), not
    // when opening from a lightweight list row.
    if (product.attributeValues !== undefined) {
      this.preservedAttributeValues.set((product.attributeValues ?? []).map((item) => ({ attributeId: item.attributeId, value: item.value })));
    }
    this.prodTranslations.set(this.buildTranslationRows(product.translations ?? []));
    if (product.documents !== undefined) {
      this.preservedDocuments.set((product.documents ?? []).map((item) => ({ mediaId: item.mediaId, title: item.title, type: item.type, code: item.code ?? null })));
    }
  }

  private scrollToProductForm(): void {
    this.scrollToPanel("product-form");
  }

  private scrollToPanel(id: string): void {
    if (typeof document === 'undefined') return;
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  resetProductForm(): void {
    this.productFormOpen.set(false);
    this.productEditingId.set('');
    this.prodName.set('');
    this.prodSku.set('');
    this.prodBrandId.set('');
    this.prodStatus.set('DRAFT');
    this.prodCurrency.set('EUR');
    this.prodPriceMajor.set(null);
    this.prodCostMajor.set(null);
    this.prodTaxCode.set('');
    this.prodStock.set(null);
    this.prodMinOrderQuantity.set(null);
    this.prodQuantityStep.set(null);
    this.prodTaxRate.set(null);
    this.prodDescription.set('');
    this.prodAttributeSetId.set('');
    this.prodTags.set('');
    this.prodWeightKg.set(null);
    this.prodDisplayOrder.set(null);
    this.prodPackagingUnit.set('');
    this.prodPackagingLabel.set('');
    this.prodUnitsPerPackaging.set(null);
    this.prodWidthCm.set(null);
    this.prodDepthCm.set(null);
    this.prodHeightCm.set(null);
    this.prodCategoryIds.set([]);
    this.prodFeatured.set(false);
    this.prodBestSeller.set(false);
    this.prodNewArrival.set(false);
    this.preservedAttributeValues.set([]);
    this.prodTranslations.set(this.emptyTranslationRows());
    this.preservedDocuments.set([]);
  }

  toggleProdCategory(id: string, checked: boolean): void {
    this.prodCategoryIds.update((ids) => (checked ? [...new Set([...ids, id])] : ids.filter((item) => item !== id)));
  }

  submitProduct(): void {
    if (!this.prodName().trim() || this.prodPriceMajor() == null) return;
    const currency = this.prodCurrency().trim().toUpperCase() || 'EUR';
    const editingId = this.productEditingId();
    const body = {
      name: this.prodName().trim(),
      sku: this.prodSku().trim() || null,
      brandId: this.prodBrandId() || null,
      currency,
      priceMinor: majorToMinor(Number(this.prodPriceMajor()), currency) ?? 0,
      costPriceMinor: this.prodCostMajor() != null ? (majorToMinor(Number(this.prodCostMajor()), currency) ?? undefined) : undefined,
      description: this.prodDescription().trim() || null,
      stock: this.prodStock() ?? undefined,
      minOrderQuantity: this.prodMinOrderQuantity() ?? undefined,
      quantityStep: this.prodQuantityStep() ?? undefined,
      taxRate: this.prodTaxRate() ?? undefined,
      taxCode: this.prodTaxCode().trim() || null,
      status: this.prodStatus(),
      attributeSetId: this.prodAttributeSetId() || null,
      categoryIds: this.prodCategoryIds(),
      tags: this.prodTags().split(',').map((tag) => tag.trim()).filter(Boolean),
      featured: this.prodFeatured(),
      bestSeller: this.prodBestSeller(),
      newArrival: this.prodNewArrival(),
      weightKg: this.prodWeightKg() ?? undefined,
      widthCm: this.prodWidthCm() ?? undefined,
      depthCm: this.prodDepthCm() ?? undefined,
      heightCm: this.prodHeightCm() ?? undefined,
      packagingUnit: this.prodPackagingUnit().trim() || null,
      packagingLabel: this.prodPackagingLabel().trim() || null,
      unitsPerPackaging: this.prodUnitsPerPackaging() ?? undefined,
      displayOrder: this.prodDisplayOrder() ?? undefined,
      translations: this.translationPayload(this.prodTranslations()),
      ...(editingId
        ? {
            attributeValues: this.preservedAttributeValues(),
            documents: this.preservedDocuments()
          }
        : {})
    };
    const request$ = editingId ? this.catalog.updateProduct(editingId, body) : this.catalog.createProduct(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Produit mis à jour.") : tr("Produit créé."));
        this.resetProductForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  readonly tierProduct = signal<ProductDto | null>(null);
  readonly tierRows = signal<{ minQuantity: number | null; discountPercent: number | null }[]>([]);
  readonly tierError = signal('');

  openPriceTiers(product: ProductDto): void {
    if (!product.id) return;
    this.tierProduct.set(product);
    this.tierRows.set([]);
    this.tierError.set('');
    this.scrollToPanel("tiers-panel");
    this.catalog.listPriceTiers(product.id).subscribe({
      next: (tiers) => {
        if (this.tierProduct()?.id !== product.id) return;
        this.tierRows.set(tiers.map((tier) => ({ minQuantity: tier.minQuantity ?? null, discountPercent: tier.discountPercent ?? null })));
      },
      error: (error: unknown) => this.toast.error(tr("Chargement des paliers impossible"), apiErrorMessage(error))
    });
  }

  closePriceTiers(): void {
    this.tierProduct.set(null);
    this.tierRows.set([]);
    this.tierError.set('');
  }

  addTierRow(): void {
    this.tierRows.update((rows) => [...rows, { minQuantity: null, discountPercent: null }]);
  }

  removeTierRow(index: number): void {
    this.tierRows.update((rows) => rows.filter((_, i) => i !== index));
  }

  setTierField(index: number, field: 'minQuantity' | 'discountPercent', value: number | null): void {
    this.tierRows.update((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value === null || value === ('' as unknown) ? null : Number(value) } : row)));
  }

  savePriceTiers(): void {
    const product = this.tierProduct();
    if (!product?.id) return;
    const check = validatePriceTiers(this.tierRows());
    this.tierError.set(check.error ?? '');
    if (check.error) return;
    this.catalog.replacePriceTiers(product.id, check.tiers).subscribe({
      next: () => this.toast.success(tr("Paliers enregistrés.")),
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  openVariants(product: ProductDto): void {
    if (!product.id) return;
    this.variantProduct.set(product);
    this.resetVariantForm();
    this.catalog.loadVariants(product.id);
    this.scrollToPanel("variants-panel");
    this.catalog.getProduct(product.id).subscribe({
      next: (full) => {
        if (this.variantProduct()?.id !== product.id) return;
        this.variantProduct.set(full);
      },
      error: (error: unknown) => this.toast.error(tr("Chargement du produit impossible"), apiErrorMessage(error))
    });
  }

  closeVariants(): void {
    this.variantProduct.set(null);
    this.catalog.variantProductId.set('');
    this.catalog.variants.set([]);
    this.resetVariantForm();
  }

  variantAttributesLabel(variant: ProductVariantDto): string {
    const values = variant.attributeValues ?? [];
    if (values.length === 0) return tr("Sans attribut");
    return values
      .map((item) => {
        const attribute = this.catalog.attributes().find((candidate) => candidate.id === item.attributeId);
        const name = attribute?.name ?? item.attributeId;
        const option = attribute?.options?.find((candidate) => candidate.value === item.attributeValue);
        return `${name} : ${option?.label || item.attributeValue}`;
      })
      .join(' · ');
  }

  optionsForAttribute(attributeId: string) {
    return this.variantSetAttributes().find((attribute) => attribute.id === attributeId)?.options ?? [];
  }

  addVarAttr(): void {
    this.varAttrs.update((rows) => [...rows, { attributeId: '', value: '' }]);
  }

  removeVarAttr(index: number): void {
    this.varAttrs.update((rows) => rows.filter((_, i) => i !== index));
  }

  setVarAttr(index: number, field: "attributeId" | "value", value: string): void {
    this.varAttrs.update((rows) =>
      rows.map((row, i) => {
        if (i !== index) return row;
        return field === "attributeId" ? { attributeId: value, value: row.value } : { ...row, value };
      })
    );
  }

  resetVariantForm(): void {
    this.varEditingId.set('');
    this.varSku.set('');
    this.varBarcode.set('');
    this.varPriceMajor.set(null);
    this.varStock.set(null);
    this.varMinOrderQuantity.set(null);
    this.varQuantityStep.set(null);
    this.varWeightKg.set(null);
    this.varDisplayOrder.set(null);
    this.varIsActive.set(true);
    this.varAttrs.set([]);
  }

  editVariant(variant: ProductVariantDto): void {
    this.varEditingId.set(variant.id);
    this.varSku.set(variant.sku ?? '');
    this.varBarcode.set(variant.barcode ?? '');
    this.varPriceMajor.set(minorToMajor(variant.priceMinor, variant.currency ?? this.variantProduct()?.currency) ?? null);
    this.varStock.set(variant.stock ?? null);
    this.varMinOrderQuantity.set(variant.minOrderQuantity ?? null);
    this.varQuantityStep.set(variant.quantityStep ?? null);
    this.varWeightKg.set(variant.weightKg ?? null);
    this.varDisplayOrder.set(variant.displayOrder ?? null);
    this.varIsActive.set(variant.isActive ?? true);
    this.varAttrs.set((variant.attributeValues ?? []).map((item) => ({ attributeId: item.attributeId, value: item.attributeValue })));
  }

  submitVariant(product: ProductDto): void {
    if (!product.id || !this.varSku().trim()) return;
    const currency = product.currency;
    const body = {
      sku: this.varSku().trim(),
      barcode: this.varBarcode().trim() || null,
      priceMinor: this.varPriceMajor() != null ? (majorToMinor(Number(this.varPriceMajor()), currency) ?? undefined) : undefined,
      stock: this.varStock() ?? undefined,
      minOrderQuantity: this.varMinOrderQuantity() ?? undefined,
      quantityStep: this.varQuantityStep() ?? undefined,
      weightKg: this.varWeightKg() ?? undefined,
      displayOrder: this.varDisplayOrder() ?? undefined,
      isActive: this.varIsActive(),
      attributeValues: this.varAttrs()
        .filter((row) => row.attributeId && row.value.trim())
        .map((row) => ({ attributeId: row.attributeId, attributeValue: row.value.trim() }))
    };
    const editingId = this.varEditingId();
    const request$ = editingId ? this.catalog.updateVariant(editingId, body) : this.catalog.createVariant(product.id, body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Variante mise à jour.") : tr("Variante créée."));
        this.resetVariantForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  moveVariant(variantId: string, direction: -1 | 1): void {
    const product = this.variantProduct();
    if (!product?.id) return;
    const variants = this.sortedVariants();
    const index = variants.findIndex((variant) => variant.id === variantId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= variants.length) return;
    const ids = variants.map((variant) => variant.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.catalog.reorderVariants(product.id, ids).subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  submitVariantDocument(variant: ProductVariantDto): void {
    if (!this.vdocTitle().trim() || !this.vdocMediaId().trim()) return;
    this.catalog
      .addVariantDocument(variant.id, {
        type: this.vdocType(),
        title: this.vdocTitle().trim(),
        code: this.vdocCode().trim() || undefined,
        mediaId: this.vdocMediaId().trim()
      })
      .subscribe({
        next: () => {
          this.vdocTitle.set('');
          this.vdocCode.set('');
          this.vdocMediaId.set('');
          this.toast.success(tr("Document ajouté à la variante."));
        },
        error: (error: unknown) => this.toast.error(tr("Ajout impossible"), apiErrorMessage(error))
      });
  }

  async deleteVariantDocument(document: ProductDocumentDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce document ?")))) return;
    this.catalog.deleteVariantDocument(document.id).subscribe({
      next: () => this.toast.success(tr("Document supprimé.")),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  syncProducts(): void {
    this.catalog.syncProducts().subscribe({
      next: (message) => this.toast.success(tr("Synchronisation terminée."), message || undefined),
      error: (error: unknown) => this.toast.error(tr("Synchronisation impossible"), apiErrorMessage(error))
    });
  }

  async deleteVariant(variant: ProductVariantDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer cette variante ?")))) return;
    this.catalog.deleteVariant(variant.id).subscribe({
      next: () => {
        if (this.varEditingId() === variant.id) this.resetVariantForm();
        this.toast.success(tr("Variante supprimée."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  loadMediaLibrary(): void {
    this.mediaApi.listByType(this.libraryType()).subscribe({
      next: (assets) => this.mediaLibrary.set(assets ?? []),
      error: (error: unknown) => {
        this.mediaLibrary.set([]);
        this.toast.error(tr("Bibliothèque indisponible"), apiErrorMessage(error));
      }
    });
  }

  mediaLibraryLabel(asset: MediaAssetDto): string {
    return `${asset.fileName} (${asset.id})`;
  }

  openMedia(product: ProductDto): void {
    if (!product.id) return;
    this.mediaProduct.set(product);
    this.lastUploaded.set(null);
    this.selectedFile.set(null);
    this.catalog.loadProductMedia(product.id);
    this.loadMediaLibrary();
    this.scrollToPanel("media-panel");
    this.catalog.getProduct(product.id).subscribe({
      next: (full) => {
        if (this.mediaProduct()?.id !== product.id) return;
        this.mediaProduct.set(full);
      },
      error: (error: unknown) => this.toast.error(tr("Chargement du produit impossible"), apiErrorMessage(error))
    });
  }

  closeMedia(): void {
    this.mediaProduct.set(null);
    this.catalog.mediaProductId.set('');
    this.catalog.productMedia.set([]);
    this.catalog.productDocuments.set([]);
  }

  onMediaFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile.set(file);
    // The API only accepts DOCUMENT media as product documents: follow the file type by default.
    if (file?.type.startsWith('image/')) this.uploadType.set('IMAGE');
    else if (file?.type === 'application/pdf') this.uploadType.set('DOCUMENT');
  }

  submitUpload(product: ProductDto): void {
    const file = this.selectedFile();
    if (!file || !product.id) return;
    this.catalog.uploadMedia(file, this.uploadType(), this.uploadAlt().trim() || undefined).subscribe({
      next: (uploaded) => {
        this.lastUploaded.set(uploaded);
        this.selectedFile.set(null);
        if (!this.uploadLink()) {
          this.toast.success(tr("Fichier téléversé."), uploaded.fileName);
          return;
        }
        this.catalog
          .addMediaToProduct(product.id as string, uploaded.id, { isPrimary: this.uploadPrimary(), caption: this.uploadCaption().trim() || undefined })
          .subscribe({
            next: () => this.toast.success(tr("Fichier téléversé et lié au produit.")),
            error: (error: unknown) => this.toast.error(tr("Liaison impossible"), apiErrorMessage(error))
          });
      },
      error: (error: unknown) => this.toast.error(tr("Téléversement impossible"), apiErrorMessage(error))
    });
  }

  submitAttach(product: ProductDto): void {
    if (!product.id || !this.attachMediaId().trim()) return;
    this.catalog
      .addMediaToProduct(product.id, this.attachMediaId().trim(), { isPrimary: this.attachPrimary(), caption: this.attachCaption().trim() || undefined })
      .subscribe({
        next: () => {
          this.attachMediaId.set('');
          this.attachCaption.set('');
          this.toast.success(tr("Média lié au produit."));
        },
        error: (error: unknown) => this.toast.error(tr("Liaison impossible"), apiErrorMessage(error))
      });
  }

  updateMediaCaption(item: ProductMediaDto, event: Event): void {
    const caption = (event.target as HTMLInputElement).value;
    if ((caption || null) === (item.caption ?? null)) return;
    this.catalog.updateProductMedia(item.id, { caption: caption || undefined }).subscribe({
      error: (error: unknown) => this.toast.error(tr("Légende non enregistrée"), apiErrorMessage(error))
    });
  }

  setPrimaryMedia(item: ProductMediaDto): void {
    this.catalog.updateProductMedia(item.id, { isPrimary: true }).subscribe({
      next: () => this.toast.success(tr("Média principal défini.")),
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  moveMedia(itemId: string, direction: -1 | 1): void {
    const product = this.mediaProduct();
    if (!product?.id) return;
    const items = [...this.catalog.productMedia()].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    const index = items.findIndex((item) => item.id === itemId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const ids = items.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.catalog.reorderProductMedia(product.id, ids).subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  async removeMedia(item: ProductMediaDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Retirer ce média du produit ?")))) return;
    this.catalog.removeProductMedia(item.id).subscribe({
      next: () => this.toast.success(tr("Média retiré du produit.")),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  submitDocument(product: ProductDto): void {
    if (!product.id || !this.docTitle().trim() || !this.docMediaId().trim()) return;
    this.catalog
      .addProductDocument(product.id, {
        type: this.docType(),
        title: this.docTitle().trim(),
        code: this.docCode().trim() || undefined,
        mediaId: this.docMediaId().trim()
      })
      .subscribe({
        next: () => {
          this.docTitle.set('');
          this.docCode.set('');
          this.docMediaId.set('');
          this.toast.success(tr("Document ajouté."));
        },
        error: (error: unknown) => this.toast.error(tr("Ajout impossible"), apiErrorMessage(error))
      });
  }

  downloadDocument(document: ProductDocumentDto): void {
    this.mediaApi.getMetadata(document.mediaId).subscribe({
      next: (media) => {
        this.mediaApi.downloadNamed(document.mediaId, media.fileName || document.title).subscribe({
          next: ({ blob, filename }) => {
            if (!downloadBlob(blob, filename)) {
              this.toast.error(tr("Document indisponible"), tr("Le fichier retourné est vide."));
            }
          },
          error: (error: unknown) => this.toast.error(tr("Document indisponible"), apiErrorMessage(error))
        });
      },
      error: (error: unknown) => this.toast.error(tr("Document indisponible"), apiErrorMessage(error))
    });
  }

  async deleteDocument(document: ProductDocumentDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce document ?")))) return;
    this.catalog.deleteProductDocument(document.id).subscribe({
      next: () => this.toast.success(tr("Document supprimé.")),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  async deleteProduct(product: ProductDto): Promise<void> {
    if (!product.id) return;
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce produit définitivement ?")))) return;
    this.catalog.deleteProduct(product.id).subscribe({
      next: () => {
        if (this.productEditingId() === product.id) this.resetProductForm();
        this.toast.success(tr("Produit supprimé (archivage doux côté serveur)."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  async deleteAttribute(attribute: AttributeDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer cet attribut ?")))) return;
    this.catalog.deleteAttribute(attribute.id).subscribe({
      next: () => {
        if (this.attrEditingId() === attribute.id) this.resetAttrForm();
        this.setAttributeIds.update((ids) => ids.filter((id) => id !== attribute.id));
        this.toast.success(tr("Attribut supprimé."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  tagsOfGroup(groupId: string): TagDto[] {
    return this.catalog
      .tags()
      .filter((tag) => tag.groupId === groupId)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name));
  }

  moveGroup(groupId: string, direction: -1 | 1): void {
    const groups = this.sortedGroups();
    const index = groups.findIndex((group) => group.id === groupId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= groups.length) return;
    const ids = groups.map((group) => group.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.catalog.reorderTagGroups(ids).subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  moveTag(groupId: string, tagId: string, direction: -1 | 1): void {
    const tags = this.tagsOfGroup(groupId);
    const index = tags.findIndex((tag) => tag.id === tagId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= tags.length) return;
    const ids = tags.map((tag) => tag.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.catalog.reorderTags(groupId, ids).subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  editTagGroup(group: TagGroupDto): void {
    this.groupEditingId.set(group.id);
    this.groupName.set(group.name ?? '');
    this.groupSlug.set(group.slug ?? '');
    this.groupDisplayOrder.set(group.displayOrder ?? null);
  }

  resetGroupForm(): void {
    this.groupEditingId.set('');
    this.groupName.set('');
    this.groupSlug.set('');
    this.groupDisplayOrder.set(null);
  }

  submitTagGroup(): void {
    if (!this.groupName().trim() || !this.groupSlug().trim()) return;
    const body = {
      name: this.groupName().trim(),
      slug: this.groupSlug().trim(),
      displayOrder: this.groupDisplayOrder() ?? undefined
    };
    const editingId = this.groupEditingId();
    const request$ = editingId ? this.catalog.updateTagGroup(editingId, body) : this.catalog.createTagGroup(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Groupe mis à jour.") : tr("Groupe créé."));
        this.resetGroupForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteTagGroup(group: TagGroupDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce groupe de tags ?")))) return;
    this.catalog.deleteTagGroup(group.id).subscribe({
      next: () => {
        if (this.groupEditingId() === group.id) this.resetGroupForm();
        this.toast.success(tr("Groupe supprimé."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  editTag(tag: TagDto): void {
    this.tagEditingId.set(tag.id);
    this.tagName.set(tag.name ?? '');
    this.tagSlug.set(tag.slug ?? '');
    this.tagGroupId.set(tag.groupId ?? '');
    this.tagDisplayOrder.set(tag.displayOrder ?? null);
  }

  resetTagForm(): void {
    this.tagEditingId.set('');
    this.tagName.set('');
    this.tagSlug.set('');
    this.tagGroupId.set('');
    this.tagDisplayOrder.set(null);
  }

  submitTag(): void {
    if (!this.tagName().trim() || !this.tagGroupId()) return;
    const group = this.sortedGroups().find((item) => item.id === this.tagGroupId());
    const body = {
      name: this.tagName().trim(),
      slug: this.tagSlug().trim() || null,
      groupId: this.tagGroupId(),
      groupName: group?.name ?? null,
      displayOrder: this.tagDisplayOrder() ?? undefined
    };
    const editingId = this.tagEditingId();
    const request$ = editingId ? this.catalog.updateTag(editingId, body) : this.catalog.createTag(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Tag mis à jour.") : tr("Tag créé."));
        this.resetTagForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteTag(tag: TagDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce tag ?")))) return;
    this.catalog.deleteTag(tag.id).subscribe({
      next: () => {
        if (this.tagEditingId() === tag.id) this.resetTagForm();
        this.toast.success(tr("Tag supprimé."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  editCategory(category: CategoryHierarchyDto): void {
    this.catEditingId.set(category.id);
    this.catName.set(category.name ?? '');
    this.catDescription.set(category.description ?? '');
    this.catDisplayOrder.set(category.displayOrder ?? null);
    this.catParentId.set('');
    this.catTranslations.set(this.buildTranslationRows(category.translations ?? []));
  }

  addChildCategory(category: CategoryHierarchyDto): void {
    this.resetCategoryForm();
    this.catParentId.set(category.id);
  }

  resetCategoryForm(): void {
    this.catEditingId.set('');
    this.catName.set('');
    this.catDescription.set('');
    this.catDisplayOrder.set(null);
    this.catParentId.set('');
    this.catTranslations.set(this.emptyTranslationRows());
  }

  submitCategory(): void {
    if (!this.catName().trim()) return;
    const body = {
      name: this.catName().trim(),
      description: this.catDescription().trim() || null,
      displayOrder: this.catDisplayOrder() ?? undefined,
      parentId: this.catEditingId() ? undefined : this.catParentId() || undefined,
      translations: this.translationPayload(this.catTranslations())
    };
    const editingId = this.catEditingId();
    const request$ = editingId ? this.catalog.updateCategory(editingId, body) : this.catalog.createCategory(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Catégorie mise à jour.") : tr("Catégorie créée."));
        this.resetCategoryForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  selectMoveCategory(category: CategoryHierarchyDto): void {
    this.moveCategory.set(category);
    this.moveParentId.set(category.parentId ?? '');
  }

  submitMoveCategory(category: CategoryHierarchyDto): void {
    const parentId = this.moveParentId();
    const request$ = parentId ? this.catalog.moveCategoryToParent(category.id, parentId) : this.catalog.moveCategoryToRoot(category.id);
    request$.subscribe({
      next: () => {
        this.moveCategory.set(null);
        this.toast.success(tr("Catégorie déplacée."));
      },
      error: (error: unknown) => this.toast.error(tr("Déplacement impossible"), apiErrorMessage(error))
    });
  }

  selectDeleteCategory(category: CategoryHierarchyDto): void {
    this.deleteCategoryTarget.set(category);
    this.deleteChildren.set(false);
  }

  moveCategorySibling(category: CategoryHierarchyDto & { depth: number }, direction: -1 | 1): void {
    const parentId = category.parentId ?? null;
    const siblings = this.flatCategories().filter((item) => (item.parentId ?? null) === parentId);
    const ids = siblings.map((item) => item.id);
    const index = ids.indexOf(category.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const request$ = parentId ? this.catalog.reorderCategoryChildren(parentId, ids) : this.catalog.reorderCategoryRoots(ids);
    request$.subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  openCategoryMedia(category: CategoryHierarchyDto): void {
    this.mediaCategory.set(category);
    this.cmFile.set(null);
    this.catalog.loadCategoryMedia(category.id);
    this.loadMediaLibrary();
  }

  closeCategoryMedia(): void {
    this.mediaCategory.set(null);
    this.catalog.categoryMediaCategoryId.set('');
    this.catalog.categoryMedia.set([]);
  }

  onCategoryMediaFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.cmFile.set(input.files?.[0] ?? null);
  }

  submitCategoryMediaUpload(category: CategoryHierarchyDto): void {
    const file = this.cmFile();
    if (!file) return;
    this.catalog.uploadMedia(file, this.cmUploadType()).subscribe({
      next: (uploaded) => {
        this.catalog
          .addCategoryMedia(category.id, uploaded.id, { isPrimary: this.cmUploadPrimary(), caption: this.cmUploadCaption().trim() || undefined })
          .subscribe({
            next: () => {
              this.cmFile.set(null);
              this.cmUploadCaption.set('');
              this.toast.success(tr("Média téléversé et lié."));
            },
            error: (error: unknown) => this.toast.error(tr("Liaison impossible"), apiErrorMessage(error))
          });
      },
      error: (error: unknown) => this.toast.error(tr("Téléversement impossible"), apiErrorMessage(error))
    });
  }

  submitCategoryMediaAttach(category: CategoryHierarchyDto): void {
    if (!this.cmAttachId().trim()) return;
    this.catalog
      .addCategoryMedia(category.id, this.cmAttachId().trim(), { isPrimary: this.cmAttachPrimary(), caption: this.cmAttachCaption().trim() || undefined })
      .subscribe({
        next: () => {
          this.cmAttachId.set('');
          this.cmAttachCaption.set('');
          this.toast.success(tr("Média lié à la catégorie."));
        },
        error: (error: unknown) => this.toast.error(tr("Liaison impossible"), apiErrorMessage(error))
      });
  }

  updateCategoryMediaCaption(item: CategoryMediaDto, event: Event): void {
    const caption = (event.target as HTMLInputElement).value;
    if ((caption || null) === (item.caption ?? null)) return;
    this.catalog.updateCategoryMedia(item.id, { caption: caption || undefined }).subscribe({
      error: (error: unknown) => this.toast.error(tr("Légende non enregistrée"), apiErrorMessage(error))
    });
  }

  setPrimaryCategoryMedia(item: CategoryMediaDto): void {
    this.catalog.updateCategoryMedia(item.id, { isPrimary: true }).subscribe({
      next: () => this.toast.success(tr("Média principal défini.")),
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  moveCategoryMedia(itemId: string, direction: -1 | 1): void {
    const category = this.mediaCategory();
    if (!category) return;
    const items = [...this.catalog.categoryMedia()].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    const index = items.findIndex((item) => item.id === itemId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const ids = items.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.catalog.reorderCategoryMedia(category.id, ids).subscribe({
      error: (error: unknown) => this.toast.error(tr("Réordonnancement impossible"), apiErrorMessage(error))
    });
  }

  async removeCategoryMedia(item: CategoryMediaDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Retirer ce média de la catégorie ?")))) return;
    this.catalog.removeCategoryMedia(item.id).subscribe({
      next: () => this.toast.success(tr("Média retiré de la catégorie.")),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  async submitDeleteCategory(category: CategoryHierarchyDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(this.deleteChildren() ? tr("Supprimer cette catégorie et ses sous-catégories ?") : tr("Supprimer cette catégorie ?")))) return;
    this.catalog.deleteCategory(category.id, this.deleteChildren()).subscribe({
      next: () => {
        this.deleteCategoryTarget.set(null);
        this.toast.success(tr("Catégorie supprimée."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  editBrand(brand: BrandDto): void {
    this.brandEditingId.set(brand.id);
    this.brandName.set(brand.name ?? '');
    this.brandSlug.set(brand.slug ?? '');
    this.brandDescription.set(brand.description ?? '');
    this.brandLogoUrl.set(brand.logoUrl ?? '');
    this.brandWebsite.set(brand.website ?? '');
    this.brandDisplayOrder.set(brand.displayOrder ?? null);
    this.brandActive.set(brand.active ?? true);
  }

  resetBrandForm(): void {
    this.brandEditingId.set('');
    this.brandName.set('');
    this.brandSlug.set('');
    this.brandDescription.set('');
    this.brandLogoUrl.set('');
    this.brandWebsite.set('');
    this.brandDisplayOrder.set(null);
    this.brandActive.set(true);
  }

  submitBrand(): void {
    if (!this.brandName().trim() || !this.brandSlug().trim()) return;
    const body = {
      name: this.brandName().trim(),
      slug: this.brandSlug().trim(),
      description: this.brandDescription().trim() || null,
      logoUrl: this.brandLogoUrl().trim() || null,
      website: this.brandWebsite().trim() || null,
      displayOrder: this.brandDisplayOrder() ?? undefined,
      active: this.brandActive()
    };
    const editingId = this.brandEditingId();
    const request$ = editingId ? this.catalog.updateBrand(editingId, body) : this.catalog.createBrand(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Marque mise à jour.") : tr("Marque créée."));
        this.resetBrandForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteBrand(brand: BrandDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer cette marque ?")))) return;
    this.catalog.deleteBrand(brand.id).subscribe({
      next: () => {
        if (this.brandEditingId() === brand.id) this.resetBrandForm();
        this.toast.success(tr("Marque supprimée."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  statusLabel(status: ProductDto["status"]): string {
    return status === 'PUBLISHED' ? tr("Publié") : status === 'ARCHIVED' ? tr("Archivé") : tr("Brouillon");
  }

  statusClass(status: ProductDto["status"]): string {
    return status === 'PUBLISHED' ? "bg-emerald-100 text-emerald-700" : status === 'ARCHIVED' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700";
  }

  runAction(product: ProductDto, action: "publish" | "unpublish" | "archive" | "clear"): void {
    if (!product.id) return;
    const request$ =
      action === "publish"
        ? this.catalog.publish(product.id)
        : action === "unpublish"
          ? this.catalog.unpublish(product.id)
          : action === "archive"
            ? this.catalog.archive(product.id)
            : this.catalog.clearSchedule(product.id);
    const success =
      action === "publish"
        ? tr("Produit publié.")
        : action === "unpublish"
          ? tr("Produit dépublié (brouillon).")
          : action === "archive"
            ? tr("Produit archivé.")
            : tr("Programmation annulée.");
    request$.subscribe({
      next: () => this.toast.success(success),
      error: (error: unknown) => this.toast.error(tr("Action impossible"), apiErrorMessage(error))
    });
  }

  selectSchedule(product: ProductDto): void {
    this.scheduleProduct.set(product);
    this.scheduledAt.set('');
  }

  submitSchedule(product: ProductDto, kind: "publish" | "unpublish"): void {
    if (!product.id || !this.scheduledAt()) return;
    const chosen = new Date(this.scheduledAt());
    if (Number.isNaN(chosen.getTime()) || chosen.getTime() <= Date.now()) {
      this.toast.warning(tr("Date invalide"), tr("Choisissez une date et une heure dans le futur."));
      return;
    }
    const scheduledAt = chosen.toISOString();
    const request$ = kind === "publish" ? this.catalog.schedulePublish(product.id, scheduledAt) : this.catalog.scheduleUnpublish(product.id, scheduledAt);
    request$.subscribe({
      next: () => {
        this.scheduleProduct.set(null);
        this.toast.success(kind === "publish" ? tr("Publication programmée.") : tr("Dépublication programmée."));
      },
      error: (error: unknown) => this.toast.error(tr("Programmation impossible"), apiErrorMessage(error))
    });
  }
}

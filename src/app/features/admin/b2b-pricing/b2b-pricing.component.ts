import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { Api } from '../../../api/api';
import {
  CreatePromotionRequest,
  CustomerGroupPriceDto,
  NegotiatedPriceDto,
  ProductDto,
  ProductVariantDto,
  PromotionDto,
  UserDto
} from '../../../api/models';
import { productSearchControllerSearch as search1 } from '../../../api/fn/product-search/product-search-controller-search';
import { productVariantControllerGetActiveVariants as getActiveVariants } from '../../../api/fn/product-variants/product-variant-controller-get-active-variants';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { downloadBlob, formatDate, majorToMinor, minorToMajor, money, moneyMinor, numberFr } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';

type PriceMode = 'NEGOTIATED' | 'GROUP';
type PriceTab = 'ALL' | 'NEGOTIATED' | 'GROUP';

@Component({
  selector: "app-b2b-pricing",
  standalone: true,
  imports: [TranslatePipe, FormsModule, IconComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Tarification B2B' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Prix négociés & prix de groupe' | translate }}</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">{{ 'Appliquez des tarifs dédiés par client ou par groupe, au niveau produit ou variante, avec quantité minimum et date de fin de validité.' | translate }}</p>
        </div>
        <div class="flex gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.negotiatedPrices().length }}</span> <span class="text-ink-500">{{ 'négociés' | translate }}</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.groupPrices().length }}</span> <span class="text-ink-500">{{ 'groupes' | translate }}</span></span>
        </div>
      </div>

      <div class="grid items-start gap-5 xl:grid-cols-[24rem_1fr]">
        <!-- Formulaire -->
        <section class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div class="flex items-center justify-between gap-2">
              <p class="section-title text-sm">{{ editing() ? t('Modifier le tarif') : t('Créer un tarif') }}</p>
              @if (editing()) {
                <button type="button" class="text-[11px] font-bold text-ink-500 hover:text-ink-900" (click)="cancelEdit()">{{ 'Annuler' | translate }}</button>
              }
            </div>
            <p class="mt-0.5 text-[11px] text-ink-500">
              @if (editing()) {
                Mettez à jour la règle sélectionnée ou retirez-la de la liste des tarifs.
              } @else {
                Les tarifs existants peuvent être modifiés ou retirés depuis la liste.
              }
            </p>
          </div>

          <form class="space-y-3.5 p-4" (submit)="submit($event)">
            <div class="grid grid-cols-2 gap-1 rounded-xl border border-ink-200 bg-ink-50 p-0.5">
              <button type="button" class="rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50" [class]="mode() === 'NEGOTIATED' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'" [disabled]="!!editing()" (click)="mode.set('NEGOTIATED')">{{ 'Prix négocié' | translate }}</button>
              <button type="button" class="rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50" [class]="mode() === 'GROUP' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'" [disabled]="!!editing()" (click)="mode.set('GROUP')">{{ 'Prix de groupe' | translate }}</button>
            </div>

            <div>
              <label class="label" for="priceProduct">{{ 'Produit' | translate }}</label>
              <select id="priceProduct" class="input" [ngModel]="productId()" (ngModelChange)="onProductChange($event)" name="priceProduct">
                <option value="">{{ 'Sélectionner un produit…' | translate }}</option>
                @for (product of products(); track product.id) {
                  <option [value]="product.id">{{ product.name }} — {{ product.sku }}</option>
                }
              </select>
              @if (productsLoading()) {
                <p class="hint">{{ 'Chargement des produits…' | translate }}</p>
              }
            </div>

            <div>
              <label class="label" for="priceVariant">{{ 'Variante' | translate }}<span class="font-normal text-ink-400">{{ '(optionnel)' | translate }}</span></label>
              <select id="priceVariant" class="input" [ngModel]="variantId()" (ngModelChange)="variantId.set($event)" name="priceVariant" [disabled]="!productId()">
                <option value="">{{ 'Produit de base (sans variante)' | translate }}</option>
                @for (variant of variants(); track variant.id) {
                  <option [value]="variant.id">{{ variant.sku }} — {{ variantLabel(variant) }}</option>
                }
              </select>
              @if (productId() && variants().length === 0 && !variantsLoading()) {
                <p class="hint">{{ 'Aucune variante active pour ce produit.' | translate }}</p>
              } @else {
                <p class="hint">{{ 'Le tarif variante est prioritaire sur le tarif produit.' | translate }}</p>
              }
            </div>

            @if (mode() === 'NEGOTIATED') {
              <div>
                <label class="label" for="priceUser">{{ 'Client professionnel' | translate }}</label>
                <select id="priceUser" class="input" [ngModel]="userId()" (ngModelChange)="userId.set($event)" name="priceUser">
                  <option value="">{{ 'Sélectionner un compte…' | translate }}</option>
                  @for (user of businessUsers(); track user.id) {
                    <option [value]="user.id">{{ user.firstName }} {{ user.lastName }} — {{ user.email }}</option>
                  }
                </select>
                <p class="hint">{{ businessUsers().length }} {{ 'compte(s) B2B disponibles.' | translate }}</p>
              </div>
            } @else {
              <div>
                <label class="label" for="priceGroup">{{ 'Groupe client' | translate }}</label>
                <select id="priceGroup" class="input" [ngModel]="customerGroup()" (ngModelChange)="customerGroup.set($event)" name="priceGroup">
                  <option value="B2B">{{ 'B2B — comptes standards' | translate }}</option>
                  <option value="WHOLESALE">{{ 'WHOLESALE — grossistes' | translate }}</option>
                </select>
              </div>
            }

            <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
              <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="active()" (change)="active.set(!active())" />{{ 'Tarif actif immédiatement' | translate }}</label>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="priceValue">{{ 'Prix unitaire HT' | translate }}</label>
                <input id="priceValue" type="number" min="0" step="0.01" class="input tabular-nums" [ngModel]="price()" (ngModelChange)="price.set(+$event)" name="priceValue" />
              </div>
              <div>
                <label class="label" for="priceMin">{{ 'MOQ' | translate }}</label>
                <input id="priceMin" type="number" min="1" step="1" class="input tabular-nums" [ngModel]="minQuantity()" (ngModelChange)="minQuantity.set(+$event || 1)" name="priceMin" />
              </div>
            </div>

            <div>
              <label class="label" for="priceUntil">{{ 'Valable jusqu’au' | translate }}</label>
              <input id="priceUntil" type="date" class="input" [ngModel]="validUntil()" (ngModelChange)="validUntil.set($event)" name="priceUntil" />
            </div>

            <button type="submit" class="btn-primary w-full" [disabled]="admin.saving() || !formValid()">
              @if (admin.saving()) {
                <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                Enregistrement…
              } @else if (editing()) {
                <app-icon name="check" [size]="15" /> Enregistrer les modifications
              } @else {
                <app-icon name="plus" [size]="15" /> Créer le tarif
              }
            </button>
            @if (!formValid()) {
              <p class="text-center text-[10px] text-ink-400">{{ 'Produit, cible et prix strictement positif requis.' | translate }}</p>
            }
          </form>
        </section>

        <!-- Liste -->
        <section class="card overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div>
              <p class="section-title text-sm">{{ 'Règles tarifaires' | translate }}</p>
              <p class="mt-0.5 text-[11px] text-ink-500">{{ filteredPrices().length }} {{ 'règle(s) affichée(s)' | translate }}</p>
            </div>
            <div class="flex items-center gap-2">
              <div class="flex rounded-xl border border-ink-200 bg-white p-0.5">
                @for (tab of tabs; track tab.id) {
                  <button type="button" class="rounded-lg px-2.5 py-1 text-[11px] font-bold" [class]="tabFilter() === tab.id ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-800'" (click)="tabFilter.set(tab.id)">{{ tab.label }}</button>
                }
              </div>
              <div class="relative">
                <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="13" /></span>
                <input class="input input-sm w-40 pl-8" [placeholder]="'Filtrer…' | translate" [ngModel]="search()" (ngModelChange)="search.set($event)" name="search" />
              </div>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="table-dense min-w-[680px]">
              <thead>
                <tr>
                  <th>{{ 'Type' | translate }}</th>
                  <th>{{ 'Produit / variante' | translate }}</th>
                  <th>{{ 'Cible' | translate }}</th>
                  <th class="text-right">{{ 'Prix HT' | translate }}</th>
                  <th class="text-right">{{ 'MOQ' | translate }}</th>
                  <th>{{ 'Validité' | translate }}</th>
                  <th class="text-right">{{ 'Actions' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredPrices(); track row.key) {
                  <tr>
                    <td>
                      @if (row.kind === 'NEGOTIATED') {
                        <span class="badge bg-brass-100 text-brass-800">{{ 'Négocié' | translate }}</span>
                      } @else {
                        <span class="badge bg-steel-100 text-steel-800">{{ 'Groupe' | translate }}</span>
                      }
                    </td>
                    <td>
                      <p class="text-xs font-semibold text-ink-900">{{ productLabel(row.productId) }}</p>
                      <p class="mt-0.5 text-[10px] text-ink-500">
                        @if (row.variantId) {
                          Variante · {{ variantLabelFor(row.productId, row.variantId) }}
                        } @else {
                          Produit de base
                        }
                      </p>
                    </td>
                    <td>
                      @if (row.kind === 'NEGOTIATED') {
                        <p class="text-xs text-ink-800">{{ userLabel(row.userId) }}</p>
                        <p class="text-[10px] text-ink-400">{{ 'Client dédié' | translate }}</p>
                      } @else {
                        <p class="text-xs text-ink-800">{{ row.customerGroup === 'WHOLESALE' ? t('Grossistes') : t('Comptes B2B') }}</p>
                        <p class="text-[10px] text-ink-400">{{ 'Groupe client' | translate }}</p>
                      }
                    </td>
                    <td class="text-right">
                      <p class="text-xs font-bold tabular-nums text-ink-900">{{ money(row.price) }}</p>
                      <p class="text-[10px] text-ink-400">{{ row.currency || 'EUR' }}</p>
                    </td>
                    <td class="text-right text-xs tabular-nums text-ink-700">{{ numberFr(row.minQuantity || 1) }}</td>
                    <td>
                      @if (row.validUntil) {
                        <p class="text-[11px] text-ink-600">{{ formatDate(row.validUntil) }}</p>
                      } @else {
                        <p class="text-[11px] text-ink-400">{{ 'Sans limite' | translate }}</p>
                      }
                      @if (row.active === false) {
                        <app-status-badge kind="custom" status="Inactif" customLabel="Inactif" customTone="bg-ink-100 text-ink-500" />
                      } @else if (row.active === true) {
                        <app-status-badge kind="custom" status="Actif" customLabel="Actif" customTone="bg-emerald-100 text-emerald-700" />
                      }
                    </td>
                    <td class="text-right">
                      <div class="flex justify-end gap-1">
                        <button type="button" class="rounded-lg border border-ink-200 px-2 py-1 text-[10px] font-bold text-ink-700 hover:bg-ink-50" [disabled]="admin.saving()" (click)="edit(row)">{{ 'Modifier' | translate }}</button>
                        <button type="button" class="rounded-lg border border-red-200 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-50" [disabled]="admin.saving()" (click)="remove(row)">{{ 'Retirer' | translate }}</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="py-10 text-center text-xs text-ink-500">{{ 'Aucune règle tarifaire ne correspond à ce filtre.' | translate }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="border-t border-ink-200 bg-ink-50/50 px-4 py-3 text-[11px] leading-relaxed text-ink-500">
            <p class="flex items-start gap-1.5"><app-icon name="alert" [size]="13" class="mt-0.5 shrink-0" />{{ 'La modification met à jour la règle existante. Une règle retirée ne sera plus disponible pour les futurs calculs de prix.' | translate }}</p>
          </div>
        </section>

        <section class="card overflow-hidden xl:col-span-2">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Promotions' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="admin.promotionPage() === 0" (click)="admin.loadPromotions(admin.promotionPage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="admin.promotionPage() + 1 >= admin.promotionTotalPages()" (click)="admin.loadPromotions(admin.promotionPage() + 1)">{{ 'Suivant' | translate }}</button>
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[46rem] text-left text-xs">
              <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                <tr>
                  <th class="px-4 py-2 font-semibold">{{ 'Promotion' | translate }}</th>
                  <th class="px-4 py-2 font-semibold">{{ 'Type / valeur' | translate }}</th>
                  <th class="px-4 py-2 font-semibold">{{ 'Fenêtre' | translate }}</th>
                  <th class="px-4 py-2 text-right font-semibold">{{ 'Utilisations' | translate }}</th>
                  <th class="px-4 py-2 font-semibold">{{ 'Actif' | translate }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ink-100">
                @for (promotion of admin.promotions(); track promotion.id) {
                  <tr>
                    <td class="px-4 py-2">
                      <span class="block font-medium text-ink-900">{{ promotion.name }}</span>
                      <span class="block font-mono text-[10px] text-ink-400">{{ promotion.code || '—' }}@if (promotion.autoApply) { · auto }</span>
                      <span class="block text-[10px] text-ink-400">{{ promotion.allowStacking ? t('Cumulable') : t('Non cumulable') }}</span>
                    </td>
                    <td class="px-4 py-2 text-ink-600">{{ promotionTypeLabel(promotion) }}</td>
                    <td class="px-4 py-2 text-ink-500">{{ formatDate(promotion.startsAt) }} → {{ formatDate(promotion.endsAt) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">
                      {{ promotion.usedCount ?? 0 }}{{ promotion.maxUses ? ' / ' + promotion.maxUses : '' }}
                      <span class="block text-[10px] text-ink-400">{{ promotion.maxUsesPerCustomer ? promotion.maxUsesPerCustomer + ' ' + t('max. par client') : t('Sans limite par client') }}</span>
                    </td>
                    <td class="px-4 py-2"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="promotion.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ promotion.active ? t('Active') : t('Inactive') }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="px-4 py-4 text-ink-500">{{ 'Aucune promotion.' | translate }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ admin.promotionPage() + 1 }} / {{ admin.promotionTotalPages() }} · {{ admin.promotionTotalElements() }} {{ 'promotions (création seule — aucun endpoint de modification/suppression)' | translate }}</p>
          <div class="border-t border-ink-100 p-4">
            <p class="label">{{ 'Nouvelle promotion' | translate }}</p>
            <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="promoName()" (ngModelChange)="promoName.set($event)" name="promoName" /></label>
              <label class="block"><span class="label">{{ 'Code' | translate }}</span><input class="input input-sm mt-1 uppercase" [ngModel]="promoCode()" (ngModelChange)="promoCode.set($event)" name="promoCode" /></label>
              <label class="block">
                <span class="label">{{ 'Type *' | translate }}</span>
                <select class="input input-sm mt-1 w-full" name="promoType" [ngModel]="promoType()" (ngModelChange)="promoType.set($event)">
                  <option value="PERCENTAGE">{{ 'Pourcentage' | translate }}</option>
                  <option value="FIXED_AMOUNT">{{ 'Montant fixe' | translate }}</option>
                  <option value="FREE_SHIPPING">{{ 'Livraison offerte' | translate }}</option>
                </select>
              </label>
              <label class="block">
                <span class="label">{{ promoType() === 'PERCENTAGE' ? t('Valeur (%) *') : promoType() === 'FIXED_AMOUNT' ? t('Montant (€) *') : t('Valeur') }}</span>
                <input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [disabled]="promoType() === 'FREE_SHIPPING'" [ngModel]="promoValue()" (ngModelChange)="promoValue.set($event)" name="promoValue" />
              </label>
              @if (promoType() === 'FIXED_AMOUNT') {
                <label class="block"><span class="label">{{ 'Devise *' | translate }}</span><input class="input input-sm mt-1 uppercase" maxlength="3" [ngModel]="promoCurrency()" (ngModelChange)="promoCurrency.set($event)" name="promoCurrency" /></label>
              }
              <label class="block"><span class="label">{{ 'Début' | translate }}</span><input class="input input-sm mt-1" type="datetime-local" [ngModel]="promoStartsAt()" (ngModelChange)="promoStartsAt.set($event)" name="promoStartsAt" /></label>
              <label class="block"><span class="label">{{ 'Fin' | translate }}</span><input class="input input-sm mt-1" type="datetime-local" [ngModel]="promoEndsAt()" (ngModelChange)="promoEndsAt.set($event)" name="promoEndsAt" /></label>
              <label class="block"><span class="label">{{ 'Utilisations max.' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" step="1" [ngModel]="promoMaxUses()" (ngModelChange)="promoMaxUses.set($event)" name="promoMaxUses" /></label>
              <label class="block"><span class="label">{{ 'Utilisations max. par client' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" step="1" [placeholder]="t('Sans limite')" [ngModel]="promoMaxUsesPerCustomer()" (ngModelChange)="promoMaxUsesPerCustomer.set($event)" name="promoMaxUsesPerCustomer" /></label>
              <label class="block"><span class="label">{{ 'Priorité' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" [ngModel]="promoPriority()" (ngModelChange)="promoPriority.set($event)" name="promoPriority" /></label>
              <label class="block"><span class="label">{{ 'Min. commande (€)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.01" [ngModel]="promoMinOrderMajor()" (ngModelChange)="promoMinOrderMajor.set($event)" name="promoMinOrderMajor" /></label>
              <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="promoActive()" (change)="promoActive.set($any($event.target).checked)" />{{ 'Active' | translate }}</label>
              <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="promoAutoApply()" (change)="promoAutoApply.set($any($event.target).checked)" />{{ 'Auto-application' | translate }}</label>
              <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="promoAllowStacking()" (change)="promoAllowStacking.set($any($event.target).checked)" />{{ 'Cumulable' | translate }}</label>
            </div>
            <button class="btn-primary btn-sm mt-3" type="button" [disabled]="admin.saving() || !promoFormValid()" (click)="submitPromotion()">{{ 'Créer la promotion' | translate }}</button>
          </div>
        </section>

        <div class="grid items-start gap-4 xl:col-span-2 xl:grid-cols-2">
          <section class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Taux de change' | translate }}</p></div>
            <div class="divide-y divide-ink-100">
              @for (rate of admin.currencyRates(); track rate.id) {
                <div class="flex items-center gap-2 px-4 py-2 text-xs">
                  <span class="font-semibold text-ink-900">{{ rate.baseCurrency }} → {{ rate.targetCurrency }}</span>
                  <span class="tabular-nums text-ink-600">{{ rate.rate }}</span>
                  <span class="ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="rate.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ rate.active ? t('Actif') : t('Inactif') }}</span>
                  <span class="text-[10px] text-ink-400">{{ formatDate(rate.updatedAt) }}</span>
                </div>
              } @empty {
                <p class="p-4 text-xs text-ink-500">{{ 'Aucun taux de change.' | translate }}</p>
              }
            </div>
          </section>

          <section class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
              <p class="section-title text-sm">{{ 'Prix multi-devises' | translate }}</p>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="admin.multiPricePage() === 0" (click)="admin.loadMultiPrices(admin.multiPricePage() - 1)">{{ 'Précédent' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="admin.multiPricePage() + 1 >= admin.multiPriceTotalPages()" (click)="admin.loadMultiPrices(admin.multiPricePage() + 1)">{{ 'Suivant' | translate }}</button>
              </span>
            </div>
            <div class="divide-y divide-ink-100">
              @for (entry of admin.multiPrices(); track entry.id) {
                <div class="flex items-center gap-2 px-4 py-2 text-xs">
                  <span class="max-w-44 flex-1 truncate font-mono text-[10px] text-ink-700">{{ entry.productId }}</span>
                  <span class="text-ink-500">{{ entry.currency }}</span>
                  <span class="font-semibold tabular-nums text-ink-900">{{ moneyMinor(entry.priceMinor, entry.currency) }}</span>
                </div>
              } @empty {
                <p class="p-4 text-xs text-ink-500">{{ 'Aucun prix multi-devises.' | translate }}</p>
              }
            </div>
            <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ admin.multiPricePage() + 1 }} / {{ admin.multiPriceTotalPages() }} · {{ admin.multiPriceTotalElements() }} {{ 'entrées' | translate }}</p>
          </section>
        </div>

        <section class="card p-4 xl:col-span-2">
          <p class="section-title text-sm">{{ 'Export des commandes (ADMIN)' | translate }}</p>
          <p class="mt-1 text-[11px] text-ink-500">{{ 'Toutes les commandes, sans filtre : le client généré transmet le filtre en un seul paramètre que le serveur ignore (il lie les champs individuellement) — les exports filtrés nécessitent un appel direct hors client généré.' | translate }}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button class="btn-outline btn-sm" type="button" (click)="exportOrders('csv')">{{ 'Exporter CSV' | translate }}</button>
            <button class="btn-outline btn-sm" type="button" (click)="exportOrders('xlsx')">{{ 'Exporter XLSX' | translate }}</button>
            <button class="btn-outline btn-sm" type="button" (click)="exportOrders('json')">{{ 'Exporter JSON' | translate }}</button>
          </div>
        </section>
      </div>
    </div>
  `
})
export class B2bPricingComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);

  readonly formatDate = formatDate;
  readonly money = money;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly mode = signal<PriceMode>('NEGOTIATED');
  readonly tabFilter = signal<PriceTab>('ALL');
  readonly search = signal('');

  readonly products = signal<ProductDto[]>([]);
  readonly productsLoading = signal(false);
  readonly variants = signal<ProductVariantDto[]>([]);
  readonly variantsLoading = signal(false);

  readonly productId = signal('');
  readonly variantId = signal('');
  readonly userId = signal('');
  readonly customerGroup = signal<'WHOLESALE' | 'B2B'>('B2B');
  readonly price = signal(0);
  readonly minQuantity = signal(1);
  readonly validUntil = signal('');
  readonly active = signal(true);
  readonly editing = signal<{ kind: PriceMode; id: string } | null>(null);
  private readonly variantCache = signal<Record<string, ProductVariantDto[]>>({});

  readonly tabs: Array<{ id: PriceTab; label: string }> = [
    { id: 'ALL', label: tr("Toutes") },
    { id: 'NEGOTIATED', label: tr("Négociés") },
    { id: 'GROUP', label: tr("Groupes") }
  ];

  readonly businessUsers = computed(() => this.admin.businessUsers());

  readonly filteredPrices = computed(() => {
    const tab = this.tabFilter();
    const search = this.search().trim().toLowerCase();
    const rows: Array<{
      key: string;
      id?: string;
      kind: PriceMode;
      productId?: string;
      variantId?: string;
      userId?: string;
      customerGroup?: 'WHOLESALE' | 'B2B';
      price?: number;
      minQuantity?: number;
      currency?: string;
      validUntil?: string;
      active?: boolean;
    }> = [];
    if (tab !== 'GROUP') {
      rows.push(
        ...this.admin.negotiatedPrices().map((price: NegotiatedPriceDto) => ({
          key: `${"np-"}${price.id}`,
          id: price.id ?? undefined,
          kind: 'NEGOTIATED' as PriceMode,
          productId: price.productId ?? undefined,
          variantId: price.variantId ?? undefined,
          userId: price.userId ?? undefined,
          price: minorToMajor(price.priceMinor, price.currency ?? undefined) ?? undefined,
          minQuantity: price.minQuantity ?? undefined,
          currency: price.currency ?? undefined,
          validUntil: price.validUntil ?? undefined,
          active: price.active
        }))
      );
    }
    if (tab !== 'NEGOTIATED') {
      rows.push(
        ...this.admin.groupPrices().map((price: CustomerGroupPriceDto) => ({
          key: `${"gp-"}${price.id}`,
          id: price.id ?? undefined,
          kind: 'GROUP' as PriceMode,
          productId: price.productId ?? undefined,
          variantId: price.variantId ?? undefined,
          customerGroup: price.customerGroup ?? undefined,
          price: minorToMajor(price.priceMinor, price.currency ?? undefined) ?? undefined,
          minQuantity: price.minQuantity ?? undefined,
          currency: price.currency ?? undefined,
          validUntil: price.validUntil ?? undefined,
          active: price.active
        }))
      );
    }
    if (!search) return rows;
    return rows.filter((row) => {
      const haystack = `${this.productLabel(row.productId)} ${row.customerGroup ?? ''} ${this.userLabel(row.userId)} ${row.variantId ?? ''}`.toLowerCase();
      return haystack.includes(search);
    });
  });

  readonly formValid = computed(() => {
    const hasProduct = Boolean(this.productId());
    const hasTarget = this.mode() === 'NEGOTIATED' ? Boolean(this.userId()) : Boolean(this.customerGroup());
    return (
      hasProduct &&
      hasTarget &&
      Number.isFinite(this.price()) &&
      this.price() > 0 &&
      Number.isInteger(this.minQuantity()) &&
      this.minQuantity() >= 1
    );
  });

  readonly promoName = signal('');
  readonly promoCode = signal('');
  readonly promoType = signal<CreatePromotionRequest["type"]>('PERCENTAGE');
  readonly promoValue = signal<number | null>(null);
  readonly promoCurrency = signal('EUR');
  readonly promoStartsAt = signal('');
  readonly promoEndsAt = signal('');
  readonly promoMaxUses = signal<number | null>(null);
  readonly promoMaxUsesPerCustomer = signal<number | null>(null);
  readonly promoPriority = signal<number | null>(null);
  readonly promoMinOrderMajor = signal<number | null>(null);
  readonly promoActive = signal(true);
  readonly promoAutoApply = signal(false);
  readonly promoAllowStacking = signal(false);

  constructor() {
    this.loadProducts();
    this.admin.loadPromotions();
    this.admin.loadCurrencyRates();
    this.admin.loadMultiPrices();
    if (this.admin.users().length === 0) this.admin.loadAll();
    effect(() => {
      if (this.mode() === 'GROUP' && this.customerGroup() !== 'B2B' && this.customerGroup() !== 'WHOLESALE') {
        this.customerGroup.set('B2B');
      }
    });
  }

  promotionTypeLabel(promotion: PromotionDto): string {
    if (promotion.type === 'FREE_SHIPPING') return tr("Livraison offerte");
    if (promotion.type === 'FIXED_AMOUNT') {
      return promotion.valueMinor != null ? `−${moneyMinor(promotion.valueMinor, promotion.currency)}` : tr("Montant fixe");
    }
    return promotion.value != null ? `−${numberFr(promotion.value)} %` : tr("Pourcentage");
  }

  promoFormValid(): boolean {
    if (!this.promoName().trim()) return false;
    if (!this.validLimit(this.promoMaxUses()) || !this.validLimit(this.promoMaxUsesPerCustomer())) return false;
    if (this.promoStartsAt() && this.promoEndsAt() && new Date(this.promoEndsAt()) < new Date(this.promoStartsAt())) return false;
    if (this.promoType() === 'FREE_SHIPPING') return true;
    const value = this.promoValue();
    if (value == null || !Number.isFinite(Number(value)) || Number(value) <= 0) return false;
    return this.promoType() !== 'PERCENTAGE' || Number(value) <= 100;
  }

  /** Limite optionnelle : vide = sans limite, sinon entier >= 1. */
  private validLimit(value: number | string | null): boolean {
    if (value === null || value === undefined || value === '') return true;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1;
  }

  private limitValue(value: number | string | null): number | undefined {
    return value === null || value === undefined || value === '' ? undefined : Number(value);
  }

  submitPromotion(): void {
    if (!this.promoFormValid()) return;
    const type = this.promoType();
    const currency = this.promoCurrency().trim().toUpperCase() || 'EUR';
    const body: CreatePromotionRequest = {
      name: this.promoName().trim(),
      code: this.promoCode().trim().toUpperCase() || undefined,
      type,
      value: type === 'PERCENTAGE' ? Number(this.promoValue()) : undefined,
      valueMinor: type === 'FIXED_AMOUNT' ? (majorToMinor(Number(this.promoValue()), currency) ?? undefined) : undefined,
      currency: type === 'FIXED_AMOUNT' || this.promoMinOrderMajor() != null ? currency : undefined,
      minOrderAmountMinor:
        this.promoMinOrderMajor() != null ? (majorToMinor(Number(this.promoMinOrderMajor()), currency) ?? undefined) : undefined,
      startsAt: this.promoStartsAt() ? new Date(this.promoStartsAt()).toISOString() : undefined,
      endsAt: this.promoEndsAt() ? new Date(this.promoEndsAt()).toISOString() : undefined,
      maxUses: this.limitValue(this.promoMaxUses()),
      maxUsesPerCustomer: this.limitValue(this.promoMaxUsesPerCustomer()),
      priority: this.promoPriority() ?? undefined,
      active: this.promoActive(),
      autoApply: this.promoAutoApply(),
      allowStacking: this.promoAllowStacking()
    };
    this.admin.createPromotion(body).subscribe({
      next: () => {
        this.promoName.set('');
        this.promoCode.set('');
        this.promoValue.set(null);
        this.promoStartsAt.set('');
        this.promoEndsAt.set('');
        this.promoMaxUses.set(null);
        this.promoMaxUsesPerCustomer.set(null);
        this.promoPriority.set(null);
        this.promoMinOrderMajor.set(null);
        this.toast.success(tr("Promotion créée."));
      },
      error: (error: unknown) => this.toast.error(tr("Création impossible"), apiErrorMessage(error))
    });
  }

  exportOrders(format: "csv" | "xlsx" | "json"): void {
    this.admin.exportOrders(format).subscribe({
      next: (blob) => downloadBlob(blob, `${"holyeye-commandes."}${format}`),
      error: (error: unknown) => this.toast.error(tr("Export impossible"), apiErrorMessage(error))
    });
  }

  onProductChange(productId: string, preserveVariant = false): void {
    this.productId.set(productId);
    if (!preserveVariant) this.variantId.set('');
    if (!productId) {
      this.variants.set([]);
      return;
    }
    const cached = this.variantCache()[productId];
    if (cached) {
      this.variants.set(cached);
      return;
    }
    this.variantsLoading.set(true);
    this.api.invoke(getActiveVariants, { productId }).subscribe({
      next: (variants) => {
        const list = (variants ?? []).filter((variant) => variant.isActive !== false);
        this.variants.set(list);
        this.variantCache.update((cache) => ({ ...cache, [productId]: list }));
      },
      error: () => { this.variants.set([]); this.variantsLoading.set(false); },
      complete: () => this.variantsLoading.set(false)
    });
  }

  variantLabel(variant: ProductVariantDto): string {
    const values = (variant.attributeValues ?? [])
      .map((attribute) => attribute.attributeValue)
      .filter((value): value is string => Boolean(value));
    return values.length > 0 ? values.join(' · ') : variant.sku ?? '—';
  }

  productLabel(productId: string | undefined): string {
    if (!productId) return tr("Produit non renseigné");
    const product = this.products().find((item) => item.id === productId);
    return product ? `${product.name} (${product.sku ?? '—'})` : productId;
  }

  userLabel(userId: string | undefined): string {
    if (!userId) return '—';
    const user = this.admin.users().find((item: UserDto) => item.id === userId);
    return user ? `${user.firstName} ${user.lastName}` : userId;
  }

  variantLabelFor(productId: string | undefined, variantId: string | undefined): string {
    if (!variantId) return '—';
    const cached = productId ? this.variantCache()[productId] : undefined;
    const variant = cached?.find((item) => item.id === variantId);
    return variant?.sku ?? variantId;
  }

  submit(event: Event): void {
    event.preventDefault();
    if (!this.formValid()) {
      this.toast.warning(tr("Tarif incomplet"), tr("Sélectionnez un produit, une cible et un prix supérieur à zéro."));
      return;
    }
    const product = this.products().find((item) => item.id === this.productId());
    const validUntil = this.validUntil() ? new Date(this.validUntil()).toISOString() : undefined;
    const editing = this.editing();

    if (this.mode() === 'NEGOTIATED') {
      const request = {
        productId: this.productId(),
        variantId: this.variantId() || undefined,
        userId: this.userId(),
        priceMinor: majorToMinor(this.price(), 'EUR') ?? 0,
        minQuantity: this.minQuantity(),
        currency: 'EUR',
        active: this.active(),
        validUntil
      };
      const call$ =
        editing && editing.kind === 'NEGOTIATED'
          ? this.admin.updateNegotiated(editing.id, request)
          : this.admin.createNegotiated(request);
      call$.subscribe({
        next: (saved) => {
          this.toast.success(
            editing ? tr("Tarif négocié mis à jour") : tr("Tarif négocié créé"),
            `${this.productLabel(saved.productId ?? undefined)} — ${moneyMinor(saved.priceMinor, saved.currency ?? undefined)} HT`
          );
          this.resetForm();
        },
        error: (error: unknown) =>
          this.toast.error(editing ? tr("Mise à jour impossible") : tr("Création impossible"), apiErrorMessage(error))
      });
    } else {
      const request = {
        productId: this.productId(),
        productSku: product?.sku ?? undefined,
        productReferenceValid: Boolean(product),
        variantId: this.variantId() || undefined,
        customerGroup: this.customerGroup(),
        priceMinor: majorToMinor(this.price(), 'EUR') ?? 0,
        minQuantity: this.minQuantity(),
        currency: 'EUR',
        active: this.active(),
        validUntil
      };
      const call$ =
        editing && editing.kind === 'GROUP'
          ? this.admin.updateGroupPrice(editing.id, request)
          : this.admin.createGroupPrice(request);
      call$.subscribe({
        next: (saved) => {
          this.toast.success(
            editing ? tr("Prix de groupe mis à jour") : tr("Prix de groupe créé"),
            `${this.productLabel(saved.productId ?? undefined)} — ${moneyMinor(saved.priceMinor, saved.currency ?? undefined)} HT`
          );
          this.resetForm();
        },
        error: (error: unknown) =>
          this.toast.error(editing ? tr("Mise à jour impossible") : tr("Création impossible"), apiErrorMessage(error))
      });
    }
  }

  edit(row: {
    id?: string;
    kind: PriceMode;
    productId?: string;
    variantId?: string;
    userId?: string;
    customerGroup?: 'WHOLESALE' | 'B2B';
    price?: number;
    minQuantity?: number;
    validUntil?: string;
    active?: boolean;
  }): void {
    if (!row.id) return;
    this.editing.set({ kind: row.kind, id: row.id });
    this.mode.set(row.kind);
    this.productId.set(row.productId ?? '');
    this.variantId.set(row.variantId ?? '');
    this.userId.set(row.userId ?? '');
    if (row.customerGroup) this.customerGroup.set(row.customerGroup);
    this.price.set(row.price ?? 0);
    this.minQuantity.set(row.minQuantity ?? 1);
    this.validUntil.set(row.validUntil ? row.validUntil.slice(0, 10) : '');
    this.active.set(row.active !== false);
    if (row.productId) this.onProductChange(row.productId, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async remove(row: { id?: string; kind: PriceMode; productId?: string }): Promise<void> {
    if (!row.id) return;
    const label = `${row.kind === 'NEGOTIATED' ? tr("ce tarif négocié") : tr("ce prix de groupe")} (${this.productLabel(row.productId)})`;
    if (!(await this.confirmDialog.confirm(`${tr("Retirer")} ${label} ?`))) {
      return;
    }
    const id = row.id;
    const call$ = row.kind === 'NEGOTIATED' ? this.admin.deleteNegotiated(id) : this.admin.deleteGroupPrice(id);
    call$.subscribe({
      next: () => {
        if (this.editing()?.id === id) this.cancelEdit();
        this.toast.info(tr("Tarif retiré"), tr("La règle n’est plus appliquée au calcul des prix."));
      },
      error: (error: unknown) => this.toast.error(tr("Retrait impossible"), apiErrorMessage(error))
    });
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.resetForm();
  }

  private resetForm(): void {
    this.editing.set(null);
    this.productId.set('');
    this.variantId.set('');
    this.userId.set('');
    this.price.set(0);
    this.minQuantity.set(1);
    this.validUntil.set('');
    this.active.set(true);
    this.variants.set([]);
  }

  private loadProducts(): void {
    this.productsLoading.set(true);
    this.api
      .invoke(search1, { status: 'PUBLISHED', page: 0, size: 200, sort: "name,asc" })
      .subscribe({
        next: (result) => this.products.set(result.content ?? []),
        error: (error: unknown) => { this.productsLoading.set(false); this.toast.error(tr("Produits indisponibles"), apiErrorMessage(error)); },
        complete: () => this.productsLoading.set(false)
      });
  }
}

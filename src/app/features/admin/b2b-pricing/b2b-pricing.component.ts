import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { Api } from '../../../api/api';
import {
  CustomerGroupPriceDto,
  NegotiatedPriceDto,
  ProductDto,
  ProductVariantDto,
  UserDto
} from '../../../api/models';
import { productSearchControllerSearch as search1 } from '../../../api/fn/product-search/product-search-controller-search';
import { productVariantControllerGetActiveVariants as getActiveVariants } from '../../../api/fn/product-variants/product-variant-controller-get-active-variants';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, majorToMinor, minorToMajor, money, moneyMinor, numberFr } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';

type PriceMode = 'NEGOTIATED' | 'GROUP';
type PriceTab = 'ALL' | 'NEGOTIATED' | 'GROUP';

@Component({
  selector: 'app-b2b-pricing',
  standalone: true,
  imports: [FormsModule, IconComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Tarification B2B</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Prix négociés & prix de groupe</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">
            Appliquez des tarifs dédiés par client ou par groupe, au niveau produit ou variante, avec quantité minimum et date de fin de validité.
          </p>
        </div>
        <div class="flex gap-2 text-xs">
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.negotiatedPrices().length }}</span> <span class="text-ink-500">négociés</span></span>
          <span class="rounded-xl border border-ink-200 bg-white px-3 py-2"><span class="font-display text-lg font-black text-ink-900">{{ admin.groupPrices().length }}</span> <span class="text-ink-500">groupes</span></span>
        </div>
      </div>

      <div class="grid items-start gap-5 xl:grid-cols-[24rem_1fr]">
        <!-- Formulaire -->
        <section class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div class="flex items-center justify-between gap-2">
              <p class="section-title text-sm">{{ editing() ? 'Modifier le tarif' : 'Créer un tarif' }}</p>
              @if (editing()) {
                <button type="button" class="text-[11px] font-bold text-ink-500 hover:text-ink-900" (click)="cancelEdit()">Annuler</button>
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
              <button type="button" class="rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50" [class]="mode() === 'NEGOTIATED' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'" [disabled]="!!editing()" (click)="mode.set('NEGOTIATED')">Prix négocié</button>
              <button type="button" class="rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50" [class]="mode() === 'GROUP' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'" [disabled]="!!editing()" (click)="mode.set('GROUP')">Prix de groupe</button>
            </div>

            <div>
              <label class="label" for="priceProduct">Produit</label>
              <select id="priceProduct" class="input" [ngModel]="productId()" (ngModelChange)="onProductChange($event)" name="priceProduct">
                <option value="">Sélectionner un produit…</option>
                @for (product of products(); track product.id) {
                  <option [value]="product.id">{{ product.name }} — {{ product.sku }}</option>
                }
              </select>
              @if (productsLoading()) {
                <p class="hint">Chargement des produits…</p>
              }
            </div>

            <div>
              <label class="label" for="priceVariant">Variante <span class="font-normal text-ink-400">(optionnel)</span></label>
              <select id="priceVariant" class="input" [ngModel]="variantId()" (ngModelChange)="variantId.set($event)" name="priceVariant" [disabled]="!productId()">
                <option value="">Produit de base (sans variante)</option>
                @for (variant of variants(); track variant.id) {
                  <option [value]="variant.id">{{ variant.sku }} — {{ variantLabel(variant) }}</option>
                }
              </select>
              @if (productId() && variants().length === 0 && !variantsLoading()) {
                <p class="hint">Aucune variante active pour ce produit.</p>
              } @else {
                <p class="hint">Le tarif variante est prioritaire sur le tarif produit.</p>
              }
            </div>

            @if (mode() === 'NEGOTIATED') {
              <div>
                <label class="label" for="priceUser">Client professionnel</label>
                <select id="priceUser" class="input" [ngModel]="userId()" (ngModelChange)="userId.set($event)" name="priceUser">
                  <option value="">Sélectionner un compte…</option>
                  @for (user of businessUsers(); track user.id) {
                    <option [value]="user.id">{{ user.firstName }} {{ user.lastName }} — {{ user.email }}</option>
                  }
                </select>
                <p class="hint">{{ businessUsers().length }} compte(s) B2B disponibles.</p>
              </div>
            } @else {
              <div>
                <label class="label" for="priceGroup">Groupe client</label>
                <select id="priceGroup" class="input" [ngModel]="customerGroup()" (ngModelChange)="customerGroup.set($event)" name="priceGroup">
                  <option value="B2B">B2B — comptes standards</option>
                  <option value="WHOLESALE">WHOLESALE — grossistes</option>
                </select>
              </div>
            }

            <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
              <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="active()" (change)="active.set(!active())" />
              Tarif actif immédiatement
            </label>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="priceValue">Prix unitaire HT</label>
                <input id="priceValue" type="number" min="0" step="0.01" class="input tabular-nums" [ngModel]="price()" (ngModelChange)="price.set(+$event)" name="priceValue" />
              </div>
              <div>
                <label class="label" for="priceMin">MOQ</label>
                <input id="priceMin" type="number" min="1" step="1" class="input tabular-nums" [ngModel]="minQuantity()" (ngModelChange)="minQuantity.set(+$event || 1)" name="priceMin" />
              </div>
            </div>

            <div>
              <label class="label" for="priceUntil">Valable jusqu’au</label>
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
              <p class="text-center text-[10px] text-ink-400">Produit, cible et prix strictement positif requis.</p>
            }
          </form>
        </section>

        <!-- Liste -->
        <section class="card overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div>
              <p class="section-title text-sm">Règles tarifaires</p>
              <p class="mt-0.5 text-[11px] text-ink-500">{{ filteredPrices().length }} règle(s) affichée(s)</p>
            </div>
            <div class="flex items-center gap-2">
              <div class="flex rounded-xl border border-ink-200 bg-white p-0.5">
                @for (tab of tabs; track tab.id) {
                  <button type="button" class="rounded-lg px-2.5 py-1 text-[11px] font-bold" [class]="tabFilter() === tab.id ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-800'" (click)="tabFilter.set(tab.id)">{{ tab.label }}</button>
                }
              </div>
              <div class="relative">
                <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="13" /></span>
                <input class="input input-sm w-40 pl-8" placeholder="Filtrer…" [ngModel]="search()" (ngModelChange)="search.set($event)" name="search" />
              </div>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="table-dense min-w-[680px]">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Produit / variante</th>
                  <th>Cible</th>
                  <th class="text-right">Prix HT</th>
                  <th class="text-right">MOQ</th>
                  <th>Validité</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredPrices(); track row.key) {
                  <tr>
                    <td>
                      @if (row.kind === 'NEGOTIATED') {
                        <span class="badge bg-brass-100 text-brass-800">Négocié</span>
                      } @else {
                        <span class="badge bg-steel-100 text-steel-800">Groupe</span>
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
                        <p class="text-[10px] text-ink-400">Client dédié</p>
                      } @else {
                        <p class="text-xs text-ink-800">{{ row.customerGroup === 'WHOLESALE' ? 'Grossistes' : 'Comptes B2B' }}</p>
                        <p class="text-[10px] text-ink-400">Groupe client</p>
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
                        <p class="text-[11px] text-ink-400">Sans limite</p>
                      }
                      @if (row.active === false) {
                        <app-status-badge kind="custom" status="Inactif" customLabel="Inactif" customTone="bg-ink-100 text-ink-500" />
                      } @else if (row.active === true) {
                        <app-status-badge kind="custom" status="Actif" customLabel="Actif" customTone="bg-emerald-100 text-emerald-700" />
                      }
                    </td>
                    <td class="text-right">
                      <div class="flex justify-end gap-1">
                        <button type="button" class="rounded-lg border border-ink-200 px-2 py-1 text-[10px] font-bold text-ink-700 hover:bg-ink-50" [disabled]="admin.saving()" (click)="edit(row)">Modifier</button>
                        <button type="button" class="rounded-lg border border-red-200 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-50" [disabled]="admin.saving()" (click)="remove(row)">Retirer</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="py-10 text-center text-xs text-ink-500">Aucune règle tarifaire ne correspond à ce filtre.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="border-t border-ink-200 bg-ink-50/50 px-4 py-3 text-[11px] leading-relaxed text-ink-500">
            <p class="flex items-start gap-1.5"><app-icon name="alert" [size]="13" class="mt-0.5 shrink-0" />
              La modification met à jour la règle existante. Une règle retirée ne sera plus disponible pour les futurs calculs de prix.
            </p>
          </div>
        </section>
      </div>
    </div>
  `
})
export class B2bPricingComponent {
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
    { id: 'ALL', label: 'Toutes' },
    { id: 'NEGOTIATED', label: 'Négociés' },
    { id: 'GROUP', label: 'Groupes' }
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
          key: `np-${price.id}`,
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
          key: `gp-${price.id}`,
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

  constructor() {
    this.loadProducts();
    if (this.admin.users().length === 0) this.admin.loadAll();
    effect(() => {
      if (this.mode() === 'GROUP' && this.customerGroup() !== 'B2B' && this.customerGroup() !== 'WHOLESALE') {
        this.customerGroup.set('B2B');
      }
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
      error: () => this.variants.set([]),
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
    if (!productId) return 'Produit non renseigné';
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
      this.toast.warning('Tarif incomplet', 'Sélectionnez un produit, une cible et un prix supérieur à zéro.');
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
            editing ? 'Tarif négocié mis à jour' : 'Tarif négocié créé',
            `${this.productLabel(saved.productId ?? undefined)} — ${moneyMinor(saved.priceMinor, saved.currency ?? undefined)} HT`
          );
          this.resetForm();
        },
        error: (error: unknown) =>
          this.toast.error(editing ? 'Mise à jour impossible' : 'Création impossible', apiErrorMessage(error))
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
            editing ? 'Prix de groupe mis à jour' : 'Prix de groupe créé',
            `${this.productLabel(saved.productId ?? undefined)} — ${moneyMinor(saved.priceMinor, saved.currency ?? undefined)} HT`
          );
          this.resetForm();
        },
        error: (error: unknown) =>
          this.toast.error(editing ? 'Mise à jour impossible' : 'Création impossible', apiErrorMessage(error))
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  remove(row: { id?: string; kind: PriceMode; productId?: string }): void {
    if (!row.id) return;
    const label = `${row.kind === 'NEGOTIATED' ? 'ce tarif négocié' : 'ce prix de groupe'} (${this.productLabel(row.productId)})`;
    if (!window.confirm(`Retirer ${label} ?`)) {
      return;
    }
    const id = row.id;
    const call$ = row.kind === 'NEGOTIATED' ? this.admin.deleteNegotiated(id) : this.admin.deleteGroupPrice(id);
    call$.subscribe({
      next: () => {
        if (this.editing()?.id === id) this.cancelEdit();
        this.toast.info('Tarif retiré', 'La règle n’est plus appliquée au calcul des prix.');
      },
      error: (error: unknown) => this.toast.error('Retrait impossible', apiErrorMessage(error))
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
      .invoke(search1, { status: 'PUBLISHED', page: 0, size: 200, sort: 'name,asc' })
      .subscribe({
        next: (result) => this.products.set(result.content ?? []),
        error: (error: unknown) => this.toast.error('Produits indisponibles', apiErrorMessage(error)),
        complete: () => this.productsLoading.set(false)
      });
  }
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminInventoryService } from '../../../core/services/admin-inventory.service';
import { AdminCatalogService } from '../../../core/services/admin-catalog.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, majorToMinor, numberFr } from '../../../core/utils/format';
import { forkJoin, switchMap } from 'rxjs';
import { CycleCountDto, OrderItemDto, PurchaseOrderDto, PickWaveDto, StockDto } from '../../../api/models';

@Component({
  selector: 'app-b2b-inventory',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">Administration</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Inventaire & entrepôts</h1>
        <p class="mt-1 text-sm text-ink-500">Niveaux de stock par entrepôt et par produit (lecture seule).</p>
      </div>

      <div class="grid items-start gap-4 xl:grid-cols-[22rem_1fr]">
        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">Entrepôts</p></div>
          <div class="divide-y divide-ink-100">
            @for (warehouse of inventory.warehouses(); track warehouse.id) {
              <button
                type="button"
                class="block w-full px-4 py-2.5 text-left text-xs hover:bg-ink-50"
                [class.bg-primary-50]="inventory.selectedWarehouseId() === warehouse.id"
                (click)="inventory.selectWarehouse(warehouse.id)"
              >
                <span class="flex items-center justify-between gap-2">
                  <span class="truncate font-semibold text-ink-900">{{ warehouse.name || warehouse.id }}</span>
                  <span class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="warehouse.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ warehouse.status }}</span>
                </span>
                <span class="mt-0.5 block text-[10px] text-ink-500">
                  {{ warehouse.location || '—' }} · {{ warehouse.countryCode || '—' }}@if (warehouse.warehouseType) { · {{ warehouse.warehouseType }} }@if (warehouse.supportsExpress) { · express }
                </span>
              </button>
            } @empty {
              <p class="p-4 text-xs text-ink-500">{{ inventory.loading() ? 'Chargement des entrepôts…' : 'Aucun entrepôt.' }}</p>
            }
          </div>
        </div>

        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">Stock de l’entrepôt sélectionné</p></div>
          @if (inventory.stockLoading()) {
            <p class="p-4 text-xs text-ink-500">Chargement du stock…</p>
          } @else if (inventory.warehouseStock().length > 0) {
            <div class="overflow-x-auto">
              <table class="w-full min-w-[42rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">Produit</th>
                    <th class="px-4 py-2 font-semibold">SKU</th>
                    <th class="px-4 py-2 text-right font-semibold">Quantité</th>
                    <th class="px-4 py-2 text-right font-semibold">Réservé</th>
                    <th class="px-4 py-2 text-right font-semibold">Disponible</th>
                    <th class="px-4 py-2 text-right font-semibold">Seuil / sécurité</th>
                    <th class="px-4 py-2 font-semibold">Dernier comptage</th>
                    <th class="px-4 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                  @for (row of inventory.warehouseStock(); track row.id) {
                    <tr [class.text-red-600]="isLow(row)">
                      <td class="max-w-56 truncate px-4 py-2 font-medium text-ink-900">{{ stockLabel(row) }}</td>
                      <td class="px-4 py-2 font-mono text-[10px] text-ink-500">{{ row.sku || row.product?.sku || '—' }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.quantity ?? 0) }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.reservedQuantity ?? 0) }}</td>
                      <td class="px-4 py-2 text-right font-semibold tabular-nums">{{ numberFr(row.availableQuantity ?? 0) }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.reorderLevel ?? 0) }} / {{ numberFr(row.safetyStock ?? 0) }}</td>
                      <td class="px-4 py-2 text-ink-500">{{ formatDate(row.lastCountedAt) }}</td>
                      <td class="px-4 py-2 text-right">
                        <button class="btn-ghost btn-xs" type="button" (click)="selectAdjustRow(row)">Ajuster</button>
                        <button class="btn-ghost btn-xs" type="button" (click)="selectPolicyRow(row)">Politique</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="p-4 text-xs text-ink-500">Aucune ligne de stock pour cet entrepôt.</p>
          }
        </div>
      </div>

      @if (adjustRow(); as row) {
        <div class="card p-4">
          <p class="section-title text-sm">Ajuster le stock — {{ stockLabel(row) }}@if (row.sku) { ({{ row.sku }}) }</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <label class="block">
              <span class="label">Nouvelle quantité</span>
              <input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="adjustQuantity()" (ngModelChange)="adjustQuantity.set($event)" name="adjustQuantity" />
            </label>
            <label class="block">
              <span class="label">Motif *</span>
              <input class="input input-sm mt-1" placeholder="Comptage physique" [ngModel]="adjustReason()" (ngModelChange)="adjustReason.set($event)" name="adjustReason" />
            </label>
            <label class="block">
              <span class="label">Référence</span>
              <input class="input input-sm mt-1" placeholder="Optionnel" [ngModel]="adjustReference()" (ngModelChange)="adjustReference.set($event)" name="adjustReference" />
            </label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="inventory.saving() || adjustQuantity() == null || !adjustReason().trim()" (click)="submitAdjust(row)">Enregistrer</button>
            <button class="btn-ghost btn-sm" type="button" (click)="adjustRow.set(null)">Annuler</button>
          </div>
        </div>
      }

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card p-4">
          <p class="section-title text-sm">Définir le stock d’un produit</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <label class="block">
              <span class="label">Produit (UUID)</span>
              <input class="input input-sm mt-1 font-mono" [ngModel]="setProductId()" (ngModelChange)="setProductId.set($event)" name="setProductId" />
            </label>
            <label class="block">
              <span class="label">Entrepôt</span>
              <select class="input input-sm mt-1 w-full" name="setWarehouseId" [ngModel]="setWarehouseId()" (ngModelChange)="setWarehouseId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) {
                  <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option>
                }
              </select>
            </label>
            <label class="block">
              <span class="label">Quantité</span>
              <input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="setQuantity()" (ngModelChange)="setQuantity.set($event)" name="setQuantity" />
            </label>
          </div>
          <button class="btn-secondary btn-sm mt-3" type="button" [disabled]="inventory.saving() || !setProductId().trim() || !setWarehouseId() || setQuantity() == null" (click)="submitSetStock()">Définir</button>
        </div>

        <div class="card p-4">
          <p class="section-title text-sm">Transférer du stock</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            <label class="block">
              <span class="label">Produit (UUID)</span>
              <input class="input input-sm mt-1 font-mono" [ngModel]="transferProductId()" (ngModelChange)="transferProductId.set($event)" name="transferProductId" />
            </label>
            <label class="block">
              <span class="label">Quantité</span>
              <input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="transferQuantity()" (ngModelChange)="transferQuantity.set($event)" name="transferQuantity" />
            </label>
            <label class="block">
              <span class="label">De</span>
              <select class="input input-sm mt-1 w-full" name="transferFromId" [ngModel]="transferFromId()" (ngModelChange)="transferFromId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) {
                  <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option>
                }
              </select>
            </label>
            <label class="block">
              <span class="label">Vers</span>
              <select class="input input-sm mt-1 w-full" name="transferToId" [ngModel]="transferToId()" (ngModelChange)="transferToId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) {
                  <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option>
                }
              </select>
            </label>
          </div>
          <button class="btn-secondary btn-sm mt-3" type="button" [disabled]="inventory.saving() || !transferProductId().trim() || !transferFromId() || !transferToId() || transferFromId() === transferToId() || !transferQuantity()" (click)="submitTransfer()">Transférer</button>
          @if (transferFromId() && transferFromId() === transferToId()) {
            <p class="mt-1 text-[10px] text-red-600">L’entrepôt source et la destination doivent être différents.</p>
          }
        </div>
      </div>

      @if (policyRow(); as row) {
        <div class="card p-4">
          <p class="section-title text-sm">Politique de stock — {{ stockLabel(row) }}@if (row.sku) { ({{ row.sku }}) }</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-4">
            <label class="block"><span class="label">Seuil de réassort</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="polReorderLevel()" (ngModelChange)="polReorderLevel.set($event)" name="polReorderLevel" /></label>
            <label class="block"><span class="label">Quantité de réassort</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="polReorderQuantity()" (ngModelChange)="polReorderQuantity.set($event)" name="polReorderQuantity" /></label>
            <label class="block"><span class="label">Stock de sécurité</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="polSafetyStock()" (ngModelChange)="polSafetyStock.set($event)" name="polSafetyStock" /></label>
            <label class="block"><span class="label">Stock cible</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="polTargetStock()" (ngModelChange)="polTargetStock.set($event)" name="polTargetStock" /></label>
          </div>
          <div class="mt-3 flex gap-2">
            <button class="btn-primary btn-sm" type="button" [disabled]="inventory.saving()" (click)="submitPolicy(row)">Enregistrer</button>
            <button class="btn-ghost btn-sm" type="button" (click)="policyRow.set(null)">Annuler</button>
          </div>
        </div>
      }

      <div class="card p-4">
        <p class="section-title text-sm">Réserver du stock pour une commande</p>
        <p class="mt-1 text-[11px] text-ink-500">L’entrepôt est alloué automatiquement par le serveur ; la réservation expire sous 24 h si elle n’est pas consommée. Idempotence gérée côté serveur (clé générée à chaque envoi).</p>
        <label class="mt-3 block max-w-md">
          <span class="label">Commande (UUID) *</span>
          <input class="input input-sm mt-1 font-mono" [ngModel]="reserveOrderId()" (ngModelChange)="reserveOrderId.set($event)" name="reserveOrderId" />
        </label>
        <div class="mt-3 space-y-1.5">
          @for (line of reserveLines(); track $index; let index = $index) {
            <div class="flex flex-wrap items-center gap-2">
              <input class="input input-sm min-w-52 flex-1 font-mono" placeholder="Produit (UUID)" [ngModel]="line.productId" (ngModelChange)="setReserveLine(index, 'productId', $event)" [name]="'reserve-product-' + index" />
              <input class="input input-sm w-44 font-mono" placeholder="Variante (optionnel)" [ngModel]="line.variantId" (ngModelChange)="setReserveLine(index, 'variantId', $event)" [name]="'reserve-variant-' + index" />
              <input class="input input-sm w-24 tabular-nums" type="number" min="1" placeholder="Qté" [ngModel]="line.quantity" (ngModelChange)="setReserveLine(index, 'quantity', $event)" [name]="'reserve-qty-' + index" />
              <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="reserveLines().length === 1" (click)="removeReserveLine(index)">Retirer</button>
            </div>
          }
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <button class="btn-ghost btn-xs" type="button" (click)="addReserveLine()">+ Ligne</button>
          <button class="btn-secondary btn-sm" type="button" [disabled]="inventory.saving() || !reserveOrderId().trim() || !reserveFormValid()" (click)="submitReserve()">Réserver</button>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">Stock par produit</p></div>
        <div class="flex flex-wrap items-end gap-2 border-b border-ink-100 px-4 py-3">
          <label class="min-w-64 flex-1 block">
            <span class="label">Identifiant produit (UUID)</span>
            <input class="input input-sm mt-1 font-mono" placeholder="ex : 550e8400-e29b-41d4-a716-446655440000" [ngModel]="productIdInput()" (ngModelChange)="productIdInput.set($event)" name="productIdInput" />
          </label>
          <button class="btn-secondary btn-sm" type="button" [disabled]="inventory.productLoading() || !productIdInput().trim()" (click)="loadProductStock()">
            {{ inventory.productLoading() ? 'Chargement…' : 'Rechercher' }}
          </button>
        </div>
        @if (inventory.productStock().length > 0) {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[36rem] text-left text-xs">
              <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                <tr>
                  <th class="px-4 py-2 font-semibold">Entrepôt</th>
                  <th class="px-4 py-2 text-right font-semibold">Quantité</th>
                  <th class="px-4 py-2 text-right font-semibold">Réservé</th>
                  <th class="px-4 py-2 text-right font-semibold">Disponible</th>
                  <th class="px-4 py-2 text-right font-semibold">Cible</th>
                  <th class="px-4 py-2 font-semibold">Rapproché le</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ink-100">
                @for (row of inventory.productStock(); track row.id) {
                  <tr>
                    <td class="px-4 py-2 font-medium text-ink-900">{{ row.warehouse?.name || row.warehouse?.id || '—' }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.quantity ?? 0) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.reservedQuantity ?? 0) }}</td>
                    <td class="px-4 py-2 text-right font-semibold tabular-nums">{{ numberFr(row.availableQuantity ?? 0) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.targetStock ?? 0) }}</td>
                    <td class="px-4 py-2 text-ink-500">{{ formatDate(row.lastReconciledAt) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="p-4 text-xs text-ink-500">Aucun stock pour ce produit (ou recherche non lancée).</p>
        }
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">Ordres d’achat</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.purchaseOrderPage() === 0" (click)="inventory.loadPurchaseOrders(inventory.purchaseOrderPage() - 1)">Précédent</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.purchaseOrderPage() + 1 >= inventory.purchaseOrderTotalPages()" (click)="inventory.loadPurchaseOrders(inventory.purchaseOrderPage() + 1)">Suivant</button>
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[44rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">Fournisseur</th>
                <th class="px-4 py-2 font-semibold">Entrepôt</th>
                <th class="px-4 py-2 font-semibold">Statut</th>
                <th class="px-4 py-2 font-semibold">Attendu le</th>
                <th class="px-4 py-2 font-semibold">Lignes / reçu</th>
                <th class="px-4 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (order of inventory.purchaseOrders(); track order.id) {
                <tr>
                  <td class="px-4 py-2 font-medium text-ink-900">{{ order.supplierName || '—' }}@if (order.supplierReference) { <span class="text-ink-400">· {{ order.supplierReference }}</span> }</td>
                  <td class="px-4 py-2 text-ink-600">{{ warehouseName(order.warehouseId) }}</td>
                  <td class="px-4 py-2"><span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-700">{{ order.status }}</span></td>
                  <td class="px-4 py-2 text-ink-500">{{ formatDate(order.expectedAt) }}</td>
                  <td class="px-4 py-2 tabular-nums text-ink-600">{{ orderLinesSummary(order) }}</td>
                  <td class="px-4 py-2 text-right">
                    @if (order.status === 'ORDERED' || order.status === 'PARTIALLY_RECEIVED') {
                      <button class="btn-ghost btn-xs" type="button" (click)="selectReceiveOrder(order)">Réceptionner</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucun ordre d’achat.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ inventory.purchaseOrderPage() + 1 }} / {{ inventory.purchaseOrderTotalPages() }} · {{ inventory.purchaseOrderTotalElements() }} ordres</p>

        @if (receiveOrder(); as order) {
          <div class="border-t border-ink-200 p-4">
            <p class="label">Réception — {{ order.supplierName || order.id }} (quantités déjà reçues déduites)</p>
            <div class="mt-2 space-y-1.5">
              @for (row of receiveRows(); track row.productId) {
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="min-w-48 flex-1 truncate font-mono text-[10px] text-ink-700">{{ row.productId }}</span>
                  <span class="tabular-nums text-ink-500">restant {{ numberFr(row.remaining) }}</span>
                  <input class="input input-sm w-28 tabular-nums" type="number" min="0" [ngModel]="row.quantity" (ngModelChange)="setReceiveQuantity(row.productId, $event)" [name]="'recv-' + row.productId" />
                </div>
              }
            </div>
            <div class="mt-3 flex flex-wrap items-end gap-2">
              <label class="block">
                <span class="label">Référence</span>
                <input class="input input-sm mt-1" placeholder="BL n°…" [ngModel]="receiveReference()" (ngModelChange)="receiveReference.set($event)" name="receiveReference" />
              </label>
              <button class="btn-primary btn-sm" type="button" [disabled]="inventory.saving() || !hasReceiveQuantity()" (click)="submitReceive(order)">Valider la réception</button>
              <button class="btn-ghost btn-sm" type="button" (click)="receiveOrder.set(null)">Annuler</button>
            </div>
          </div>
        }

        <div class="border-t border-ink-100 p-4">
          <p class="label">Nouvel ordre d’achat</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block"><span class="label">Fournisseur</span><input class="input input-sm mt-1" [ngModel]="poSupplier()" (ngModelChange)="poSupplier.set($event)" name="poSupplier" /></label>
            <label class="block"><span class="label">Référence fournisseur</span><input class="input input-sm mt-1" [ngModel]="poReference()" (ngModelChange)="poReference.set($event)" name="poReference" /></label>
            <label class="block">
              <span class="label">Entrepôt</span>
              <select class="input input-sm mt-1 w-full" name="poWarehouseId" [ngModel]="poWarehouseId()" (ngModelChange)="poWarehouseId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) { <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option> }
              </select>
            </label>
            <label class="block"><span class="label">Attendu le</span><input class="input input-sm mt-1" type="date" [ngModel]="poExpectedAt()" (ngModelChange)="poExpectedAt.set($event)" name="poExpectedAt" /></label>
          </div>
          <div class="mt-3 space-y-1.5">
            @for (line of poLines(); track $index; let index = $index) {
              <div class="flex flex-wrap items-center gap-2">
                <input class="input input-sm min-w-52 flex-1 font-mono" placeholder="Produit (UUID)" [ngModel]="line.productId" (ngModelChange)="setPoLine(index, 'productId', $event)" [name]="'po-product-' + index" />
                <input class="input input-sm w-28 tabular-nums" type="number" min="1" placeholder="Qté" [ngModel]="line.quantity" (ngModelChange)="setPoLine(index, 'quantity', $event)" [name]="'po-qty-' + index" />
                <input class="input input-sm w-32 tabular-nums" type="number" min="0" step="0.01" placeholder="Coût unit. HT" [ngModel]="line.unitCostMajor" (ngModelChange)="setPoLine(index, 'unitCostMajor', $event)" [name]="'po-cost-' + index" />
                <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="poLines().length === 1" (click)="removePoLine(index)">Retirer</button>
              </div>
            }
          </div>
          <div class="mt-3 flex items-center gap-2">
            <button class="btn-ghost btn-xs" type="button" (click)="addPoLine()">+ Ligne</button>
            <button class="btn-primary btn-sm" type="button" [disabled]="inventory.saving() || !poFormValid()" (click)="submitPurchaseOrder()">Créer l’ordre</button>
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">Comptages tournants</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.cycleCountPage() === 0" (click)="inventory.loadCycleCounts(inventory.cycleCountPage() - 1)">Précédent</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.cycleCountPage() + 1 >= inventory.cycleCountTotalPages()" (click)="inventory.loadCycleCounts(inventory.cycleCountPage() + 1)">Suivant</button>
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[40rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">Entrepôt</th>
                <th class="px-4 py-2 font-semibold">Référence</th>
                <th class="px-4 py-2 font-semibold">Statut</th>
                <th class="px-4 py-2 font-semibold">Créé le</th>
                <th class="px-4 py-2 font-semibold">Lignes</th>
                <th class="px-4 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (count of inventory.cycleCounts(); track count.id) {
                <tr>
                  <td class="px-4 py-2 font-medium text-ink-900">{{ warehouseName(count.warehouseId) }}</td>
                  <td class="px-4 py-2 text-ink-600">{{ count.reference || '—' }}</td>
                  <td class="px-4 py-2"><span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-700">{{ count.status }}</span></td>
                  <td class="px-4 py-2 text-ink-500">{{ formatDate(count.createdAt) }}</td>
                  <td class="px-4 py-2 tabular-nums text-ink-600">{{ count.lines?.length ?? 0 }}</td>
                  <td class="px-4 py-2 text-right">
                    @if (count.status === 'OPEN') {
                      <button class="btn-ghost btn-xs" type="button" (click)="selectCycleCount(count)">Compter</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucun comptage tournant.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ inventory.cycleCountPage() + 1 }} / {{ inventory.cycleCountTotalPages() }} · {{ inventory.cycleCountTotalElements() }} comptages</p>

        @if (completeCount(); as count) {
          <div class="border-t border-ink-200 p-4">
            <p class="label">Saisie du comptage — {{ warehouseName(count.warehouseId) }}</p>
            <p class="mt-1 text-[11px] text-amber-700">La validation ajuste le stock aux quantités comptées (écarts inclus).</p>
            <div class="mt-2 space-y-1.5">
              @for (line of count.lines ?? []; track line.stockId) {
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="min-w-48 flex-1 truncate font-medium text-ink-800">{{ stockName(line.stockId) }}</span>
                  <span class="tabular-nums text-ink-500">attendu {{ numberFr(line.expectedQuantity) }}</span>
                  <input class="input input-sm w-28 tabular-nums" type="number" min="0" [ngModel]="countedQuantities()[line.stockId]" (ngModelChange)="setCountedQuantity(line.stockId, $event)" [name]="'cc-' + line.stockId" />
                  <input class="input input-sm w-40" placeholder="Note ligne" [ngModel]="countedNotes()[line.stockId]" (ngModelChange)="setCountedNote(line.stockId, $event)" [name]="'ccn-' + line.stockId" />
                </div>
              } @empty {
                <p class="text-xs text-ink-500">Ce comptage ne contient aucune ligne.</p>
              }
            </div>
            <div class="mt-3 flex gap-2">
              <button class="btn-primary btn-sm" type="button" [disabled]="inventory.saving() || (count.lines?.length ?? 0) === 0" (click)="submitCompleteCount(count)">Valider le comptage</button>
              <button class="btn-ghost btn-sm" type="button" (click)="completeCount.set(null)">Annuler</button>
            </div>
          </div>
        }

        <div class="border-t border-ink-100 p-4">
          <p class="label">Nouveau comptage (instantané du stock de l’entrepôt)</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-3">
            <label class="block">
              <span class="label">Entrepôt</span>
              <select class="input input-sm mt-1 w-full" name="ccWarehouseId" [ngModel]="ccWarehouseId()" (ngModelChange)="ccWarehouseId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) { <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option> }
              </select>
            </label>
            <label class="block"><span class="label">Référence</span><input class="input input-sm mt-1" [ngModel]="ccReference()" (ngModelChange)="ccReference.set($event)" name="ccReference" /></label>
            <label class="block"><span class="label">Notes</span><input class="input input-sm mt-1" [ngModel]="ccNotes()" (ngModelChange)="ccNotes.set($event)" name="ccNotes" /></label>
          </div>
          <button class="btn-secondary btn-sm mt-3" type="button" [disabled]="inventory.saving() || !ccWarehouseId()" (click)="submitCycleCount()">Lancer le comptage</button>
        </div>
      </div>

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">Réapprovisionnement suggéré</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.replenishmentPage() === 0" (click)="inventory.loadReplenishments(inventory.replenishmentPage() - 1)">Précédent</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.replenishmentPage() + 1 >= inventory.replenishmentTotalPages()" (click)="inventory.loadReplenishments(inventory.replenishmentPage() + 1)">Suivant</button>
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[38rem] text-left text-xs">
              <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                <tr>
                  <th class="px-4 py-2 font-semibold">Produit / entrepôt</th>
                  <th class="px-4 py-2 text-right font-semibold">Disponible</th>
                  <th class="px-4 py-2 text-right font-semibold">Seuil / sécurité</th>
                  <th class="px-4 py-2 text-right font-semibold">Cible</th>
                  <th class="px-4 py-2 text-right font-semibold">Suggéré</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ink-100">
                @for (row of inventory.replenishments(); track row.stockId) {
                  <tr>
                    <td class="px-4 py-2">
                      <span class="block max-w-44 truncate font-mono text-[10px] text-ink-700">{{ row.productId }}</span>
                      <span class="block text-[10px] text-ink-400">{{ warehouseName(row.warehouseId) }} · {{ row.reason }}</span>
                    </td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.availableQuantity) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.reorderLevel) }} / {{ numberFr(row.safetyStock) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(row.targetStock) }}</td>
                    <td class="px-4 py-2 text-right font-semibold tabular-nums text-ink-900">{{ numberFr(row.suggestedQuantity) }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="px-4 py-4 text-ink-500">Aucune recommandation de réapprovisionnement.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ inventory.replenishmentPage() + 1 }} / {{ inventory.replenishmentTotalPages() }} · {{ inventory.replenishmentTotalElements() }} recommandations</p>
        </div>

        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">Tableau de bord entrepôt — {{ warehouseName(inventory.selectedWarehouseId()) }}</p>
            <button class="btn-ghost btn-xs" type="button" (click)="inventory.loadWarehouseDashboard(inventory.selectedWarehouseId())">Actualiser</button>
          </div>
          @if (inventory.warehouseDashboard(); as dashboard) {
            <div class="grid grid-cols-3 gap-2 p-3 text-center">
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.openWaves }}</p><p class="text-[10px] text-ink-500">vagues ouvertes</p></div>
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.itemsPendingPick }}</p><p class="text-[10px] text-ink-500">articles à prélever</p></div>
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.itemsPickedToday }}</p><p class="text-[10px] text-ink-500">prélevés aujourd’hui</p></div>
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.ordersValidated }}</p><p class="text-[10px] text-ink-500">validées</p></div>
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.ordersPicking }}</p><p class="text-[10px] text-ink-500">en préparation</p></div>
              <div class="rounded-lg bg-ink-50 p-2"><p class="text-lg font-black text-ink-900">{{ dashboard.ordersPacked }}</p><p class="text-[10px] text-ink-500">emballées</p></div>
            </div>
            <div class="divide-y divide-ink-100 border-t border-ink-100">
              @for (wave of dashboard.activeWaves ?? []; track wave.id) {
                <div class="flex items-center gap-2 px-4 py-2 text-xs">
                  <span class="flex-1 truncate font-mono text-[10px] text-ink-700">{{ wave.id }}</span>
                  <span class="text-ink-500">{{ wave.status }} · {{ wave.pickedItems }}/{{ wave.totalItems }}@if (wave.pickerName) { · {{ wave.pickerName }} }</span>
                </div>
              } @empty {
                <p class="p-3 text-xs text-ink-500">Aucune vague active.</p>
              }
            </div>
          } @else {
            <p class="p-4 text-xs text-ink-500">Sélectionnez un entrepôt pour afficher son tableau de bord.</p>
          }
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">Rapprochement d’inventaire</p>
          <button class="btn-ghost btn-xs" type="button" (click)="inventory.loadReconciliation()">Actualiser</button>
        </div>
        @if (inventory.reconciliation(); as report) {
          <div class="grid grid-cols-3 gap-2 border-b border-ink-100 p-3 text-center">
            <div><p class="font-display text-lg font-black text-ink-900">{{ report.totalStocks }}</p><p class="text-[10px] text-ink-500">stocks suivis</p></div>
            <div><p class="font-display text-lg font-black text-amber-700">{{ report.stocksBelowSafetyStock }}</p><p class="text-[10px] text-ink-500">sous le seuil de sécurité</p></div>
            <div><p class="font-display text-lg font-black text-red-600">{{ report.stocksWithReservationDiscrepancy }}</p><p class="text-[10px] text-ink-500">écarts de réservation</p></div>
          </div>
          <p class="px-4 pt-2 text-[10px] text-ink-400">Généré le {{ formatDate(report.generatedAt) }}</p>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[44rem] text-left text-xs">
              <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                <tr>
                  <th class="px-4 py-2 font-semibold">Produit / entrepôt</th>
                  <th class="px-4 py-2 text-right font-semibold">Quantité</th>
                  <th class="px-4 py-2 text-right font-semibold">Réservé (actif)</th>
                  <th class="px-4 py-2 text-right font-semibold">Disponible</th>
                  <th class="px-4 py-2 text-right font-semibold">Écart résa.</th>
                  <th class="px-4 py-2 font-semibold">Réassort</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ink-100">
                @for (line of report.lines; track $index) {
                  <tr>
                    <td class="px-4 py-2">
                      <span class="block max-w-44 truncate font-mono text-[10px] text-ink-700">{{ line.productId || line.stockId || '—' }}</span>
                      <span class="block text-[10px] text-ink-400">{{ warehouseName(line.warehouseId) }}</span>
                    </td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(line.quantity ?? 0) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(line.reservedQuantity ?? 0) }} ({{ numberFr(line.activeReservedQuantity ?? 0) }})</td>
                    <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(line.availableQuantity ?? 0) }}</td>
                    <td class="px-4 py-2 text-right tabular-nums" [class.text-red-600]="(line.reservedDiscrepancy ?? 0) !== 0">{{ numberFr(line.reservedDiscrepancy ?? 0) }}</td>
                    <td class="px-4 py-2">@if (line.needsReplenishment) { <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Oui</span> } @else { <span class="text-ink-400">Non</span> }</td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucune ligne au rapprochement.</td></tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="p-4 text-xs text-ink-500">Chargement du rapprochement…</p>
        }
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">Vagues de préparation — {{ warehouseName(inventory.selectedWarehouseId()) }}</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.wavePage() === 0" (click)="inventory.loadWaves(inventory.wavePage() - 1)">Précédent</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.wavePage() + 1 >= inventory.waveTotalPages()" (click)="inventory.loadWaves(inventory.wavePage() + 1)">Suivant</button>
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[42rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">Vague</th>
                <th class="px-4 py-2 font-semibold">Statut</th>
                <th class="px-4 py-2 font-semibold">Préparateur</th>
                <th class="px-4 py-2 text-right font-semibold">Prélevés</th>
                <th class="px-4 py-2 font-semibold">Créée le</th>
                <th class="px-4 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (wave of inventory.waves(); track wave.id) {
                <tr>
                  <td class="max-w-40 truncate px-4 py-2 font-mono text-[10px] text-ink-800">{{ wave.id }}@if (wave.notes) { <span class="block truncate font-sans text-[10px] text-ink-400">{{ wave.notes }}</span> }</td>
                  <td class="px-4 py-2"><span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-700">{{ wave.status }}</span></td>
                  <td class="px-4 py-2 text-ink-600">{{ wave.pickerName || '—' }}</td>
                  <td class="px-4 py-2 text-right tabular-nums">{{ wave.pickedItems }}/{{ wave.totalItems }}</td>
                  <td class="px-4 py-2 text-ink-500">{{ formatDate(wave.createdAt) }}</td>
                  <td class="px-4 py-2 text-right">
                    <button class="btn-ghost btn-xs" type="button" (click)="openWave(wave)">Détail</button>
                    @if (wave.status === 'PENDING') {
                      <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.saving()" (click)="startWave(wave)">Démarrer</button>
                    }
                    @if (wave.status === 'PICKING') {
                      <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.saving()" (click)="completeWave(wave)">Terminer</button>
                    }
                    @if (wave.status === 'PENDING' || wave.status === 'PICKING') {
                      <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="inventory.saving()" (click)="cancelWave(wave)">Annuler</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucune vague pour cet entrepôt.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ inventory.wavePage() + 1 }} / {{ inventory.waveTotalPages() }} · {{ inventory.waveTotalElements() }} vagues</p>

        @if (inventory.selectedWave(); as wave) {
          <div class="border-t border-ink-200 p-4">
            <p class="label">Détail de la vague — {{ wave.status }}@if (wave.pickerName) { · préparateur {{ wave.pickerName }} }</p>
            @if (wave.status === 'PENDING') {
              <div class="mt-2 flex flex-wrap items-end gap-2">
                <label class="block">
                  <span class="label">Préparateur (UUID, optionnel)</span>
                  <input class="input input-sm mt-1 font-mono" [ngModel]="startPickerId()" (ngModelChange)="startPickerId.set($event)" name="startPickerId" />
                </label>
                <button class="btn-secondary btn-sm" type="button" [disabled]="inventory.saving()" (click)="startWave(wave)">Démarrer la préparation</button>
              </div>
            }
            <div class="mt-3 overflow-x-auto">
              <table class="w-full min-w-[40rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">Article</th>
                    <th class="px-4 py-2 font-semibold">Commande</th>
                    <th class="px-4 py-2 text-right font-semibold">Alloué</th>
                    <th class="px-4 py-2 text-right font-semibold">Prélevé</th>
                    <th class="px-4 py-2 font-semibold">Statut</th>
                    @if (wave.status === 'PICKING') { <th class="px-4 py-2 text-right font-semibold">Saisie</th> }
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                  @for (item of wave.items ?? []; track item.id) {
                    <tr>
                      <td class="px-4 py-2 font-medium text-ink-900">{{ item.productName || item.productSku || item.orderItemId || item.id }}</td>
                      <td class="max-w-36 truncate px-4 py-2 font-mono text-[10px] text-ink-500">{{ item.orderId || '—' }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(item.allocatedQuantity ?? 0) }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(item.pickedQuantity ?? 0) }}</td>
                      <td class="px-4 py-2 text-ink-600">{{ item.status }}</td>
                      @if (wave.status === 'PICKING') {
                        <td class="px-4 py-2 text-right">
                          <span class="inline-flex items-center gap-1">
                            <input class="input input-sm w-20 tabular-nums" type="number" min="0" [ngModel]="pickQuantities()[item.id]" (ngModelChange)="setPickQuantity(item.id, $event)" [name]="'pick-' + item.id" />
                            <button class="btn-ghost btn-xs" type="button" [disabled]="inventory.saving()" (click)="pickItem(item.id)">Valider</button>
                          </span>
                        </td>
                      }
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucun article dans cette vague.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            @if (wave.status === 'PICKING') {
              <p class="mt-2 text-[11px] text-ink-500">Terminer la vague marque les articles entièrement prélevés comme remplis et passe leurs commandes en « emballée ». Les prélèvements partiels restent en attente.</p>
              <button class="btn-primary btn-sm mt-2" type="button" [disabled]="inventory.saving()" (click)="completeWave(wave)">Terminer la vague</button>
            }
          </div>
        }

        <div class="border-t border-ink-100 p-4">
          <p class="label">Nouvelle vague</p>
          <p class="mt-1 text-[11px] text-ink-500">La création rassemble les lignes non remplies de toutes les commandes validées (le serveur ne filtre pas par entrepôt à la création).</p>
          <div class="mt-2 grid gap-3 sm:grid-cols-3">
            <label class="block">
              <span class="label">Entrepôt *</span>
              <select class="input input-sm mt-1 w-full" name="waveWarehouseId" [ngModel]="waveWarehouseId()" (ngModelChange)="waveWarehouseId.set($event)">
                @for (warehouse of inventory.warehouses(); track warehouse.id) { <option [value]="warehouse.id">{{ warehouse.name || warehouse.id }}</option> }
              </select>
            </label>
            <label class="block"><span class="label">Préparateur (UUID, optionnel)</span><input class="input input-sm mt-1 font-mono" [ngModel]="wavePickerId()" (ngModelChange)="wavePickerId.set($event)" name="wavePickerId" /></label>
            <label class="block"><span class="label">Notes</span><input class="input input-sm mt-1" [ngModel]="waveNotes()" (ngModelChange)="waveNotes.set($event)" name="waveNotes" /></label>
          </div>
          <button class="btn-secondary btn-sm mt-3" type="button" [disabled]="inventory.saving() || !waveWarehouseId()" (click)="submitWave()">Créer la vague</button>
        </div>
      </div>
    </div>
  `
})
export class B2bInventoryComponent {
  readonly inventory = inject(AdminInventoryService);
  private readonly catalog = inject(AdminCatalogService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly numberFr = numberFr;

  readonly productIdInput = signal('');
  readonly adjustRow = signal<StockDto | null>(null);
  readonly adjustQuantity = signal<number | null>(null);
  readonly adjustReason = signal('');
  readonly adjustReference = signal('');
  readonly setProductId = signal('');
  readonly setWarehouseId = signal('');
  readonly setQuantity = signal<number | null>(null);
  readonly transferProductId = signal('');
  readonly transferQuantity = signal<number | null>(null);
  readonly transferFromId = signal('');
  readonly transferToId = signal('');
  readonly receiveOrder = signal<PurchaseOrderDto | null>(null);
  readonly receiveQuantities = signal<Record<string, number>>({});
  readonly receiveReference = signal('');
  readonly poSupplier = signal('');
  readonly poReference = signal('');
  readonly poWarehouseId = signal('');
  readonly poExpectedAt = signal('');
  readonly poLines = signal<Array<{ productId: string; quantity: number | null; unitCostMajor: number | null }>>([
    { productId: '', quantity: null, unitCostMajor: null }
  ]);
  readonly completeCount = signal<CycleCountDto | null>(null);
  readonly countedQuantities = signal<Record<string, number>>({});
  readonly countedNotes = signal<Record<string, string>>({});
  readonly ccWarehouseId = signal('');
  readonly ccReference = signal('');
  readonly ccNotes = signal('');
  readonly policyRow = signal<StockDto | null>(null);
  readonly polReorderLevel = signal<number | null>(null);
  readonly polReorderQuantity = signal<number | null>(null);
  readonly polSafetyStock = signal<number | null>(null);
  readonly polTargetStock = signal<number | null>(null);
  readonly waveWarehouseId = signal('');
  readonly wavePickerId = signal('');
  readonly waveNotes = signal('');
  readonly startPickerId = signal('');
  readonly pickQuantities = signal<Record<string, number>>({});
  readonly reserveOrderId = signal('');
  readonly reserveLines = signal<Array<{ productId: string; variantId: string; quantity: number | null }>>([
    { productId: '', variantId: '', quantity: null }
  ]);

  readonly receiveRows = computed(() => {
    const order = this.receiveOrder();
    if (!order) return [];
    const byProduct = new Map<string, number>();
    for (const line of order.lines ?? []) {
      const remaining = Math.max(0, line.orderedQuantity - (line.receivedQuantity ?? 0));
      byProduct.set(line.productId, (byProduct.get(line.productId) ?? 0) + remaining);
    }
    return [...byProduct.entries()].map(([productId, remaining]) => ({
      productId,
      remaining,
      quantity: this.receiveQuantities()[productId] ?? 0
    }));
  });

  constructor() {
    this.inventory.loadWarehouses();
    this.inventory.loadPurchaseOrders();
    this.inventory.loadCycleCounts();
    this.inventory.loadReplenishments();
    this.inventory.loadReconciliation();
    effect(() => {
      const first = this.inventory.warehouses()[0];
      if (!first?.id) return;
      if (!this.setWarehouseId()) this.setWarehouseId.set(first.id);
      if (!this.transferFromId()) this.transferFromId.set(first.id);
      if (!this.transferToId()) this.transferToId.set(this.inventory.warehouses()[1]?.id ?? first.id);
      if (!this.poWarehouseId()) this.poWarehouseId.set(first.id);
      if (!this.ccWarehouseId()) this.ccWarehouseId.set(first.id);
      if (!this.waveWarehouseId()) this.waveWarehouseId.set(first.id);
    });
  }

  warehouseName(id: string | null | undefined): string {
    if (!id) return '—';
    return this.inventory.warehouses().find((warehouse) => warehouse.id === id)?.name ?? id;
  }

  stockName(stockId: string): string {
    const row = [...this.inventory.warehouseStock(), ...this.inventory.productStock()].find((item) => item.id === stockId);
    return row ? this.stockLabel(row) : stockId;
  }

  orderLinesSummary(order: PurchaseOrderDto): string {
    const lines = order.lines ?? [];
    const ordered = lines.reduce((sum, line) => sum + line.orderedQuantity, 0);
    const received = lines.reduce((sum, line) => sum + (line.receivedQuantity ?? 0), 0);
    return `${lines.length} ligne(s) · ${numberFr(received)}/${numberFr(ordered)} reçus`;
  }

  selectReceiveOrder(order: PurchaseOrderDto): void {
    this.receiveOrder.set(order);
    this.receiveQuantities.set({});
    this.receiveReference.set('');
  }

  setReceiveQuantity(productId: string, value: number): void {
    const row = this.receiveRows().find((item) => item.productId === productId);
    const quantity = Math.max(0, Math.min(Number(value) || 0, row?.remaining ?? 0));
    this.receiveQuantities.update((current) => ({ ...current, [productId]: quantity }));
  }

  hasReceiveQuantity(): boolean {
    return this.receiveRows().some((row) => row.quantity > 0);
  }

  submitReceive(order: PurchaseOrderDto): void {
    const lines = this.receiveRows()
      .filter((row) => row.quantity > 0)
      .map((row) => ({ productId: row.productId, quantity: row.quantity }));
    if (lines.length === 0) return;
    this.inventory
      .receivePurchaseOrder(order.id, { lines, reference: this.receiveReference().trim() || undefined })
      .subscribe({
        next: () => {
          this.receiveOrder.set(null);
          this.toast.success('Réception enregistrée.');
        },
        error: (error: unknown) => this.toast.error('Réception impossible', apiErrorMessage(error))
      });
  }

  addPoLine(): void {
    this.poLines.update((lines) => [...lines, { productId: '', quantity: null, unitCostMajor: null }]);
  }

  removePoLine(index: number): void {
    this.poLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  setPoLine(index: number, field: 'productId' | 'quantity' | 'unitCostMajor', value: string | number): void {
    this.poLines.update((lines) =>
      lines.map((line, i) => (i === index ? { ...line, [field]: field === 'productId' ? String(value) : value === '' ? null : Number(value) } : line))
    );
  }

  poFormValid(): boolean {
    return Boolean(this.poWarehouseId()) && this.poLines().some((line) => line.productId.trim() && (line.quantity ?? 0) > 0);
  }

  submitPurchaseOrder(): void {
    const lines = this.poLines()
      .filter((line) => line.productId.trim() && (line.quantity ?? 0) > 0)
      .map((line) => ({
        productId: line.productId.trim(),
        quantity: Number(line.quantity),
        unitCostMinor: line.unitCostMajor != null ? (majorToMinor(Number(line.unitCostMajor), 'EUR') ?? undefined) : undefined
      }));
    if (lines.length === 0) return;
    this.inventory
      .createPurchaseOrder({
        supplierName: this.poSupplier().trim() || undefined,
        supplierReference: this.poReference().trim() || undefined,
        warehouseId: this.poWarehouseId(),
        expectedAt: this.poExpectedAt() ? new Date(`${this.poExpectedAt()}T00:00:00Z`).toISOString() : undefined,
        lines
      })
      .subscribe({
        next: () => {
          this.poSupplier.set('');
          this.poReference.set('');
          this.poExpectedAt.set('');
          this.poLines.set([{ productId: '', quantity: null, unitCostMajor: null }]);
          this.toast.success('Ordre d’achat créé.');
        },
        error: (error: unknown) => this.toast.error('Création impossible', apiErrorMessage(error))
      });
  }

  selectCycleCount(count: CycleCountDto): void {
    this.completeCount.set(count);
    const quantities: Record<string, number> = {};
    const notes: Record<string, string> = {};
    for (const line of count.lines ?? []) {
      quantities[line.stockId] = line.countedQuantity ?? line.expectedQuantity;
      notes[line.stockId] = line.notes ?? '';
    }
    this.countedQuantities.set(quantities);
    this.countedNotes.set(notes);
  }

  setCountedQuantity(stockId: string, value: number): void {
    this.countedQuantities.update((current) => ({ ...current, [stockId]: Math.max(0, Number(value) || 0) }));
  }

  setCountedNote(stockId: string, value: string): void {
    this.countedNotes.update((current) => ({ ...current, [stockId]: value }));
  }

  submitCompleteCount(count: CycleCountDto): void {
    const lines = (count.lines ?? []).map((line) => ({
      stockId: line.stockId,
      countedQuantity: this.countedQuantities()[line.stockId] ?? line.expectedQuantity,
      notes: this.countedNotes()[line.stockId]?.trim() || undefined
    }));
    this.inventory.completeCycleCount(count.id, { lines }).subscribe({
      next: () => {
        this.completeCount.set(null);
        this.toast.success('Comptage validé, stock ajusté.');
      },
      error: (error: unknown) => this.toast.error('Validation impossible', apiErrorMessage(error))
    });
  }

  submitCycleCount(): void {
    if (!this.ccWarehouseId()) return;
    this.inventory
      .createCycleCount({
        warehouseId: this.ccWarehouseId(),
        reference: this.ccReference().trim() || undefined,
        notes: this.ccNotes().trim() || undefined
      })
      .subscribe({
        next: () => {
          this.ccReference.set('');
          this.ccNotes.set('');
          this.toast.success('Comptage lancé.');
        },
        error: (error: unknown) => this.toast.error('Création impossible', apiErrorMessage(error))
      });
  }

  selectAdjustRow(row: StockDto): void {
    this.adjustRow.set(row);
    this.adjustQuantity.set(row.quantity ?? 0);
    this.adjustReason.set('');
    this.adjustReference.set('');
  }

  selectPolicyRow(row: StockDto): void {
    this.policyRow.set(row);
    this.polReorderLevel.set(row.reorderLevel ?? null);
    this.polReorderQuantity.set(row.reorderQuantity ?? null);
    this.polSafetyStock.set(row.safetyStock ?? null);
    this.polTargetStock.set(row.targetStock ?? null);
  }

  submitPolicy(row: StockDto): void {
    this.inventory
      .updateStockPolicy(row.id, {
        reorderLevel: this.polReorderLevel() ?? undefined,
        reorderQuantity: this.polReorderQuantity() ?? undefined,
        safetyStock: this.polSafetyStock() ?? undefined,
        targetStock: this.polTargetStock() ?? undefined
      })
      .subscribe({
        next: () => {
          this.policyRow.set(null);
          this.toast.success('Politique de stock mise à jour.');
        },
        error: (error: unknown) => this.toast.error('Mise à jour impossible', apiErrorMessage(error))
      });
  }

  addReserveLine(): void {
    this.reserveLines.update((lines) => [...lines, { productId: '', variantId: '', quantity: null }]);
  }

  removeReserveLine(index: number): void {
    this.reserveLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  setReserveLine(index: number, field: 'productId' | 'variantId' | 'quantity', value: string | number): void {
    this.reserveLines.update((lines) =>
      lines.map((line, i) =>
        i === index ? { ...line, [field]: field === 'quantity' ? (value === '' ? null : Number(value)) : String(value) } : line
      )
    );
  }

  reserveFormValid(): boolean {
    return this.reserveLines().some((line) => line.productId.trim() && (line.quantity ?? 0) > 0);
  }

  submitReserve(): void {
    const orderId = this.reserveOrderId().trim();
    const lines = this.reserveLines().filter((line) => line.productId.trim() && (line.quantity ?? 0) > 0);
    if (!orderId || lines.length === 0) return;
    forkJoin(lines.map((line) => this.catalog.getProduct(line.productId.trim())))
      .pipe(
        switchMap((products) => {
          const items: OrderItemDto[] = lines.map((line, index) => {
            const product = products[index];
            const variant = line.variantId.trim() ? (product.variants ?? []).find((item) => item.id === line.variantId.trim()) : undefined;
            const priceMinor = variant?.priceMinor ?? product.priceMinor;
            const quantity = Number(line.quantity);
            return {
              id: globalThis.crypto.randomUUID(),
              productId: line.productId.trim(),
              variantId: line.variantId.trim() || undefined,
              productName: product.name,
              priceMinor,
              quantity,
              totalMinor: priceMinor * quantity,
              currency: product.currency
            };
          });
          return this.inventory.reserveStock(orderId, items);
        })
      )
      .subscribe({
        next: () => {
          this.reserveOrderId.set('');
          this.reserveLines.set([{ productId: '', variantId: '', quantity: null }]);
          this.toast.success('Stock réservé pour la commande.');
        },
        error: (error: unknown) => this.toast.error('Réservation impossible', apiErrorMessage(error))
      });
  }

  openWave(wave: PickWaveDto): void {
    this.inventory.openWave(wave.id);
    const defaults: Record<string, number> = {};
    for (const item of wave.items ?? []) defaults[item.id] = item.pickedQuantity ?? item.allocatedQuantity ?? 0;
    this.pickQuantities.set(defaults);
    this.startPickerId.set('');
  }

  submitWave(): void {
    if (!this.waveWarehouseId()) return;
    this.inventory
      .createWave({
        warehouseId: this.waveWarehouseId(),
        pickerId: this.wavePickerId().trim() || undefined,
        notes: this.waveNotes().trim() || undefined
      })
      .subscribe({
        next: () => {
          this.wavePickerId.set('');
          this.waveNotes.set('');
          this.toast.success('Vague créée.');
        },
        error: (error: unknown) => this.toast.error('Création impossible', apiErrorMessage(error))
      });
  }

  startWave(wave: PickWaveDto): void {
    this.inventory.startWave(wave.id, this.startPickerId().trim() || undefined).subscribe({
      next: () => this.toast.success('Préparation démarrée.'),
      error: (error: unknown) => this.toast.error('Démarrage impossible', apiErrorMessage(error))
    });
  }

  setPickQuantity(itemId: string, value: number): void {
    this.pickQuantities.update((current) => ({ ...current, [itemId]: Math.max(0, Number(value) || 0) }));
  }

  pickItem(itemId: string): void {
    const item = this.inventory.selectedWave()?.items?.find((entry) => entry.id === itemId);
    const quantity = this.pickQuantities()[itemId] ?? item?.allocatedQuantity ?? 0;
    this.inventory.pickItem(itemId, Number(quantity)).subscribe({
      next: () => this.toast.success('Prélèvement enregistré.'),
      error: (error: unknown) => this.toast.error('Prélèvement impossible', apiErrorMessage(error))
    });
  }

  completeWave(wave: PickWaveDto): void {
    this.inventory.completeWave(wave.id).subscribe({
      next: () => this.toast.success('Vague terminée.'),
      error: (error: unknown) => this.toast.error('Clôture impossible', apiErrorMessage(error))
    });
  }

  cancelWave(wave: PickWaveDto): void {
    this.inventory.cancelWave(wave.id).subscribe({
      next: () => this.toast.success('Vague annulée.'),
      error: (error: unknown) => this.toast.error('Annulation impossible', apiErrorMessage(error))
    });
  }

  submitAdjust(row: StockDto): void {
    const quantity = this.adjustQuantity();
    if (quantity == null || !this.adjustReason().trim()) return;
    this.inventory
      .adjustStock({
        stockId: row.id,
        newQuantity: Number(quantity),
        reason: this.adjustReason().trim(),
        referenceId: this.adjustReference().trim() || undefined
      })
      .subscribe({
        next: () => {
          this.adjustRow.set(null);
          this.toast.success('Stock ajusté.');
        },
        error: (error: unknown) => this.toast.error('Ajustement impossible', apiErrorMessage(error))
      });
  }

  submitSetStock(): void {
    const quantity = this.setQuantity();
    if (quantity == null || !this.setWarehouseId()) return;
    this.inventory
      .setProductStock({ productId: this.setProductId().trim(), warehouseId: this.setWarehouseId(), quantity: Number(quantity) })
      .subscribe({
        next: () => this.toast.success('Stock défini.'),
        error: (error: unknown) => this.toast.error('Mise à jour impossible', apiErrorMessage(error))
      });
  }

  submitTransfer(): void {
    const quantity = this.transferQuantity();
    if (!quantity || !this.transferFromId() || this.transferFromId() === this.transferToId()) return;
    this.inventory
      .transferStock({
        productId: this.transferProductId().trim(),
        fromWarehouseId: this.transferFromId(),
        toWarehouseId: this.transferToId(),
        quantity: Number(quantity)
      })
      .subscribe({
        next: () => this.toast.success('Stock transféré.'),
        error: (error: unknown) => this.toast.error('Transfert impossible', apiErrorMessage(error))
      });
  }

  stockLabel(row: StockDto): string {
    return row.product?.name ?? row.sku ?? row.id;
  }

  isLow(row: StockDto): boolean {
    return (row.availableQuantity ?? 0) <= (row.reorderLevel ?? 0);
  }

  loadProductStock(): void {
    this.inventory.loadProductStock(this.productIdInput());
  }
}

import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from "rxjs";
import { Api } from '../../api/api';
import { randomUuid } from '../utils/uuid';
import {
  CompleteCycleCountRequest,
  CreateCycleCountRequest,
  CreatePurchaseOrderRequest,
  CreateWaveRequest,
  CycleCountDto,
  PickWaveDto,
  PickWaveItemDto,
  InventoryReconciliationReportDto,
  OrderItemDto,
  PurchaseOrderDto,
  ReceivePurchaseOrderRequest,
  ReplenishmentRecommendationDto,
  ReserveStockRequest,
  StockAdjustmentRequest,
  StockDto,
  StockPolicyUpdateRequest,
  TransferStockRequest,
  UpdateProductStockRequest,
  WarehouseDashboardDto,
  WarehouseDto
} from '../../api/models';
import { inventoryControllerListWarehouses as listWarehouses } from '../../api/fn/inventory/inventory-controller-list-warehouses';
import { inventoryControllerGetWarehouseStock as getWarehouseStock } from '../../api/fn/inventory/inventory-controller-get-warehouse-stock';
import { inventoryControllerGetProductStock as getProductStock } from '../../api/fn/inventory/inventory-controller-get-product-stock';
import { inventoryControllerAdjustStock as adjustStockRequest } from '../../api/fn/inventory/inventory-controller-adjust-stock';
import { inventoryControllerSetProductStock as setProductStockRequest } from '../../api/fn/inventory/inventory-controller-set-product-stock';
import { inventoryControllerTransferStock as transferStockRequest } from '../../api/fn/inventory/inventory-controller-transfer-stock';
import { inventoryControllerListPurchaseOrdersPage as listPurchaseOrdersPage } from '../../api/fn/inventory/inventory-controller-list-purchase-orders-page';
import { inventoryControllerCreatePurchaseOrder as createPurchaseOrderRequest } from '../../api/fn/inventory/inventory-controller-create-purchase-order';
import { inventoryControllerReceivePurchaseOrder as receivePurchaseOrderRequest } from '../../api/fn/inventory/inventory-controller-receive-purchase-order';
import { inventoryControllerListCycleCountsPage as listCycleCountsPage } from '../../api/fn/inventory/inventory-controller-list-cycle-counts-page';
import { inventoryControllerCreateCycleCount as createCycleCountRequest } from '../../api/fn/inventory/inventory-controller-create-cycle-count';
import { inventoryControllerCompleteCycleCount as completeCycleCountRequest } from '../../api/fn/inventory/inventory-controller-complete-cycle-count';
import { inventoryControllerUpdateStockPolicy as updateStockPolicyRequest } from '../../api/fn/inventory/inventory-controller-update-stock-policy';
import { inventoryControllerReserveStock as reserveStockRequest } from '../../api/fn/inventory/inventory-controller-reserve-stock';
import { inventoryControllerGetReplenishmentRecommendationsPage as listReplenishments } from '../../api/fn/inventory/inventory-controller-get-replenishment-recommendations-page';
import { inventoryControllerGetReconciliationReport as getReconciliation } from '../../api/fn/inventory/inventory-controller-get-reconciliation-report';
import { warehouseDashboardControllerDashboard as getWarehouseDashboard } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-dashboard';
import { warehouseDashboardControllerListWavesPage as listWavesPage } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-list-waves-page';
import { warehouseDashboardControllerCreateWave as createWaveRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-create-wave';
import { warehouseDashboardControllerGetWave as getWaveRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-get-wave';
import { warehouseDashboardControllerStartWave as startWaveRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-start-wave';
import { warehouseDashboardControllerPickItem as pickItemRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-pick-item';
import { warehouseDashboardControllerCompleteWave as completeWaveRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-complete-wave';
import { warehouseDashboardControllerCancelWave as cancelWaveRequest } from '../../api/fn/admin-warehouse/warehouse-dashboard-controller-cancel-wave';

@Injectable({ providedIn: "root" })
export class AdminInventoryService {
  private readonly api = inject(Api);

  readonly warehouses = signal<WarehouseDto[]>([]);
  readonly selectedWarehouseId = signal('');
  readonly warehouseStock = signal<StockDto[]>([]);
  readonly productStock = signal<StockDto[]>([]);
  readonly productStockId = signal('');
  readonly purchaseOrders = signal<PurchaseOrderDto[]>([]);
  readonly purchaseOrderPage = signal(0);
  readonly purchaseOrderTotalPages = signal(1);
  readonly purchaseOrderTotalElements = signal(0);
  readonly cycleCounts = signal<CycleCountDto[]>([]);
  readonly cycleCountPage = signal(0);
  readonly cycleCountTotalPages = signal(1);
  readonly cycleCountTotalElements = signal(0);
  readonly replenishments = signal<ReplenishmentRecommendationDto[]>([]);
  readonly replenishmentPage = signal(0);
  readonly replenishmentTotalPages = signal(1);
  readonly replenishmentTotalElements = signal(0);
  readonly reconciliation = signal<InventoryReconciliationReportDto | null>(null);
  readonly warehouseDashboard = signal<WarehouseDashboardDto | null>(null);
  readonly waves = signal<PickWaveDto[]>([]);
  readonly wavePage = signal(0);
  readonly waveTotalPages = signal(1);
  readonly waveTotalElements = signal(0);
  readonly selectedWave = signal<PickWaveDto | null>(null);
  readonly loading = signal(false);
  readonly stockLoading = signal(false);
  readonly productLoading = signal(false);
  readonly saving = signal(false);

  loadWarehouses(): void {
    this.loading.set(true);
    this.api
      .invoke(listWarehouses, {})
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (warehouses) => {
          this.warehouses.set(warehouses ?? []);
          const first = (warehouses ?? [])[0];
          if (first?.id && !this.selectedWarehouseId()) {
            this.selectedWarehouseId.set(first.id);
            this.loadWarehouseStock(first.id);
            this.loadWarehouseDashboard(first.id);
            this.loadWaves();
          }
        },
        error: () => this.warehouses.set([])
      });
  }

  selectWarehouse(warehouseId: string): void {
    this.selectedWarehouseId.set(warehouseId);
    this.loadWarehouseStock(warehouseId);
    this.loadWarehouseDashboard(warehouseId);
    this.loadWaves(0);
  }

  loadWaves(page = this.wavePage()): void {
    this.wavePage.set(Math.max(0, page));
    this.api.invoke(listWavesPage, { warehouseId: this.selectedWarehouseId() || undefined, page: this.wavePage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.waves.set(res.content ?? []);
        this.waveTotalPages.set(res.page?.totalPages ?? 1);
        this.waveTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.waves.set([])
    });
  }

  openWave(waveId: string): void {
    this.api.invoke(getWaveRequest, { waveId }).subscribe({
      next: (wave) => this.selectedWave.set(wave),
      error: () => this.selectedWave.set(null)
    });
  }

  createWave(body: CreateWaveRequest): Observable<PickWaveDto> {
    this.saving.set(true);
    return this.api.invoke(createWaveRequest, { body }).pipe(
      tap(() => this.loadWaves(this.wavePage())),
      finalize(() => this.saving.set(false))
    );
  }

  startWave(waveId: string, pickerId?: string): Observable<PickWaveDto> {
    this.saving.set(true);
    return this.api.invoke(startWaveRequest, { waveId, pickerId: pickerId || undefined }).pipe(
      tap((updated) => {
        this.waves.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        if (this.selectedWave()?.id === updated.id) this.selectedWave.set(updated);
        if (updated.warehouseId === this.selectedWarehouseId()) this.loadWarehouseDashboard(this.selectedWarehouseId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  pickItem(waveItemId: string, pickedQuantity: number): Observable<PickWaveItemDto> {
    this.saving.set(true);
    return this.api.invoke(pickItemRequest, { body: { waveItemId, pickedQuantity } }).pipe(
      tap((updatedItem) => {
        const wave = this.selectedWave();
        if (wave?.items) {
          this.selectedWave.set({ ...wave, items: wave.items.map((item) => (item.id === updatedItem.id ? updatedItem : item)) });
        }
      }),
      finalize(() => this.saving.set(false))
    );
  }

  completeWave(waveId: string): Observable<PickWaveDto> {
    this.saving.set(true);
    return this.api.invoke(completeWaveRequest, { waveId }).pipe(
      tap((updated) => {
        this.waves.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        if (this.selectedWave()?.id === updated.id) this.selectedWave.set(updated);
        if (updated.warehouseId === this.selectedWarehouseId()) this.loadWarehouseDashboard(this.selectedWarehouseId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  cancelWave(waveId: string): Observable<PickWaveDto> {
    this.saving.set(true);
    return this.api.invoke(cancelWaveRequest, { waveId }).pipe(
      tap((updated) => {
        this.waves.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        if (this.selectedWave()?.id === updated.id) this.selectedWave.set(updated);
        if (updated.warehouseId === this.selectedWarehouseId()) this.loadWarehouseDashboard(this.selectedWarehouseId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  loadWarehouseDashboard(warehouseId: string): void {
    if (!warehouseId) return;
    this.api.invoke(getWarehouseDashboard, { warehouseId }).subscribe({
      next: (dashboard) => this.warehouseDashboard.set(dashboard),
      error: () => this.warehouseDashboard.set(null)
    });
  }

  loadReplenishments(page = this.replenishmentPage()): void {
    this.replenishmentPage.set(Math.max(0, page));
    this.api.invoke(listReplenishments, { page: this.replenishmentPage(), size: 20 }).subscribe({
      next: (res) => {
        this.replenishments.set(res.content ?? []);
        this.replenishmentTotalPages.set(res.page?.totalPages ?? 1);
        this.replenishmentTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.replenishments.set([])
    });
  }

  loadReconciliation(): void {
    this.api.invoke(getReconciliation, {}).subscribe({
      next: (report) => this.reconciliation.set(report),
      error: () => this.reconciliation.set(null)
    });
  }

  loadWarehouseStock(warehouseId: string): void {
    if (!warehouseId) return;
    this.stockLoading.set(true);
    this.api
      .invoke(getWarehouseStock, { warehouseId })
      .pipe(finalize(() => this.stockLoading.set(false)))
      .subscribe({
        next: (stock) => this.warehouseStock.set(stock ?? []),
        error: () => this.warehouseStock.set([])
      });
  }

  loadProductStock(productId: string): void {
    const id = productId.trim();
    this.productStockId.set(id);
    if (!id) {
      this.productStock.set([]);
      return;
    }
    this.productLoading.set(true);
    this.api
      .invoke(getProductStock, { productId: id })
      .pipe(finalize(() => this.productLoading.set(false)))
      .subscribe({
        next: (stock) => this.productStock.set(stock ?? []),
        error: () => this.productStock.set([])
      });
  }

  private replaceRow(updated: StockDto): void {
    this.warehouseStock.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    this.productStock.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }

  adjustStock(body: StockAdjustmentRequest): Observable<StockDto> {
    this.saving.set(true);
    return this.api
      .invoke(adjustStockRequest, { 'Idempotency-Key': randomUuid(), body })
      .pipe(
        tap((updated) => this.replaceRow(updated)),
        finalize(() => this.saving.set(false))
      );
  }

  setProductStock(body: UpdateProductStockRequest): Observable<StockDto> {
    this.saving.set(true);
    return this.api.invoke(setProductStockRequest, { body }).pipe(
      tap((updated) => {
        this.replaceRow(updated);
        if (body.warehouseId === this.selectedWarehouseId() && !this.warehouseStock().some((item) => item.id === updated.id)) {
          this.loadWarehouseStock(body.warehouseId);
        }
        if (body.productId === this.productStockId() && !this.productStock().some((item) => item.id === updated.id)) {
          this.loadProductStock(body.productId);
        }
      }),
      finalize(() => this.saving.set(false))
    );
  }

  loadPurchaseOrders(page = this.purchaseOrderPage()): void {
    this.purchaseOrderPage.set(Math.max(0, page));
    this.api.invoke(listPurchaseOrdersPage, { page: this.purchaseOrderPage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.purchaseOrders.set(res.content ?? []);
        this.purchaseOrderTotalPages.set(res.page?.totalPages ?? 1);
        this.purchaseOrderTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.purchaseOrders.set([])
    });
  }

  createPurchaseOrder(body: CreatePurchaseOrderRequest): Observable<PurchaseOrderDto> {
    this.saving.set(true);
    return this.api.invoke(createPurchaseOrderRequest, { body }).pipe(
      tap(() => this.loadPurchaseOrders(this.purchaseOrderPage())),
      finalize(() => this.saving.set(false))
    );
  }

  receivePurchaseOrder(id: string, body: ReceivePurchaseOrderRequest): Observable<PurchaseOrderDto> {
    this.saving.set(true);
    return this.api.invoke(receivePurchaseOrderRequest, { id, body }).pipe(
      tap((updated) => {
        this.purchaseOrders.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        if (updated.warehouseId === this.selectedWarehouseId()) this.loadWarehouseStock(this.selectedWarehouseId());
        if (this.productStockId()) this.loadProductStock(this.productStockId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  loadCycleCounts(page = this.cycleCountPage()): void {
    this.cycleCountPage.set(Math.max(0, page));
    this.api.invoke(listCycleCountsPage, { page: this.cycleCountPage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.cycleCounts.set(res.content ?? []);
        this.cycleCountTotalPages.set(res.page?.totalPages ?? 1);
        this.cycleCountTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.cycleCounts.set([])
    });
  }

  createCycleCount(body: CreateCycleCountRequest): Observable<CycleCountDto> {
    this.saving.set(true);
    return this.api.invoke(createCycleCountRequest, { body }).pipe(
      tap(() => this.loadCycleCounts(this.cycleCountPage())),
      finalize(() => this.saving.set(false))
    );
  }

  completeCycleCount(id: string, body: CompleteCycleCountRequest): Observable<CycleCountDto> {
    this.saving.set(true);
    return this.api.invoke(completeCycleCountRequest, { id, body }).pipe(
      tap((updated) => {
        this.cycleCounts.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        if (updated.warehouseId === this.selectedWarehouseId()) this.loadWarehouseStock(this.selectedWarehouseId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  updateStockPolicy(stockId: string, body: StockPolicyUpdateRequest): Observable<StockDto> {
    this.saving.set(true);
    return this.api.invoke(updateStockPolicyRequest, { stockId, body }).pipe(
      tap((updated) => this.replaceRow(updated)),
      finalize(() => this.saving.set(false))
    );
  }

  reserveStock(orderId: string, items: OrderItemDto[]): Observable<void> {
    this.saving.set(true);
    const body: ReserveStockRequest = { orderId, items };
    return this.api.invoke(reserveStockRequest, { 'Idempotency-Key': randomUuid(), body }).pipe(
      tap(() => {
        if (this.selectedWarehouseId()) this.loadWarehouseStock(this.selectedWarehouseId());
        if (this.productStockId()) this.loadProductStock(this.productStockId());
      }),
      finalize(() => this.saving.set(false))
    );
  }

  transferStock(body: TransferStockRequest): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(transferStockRequest, { body }).pipe(
      tap(() => {
        if (body.fromWarehouseId === this.selectedWarehouseId() || body.toWarehouseId === this.selectedWarehouseId()) {
          this.loadWarehouseStock(this.selectedWarehouseId());
        }
        if (this.productStockId()) this.loadProductStock(this.productStockId());
      }),
      finalize(() => this.saving.set(false))
    );
  }
}

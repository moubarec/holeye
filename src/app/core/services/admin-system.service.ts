import { inject, Injectable, signal } from '@angular/core';
import { tr } from '../i18n/translation.service';
import { Api } from '../../api/api';
import { Observable, finalize, tap } from "rxjs";
import { apiErrorMessage } from '../utils/api-error';
import { AuditLogDto, OrderDto, OrderMessageDto, OrderStatusHistoryDto, ResolveBreachRequest, SlaBreachDto, SlaConfigDto, SlaConfigRequest, SystemHealthDto } from '../../api/models';
import { healthControllerHealth as getHealth } from '../../api/fn/health-controller/health-controller-health';
import { cacheAdminControllerGetCacheNames as getCacheNames } from '../../api/fn/admin-cache/cache-admin-controller-get-cache-names';
import { cacheAdminControllerEvictSingleCache as evictSingleCache } from '../../api/fn/admin-cache/cache-admin-controller-evict-single-cache';
import { cacheAdminControllerEvictAllCaches as evictAllCaches } from '../../api/fn/admin-cache/cache-admin-controller-evict-all-caches';
import { moderationControllerListOrdersPage as listModerationOrders } from '../../api/fn/moderation/moderation-controller-list-orders-page';
import { moderationControllerGetOrder as getModerationOrder } from '../../api/fn/moderation/moderation-controller-get-order';
import { moderationControllerOrderHistory as getModerationOrderHistory } from '../../api/fn/moderation/moderation-controller-order-history';
import { moderationControllerListMessagesPage as listModerationMessages } from '../../api/fn/moderation/moderation-controller-list-messages-page';
import { moderationControllerGetMessage as getModerationMessage } from '../../api/fn/moderation/moderation-controller-get-message';
import { slaAdminControllerListConfigsPage as listSlaConfigsPage } from '../../api/fn/admin-sla/sla-admin-controller-list-configs-page';
import { slaAdminControllerCreateConfig as createSlaConfigRequest } from '../../api/fn/admin-sla/sla-admin-controller-create-config';
import { slaAdminControllerUpdateConfig as updateSlaConfigRequest } from '../../api/fn/admin-sla/sla-admin-controller-update-config';
import { slaAdminControllerDeleteConfig as deleteSlaConfigRequest } from '../../api/fn/admin-sla/sla-admin-controller-delete-config';
import { slaAdminControllerListBreaches as listSlaBreaches } from '../../api/fn/admin-sla/sla-admin-controller-list-breaches';
import { slaAdminControllerCountUnresolved as countUnresolvedBreaches } from '../../api/fn/admin-sla/sla-admin-controller-count-unresolved';
import { auditLogAdminControllerSearch as searchAuditLog } from '../../api/fn/admin-audit/audit-log-admin-controller-search';
import { slaAdminControllerResolveBreach as resolveBreachRequest } from '../../api/fn/admin-sla/sla-admin-controller-resolve-breach';

@Injectable({ providedIn: "root" })
export class AdminSystemService {
  private readonly api = inject(Api);

  readonly health = signal<SystemHealthDto | null>(null);
  readonly healthError = signal<string | null>(null);
  readonly cacheNames = signal<string[]>([]);
  readonly moderationOrders = signal<OrderDto[]>([]);
  readonly moderationOrderPage = signal(0);
  readonly moderationOrderTotalPages = signal(1);
  readonly moderationOrderTotalElements = signal(0);
  readonly selectedOrder = signal<OrderDto | null>(null);
  readonly selectedOrderHistory = signal<OrderStatusHistoryDto[]>([]);
  readonly moderationMessages = signal<OrderMessageDto[]>([]);
  readonly moderationMessagePage = signal(0);
  readonly moderationMessageTotalPages = signal(1);
  readonly moderationMessageTotalElements = signal(0);
  readonly selectedMessage = signal<OrderMessageDto | null>(null);
  readonly slaConfigs = signal<SlaConfigDto[]>([]);
  readonly slaConfigPage = signal(0);
  readonly slaConfigTotalPages = signal(1);
  readonly slaConfigTotalElements = signal(0);
  readonly slaBreaches = signal<SlaBreachDto[]>([]);
  readonly slaBreachPage = signal(0);
  readonly slaBreachTotalPages = signal(1);
  readonly slaBreachTotalElements = signal(0);
  readonly unresolvedBreachCount = signal(0);
  readonly auditEntries = signal<AuditLogDto[]>([]);
  readonly auditPage = signal(0);
  readonly auditTotalPages = signal(1);
  readonly auditTotalElements = signal(0);
  readonly auditError = signal<string | null>(null);
  readonly auditLoading = signal(false);
  readonly saving = signal(false);

  loadAuditLog(page = 0, filters: { entityType?: string; action?: string; userEmail?: string } = {}): void {
    this.auditPage.set(Math.max(0, page));
    this.auditLoading.set(true);
    this.auditError.set(null);
    this.api.invoke(searchAuditLog, {
      page: this.auditPage(),
      size: 20,
      entityType: filters.entityType?.trim() || undefined,
      action: (filters.action || undefined) as 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW' | 'LOGIN' | 'LOGOUT' | 'EMAIL_CHANGE' | undefined,
      userEmail: filters.userEmail?.trim() || undefined
    }).pipe(finalize(() => this.auditLoading.set(false))).subscribe({
      next: (res) => {
        this.auditEntries.set(res.content ?? []);
        this.auditTotalPages.set(res.page?.totalPages ?? 1);
        this.auditTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: (error: unknown) => {
        this.auditEntries.set([]);
        this.auditError.set(apiErrorMessage(error, tr("Journal d’audit indisponible.")));
      }
    });
  }

  loadHealth(): void {
    this.healthError.set(null);
    this.api.invoke(getHealth, {}).subscribe({
      next: (health) => this.health.set(health),
      error: () => {
        this.health.set(null);
        this.healthError.set(tr("État du système indisponible."));
      }
    });
  }

  loadCacheNames(): void {
    this.api.invoke(getCacheNames, {}).subscribe({
      next: (names) => this.cacheNames.set(names ?? []),
      error: () => this.cacheNames.set([])
    });
  }

  evictCache(cacheName: string): Observable<string> {
    return this.api.invoke(evictSingleCache, { cacheName });
  }

  evictAllCaches(): Observable<string> {
    return this.api.invoke(evictAllCaches, {});
  }

  loadModerationOrders(page = this.moderationOrderPage()): void {
    this.moderationOrderPage.set(Math.max(0, page));
    this.api.invoke(listModerationOrders, { page: this.moderationOrderPage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.moderationOrders.set(res.content ?? []);
        this.moderationOrderTotalPages.set(res.page?.totalPages ?? 1);
        this.moderationOrderTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.moderationOrders.set([])
    });
  }

  openOrder(id: string): void {
    this.selectedOrderHistory.set([]);
    this.api.invoke(getModerationOrder, { id }).subscribe({
      next: (order) => {
        this.selectedOrder.set(order);
        this.api.invoke(getModerationOrderHistory, { orderId: id, page: 0, size: 50, sort: ["changedAt,asc"] }).subscribe({
          next: (res) => this.selectedOrderHistory.set(res.content ?? []),
          error: () => this.selectedOrderHistory.set([])
        });
      },
      error: () => this.selectedOrder.set(null)
    });
  }

  loadModerationMessages(page = this.moderationMessagePage()): void {
    this.moderationMessagePage.set(Math.max(0, page));
    this.api.invoke(listModerationMessages, { page: this.moderationMessagePage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.moderationMessages.set(res.content ?? []);
        this.moderationMessageTotalPages.set(res.page?.totalPages ?? 1);
        this.moderationMessageTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.moderationMessages.set([])
    });
  }

  loadSlaConfigs(page = this.slaConfigPage()): void {
    this.slaConfigPage.set(Math.max(0, page));
    this.api.invoke(listSlaConfigsPage, { page: this.slaConfigPage(), size: 20 }).subscribe({
      next: (res) => {
        this.slaConfigs.set(res.content ?? []);
        this.slaConfigTotalPages.set(res.page?.totalPages ?? 1);
        this.slaConfigTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.slaConfigs.set([])
    });
  }

  createSlaConfig(body: SlaConfigRequest): Observable<SlaConfigDto> {
    this.saving.set(true);
    return this.api.invoke(createSlaConfigRequest, { body }).pipe(
      tap(() => this.loadSlaConfigs(this.slaConfigPage())),
      finalize(() => this.saving.set(false))
    );
  }

  updateSlaConfig(id: string, body: SlaConfigRequest): Observable<SlaConfigDto> {
    this.saving.set(true);
    return this.api.invoke(updateSlaConfigRequest, { id, body }).pipe(
      tap((updated) => this.slaConfigs.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteSlaConfig(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteSlaConfigRequest, { id }).pipe(
      tap(() => this.loadSlaConfigs(this.slaConfigPage())),
      finalize(() => this.saving.set(false))
    );
  }

  loadSlaBreaches(page = this.slaBreachPage()): void {
    this.slaBreachPage.set(Math.max(0, page));
    this.api.invoke(listSlaBreaches, { page: this.slaBreachPage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.slaBreaches.set(res.content ?? []);
        this.slaBreachTotalPages.set(res.page?.totalPages ?? 1);
        this.slaBreachTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.slaBreaches.set([])
    });
  }

  loadUnresolvedBreachCount(): void {
    this.api.invoke(countUnresolvedBreaches, {}).subscribe({
      next: (count) => this.unresolvedBreachCount.set(count ?? 0),
      error: () => this.unresolvedBreachCount.set(0)
    });
  }

  resolveBreach(id: string, body: ResolveBreachRequest = {}): Observable<SlaBreachDto> {
    this.saving.set(true);
    return this.api.invoke(resolveBreachRequest, { id, body }).pipe(
      tap((updated) => {
        this.slaBreaches.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.unresolvedBreachCount.update((count) => Math.max(0, count - 1));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  openMessage(id: string): void {
    this.api.invoke(getModerationMessage, { id }).subscribe({
      next: (message) => this.selectedMessage.set(message),
      error: () => this.selectedMessage.set(null)
    });
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSystemService } from '../../../core/services/admin-system.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, moneyMinor, numberFr } from '../../../core/utils/format';
import { SlaBreachDto, SlaConfigDto, SlaConfigRequest } from '../../../api/models';

@Component({
  selector: 'app-b2b-system',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Administration</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Système & modération</h1>
          <p class="mt-1 text-sm text-ink-500">État du service, revue des commandes et messages (lecture seule).</p>
        </div>
        <button class="btn-outline btn-sm" type="button" (click)="refresh()">Actualiser</button>
      </div>

      @if (!isSuperAdmin()) {
        <div class="card p-4 text-sm text-ink-500">L’état détaillé du système (GET /health) est réservé au rôle SUPER_ADMIN côté serveur.</div>
      } @else if (system.healthError()) {
        <div class="card p-4 text-sm text-red-600">{{ system.healthError() }}</div>
      } @else if (system.health()) {
        @if (system.health(); as health) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div class="card p-3"><p class="label">Statut</p><p class="mt-1 font-display text-lg font-black" [class]="health.status === 'UP' ? 'text-emerald-700' : 'text-red-600'">{{ health.status }}</p></div>
          <div class="card p-3"><p class="label">Version</p><p class="mt-1 truncate text-sm font-bold text-ink-900">{{ health.version || '—' }}</p></div>
          <div class="card p-3"><p class="label">Environnement</p><p class="mt-1 truncate text-sm font-bold text-ink-900">{{ health.environment || '—' }}</p></div>
          <div class="card p-3"><p class="label">Uptime</p><p class="mt-1 text-sm font-bold tabular-nums text-ink-900">{{ numberFr(health.uptimeSeconds) }} s</p></div>
          <div class="card p-3"><p class="label">Démarré le</p><p class="mt-1 text-xs font-bold text-ink-900">{{ formatDate(health.startedAt) }}</p></div>
          <div class="card p-3"><p class="label">Mémoire JVM</p><p class="mt-1 text-sm font-bold tabular-nums text-ink-900">{{ numberFr(health.jvm.memoryUsagePercent) }} %</p></div>
        </div>

        <div class="grid items-start gap-4 xl:grid-cols-2">
          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">Dépendances</p></div>
            <div class="divide-y divide-ink-100">
              @for (dependency of health.dependencies; track $index) {
                <div class="flex items-center gap-2 px-4 py-2 text-xs">
                  <span class="min-w-32 flex-1 truncate font-medium text-ink-900">{{ dependency.name || '—' }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="dependency.status === 'UP' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'">{{ dependency.status }}</span>
                  <span class="tabular-nums text-ink-500">@if (dependency.latencyMs != null) { {{ numberFr(dependency.latencyMs) }} ms }</span>
                  <span class="max-w-40 truncate text-ink-400">{{ dependency.message || '' }}</span>
                </div>
              } @empty {
                <p class="p-4 text-xs text-ink-500">Aucune dépendance rapportée.</p>
              }
            </div>
          </div>

          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">JVM & commandes</p></div>
            <div class="space-y-1.5 p-4 text-xs text-ink-600">
              <p>Processeurs : {{ health.jvm.availableProcessors }} · mémoire utilisée {{ formatMb(health.jvm.usedMemory) }} / max. {{ formatMb(health.jvm.maxMemory) }} (libre {{ formatMb(health.jvm.freeMemory) }})</p>
              <p>Commandes : {{ numberFr(health.orders.total) }} au total · {{ numberFr(health.orders.today) }} aujourd’hui · {{ numberFr(health.orders.pendingFraudReview) }} en revue fraude</p>
            </div>
          </div>
        </div>
        }
      } @else {
        <div class="card p-4 text-sm text-ink-500">Chargement de l’état du système…</div>
      }

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">Modération — commandes</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationOrderPage() === 0" (click)="system.loadModerationOrders(system.moderationOrderPage() - 1)">Précédent</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationOrderPage() + 1 >= system.moderationOrderTotalPages()" (click)="system.loadModerationOrders(system.moderationOrderPage() + 1)">Suivant</button>
            </span>
          </div>
          <div class="divide-y divide-ink-100">
            @for (order of system.moderationOrders(); track order.id) {
              <button class="block w-full px-4 py-2 text-left text-xs hover:bg-ink-50" type="button" [class.bg-primary-50]="system.selectedOrder()?.id === order.id" (click)="system.openOrder(order.id)">
                <span class="flex items-center justify-between gap-2">
                  <span class="truncate font-semibold text-ink-900">{{ order.buyerCompanyName || order.id }}</span>
                  <span class="shrink-0 tabular-nums text-ink-700">{{ moneyMinor(order.totalMinor, order.currency) }}</span>
                </span>
                <span class="mt-0.5 block text-[10px] text-ink-500">{{ order.status }} · {{ formatDate(order.createdAt) }}@if (order.fraudScore != null) { · score fraude {{ numberFr(order.fraudScore) }} }</span>
              </button>
            } @empty {
              <p class="p-4 text-xs text-ink-500">Aucune commande à modérer.</p>
            }
          </div>
          @if (system.selectedOrder(); as order) {
            <div class="border-t border-ink-200 p-4">
              <p class="label">Commande {{ order.id }} — historique de statuts</p>
              <div class="mt-2 space-y-1">
                @for (entry of system.selectedOrderHistory(); track $index) {
                  <p class="text-[11px] text-ink-600">
                    <span class="font-semibold text-ink-900">{{ entry.status }}</span> · {{ formatDate(entry.changedAt) }}@if (entry.changedBy) { · par {{ entry.changedBy }} }@if (entry.reason) { · {{ entry.reason }} }
                  </p>
                } @empty {
                  <p class="text-[11px] text-ink-500">Aucun historique pour cette commande.</p>
                }
              </div>
            </div>
          }
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ system.moderationOrderPage() + 1 }} / {{ system.moderationOrderTotalPages() }} · {{ system.moderationOrderTotalElements() }} commandes</p>
        </div>

        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">Modération — messages</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationMessagePage() === 0" (click)="system.loadModerationMessages(system.moderationMessagePage() - 1)">Précédent</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationMessagePage() + 1 >= system.moderationMessageTotalPages()" (click)="system.loadModerationMessages(system.moderationMessagePage() + 1)">Suivant</button>
            </span>
          </div>
          <div class="divide-y divide-ink-100">
            @for (message of system.moderationMessages(); track message.id) {
              <button class="block w-full px-4 py-2 text-left text-xs hover:bg-ink-50" type="button" [class.bg-primary-50]="system.selectedMessage()?.id === message.id" (click)="system.openMessage(message.id)">
                <span class="flex items-center justify-between gap-2">
                  <span class="truncate font-semibold text-ink-900">{{ message.senderName || message.senderId || '—' }} <span class="font-normal text-ink-400">({{ message.senderType || '—' }})</span></span>
                  <span class="shrink-0 text-[10px] text-ink-400">{{ formatDate(message.createdAt) }}</span>
                </span>
                <span class="mt-0.5 line-clamp-1 block text-ink-600">{{ message.message || '—' }}</span>
                <span class="block font-mono text-[10px] text-ink-400">commande {{ message.orderId || '—' }}</span>
              </button>
            } @empty {
              <p class="p-4 text-xs text-ink-500">Aucun message à modérer.</p>
            }
          </div>
          @if (system.selectedMessage(); as message) {
            <div class="border-t border-ink-200 p-4">
              <p class="label">Message complet</p>
              <p class="mt-1 whitespace-pre-wrap text-xs text-ink-800">{{ message.message || '—' }}</p>
            </div>
          }
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ system.moderationMessagePage() + 1 }} / {{ system.moderationMessageTotalPages() }} · {{ system.moderationMessageTotalElements() }} messages</p>
        </div>
      </div>

      @if (isAdmin()) {
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div class="card p-3"><p class="label">SLA non résolus</p><p class="mt-1 font-display text-xl font-black text-red-600">{{ system.unresolvedBreachCount() }}</p></div>
            <div class="card p-3"><p class="label">Configurations</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ system.slaConfigTotalElements() }}</p></div>
            <div class="card p-3"><p class="label">Manquements</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ system.slaBreachTotalElements() }}</p></div>
          </div>

          <div class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
              <p class="section-title text-sm">Configurations SLA</p>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaConfigPage() === 0" (click)="system.loadSlaConfigs(system.slaConfigPage() - 1)">Précédent</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaConfigPage() + 1 >= system.slaConfigTotalPages()" (click)="system.loadSlaConfigs(system.slaConfigPage() + 1)">Suivant</button>
              </span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full min-w-[42rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">Nom</th>
                    <th class="px-4 py-2 font-semibold">Statut commande</th>
                    <th class="px-4 py-2 text-right font-semibold">Seuil (min)</th>
                    <th class="px-4 py-2 text-right font-semibold">Escalade (min)</th>
                    <th class="px-4 py-2 font-semibold">Priorité</th>
                    <th class="px-4 py-2 font-semibold">Actif</th>
                    <th class="px-4 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                  @for (config of system.slaConfigs(); track config.id) {
                    <tr>
                      <td class="px-4 py-2 font-medium text-ink-900">{{ config.name || config.id }}</td>
                      <td class="px-4 py-2 text-ink-600">{{ config.orderStatus || '—' }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ config.thresholdMinutes ?? '—' }}</td>
                      <td class="px-4 py-2 text-right tabular-nums">{{ config.escalationThresholdMinutes ?? '—' }}</td>
                      <td class="px-4 py-2 text-ink-600">{{ config.priority || '—' }}</td>
                      <td class="px-4 py-2"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="config.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ config.active ? 'Actif' : 'Inactif' }}</span></td>
                      <td class="px-4 py-2 text-right">
                        <button class="btn-ghost btn-xs" type="button" (click)="editSlaConfig(config)">Modifier</button>
                        <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="system.saving()" (click)="deleteSlaConfig(config)">Supprimer</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="px-4 py-4 text-ink-500">Aucune configuration SLA.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="border-t border-ink-100 p-4">
              <p class="label">{{ slaEditingId() ? 'Modifier la configuration' : 'Nouvelle configuration' }}</p>
              <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label class="block"><span class="label">Nom *</span><input class="input input-sm mt-1" [ngModel]="slaName()" (ngModelChange)="slaName.set($event)" name="slaName" /></label>
                <label class="block">
                  <span class="label">Statut commande *</span>
                  <select class="input input-sm mt-1 w-full" name="slaOrderStatus" [ngModel]="slaOrderStatus()" (ngModelChange)="slaOrderStatus.set($event)">
                    @for (status of orderStatuses; track status) { <option [value]="status">{{ status }}</option> }
                  </select>
                </label>
                <label class="block"><span class="label">Seuil (minutes) *</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="slaThreshold()" (ngModelChange)="slaThreshold.set($event)" name="slaThreshold" /></label>
                <label class="block"><span class="label">Escalade (minutes)</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="slaEscalation()" (ngModelChange)="slaEscalation.set($event)" name="slaEscalation" /></label>
                <label class="block">
                  <span class="label">Priorité</span>
                  <select class="input input-sm mt-1 w-full" name="slaPriority" [ngModel]="slaPriority()" (ngModelChange)="slaPriority.set($event)">
                    <option value="CRITICAL">Critique</option>
                    <option value="HIGH">Haute</option>
                    <option value="MEDIUM">Moyenne</option>
                    <option value="LOW">Basse</option>
                  </select>
                </label>
                <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="slaActive()" (change)="slaActive.set($any($event.target).checked)" /> Actif</label>
              </div>
              <div class="mt-3 flex gap-2">
                <button class="btn-primary btn-sm" type="button" [disabled]="system.saving() || !slaName().trim() || slaThreshold() == null" (click)="submitSlaConfig()">{{ slaEditingId() ? 'Enregistrer' : 'Créer' }}</button>
                @if (slaEditingId()) {
                  <button class="btn-ghost btn-sm" type="button" (click)="resetSlaForm()">Annuler</button>
                }
              </div>
            </div>
          </div>

          <div class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
              <p class="section-title text-sm">Manquements SLA</p>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaBreachPage() === 0" (click)="system.loadSlaBreaches(system.slaBreachPage() - 1)">Précédent</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaBreachPage() + 1 >= system.slaBreachTotalPages()" (click)="system.loadSlaBreaches(system.slaBreachPage() + 1)">Suivant</button>
              </span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full min-w-[46rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">Configuration</th>
                    <th class="px-4 py-2 font-semibold">Commande</th>
                    <th class="px-4 py-2 font-semibold">Statut</th>
                    <th class="px-4 py-2 font-semibold">Manquement le</th>
                    <th class="px-4 py-2 font-semibold">Résolu le</th>
                    <th class="px-4 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                  @for (breach of system.slaBreaches(); track breach.id) {
                    <tr>
                      <td class="px-4 py-2 font-medium text-ink-900">{{ breach.slaConfigName || breach.slaConfigId || '—' }}</td>
                      <td class="max-w-36 truncate px-4 py-2 font-mono text-[10px] text-ink-500">{{ breach.orderId || '—' }}</td>
                      <td class="px-4 py-2 text-ink-600">{{ breach.orderStatus || '—' }}</td>
                      <td class="px-4 py-2 text-ink-500">{{ formatDate(breach.breachedAt) }}@if (breach.escalatedAt) { <span class="block text-[10px]">escaladé {{ formatDate(breach.escalatedAt) }}</span> }</td>
                      <td class="px-4 py-2 text-ink-500">
                        @if (breach.resolvedAt) { {{ formatDate(breach.resolvedAt) }}<span class="block text-[10px]">par {{ breach.resolvedBy || '—' }}</span> } @else { <span class="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">Non résolu</span> }
                      </td>
                      <td class="px-4 py-2 text-right">
                        @if (!breach.resolvedAt) {
                          <button class="btn-ghost btn-xs" type="button" (click)="selectResolveBreach(breach)">Résoudre</button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="px-4 py-4 text-ink-500">Aucun manquement SLA.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            @if (resolveTarget(); as breach) {
              <div class="border-t border-ink-200 p-4">
                <p class="label">Résoudre le manquement — {{ breach.slaConfigName || breach.id }}</p>
                <div class="mt-2 flex flex-wrap items-end gap-2">
                  <label class="min-w-64 flex-1 block">
                    <span class="label">Notes de résolution</span>
                    <input class="input input-sm mt-1" [ngModel]="resolveNotes()" (ngModelChange)="resolveNotes.set($event)" name="resolveNotes" />
                  </label>
                  <button class="btn-primary btn-sm" type="button" [disabled]="system.saving()" (click)="submitResolveBreach(breach)">Confirmer</button>
                  <button class="btn-ghost btn-sm" type="button" (click)="resolveTarget.set(null)">Annuler</button>
                </div>
              </div>
            }
            <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">Page {{ system.slaBreachPage() + 1 }} / {{ system.slaBreachTotalPages() }} · {{ system.slaBreachTotalElements() }} manquements</p>
          </div>
        </div>
      }

      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">Caches</p></div>
        @if (isSuperAdmin()) {
          <div class="divide-y divide-ink-100">
            @for (name of system.cacheNames(); track name) {
              <div class="flex items-center gap-2 px-4 py-2 text-xs">
                <span class="flex-1 truncate font-mono text-ink-800">{{ name }}</span>
                <button class="btn-ghost btn-xs text-red-600" type="button" (click)="evictCache(name)">Vider</button>
              </div>
            } @empty {
              <p class="p-4 text-xs text-ink-500">Aucun cache déclaré.</p>
            }
          </div>
          <div class="border-t border-ink-100 p-3">
            <button class="btn-outline btn-sm text-red-600" type="button" (click)="evictAllCaches()">Vider tous les caches</button>
          </div>
        } @else {
          <p class="p-4 text-xs text-ink-500">La gestion des caches est réservée au rôle SUPER_ADMIN côté serveur (cette section est masquée pour les autres rôles).</p>
        }
      </div>
    </div>
  `
})
export class B2bSystemComponent {
  readonly system = inject(AdminSystemService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly isSuperAdmin = computed(() => this.auth.hasAnyRole(['ROLE_SUPER_ADMIN']));
  readonly isAdmin = computed(() => this.auth.hasAnyRole(['ROLE_ADMIN', 'ROLE_SUPER_ADMIN']));

  readonly orderStatuses = [
    'CREATED', 'PENDING_PAYMENT', 'MANUAL_REVIEW', 'FRAUD_REVIEW', 'ON_HOLD', 'PAID', 'VALIDATED', 'PICKING', 'PACKED',
    'PARTIALLY_SHIPPED', 'SHIPPED', 'DELIVERED', 'PARTIALLY_REFUNDED', 'CLOSED', 'RETURN_REQUESTED', 'RETURNED',
    'EXCHANGE_PENDING', 'EXCHANGED', 'CANCELLED', 'REFUNDED'
  ] as const;

  readonly slaEditingId = signal('');
  readonly slaName = signal('');
  readonly slaOrderStatus = signal<SlaConfigRequest['orderStatus']>('VALIDATED');
  readonly slaThreshold = signal<number | null>(null);
  readonly slaEscalation = signal<number | null>(null);
  readonly slaPriority = signal<NonNullable<SlaConfigRequest['priority']>>('MEDIUM');
  readonly slaActive = signal(true);
  readonly resolveTarget = signal<SlaBreachDto | null>(null);
  readonly resolveNotes = signal('');

  constructor() {
    this.refresh();
  }

  refresh(): void {
    if (this.isSuperAdmin()) this.system.loadHealth();
    this.system.loadModerationOrders();
    this.system.loadModerationMessages();
    if (this.isSuperAdmin()) this.system.loadCacheNames();
    if (this.isAdmin()) {
      this.system.loadSlaConfigs();
      this.system.loadSlaBreaches();
      this.system.loadUnresolvedBreachCount();
    }
  }

  editSlaConfig(config: SlaConfigDto): void {
    this.slaEditingId.set(config.id);
    this.slaName.set(config.name ?? '');
    this.slaOrderStatus.set(config.orderStatus ?? 'VALIDATED');
    this.slaThreshold.set(config.thresholdMinutes ?? null);
    this.slaEscalation.set(config.escalationThresholdMinutes ?? null);
    this.slaPriority.set(config.priority ?? 'MEDIUM');
    this.slaActive.set(config.active ?? true);
  }

  resetSlaForm(): void {
    this.slaEditingId.set('');
    this.slaName.set('');
    this.slaOrderStatus.set('VALIDATED');
    this.slaThreshold.set(null);
    this.slaEscalation.set(null);
    this.slaPriority.set('MEDIUM');
    this.slaActive.set(true);
  }

  submitSlaConfig(): void {
    if (!this.slaName().trim() || this.slaThreshold() == null) return;
    const body: SlaConfigRequest = {
      name: this.slaName().trim(),
      orderStatus: this.slaOrderStatus(),
      thresholdMinutes: Number(this.slaThreshold()),
      escalationThresholdMinutes: this.slaEscalation() ?? undefined,
      priority: this.slaPriority(),
      active: this.slaActive()
    };
    const editingId = this.slaEditingId();
    const request$ = editingId ? this.system.updateSlaConfig(editingId, body) : this.system.createSlaConfig(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? 'Configuration SLA mise à jour.' : 'Configuration SLA créée.');
        this.resetSlaForm();
      },
      error: (error: unknown) => this.toast.error('Enregistrement impossible', apiErrorMessage(error))
    });
  }

  deleteSlaConfig(config: SlaConfigDto): void {
    this.system.deleteSlaConfig(config.id).subscribe({
      next: () => {
        if (this.slaEditingId() === config.id) this.resetSlaForm();
        this.toast.success('Configuration SLA supprimée.');
      },
      error: (error: unknown) => this.toast.error('Suppression impossible', apiErrorMessage(error))
    });
  }

  selectResolveBreach(breach: SlaBreachDto): void {
    this.resolveTarget.set(breach);
    this.resolveNotes.set('');
  }

  submitResolveBreach(breach: SlaBreachDto): void {
    this.system.resolveBreach(breach.id, { notes: this.resolveNotes().trim() || undefined }).subscribe({
      next: () => {
        this.resolveTarget.set(null);
        this.toast.success('Manquement résolu.');
      },
      error: (error: unknown) => this.toast.error('Résolution impossible', apiErrorMessage(error))
    });
  }

  formatMb(bytes: number): string {
    return `${numberFr(Math.round(((bytes ?? 0) / 1048576) * 10) / 10)} Mo`;
  }

  evictCache(name: string): void {
    this.system.evictCache(name).subscribe({
      next: () => this.toast.success(`Cache « ${name} » vidé.`),
      error: (error: unknown) => this.toast.error('Vidage impossible', apiErrorMessage(error))
    });
  }

  evictAllCaches(): void {
    this.system.evictAllCaches().subscribe({
      next: () => this.toast.success('Tous les caches ont été vidés.'),
      error: (error: unknown) => this.toast.error('Vidage impossible', apiErrorMessage(error))
    });
  }
}

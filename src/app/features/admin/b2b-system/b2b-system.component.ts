import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminSystemService } from '../../../core/services/admin-system.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, moneyMinor, numberFr } from '../../../core/utils/format';
import { SlaBreachDto, SlaConfigDto, SlaConfigRequest } from '../../../api/models';

@Component({
  selector: "app-b2b-system",
  standalone: true,
  imports: [TranslatePipe, FormsModule, JsonPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Administration' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Système & modération' | translate }}</h1>
          <p class="mt-1 text-sm text-ink-500">{{ 'État du service, revue des commandes et messages (lecture seule).' | translate }}</p>
        </div>
        <button class="btn-outline btn-sm" type="button" (click)="refresh()">{{ 'Actualiser' | translate }}</button>
      </div>

      @if (!isSuperAdmin()) {
        <div class="card p-4 text-sm text-ink-500">{{ 'L’état détaillé du système (GET /health) est réservé au rôle SUPER_ADMIN côté serveur.' | translate }}</div>
      } @else if (system.healthError()) {
        <div class="card p-4 text-sm text-red-600">{{ system.healthError() }}</div>
      } @else if (system.health()) {
        @if (system.health(); as health) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div class="card p-3"><p class="label">{{ 'Statut' | translate }}</p><p class="mt-1 font-display text-lg font-black" [class]="health.status === 'UP' ? 'text-emerald-700' : 'text-red-600'">{{ health.status }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Version' | translate }}</p><p class="mt-1 truncate text-sm font-bold text-ink-900">{{ health.version || '—' }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Environnement' | translate }}</p><p class="mt-1 truncate text-sm font-bold text-ink-900">{{ health.environment || '—' }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Uptime' | translate }}</p><p class="mt-1 text-sm font-bold tabular-nums text-ink-900">{{ numberFr(health.uptimeSeconds) }} s</p></div>
          <div class="card p-3"><p class="label">{{ 'Démarré le' | translate }}</p><p class="mt-1 text-xs font-bold text-ink-900">{{ formatDate(health.startedAt) }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Mémoire JVM' | translate }}</p><p class="mt-1 text-sm font-bold tabular-nums text-ink-900">{{ numberFr(health.jvm.memoryUsagePercent) }} %</p></div>
        </div>

        <div class="grid items-start gap-4 xl:grid-cols-2">
          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Dépendances' | translate }}</p></div>
            <div class="divide-y divide-ink-100">
              @for (dependency of health.dependencies; track $index) {
                <div class="flex items-center gap-2 px-4 py-2 text-xs">
                  <span class="min-w-32 flex-1 truncate font-medium text-ink-900">{{ dependency.name || '—' }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="dependency.status === 'UP' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'">{{ dependency.status }}</span>
                  <span class="tabular-nums text-ink-500">@if (dependency.latencyMs != null) { {{ numberFr(dependency.latencyMs) }} ms }</span>
                  <span class="max-w-40 truncate text-ink-400">{{ dependency.message || '' }}</span>
                </div>
              } @empty {
                <p class="p-4 text-xs text-ink-500">{{ 'Aucune dépendance rapportée.' | translate }}</p>
              }
            </div>
          </div>

          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'JVM & commandes' | translate }}</p></div>
            <div class="space-y-1.5 p-4 text-xs text-ink-600">
              <p>{{ 'Processeurs :' | translate }} {{ health.jvm.availableProcessors }} {{ '· mémoire utilisée' | translate }} {{ formatMb(health.jvm.usedMemory) }} / max. {{ formatMb(health.jvm.maxMemory) }} {{ '(libre' | translate }} {{ formatMb(health.jvm.freeMemory) }})</p>
              <p>{{ 'Commandes :' | translate }} {{ numberFr(health.orders.total) }} {{ 'au total ·' | translate }} {{ numberFr(health.orders.today) }} {{ 'aujourd’hui ·' | translate }} {{ numberFr(health.orders.pendingFraudReview) }} {{ 'en revue fraude' | translate }}</p>
            </div>
          </div>
        </div>
        }
      } @else {
        <div class="card p-4 text-sm text-ink-500">{{ 'Chargement de l’état du système…' | translate }}</div>
      }

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Modération — commandes' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationOrderPage() === 0" (click)="system.loadModerationOrders(system.moderationOrderPage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationOrderPage() + 1 >= system.moderationOrderTotalPages()" (click)="system.loadModerationOrders(system.moderationOrderPage() + 1)">{{ 'Suivant' | translate }}</button>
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
              <p class="p-4 text-xs text-ink-500">{{ 'Aucune commande à modérer.' | translate }}</p>
            }
          </div>
          @if (system.selectedOrder(); as order) {
            <div class="border-t border-ink-200 p-4">
              <p class="label">{{ 'Commande' | translate }} {{ order.id }} {{ '— historique de statuts' | translate }}</p>
              <div class="mt-2 space-y-1">
                @for (entry of system.selectedOrderHistory(); track $index) {
                  <p class="text-[11px] text-ink-600">
                    <span class="font-semibold text-ink-900">{{ entry.status }}</span> · {{ formatDate(entry.changedAt) }}@if (entry.changedBy) { · par {{ entry.changedBy }} }@if (entry.reason) { · {{ entry.reason }} }
                  </p>
                } @empty {
                  <p class="text-[11px] text-ink-500">{{ 'Aucun historique pour cette commande.' | translate }}</p>
                }
              </div>
            </div>
          }
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ system.moderationOrderPage() + 1 }} / {{ system.moderationOrderTotalPages() }} · {{ system.moderationOrderTotalElements() }} {{ 'commandes' | translate }}</p>
        </div>

        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Modération — messages' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationMessagePage() === 0" (click)="system.loadModerationMessages(system.moderationMessagePage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.moderationMessagePage() + 1 >= system.moderationMessageTotalPages()" (click)="system.loadModerationMessages(system.moderationMessagePage() + 1)">{{ 'Suivant' | translate }}</button>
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
                <span class="block font-mono text-[10px] text-ink-400">{{ 'commande' | translate }} {{ message.orderId || '—' }}</span>
              </button>
            } @empty {
              <p class="p-4 text-xs text-ink-500">{{ 'Aucun message à modérer.' | translate }}</p>
            }
          </div>
          @if (system.selectedMessage(); as message) {
            <div class="border-t border-ink-200 p-4">
              <p class="label">{{ 'Message complet' | translate }}</p>
              <p class="mt-1 whitespace-pre-wrap text-xs text-ink-800">{{ message.message || '—' }}</p>
            </div>
          }
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ system.moderationMessagePage() + 1 }} / {{ system.moderationMessageTotalPages() }} · {{ system.moderationMessageTotalElements() }} {{ 'messages' | translate }}</p>
        </div>
      </div>

      @if (isAdmin()) {
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div class="card p-3"><p class="label">{{ 'SLA non résolus' | translate }}</p><p class="mt-1 font-display text-xl font-black text-red-600">{{ system.unresolvedBreachCount() }}</p></div>
            <div class="card p-3"><p class="label">{{ 'Configurations' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ system.slaConfigTotalElements() }}</p></div>
            <div class="card p-3"><p class="label">{{ 'Manquements' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ system.slaBreachTotalElements() }}</p></div>
          </div>

          <div class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
              <p class="section-title text-sm">{{ 'Configurations SLA' | translate }}</p>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaConfigPage() === 0" (click)="system.loadSlaConfigs(system.slaConfigPage() - 1)">{{ 'Précédent' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaConfigPage() + 1 >= system.slaConfigTotalPages()" (click)="system.loadSlaConfigs(system.slaConfigPage() + 1)">{{ 'Suivant' | translate }}</button>
              </span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full min-w-[42rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">{{ 'Nom' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Statut commande' | translate }}</th>
                    <th class="px-4 py-2 text-right font-semibold">{{ 'Seuil (min)' | translate }}</th>
                    <th class="px-4 py-2 text-right font-semibold">{{ 'Escalade (min)' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Priorité' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Actif' | translate }}</th>
                    <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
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
                      <td class="px-4 py-2"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="config.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ config.active ? t('Actif') : t('Inactif') }}</span></td>
                      <td class="px-4 py-2 text-right">
                        <button class="btn-ghost btn-xs" type="button" (click)="editSlaConfig(config)">{{ 'Modifier' | translate }}</button>
                        <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="system.saving()" (click)="deleteSlaConfig(config)">{{ 'Supprimer' | translate }}</button>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="px-4 py-4 text-ink-500">{{ 'Aucune configuration SLA.' | translate }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="border-t border-ink-100 p-4">
              <p class="label">{{ slaEditingId() ? t('Modifier la configuration') : t('Nouvelle configuration') }}</p>
              <div class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label class="block"><span class="label">{{ 'Nom *' | translate }}</span><input class="input input-sm mt-1" [ngModel]="slaName()" (ngModelChange)="slaName.set($event)" name="slaName" /></label>
                <label class="block">
                  <span class="label">{{ 'Statut commande *' | translate }}</span>
                  <select class="input input-sm mt-1 w-full" name="slaOrderStatus" [ngModel]="slaOrderStatus()" (ngModelChange)="slaOrderStatus.set($event)">
                    @for (status of orderStatuses; track status) { <option [value]="status">{{ status }}</option> }
                  </select>
                </label>
                <label class="block"><span class="label">{{ 'Seuil (minutes) *' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="1" [ngModel]="slaThreshold()" (ngModelChange)="slaThreshold.set($event)" name="slaThreshold" /></label>
                <label class="block"><span class="label">{{ 'Escalade (minutes)' | translate }}</span><input class="input input-sm mt-1 tabular-nums" type="number" min="0" [ngModel]="slaEscalation()" (ngModelChange)="slaEscalation.set($event)" name="slaEscalation" /></label>
                <label class="block">
                  <span class="label">{{ 'Priorité' | translate }}</span>
                  <select class="input input-sm mt-1 w-full" name="slaPriority" [ngModel]="slaPriority()" (ngModelChange)="slaPriority.set($event)">
                    <option value="CRITICAL">{{ 'Critique' | translate }}</option>
                    <option value="HIGH">{{ 'Haute' | translate }}</option>
                    <option value="MEDIUM">{{ 'Moyenne' | translate }}</option>
                    <option value="LOW">{{ 'Basse' | translate }}</option>
                  </select>
                </label>
                <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700"><input type="checkbox" [checked]="slaActive()" (change)="slaActive.set($any($event.target).checked)" />{{ 'Actif' | translate }}</label>
              </div>
              <div class="mt-3 flex gap-2">
                <button class="btn-primary btn-sm" type="button" [disabled]="system.saving() || !slaName().trim() || slaThreshold() == null" (click)="submitSlaConfig()">{{ slaEditingId() ? t('Enregistrer') : t('Créer') }}</button>
                @if (slaEditingId()) {
                  <button class="btn-ghost btn-sm" type="button" (click)="resetSlaForm()">{{ 'Annuler' | translate }}</button>
                }
              </div>
            </div>
          </div>

          <div class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
              <p class="section-title text-sm">{{ 'Manquements SLA' | translate }}</p>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaBreachPage() === 0" (click)="system.loadSlaBreaches(system.slaBreachPage() - 1)">{{ 'Précédent' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="system.slaBreachPage() + 1 >= system.slaBreachTotalPages()" (click)="system.loadSlaBreaches(system.slaBreachPage() + 1)">{{ 'Suivant' | translate }}</button>
              </span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full min-w-[46rem] text-left text-xs">
                <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
                  <tr>
                    <th class="px-4 py-2 font-semibold">{{ 'Configuration' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Commande' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Statut' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Manquement le' | translate }}</th>
                    <th class="px-4 py-2 font-semibold">{{ 'Résolu le' | translate }}</th>
                    <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                  @for (breach of system.slaBreaches(); track breach.id) {
                    <tr>
                      <td class="px-4 py-2 font-medium text-ink-900">{{ breach.slaConfigName || breach.slaConfigId || '—' }}</td>
                      <td class="max-w-36 truncate px-4 py-2 font-mono text-[10px] text-ink-500">{{ breach.orderId || '—' }}</td>
                      <td class="px-4 py-2 text-ink-600">{{ breach.orderStatus || '—' }}</td>
                      <td class="px-4 py-2 text-ink-500">{{ formatDate(breach.breachedAt) }}@if (breach.escalatedAt) { <span class="block text-[10px]">{{ 'escaladé' | translate }} {{ formatDate(breach.escalatedAt) }}</span> }</td>
                      <td class="px-4 py-2 text-ink-500">
                        @if (breach.resolvedAt) { {{ formatDate(breach.resolvedAt) }}<span class="block text-[10px]">{{ 'par' | translate }} {{ breach.resolvedBy || '—' }}</span> } @else { <span class="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">{{ 'Non résolu' | translate }}</span> }
                      </td>
                      <td class="px-4 py-2 text-right">
                        @if (!breach.resolvedAt) {
                          <button class="btn-ghost btn-xs" type="button" (click)="selectResolveBreach(breach)">{{ 'Résoudre' | translate }}</button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="px-4 py-4 text-ink-500">{{ 'Aucun manquement SLA.' | translate }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            @if (resolveTarget(); as breach) {
              <div class="border-t border-ink-200 p-4">
                <p class="label">{{ 'Résoudre le manquement —' | translate }} {{ breach.slaConfigName || breach.id }}</p>
                <div class="mt-2 flex flex-wrap items-end gap-2">
                  <label class="min-w-64 flex-1 block">
                    <span class="label">{{ 'Notes de résolution' | translate }}</span>
                    <input class="input input-sm mt-1" [ngModel]="resolveNotes()" (ngModelChange)="resolveNotes.set($event)" name="resolveNotes" />
                  </label>
                  <button class="btn-primary btn-sm" type="button" [disabled]="system.saving()" (click)="submitResolveBreach(breach)">{{ 'Confirmer' | translate }}</button>
                  <button class="btn-ghost btn-sm" type="button" (click)="resolveTarget.set(null)">{{ 'Annuler' | translate }}</button>
                </div>
              </div>
            }
            <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ system.slaBreachPage() + 1 }} / {{ system.slaBreachTotalPages() }} · {{ system.slaBreachTotalElements() }} {{ 'manquements' | translate }}</p>
          </div>
        </div>
      }

      <div class="card overflow-hidden">
        <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Caches' | translate }}</p></div>
        @if (isSuperAdmin()) {
          <div class="divide-y divide-ink-100">
            @for (name of system.cacheNames(); track name) {
              <div class="flex items-center gap-2 px-4 py-2 text-xs">
                <span class="flex-1 truncate font-mono text-ink-800">{{ name }}</span>
                <button class="btn-ghost btn-xs text-red-600" type="button" (click)="evictCache(name)">{{ 'Vider' | translate }}</button>
              </div>
            } @empty {
              <p class="p-4 text-xs text-ink-500">{{ 'Aucun cache déclaré.' | translate }}</p>
            }
          </div>
          <div class="border-t border-ink-100 p-3">
            <button class="btn-outline btn-sm text-red-600" type="button" (click)="evictAllCaches()">{{ 'Vider tous les caches' | translate }}</button>
          </div>
        } @else {
          <p class="p-4 text-xs text-ink-500">{{ 'La gestion des caches est réservée au rôle SUPER_ADMIN côté serveur (cette section est masquée pour les autres rôles).' | translate }}</p>
        }
      </div>

      @if (isAdmin()) {
        <div class="card overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Journal d’audit' | translate }}</p>
            <div class="flex flex-wrap gap-1.5">
              <input class="input input-sm w-36" name="auditEntity" [placeholder]="t('Type d’entité')" [ngModel]="auditEntityType()" (ngModelChange)="auditEntityType.set($event)" (keydown.enter)="loadAudit()" />
              <select class="input input-sm w-auto" name="auditAction" [attr.aria-label]="t('Action')" [ngModel]="auditAction()" (ngModelChange)="auditAction.set($event); loadAudit()">
                <option value="">{{ 'Toutes les actions' | translate }}</option>
                @for (action of auditActions; track action) { <option [value]="action">{{ action }}</option> }
              </select>
              <input class="input input-sm w-44" name="auditEmail" [placeholder]="t('E-mail utilisateur')" [ngModel]="auditEmail()" (ngModelChange)="auditEmail.set($event)" (keydown.enter)="loadAudit()" />
              <button class="btn-secondary btn-xs" type="button" (click)="loadAudit()">{{ 'Filtrer' | translate }}</button>
            </div>
          </div>
          @if (system.auditError()) { <p class="px-4 py-3 text-xs text-red-600" role="alert">{{ system.auditError() }}</p> }
          <div class="divide-y divide-ink-100">
            @for (entry of system.auditEntries(); track entry.id) {
              <div class="px-4 py-2 text-xs">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span class="w-36 shrink-0 text-[10px] text-ink-500">{{ formatDate(entry.changedAt) }}</span>
                  <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ entry.action }}</span>
                  <span class="font-semibold text-ink-900">{{ entry.entityType }}</span>
                  <span class="font-mono text-[10px] text-ink-400">{{ entry.entityId }}</span>
                  <span class="min-w-0 flex-1 truncate text-right text-ink-600">{{ entry.changedByEmail || t('Système') }}@if (entry.ipAddress) { · {{ entry.ipAddress }} }</span>
                </div>
                @if (entry.changes) {
                  <details class="mt-1"><summary class="cursor-pointer text-[10px] font-semibold text-ink-500">{{ 'Détails' | translate }}</summary><pre class="mt-1 max-h-48 overflow-auto rounded bg-ink-50 p-2 text-[10px] text-ink-700">{{ entry.changes | json }}</pre></details>
                }
              </div>
            } @empty { <p class="p-4 text-xs text-ink-500">{{ (system.auditLoading() ? 'Chargement…' : 'Aucune entrée.') | translate }}</p> }
          </div>
          <div class="flex items-center justify-between border-t border-ink-100 px-4 py-2">
            <p class="text-[10px] text-ink-500">{{ 'Page' | translate }} {{ system.auditPage() + 1 }} / {{ system.auditTotalPages() }} · {{ system.auditTotalElements() }} {{ 'entrées' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.auditPage() === 0" (click)="loadAudit(system.auditPage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="system.auditPage() + 1 >= system.auditTotalPages()" (click)="loadAudit(system.auditPage() + 1)">{{ 'Suivant' | translate }}</button>
            </span>
          </div>
        </div>
      }
    </div>
  `
})
export class B2bSystemComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly system = inject(AdminSystemService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly auditActions = ['CREATE', 'UPDATE', 'DELETE', 'VIEW', 'LOGIN', 'LOGOUT', 'EMAIL_CHANGE'];
  readonly auditEntityType = signal('');
  readonly auditAction = signal('');
  readonly auditEmail = signal('');

  loadAudit(page = 0): void {
    this.system.loadAuditLog(page, { entityType: this.auditEntityType(), action: this.auditAction(), userEmail: this.auditEmail() });
  }

  readonly isSuperAdmin = computed(() => this.auth.hasAnyRole(['ROLE_SUPER_ADMIN']));
  readonly isAdmin = computed(() => this.auth.hasAnyRole(['ROLE_ADMIN', 'ROLE_SUPER_ADMIN']));

  readonly orderStatuses = [
    'CREATED', 'PENDING_PAYMENT', 'MANUAL_REVIEW', 'FRAUD_REVIEW', 'ON_HOLD', 'PAID', 'VALIDATED', 'PICKING', 'PACKED',
    'PARTIALLY_SHIPPED', 'SHIPPED', 'DELIVERED', 'PARTIALLY_REFUNDED', 'CLOSED', 'RETURN_REQUESTED', 'RETURNED',
    'EXCHANGE_PENDING', 'EXCHANGED', 'CANCELLED', 'REFUNDED'
  ] as const;

  readonly slaEditingId = signal('');
  readonly slaName = signal('');
  readonly slaOrderStatus = signal<SlaConfigRequest["orderStatus"]>('VALIDATED');
  readonly slaThreshold = signal<number | null>(null);
  readonly slaEscalation = signal<number | null>(null);
  readonly slaPriority = signal<NonNullable<SlaConfigRequest["priority"]>>('MEDIUM');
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
      this.loadAudit(this.system.auditPage());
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
    const threshold = Number(this.slaThreshold());
    const escalation = this.slaEscalation();
    if (!Number.isInteger(threshold) || threshold <= 0 || (escalation != null && (!Number.isInteger(Number(escalation)) || Number(escalation) < threshold))) {
      this.toast.warning(tr("Seuils invalides"), tr("Le seuil doit être un entier positif et l’escalade doit être supérieure ou égale au seuil."));
      return;
    }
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
        this.toast.success(editingId ? tr("Configuration SLA mise à jour.") : tr("Configuration SLA créée."));
        this.resetSlaForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteSlaConfig(config: SlaConfigDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer cette configuration SLA ?")))) return;
    this.system.deleteSlaConfig(config.id).subscribe({
      next: () => {
        if (this.slaEditingId() === config.id) this.resetSlaForm();
        this.toast.success(tr("Configuration SLA supprimée."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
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
        this.toast.success(tr("Manquement résolu."));
      },
      error: (error: unknown) => this.toast.error(tr("Résolution impossible"), apiErrorMessage(error))
    });
  }

  formatMb(bytes: number): string {
    return `${numberFr(Math.round(((bytes ?? 0) / 1048576) * 10) / 10)} ${tr("Mo")}`;
  }

  evictCache(name: string): void {
    this.system.evictCache(name).subscribe({
      next: () => this.toast.success(`${tr("Cache «")} ${name} ${tr("» vidé.")}`),
      error: (error: unknown) => this.toast.error(tr("Vidage impossible"), apiErrorMessage(error))
    });
  }

  async evictAllCaches(): Promise<void> {
    if (!this.isSuperAdmin()) return;
    if (!(await this.confirmDialog.confirm(tr("Vider tous les caches ? Les performances seront dégradées temporairement.")))) return;
    this.system.evictAllCaches().subscribe({
      next: () => this.toast.success(tr("Tous les caches ont été vidés.")),
      error: (error: unknown) => this.toast.error(tr("Vidage impossible"), apiErrorMessage(error))
    });
  }
}

import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinanceService, ReportFormat, ReportType } from '../../../core/services/admin-finance.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { downloadBlob, formatDate, moneyMinor, numberFr } from '../../../core/utils/format';
import { AdminInvoiceDto, PaymentDisputeDto, ReportScheduleConfigDto } from '../../../api/models';

@Component({
  selector: "app-b2b-finance",
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Paiements, litiges &amp; rapports' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Suivez les encaissements, les litiges et les indicateurs de la période.' | translate }}</p>
      </div>

      <div class="card flex flex-wrap items-end gap-3 p-4">
        <label class="block">
          <span class="label">{{ 'Du' | translate }}</span>
          <input class="input input-sm mt-1" type="date" [ngModel]="periodStart()" (ngModelChange)="periodStart.set($event)" name="periodStart" />
        </label>
        <label class="block">
          <span class="label">{{ 'Au' | translate }}</span>
          <input class="input input-sm mt-1" type="date" [ngModel]="periodEnd()" (ngModelChange)="periodEnd.set($event)" name="periodEnd" />
        </label>
        <button class="btn-secondary btn-sm" type="button" [disabled]="finance.loading()" (click)="load()">{{ finance.loading() ? t('Chargement…') : t('Charger') }}</button>
        <div class="ml-auto flex flex-wrap items-end gap-2">
          <select class="input input-sm w-auto" name="reportType" [ngModel]="reportType()" (ngModelChange)="reportType.set($event)">
            <option value="dashboard">{{ 'Tableau de bord' | translate }}</option>
            <option value="products">{{ 'Produits' | translate }}</option>
            <option value="promotions">{{ 'Promotions' | translate }}</option>
            <option value="abandoned_carts">{{ 'Paniers abandonnés' | translate }}</option>
          </select>
          <select class="input input-sm w-auto" name="reportFormat" [ngModel]="reportFormat()" (ngModelChange)="reportFormat.set($event)">
            <option value="csv">CSV</option>
            <option value="xlsx">XLSX</option>
          </select>
          <button class="btn-primary btn-sm" type="button" (click)="exportReport()">{{ 'Télécharger' | translate }}</button>
        </div>
      </div>

      @if (finance.dashboard(); as dashboard) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div class="card p-3"><p class="label">{{ 'Commandes' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.totalOrders }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Clients' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.totalCustomers }} <span class="text-xs font-normal text-ink-500">(+{{ dashboard.newCustomers }})</span></p></div>
          <div class="card p-3"><p class="label">{{ 'Produits vendus' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.totalProductsSold }}</p></div>
          <div class="card p-3"><p class="label">{{ 'Paniers abandonnés' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.abandonedCarts }} <span class="text-xs font-normal text-ink-500">{{ numberFr(dashboard.abandonmentRate) }} %</span></p></div>
          <div class="card p-3"><p class="label">{{ 'Paniers récupérés' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.recoveredCarts }} <span class="text-xs font-normal text-ink-500">{{ numberFr(dashboard.recoveryRate) }} %</span></p></div>
          <div class="card p-3"><p class="label">{{ 'Promotions utilisées' | translate }}</p><p class="mt-1 font-display text-xl font-black text-ink-900">{{ dashboard.totalPromotionsUsed }}</p></div>
        </div>
        @if (dashboard.byCurrency?.length) {
          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Chiffre d’affaires par devise' | translate }}</p></div>
            <div class="divide-y divide-ink-100">
              @for (row of dashboard.byCurrency ?? []; track row.currency) {
                <div class="grid grid-cols-2 gap-2 px-4 py-2 text-xs sm:grid-cols-5">
                  <span class="font-semibold text-ink-900">{{ row.currency }}</span>
                  <span>CA {{ moneyMinor(row.revenueMinor, row.currency) }}</span>
                  <span>{{ 'Net' | translate }} {{ moneyMinor(row.netRevenueMinor, row.currency) }}</span>
                  <span>{{ 'Marge' | translate }} {{ numberFr(row.grossMarginPercent ?? 0) }} %</span>
                  <span>{{ row.orderCount }} {{ 'commandes' | translate }}</span>
                </div>
              }
            </div>
          </div>
        }
      }

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Revenus' | translate }}</p></div>
          @if (finance.revenue(); as revenue) {
            <div class="divide-y divide-ink-100">
              @for (row of revenue.byCurrency; track row.currency) {
                <div class="grid grid-cols-2 gap-2 px-4 py-2 text-xs sm:grid-cols-4">
                  <span class="font-semibold text-ink-900">{{ row.currency }}</span>
                  <span>{{ 'Brut' | translate }} {{ moneyMinor(row.totalRevenueMinor, row.currency) }}</span>
                  <span>{{ 'Remboursé' | translate }} {{ moneyMinor(row.totalRefundedMinor, row.currency) }}</span>
                  <span>{{ 'Net' | translate }} {{ moneyMinor(row.netRevenueMinor, row.currency) }}</span>
                  <span>{{ 'Panier moyen' | translate }} {{ moneyMinor(row.avgOrderValueMinor, row.currency) }}</span>
                  <span>{{ 'TVA' | translate }} {{ moneyMinor(row.totalTaxMinor, row.currency) }}</span>
                  <span>{{ 'Port' | translate }} {{ moneyMinor(row.totalShippingMinor, row.currency) }}</span>
                  <span>{{ 'Marge' | translate }} {{ numberFr(row.grossMarginPercent) }} %</span>
                </div>
              } @empty { <p class="p-4 text-xs text-ink-500">{{ 'Aucun revenu sur la période.' | translate }}</p> }
            </div>
          } @else { <p class="p-4 text-xs text-ink-500">{{ 'Chargement des revenus…' | translate }}</p> }
        </div>

        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Règlements &amp; payouts' | translate }}</p></div>
          @if (finance.settlements(); as settlements) {
            <div class="space-y-2 p-4 text-xs text-ink-600">
              <p>{{ settlements.paidOrders }} {{ 'commandes payées ·' | translate }} {{ settlements.refundedOrders }} {{ 'remboursées ·' | translate }} {{ settlements.disputedOrders }} {{ 'en litige ·' | translate }} {{ settlements.invoiceCount }} {{ 'factures' | translate }}</p>
              @for (row of settlements.byCurrency ?? []; track row.currency) {
                <p>{{ row.currency }} {{ ': net' | translate }} {{ moneyMinor(row.netSettlementMinor, row.currency) }} {{ '(payé' | translate }} {{ moneyMinor(row.totalPaidMinor, row.currency) }} / {{ 'Remboursé' | translate }} {{ moneyMinor(row.totalRefundedMinor, row.currency) }} / {{ 'Litige' | translate }} {{ moneyMinor(row.totalDisputedMinor, row.currency) }})</p>
              }
            </div>
          }
          @if (finance.payouts(); as payouts) {
            <div class="space-y-1 border-t border-ink-100 p-4 text-xs text-ink-600">
              <p>{{ payouts.paymentCount }} {{ 'paiements ·' | translate }} {{ payouts.disputeCount }} {{ 'litiges' | translate }}</p>
              @for (row of payouts.byProvider ?? []; track $index) {
                <p>{{ row.provider || '—' }} ({{ row.currency || '—' }}) : {{ row.count }} {{ 'paiements · capturé' | translate }} {{ moneyMinor(row.capturedMinor, row.currency) }}</p>
              }
            </div>
          }
        </div>

        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Meilleures ventes' | translate }}</p></div>
          @if (finance.productReport(); as report) {
            <div class="divide-y divide-ink-100">
              @for (row of report.topSellers; track $index) {
                <div class="flex items-center justify-between gap-2 px-4 py-2 text-xs">
                  <span class="min-w-0 truncate text-ink-800">{{ row.productName || row.sku || row.productId }} <span class="text-ink-500">×{{ row.quantitySold }}</span></span>
                  <span class="shrink-0 tabular-nums text-ink-700">{{ moneyMinor(row.revenueMinor, row.currency) }}</span>
                </div>
              } @empty { <p class="p-4 text-xs text-ink-500">{{ 'Aucune vente sur la période.' | translate }}</p> }
            </div>
          }
        </div>

        <div class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-2"><p class="section-title text-sm">{{ 'Paniers abandonnés' | translate }}</p></div>
          @if (finance.abandonedCarts(); as report) {
            <div class="space-y-1 p-4 text-xs text-ink-600">
              <p>{{ report.abandonedCarts }} {{ 'abandonnés /' | translate }} {{ report.totalCartsCreated }} {{ 'créés ·' | translate }} {{ numberFr(report.abandonmentRate) }} %</p>
              <p>{{ report.recoveredCarts }} {{ 'récupérés ·' | translate }} {{ numberFr(report.recoveryRate) }} %</p>
              @for (row of report.estimatedRecoveredRevenueByCurrency ?? []; track row.currency) {
                <p>{{ row.currency }} {{ ': CA estimé' | translate }} {{ moneyMinor(row.revenueMinor, row.currency) }} {{ '· remboursé' | translate }} {{ moneyMinor(row.refundedMinor, row.currency) }}</p>
              }
            </div>
          }
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">{{ 'Factures' | translate }}</p>
          <div class="flex flex-wrap gap-1.5">
            <input class="input input-sm w-48" name="invoiceQuery" [placeholder]="t('N° de facture, commande ou société')" [ngModel]="invoiceQuery()" (ngModelChange)="invoiceQuery.set($event)" (keydown.enter)="loadInvoices()" />
            <select class="input input-sm w-auto" name="invoiceStatus" [attr.aria-label]="t('Statut')" [ngModel]="invoiceStatus()" (ngModelChange)="invoiceStatus.set($event); loadInvoices()">
              <option value="">{{ 'Toutes' | translate }}</option>
              <option value="AWAITING_PAYMENT">{{ 'En attente de paiement' | translate }}</option>
              <option value="OVERDUE">{{ 'En retard' | translate }}</option>
              <option value="SETTLED">{{ 'Réglées' | translate }}</option>
            </select>
            <button class="btn-secondary btn-xs" type="button" (click)="loadInvoices()">{{ 'Filtrer' | translate }}</button>
          </div>
        </div>
        @if (finance.invoicesError()) { <p class="px-4 py-3 text-xs text-red-600" role="alert">{{ finance.invoicesError() }}</p> }
        <div class="divide-y divide-ink-100">
          @for (invoice of finance.invoices(); track invoice.id) {
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-xs">
              <span class="w-32 shrink-0 font-semibold text-ink-900">{{ invoice.invoiceNumber || '—' }}</span>
              <span class="min-w-0 flex-1 truncate text-ink-700">{{ invoice.buyerCompanyName || invoice.customerEmail || '—' }} <span class="font-mono text-[10px] text-ink-400">{{ invoice.orderNumber }}</span></span>
              <span class="text-[10px] text-ink-500">{{ formatDate(invoice.issuedAt) }} → {{ formatDate(invoice.dueDate) }}</span>
              <span class="w-24 shrink-0 text-right tabular-nums text-ink-900">{{ moneyMinor(invoice.totalMinor, invoice.currency) }}</span>
              <span class="rounded-full px-2 py-0.5 text-[10px] font-bold" [class]="invoice.overdue ? 'bg-red-100 text-red-700' : invoice.awaitingPayment ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'">{{ invoice.overdue ? t('En retard') : invoice.awaitingPayment ? t('En attente de paiement') : t('Réglée') }}</span>
              @if (invoice.awaitingPayment) {
                <button class="btn-outline btn-xs" type="button" [disabled]="finance.saving()" (click)="markPaid(invoice)">{{ 'Marquer payé' | translate }}</button>
              }
            </div>
          } @empty { <p class="p-4 text-xs text-ink-500">{{ (finance.invoicesLoading() ? 'Chargement…' : 'Aucune facture.') | translate }}</p> }
        </div>
        <div class="flex items-center justify-between border-t border-ink-100 px-4 py-2">
          <p class="text-[10px] text-ink-500">{{ 'Page' | translate }} {{ finance.invoicePage() + 1 }} / {{ finance.invoiceTotalPages() }} · {{ finance.invoiceTotalElements() }} {{ 'factures' | translate }}</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="finance.invoicePage() === 0" (click)="loadInvoices(finance.invoicePage() - 1)">{{ 'Précédent' | translate }}</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="finance.invoicePage() + 1 >= finance.invoiceTotalPages()" (click)="loadInvoices(finance.invoicePage() + 1)">{{ 'Suivant' | translate }}</button>
          </span>
        </div>
      </div>

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Paiements' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="finance.paymentPage() === 0" (click)="finance.loadPayments(finance.paymentPage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="finance.paymentPage() + 1 >= finance.paymentTotalPages()" (click)="finance.loadPayments(finance.paymentPage() + 1)">{{ 'Suivant' | translate }}</button>
            </span>
          </div>
          <div class="divide-y divide-ink-100">
            @for (payment of finance.payments(); track payment.id) {
              <div class="px-4 py-2 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate font-semibold text-ink-900">{{ payment.orderId || payment.id }}</span>
                  <span class="shrink-0 tabular-nums text-ink-700">{{ moneyMinor(payment.amountMinor, payment.currency) }}</span>
                </div>
                <p class="mt-0.5 text-[10px] text-ink-500">{{ payment.paymentMethodType || payment.manualPaymentMethod || '—' }} · {{ payment.provider || '—' }} · {{ payment.status }} · {{ formatDate(payment.createdAt) }}</p>
                @if (payment.failureMessage) { <p class="text-[10px] text-red-600">{{ payment.failureMessage }}</p> }
              </div>
            } @empty { <p class="p-4 text-xs text-ink-500">{{ 'Aucun paiement.' | translate }}</p> }
          </div>
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ finance.paymentPage() + 1 }} / {{ finance.paymentTotalPages() }} · {{ finance.paymentTotalElements() }} {{ 'paiements' | translate }}</p>
        </div>

        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
            <p class="section-title text-sm">{{ 'Litiges' | translate }}</p>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="finance.disputePage() === 0" (click)="finance.loadDisputes(finance.disputePage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="finance.disputePage() + 1 >= finance.disputeTotalPages()" (click)="finance.loadDisputes(finance.disputePage() + 1)">{{ 'Suivant' | translate }}</button>
            </span>
          </div>
          <div class="divide-y divide-ink-100">
            @for (dispute of finance.disputes(); track dispute.id) {
              <button class="block w-full px-4 py-2 text-left text-xs hover:bg-ink-50" type="button" [class.bg-primary-50]="selectedDispute()?.id === dispute.id" (click)="selectDispute(dispute)">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate font-semibold text-ink-900">{{ dispute.orderId || dispute.id }}</span>
                  <span class="shrink-0 tabular-nums text-ink-700">{{ moneyMinor(dispute.amountMinor, dispute.currency) }}</span>
                </div>
                <p class="mt-0.5 text-[10px] text-ink-500">{{ dispute.status }} · {{ dispute.reason || t('Sans motif') }} {{ '· échéance' | translate }} {{ formatDate(dispute.dueBy) }}</p>
              </button>
            } @empty { <p class="p-4 text-xs text-ink-500">{{ 'Aucun litige.' | translate }}</p> }
          </div>
          @if (selectedDispute(); as dispute) {
            <div class="space-y-2 border-t border-ink-200 p-4">
              <p class="label">{{ 'Preuves —' | translate }} {{ dispute.id }}</p>
              @for (entry of evidenceEntries(); track entry.key) {
                <p class="rounded bg-ink-50 p-1.5 text-[10px] text-ink-600"><span class="font-semibold">{{ entry.key }} :</span> {{ entry.value }}</p>
              } @empty { <p class="text-[10px] text-ink-500">{{ 'Aucune preuve ajoutée.' | translate }}</p> }
              <div class="flex gap-1.5">
                <input class="input input-sm flex-1" [placeholder]="t('Clé (ex: tracking_number)')" [ngModel]="evidenceKey()" (ngModelChange)="evidenceKey.set($event)" name="evidenceKey" />
                <input class="input input-sm flex-1" [placeholder]="t('Valeur')" [ngModel]="evidenceValue()" (ngModelChange)="evidenceValue.set($event)" name="evidenceValue" />
                <button class="btn-ghost btn-xs" type="button" (click)="addEvidence()">{{ 'Ajouter' | translate }}</button>
              </div>
              <div class="flex items-center gap-2">
                <label class="flex items-center gap-1.5 text-[10px] text-ink-600"><input type="checkbox" [checked]="submitEvidence()" (change)="submitEvidence.set($any($event.target).checked)" />{{ 'Soumettre au prestataire' | translate }}</label>
                <button class="btn-secondary btn-xs" type="button" [disabled]="finance.saving() || evidenceEntries().length === 0" (click)="saveEvidence(dispute)">{{ 'Enregistrer' | translate }}</button>
              </div>
            </div>
          }
          <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ finance.disputePage() + 1 }} / {{ finance.disputeTotalPages() }} · {{ finance.disputeTotalElements() }} {{ 'litiges' | translate }}</p>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">{{ 'Rapports programmés' | translate }}</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="finance.schedulePage() === 0" (click)="finance.loadSchedules(finance.schedulePage() - 1)">{{ 'Précédent' | translate }}</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="finance.schedulePage() + 1 >= finance.scheduleTotalPages()" (click)="finance.loadSchedules(finance.schedulePage() + 1)">{{ 'Suivant' | translate }}</button>
          </span>
        </div>
        <div class="flex flex-wrap items-end gap-2 border-b border-ink-100 px-4 py-3">
          <label class="block">
            <span class="label">{{ 'Rapport' | translate }}</span>
            <select class="input input-sm mt-1 w-auto" name="scheduleReportType" [ngModel]="scheduleReportType()" (ngModelChange)="scheduleReportType.set($event)">
              <option value="dashboard">{{ 'Tableau de bord' | translate }}</option>
              <option value="products">{{ 'Produits' | translate }}</option>
              <option value="promotions">{{ 'Promotions' | translate }}</option>
            </select>
          </label>
          <label class="block">
            <span class="label">{{ 'Fréquence' | translate }}</span>
            <select class="input input-sm mt-1 w-auto" name="scheduleFrequency" [ngModel]="scheduleFrequency()" (ngModelChange)="scheduleFrequency.set($event)">
              <option value="daily">{{ 'Quotidien' | translate }}</option>
              <option value="weekly">{{ 'Hebdomadaire' | translate }}</option>
              <option value="monthly">{{ 'Mensuel' | translate }}</option>
            </select>
          </label>
          <label class="block">
            <span class="label">{{ 'Format' | translate }}</span>
            <select class="input input-sm mt-1 w-auto" name="scheduleFormat" [ngModel]="scheduleFormat()" (ngModelChange)="scheduleFormat.set($event)">
              <option value="csv">CSV</option>
              <option value="xlsx">XLSX</option>
            </select>
          </label>
          <label class="min-w-48 flex-1 block">
            <span class="label">{{ 'E-mail destinataire' | translate }}</span>
            <input class="input input-sm mt-1" type="email" placeholder="admin@exemple.fr" [ngModel]="scheduleRecipient()" (ngModelChange)="scheduleRecipient.set($event)" name="scheduleRecipient" />
          </label>
          <button class="btn-secondary btn-sm" type="button" [disabled]="finance.saving() || !scheduleRecipient().trim()" (click)="createSchedule()">{{ 'Programmer' | translate }}</button>
        </div>
        <div class="divide-y divide-ink-100">
          @for (schedule of finance.schedules(); track schedule.id) {
            <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-xs">
              <span class="font-semibold text-ink-900">{{ scheduleLabel(schedule.reportType) }}</span>
              <span class="text-ink-600">{{ frequencyLabel(schedule.frequency) }} · {{ schedule.format || '—' }}</span>
              <span class="min-w-0 truncate text-ink-500">{{ schedule.recipientEmail || '—' }}</span>
              <span class="text-[10px] text-ink-400">Créé le {{ formatDate(schedule.createdAt) }}@if (schedule.lastSentAt) { · dernier envoi {{ formatDate(schedule.lastSentAt) }} }</span>
              <span class="ml-auto flex items-center gap-1.5">
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="schedule.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ schedule.active ? t('Actif') : t('Inactif') }}</span>
                <button class="btn-ghost btn-xs" type="button" [disabled]="finance.saving()" (click)="toggleSchedule(schedule)">{{ schedule.active ? t('Désactiver') : t('Activer') }}</button>
                <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="finance.saving()" (click)="deleteSchedule(schedule)">{{ 'Supprimer' | translate }}</button>
              </span>
            </div>
          } @empty { <p class="p-4 text-xs text-ink-500">{{ 'Aucun rapport programmé.' | translate }}</p> }
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ finance.schedulePage() + 1 }} / {{ finance.scheduleTotalPages() }} · {{ finance.scheduleTotalElements() }} {{ 'programmations · envoi selon la configuration du serveur' | translate }}</p>
      </div>
    </div>
  `
})
export class B2bFinanceComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly finance = inject(AdminFinanceService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly moneyMinor = moneyMinor;
  readonly numberFr = numberFr;

  readonly invoiceQuery = signal('');
  readonly invoiceStatus = signal('');
  readonly periodStart = signal('');
  readonly periodEnd = signal('');
  readonly reportType = signal<ReportType>("dashboard");
  readonly reportFormat = signal<ReportFormat>("csv");
  readonly selectedDispute = signal<PaymentDisputeDto | null>(null);
  readonly evidenceEntries = signal<Array<{ key: string; value: string }>>([]);
  readonly evidenceKey = signal('');
  readonly evidenceValue = signal('');
  readonly submitEvidence = signal(false);
  readonly scheduleReportType = signal<"dashboard" | "products" | "promotions">("dashboard");
  readonly scheduleFrequency = signal<"daily" | "weekly" | "monthly">("weekly");
  readonly scheduleFormat = signal<ReportFormat>("csv");
  readonly scheduleRecipient = signal('');

  loadInvoices(page = 0): void {
    this.finance.loadInvoices(page, { query: this.invoiceQuery(), status: this.invoiceStatus() });
  }

  async markPaid(invoice: AdminInvoiceDto): Promise<void> {
    if (!invoice.orderId) return;
    if (!(await this.confirmDialog.confirm(`${tr("Marquer comme payée (virement) la commande")} ${invoice.orderNumber ?? ''} ?`))) return;
    this.finance.markOrderPaid(invoice.orderId).subscribe({
      next: () => {
        this.toast.success(tr("Commande marquée comme payée."));
        this.loadInvoices(this.finance.invoicePage());
      },
      error: (error: unknown) => this.toast.error(tr("Paiement non enregistré"), apiErrorMessage(error))
    });
  }

  constructor() {
    this.load();
    this.loadInvoices();
    this.finance.loadPayments();
    this.finance.loadDisputes();
    this.finance.loadSchedules();
  }

  load(): void {
    if (this.periodStart() && this.periodEnd() && this.periodStart() > this.periodEnd()) {
      this.toast.warning(tr("Période invalide"), tr("La date de début doit précéder la date de fin."));
      return;
    }
    this.finance.loadReports(this.periodStart() || undefined, this.periodEnd() || undefined);
  }

  exportReport(): void {
    this.finance.exportReport(this.reportType(), this.reportFormat(), this.periodStart() || undefined, this.periodEnd() || undefined).subscribe({
      next: (blob) => {
        downloadBlob(blob, `${"holyeye-"}${this.reportType()}.${this.reportFormat()}`);
        this.toast.success(tr("Rapport téléchargé."));
      },
      error: (error: unknown) => this.toast.error(tr("Export impossible"), apiErrorMessage(error))
    });
  }

  selectDispute(dispute: PaymentDisputeDto): void {
    this.selectedDispute.set(dispute);
    this.evidenceEntries.set([]);
    this.evidenceKey.set('');
    this.evidenceValue.set('');
    this.submitEvidence.set(false);
  }

  addEvidence(): void {
    const key = this.evidenceKey().trim();
    const value = this.evidenceValue().trim();
    if (!key || !value) return;
    this.evidenceEntries.update((items) => [...items.filter((item) => item.key !== key), { key, value }]);
    this.evidenceKey.set('');
    this.evidenceValue.set('');
  }

  async saveEvidence(dispute: PaymentDisputeDto): Promise<void> {
    const body: Record<string, string> = {};
    for (const entry of this.evidenceEntries()) body[entry.key] = entry.value;
    if (this.submitEvidence() && !(await this.confirmDialog.confirm(tr("Soumettre les preuves à l’émetteur ? Cette action est définitive.")))) return;
    this.finance.addDisputeEvidence(dispute.id, body, this.submitEvidence()).subscribe({
      next: (updated) => {
        this.finance.disputes.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.selectedDispute.set(updated);
        this.evidenceEntries.set([]);
        this.toast.success(tr("Preuves enregistrées."));
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  scheduleLabel(reportType: string | null | undefined): string {
    const labels: Record<string, string> = { dashboard: tr("Tableau de bord"), products: tr("Produits"), promotions: tr("Promotions"), abandoned_carts: tr("Paniers abandonnés") };
    return reportType ? labels[reportType] ?? reportType : '—';
  }

  frequencyLabel(frequency: string | null | undefined): string {
    const labels: Record<string, string> = { daily: tr("Quotidien"), weekly: tr("Hebdomadaire"), monthly: tr("Mensuel") };
    return frequency ? labels[frequency] ?? frequency : '—';
  }

  createSchedule(): void {
    const recipientEmail = this.scheduleRecipient().trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      this.toast.warning(tr("E-mail invalide"), tr("Indiquez une adresse e-mail valide."));
      return;
    }
    this.finance.createSchedule({
      reportType: this.scheduleReportType(),
      frequency: this.scheduleFrequency(),
      format: this.scheduleFormat(),
      recipientEmail
    }).subscribe({
      next: () => {
        this.scheduleRecipient.set('');
        this.toast.success(tr("Rapport programmé."));
      },
      error: (error: unknown) => this.toast.error(tr("Programmation impossible"), apiErrorMessage(error))
    });
  }

  toggleSchedule(schedule: ReportScheduleConfigDto): void {
    this.finance.toggleSchedule(schedule.id, !schedule.active).subscribe({
      next: () => this.toast.success(schedule.active ? tr("Rapport désactivé.") : tr("Rapport activé.")),
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  async deleteSchedule(schedule: ReportScheduleConfigDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce rapport programmé ?")))) return;
    this.finance.deleteSchedule(schedule.id).subscribe({
      next: () => this.toast.success(tr("Rapport programmé supprimé.")),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }
}

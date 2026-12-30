import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, forkJoin, finalize, map, tap } from "rxjs";
import { apiErrorMessage } from '../utils/api-error';
import { Api } from '../../api/api';
import {
  AbandonedCartReportDto,
  AdminInvoiceDto,
  CreateReportScheduleRequest,
  DashboardReportDto,
  PaymentDisputeDto,
  PaymentDto,
  PayoutSummaryDto,
  ProductPerformanceReportDto,
  ReportScheduleConfigDto,
  RevenueReportDto,
  SettlementReportDto
} from '../../api/models';
import { adminInvoiceControllerList as listInvoices } from '../../api/fn/admin-finance/admin-invoice-controller-list';
import { orderPaymentControllerPay as payOrderRequest } from '../../api/fn/orders/order-payment-controller-pay';
import { randomUuid } from '../utils/uuid';
import { paymentAdminControllerGetPayments as listPayments } from '../../api/fn/admin-payments/payment-admin-controller-get-payments';
import { adminDisputeControllerListPage as listDisputes } from '../../api/fn/admin-disputes/admin-dispute-controller-list-page';
import { adminDisputeControllerSubmitEvidence as submitEvidence } from '../../api/fn/admin-disputes/admin-dispute-controller-submit-evidence';
import { adminFinanceControllerRevenueReport as getRevenue } from '../../api/fn/admin-finance/admin-finance-controller-revenue-report';
import { adminFinanceControllerSettlementReport as getSettlements } from '../../api/fn/admin-finance/admin-finance-controller-settlement-report';
import { adminFinanceControllerPayoutSummary as getPayouts } from '../../api/fn/admin-finance/admin-finance-controller-payout-summary';
import { reportControllerDashboard as getDashboard } from '../../api/fn/admin-reports/report-controller-dashboard';
import { reportControllerProductPerformance as getProductReport } from '../../api/fn/admin-reports/report-controller-product-performance';
import { reportControllerAbandonedCarts as getAbandonedCarts } from '../../api/fn/admin-reports/report-controller-abandoned-carts';
import { reportControllerListSchedulesPage as listSchedules } from '../../api/fn/admin-reports/report-controller-list-schedules-page';
import { reportControllerCreateSchedule as createScheduleRequest } from '../../api/fn/admin-reports/report-controller-create-schedule';
import { reportControllerToggleSchedule as toggleScheduleRequest } from '../../api/fn/admin-reports/report-controller-toggle-schedule';
import { reportControllerDeleteSchedule as deleteScheduleRequest } from '../../api/fn/admin-reports/report-controller-delete-schedule';
import { reportControllerExport$Csv as exportCsv } from '../../api/fn/admin-reports/report-controller-export-csv';
import { reportControllerExport$VndOpenxmlformatsOfficedocumentSpreadsheetmlSheet as exportXlsx } from '../../api/fn/admin-reports/report-controller-export-vnd-openxmlformats-officedocument-spreadsheetml-sheet';

export type ReportType = "dashboard" | "products" | "promotions" | "abandoned_carts";
export type ReportFormat = "csv" | "xlsx";

@Injectable({ providedIn: "root" })
export class AdminFinanceService {
  private readonly api = inject(Api);

  readonly payments = signal<PaymentDto[]>([]);
  readonly paymentPage = signal(0);
  readonly paymentTotalPages = signal(1);
  readonly paymentTotalElements = signal(0);
  readonly invoices = signal<AdminInvoiceDto[]>([]);
  readonly invoicePage = signal(0);
  readonly invoiceTotalPages = signal(1);
  readonly invoiceTotalElements = signal(0);
  readonly invoicesLoading = signal(false);
  readonly invoicesError = signal<string | null>(null);
  readonly disputes = signal<PaymentDisputeDto[]>([]);
  readonly disputePage = signal(0);
  readonly disputeTotalPages = signal(1);
  readonly disputeTotalElements = signal(0);
  readonly revenue = signal<RevenueReportDto | null>(null);
  readonly settlements = signal<SettlementReportDto | null>(null);
  readonly payouts = signal<PayoutSummaryDto | null>(null);
  readonly dashboard = signal<DashboardReportDto | null>(null);
  readonly productReport = signal<ProductPerformanceReportDto | null>(null);
  readonly abandonedCarts = signal<AbandonedCartReportDto | null>(null);
  readonly schedules = signal<ReportScheduleConfigDto[]>([]);
  readonly schedulePage = signal(0);
  readonly scheduleTotalPages = signal(1);
  readonly scheduleTotalElements = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);

  loadReports(periodStart?: string, periodEnd?: string): void {
    this.loading.set(true);
    const params = { periodStart: periodStart || undefined, periodEnd: periodEnd || undefined };
    forkJoin({
      revenue: this.api.invoke(getRevenue, params),
      settlements: this.api.invoke(getSettlements, params),
      payouts: this.api.invoke(getPayouts, params),
      dashboard: this.api.invoke(getDashboard, params),
      products: this.api.invoke(getProductReport, params),
      carts: this.api.invoke(getAbandonedCarts, params)
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (results) => {
        this.revenue.set(results.revenue);
        this.settlements.set(results.settlements);
        this.payouts.set(results.payouts);
        this.dashboard.set(results.dashboard);
        this.productReport.set(results.products);
        this.abandonedCarts.set(results.carts);
      },
      error: () => {
        this.revenue.set(null);
        this.settlements.set(null);
        this.payouts.set(null);
        this.dashboard.set(null);
        this.productReport.set(null);
        this.abandonedCarts.set(null);
      }
    });
  }

  loadInvoices(page = 0, filters: { query?: string; status?: string } = {}): void {
    this.invoicePage.set(Math.max(0, page));
    this.invoicesLoading.set(true);
    this.invoicesError.set(null);
    this.api.invoke(listInvoices, {
      page: this.invoicePage(),
      size: 20,
      query: filters.query?.trim() || undefined,
      status: filters.status || undefined
    }).pipe(finalize(() => this.invoicesLoading.set(false))).subscribe({
      next: (res) => {
        this.invoices.set(res.content ?? []);
        this.invoiceTotalPages.set(res.page?.totalPages ?? 1);
        this.invoiceTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: (error: unknown) => {
        this.invoices.set([]);
        this.invoicesError.set(apiErrorMessage(error, tr("Liste des factures indisponible.")));
      }
    });
  }

  /** Records a bank-transfer payment for the order of an invoice. The back refuses an order that is not payable (409). */
  markOrderPaid(orderId: string) {
    this.saving.set(true);
    return this.api.invoke(payOrderRequest, { id: orderId, 'Idempotency-Key': randomUuid(), body: { method: 'WIRE_TRANSFER' } })
      .pipe(finalize(() => this.saving.set(false)));
  }

  loadPayments(page = this.paymentPage()): void {
    this.paymentPage.set(Math.max(0, page));
    this.api.invoke(listPayments, { page: this.paymentPage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.payments.set(res.content ?? []);
        this.paymentTotalPages.set(res.page?.totalPages ?? 1);
        this.paymentTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.payments.set([])
    });
  }

  loadDisputes(page = this.disputePage()): void {
    this.disputePage.set(Math.max(0, page));
    this.api.invoke(listDisputes, { page: this.disputePage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.disputes.set(res.content ?? []);
        this.disputeTotalPages.set(res.page?.totalPages ?? 1);
        this.disputeTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.disputes.set([])
    });
  }

  loadSchedules(page = this.schedulePage()): void {
    this.schedulePage.set(Math.max(0, page));
    this.api.invoke(listSchedules, { page: this.schedulePage(), size: 20, sort: ["createdAt,desc"] }).subscribe({
      next: (res) => {
        this.schedules.set(res.content ?? []);
        this.scheduleTotalPages.set(res.page?.totalPages ?? 1);
        this.scheduleTotalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
      },
      error: () => this.schedules.set([])
    });
  }

  createSchedule(body: CreateReportScheduleRequest): Observable<ReportScheduleConfigDto> {
    this.saving.set(true);
    return this.api.invoke(createScheduleRequest, { body }).pipe(
      tap((schedule) => {
        if (this.schedulePage() === 0) this.schedules.update((items) => [schedule, ...items]);
        this.scheduleTotalElements.update((total) => total + 1);
      }),
      finalize(() => this.saving.set(false))
    );
  }

  toggleSchedule(id: string, active: boolean): Observable<ReportScheduleConfigDto> {
    this.saving.set(true);
    return this.api.invoke(toggleScheduleRequest, { id, active }).pipe(
      tap((updated) => this.schedules.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  deleteSchedule(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteScheduleRequest, { id }).pipe(
      tap(() => {
        this.schedules.update((items) => items.filter((item) => item.id !== id));
        this.scheduleTotalElements.update((total) => Math.max(0, total - 1));
      }),
      finalize(() => this.saving.set(false))
    );
  }

  addDisputeEvidence(disputeId: string, evidence: Record<string, string>, submit = false): Observable<PaymentDisputeDto> {
    this.saving.set(true);
    return this.api.invoke(submitEvidence, { id: disputeId, submit, body: evidence }).pipe(
      finalize(() => this.saving.set(false))
    );
  }

  exportReport(type: ReportType, format: ReportFormat, periodStart?: string, periodEnd?: string): Observable<Blob> {
    const params = { type, format, periodStart: periodStart || undefined, periodEnd: periodEnd || undefined };
    const response$ = format === "xlsx"
      ? this.api.invoke(exportXlsx, params)
      : this.api.invoke(exportCsv, params);
    return response$.pipe(map((blob) => blob as unknown as Blob));
  }
}

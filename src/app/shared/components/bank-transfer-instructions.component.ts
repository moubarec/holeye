import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { tr } from '../../core/i18n/translation.service';
import { ToastService } from '../../core/services/toast.service';
import { moneyMinor } from '../../core/utils/format';
import { BankTransferInstructionsDto } from '../../api/models';
import { IconComponent } from './icon.component';

/**
 * Bank transfer payment instructions for a deferred WIRE_TRANSFER order waiting for payment.
 * Shown on checkout confirmation and in the order detail page, mirroring the payment email.
 */
@Component({
  selector: 'app-bank-transfer-instructions',
  standalone: true,
  imports: [TranslatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (instructions(); as bank) {
      <section class="rounded-2xl border border-brass-200 bg-brass-50/60 p-4 text-xs">
        <div class="flex items-start gap-2.5">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brass-100 text-brass-800">
            <app-icon name="file" [size]="15" />
          </span>
          <div class="min-w-0">
            <p class="font-bold text-ink-900">{{ 'checkout.bank_transfer.title' | translate }}</p>
            <p class="mt-0.5 text-[10px] text-ink-500">{{ 'checkout.bank_transfer.invoice_note' | translate }}</p>
          </div>
        </div>
        <p class="mt-3 leading-relaxed text-ink-700">{{ 'checkout.bank_transfer.intro' | translate }}</p>
        <dl class="mt-3 divide-y divide-brass-200/70 rounded-xl border border-brass-200 bg-white px-3">
          @if (bank.beneficiary) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.beneficiary' | translate }}</dt>
              <dd class="font-semibold text-ink-900">{{ bank.beneficiary }}</dd>
            </div>
          }
          @if (bank.bankName) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.bank' | translate }}</dt>
              <dd class="font-semibold text-ink-900">{{ bank.bankName }}</dd>
            </div>
          }
          @if (bank.iban) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.iban' | translate }}</dt>
              <dd class="flex min-w-0 flex-wrap items-center gap-2">
                <span class="break-all font-mono text-[13px] font-bold text-ink-900">{{ bank.iban }}</span>
                <button type="button" class="btn-outline btn-xs" (click)="copyIban(bank.iban)">
                  <app-icon name="clipboard" [size]="12" />{{ 'checkout.bank_transfer.copy_iban' | translate }}
                </button>
              </dd>
            </div>
          }
          @if (bank.bic) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.bic' | translate }}</dt>
              <dd class="font-mono font-semibold text-ink-900">{{ bank.bic }}</dd>
            </div>
          }
          @if (bank.reference) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.reference' | translate }}</dt>
              <dd class="font-mono font-bold text-ink-900">{{ bank.reference }}</dd>
            </div>
          }
          @if (amountText()) {
            <div class="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt class="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{{ 'checkout.bank_transfer.amount' | translate }}</dt>
              <dd class="font-display text-sm font-black tabular-nums text-ink-900">{{ amountText() }}</dd>
            </div>
          }
        </dl>
        <p class="mt-2 text-[10px] text-ink-500">{{ 'checkout.bank_transfer.email_sent' | translate }}</p>
      </section>
    }
  `
})
export class BankTransferInstructionsComponent {
  readonly instructions = input<BankTransferInstructionsDto | null | undefined>(undefined);
  private readonly toast = inject(ToastService);

  readonly amountText = computed(() => {
    const bank = this.instructions();
    if (!bank?.iban) return '';
    return moneyMinor(bank.amountMinor, bank.currency ?? 'EUR');
  });

  copyIban(iban: string | null | undefined): void {
    if (!iban) return;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) return;
    clipboard.writeText(iban)
      .then(() => this.toast.success(tr('checkout.bank_transfer.copied')))
      .catch(() => undefined);
  }
}

import { ConfirmService } from '../../core/services/confirm.service';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { tr } from '../../core/i18n/translation.service';
import { AdminB2bService } from '../../core/services/admin-b2b.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { UserDto } from '../../api/models';

/**
 * GDPR erasure of a customer account, done by a super administrator on the customer's request.
 * Shown only to super admins and only for customer accounts (the backend refuses staff accounts).
 */
@Component({
  selector: 'app-admin-erase-customer',
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="rounded-xl border border-red-200 p-3 text-[11px] leading-relaxed">
        <p class="font-bold text-red-700">{{ 'Suppression RGPD' | translate }}</p>
        <p class="mt-1 text-ink-600">{{ 'Anonymise le compte à la demande du client. Les commandes et factures sont conservées sans lien avec son identité. Impossible tant qu’une commande est en cours ou si le compte est sous gel légal.' | translate }}</p>
        <label class="label mt-2" for="erase-email">{{ 'Retapez l’e-mail du client' | translate }}</label>
        <input id="erase-email" class="input input-sm" type="email" autocomplete="off" [ngModel]="email()" (ngModelChange)="email.set($event)" name="erase-email" />
        <label class="label mt-2" for="erase-reason">{{ 'Motif (référence de la demande)' | translate }}</label>
        <input id="erase-reason" class="input input-sm" maxlength="500" [ngModel]="reason()" (ngModelChange)="reason.set($event)" name="erase-reason" />
        <button type="button" class="mt-2 w-full rounded-lg border border-red-300 bg-red-50 px-2 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
          [disabled]="admin.saving() || !email().trim() || !reason().trim()" (click)="erase()">{{ 'Supprimer définitivement ce compte' | translate }}</button>
      </div>
    }
  `
})
export class AdminEraseCustomerComponent {
  readonly user = input.required<UserDto>();
  readonly erased = output<void>();

  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly email = signal('');
  readonly reason = signal('');

  /** The backend allows this for SUPER_ADMIN only, and only on customer accounts. */
  readonly visible = computed(
    () => (this.auth?.hasAnyRole(['ROLE_SUPER_ADMIN']) ?? false) && this.user().role === 'ROLE_BUSINESS'
  );

  constructor() {
    // A new customer selected in the same panel must never inherit what was typed for the previous one.
    effect(() => {
      this.user().id;
      untracked(() => {
        this.email.set('');
        this.reason.set('');
      });
    });
  }

  async erase(): Promise<void> {
    const id = this.user().id;
    if (!id) return;
    if (!(await this.confirmDialog.confirm(tr("Supprimer définitivement ce compte client ? Cette action est irréversible.")))) return;
    this.admin.eraseCustomer(id, { confirmEmail: this.email().trim(), reason: this.reason().trim() }).subscribe({
      next: () => {
        this.toast.success(tr("Compte supprimé"), tr("Le compte a été anonymisé."));
        this.erased.emit();
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmService } from '../../core/services/confirm.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { tr } from '../../core/i18n/translation.service';
import { AdminB2bService } from '../../core/services/admin-b2b.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { UserDto } from '../../api/models';

/**
 * Disables the two-factor authentication of a user who lost the device and asked for help.
 * Shown only to super admins, only when the user has MFA, and never for the admin's own account.
 */
@Component({
  selector: 'app-admin-disable-mfa',
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="rounded-xl border border-amber-200 p-3 text-[11px] leading-relaxed">
        <p class="font-bold text-amber-800">{{ 'Authentification à deux facteurs' | translate }}</p>
        <p class="mt-1 text-ink-600">{{ 'À utiliser quand l’utilisateur a perdu son appareil. Vérifiez son identité avant. Toutes ses sessions sont fermées et il reçoit un e-mail d’information.' | translate }}</p>
        <label class="label mt-2" for="mfa-email">{{ 'Retapez l’e-mail de l’utilisateur' | translate }}</label>
        <input id="mfa-email" class="input input-sm" type="email" autocomplete="off" [ngModel]="email()" (ngModelChange)="email.set($event)" name="mfa-email" />
        <label class="label mt-2" for="mfa-reason">{{ 'Comment l’identité a été vérifiée' | translate }}</label>
        <input id="mfa-reason" class="input input-sm" maxlength="500" [ngModel]="reason()" (ngModelChange)="reason.set($event)" name="mfa-reason" />
        <button type="button" class="mt-2 w-full rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
          [disabled]="admin.saving() || !email().trim() || reason().trim().length < 5" (click)="disable()">{{ 'Désactiver la MFA de ce compte' | translate }}</button>
      </div>
    }
  `
})
export class AdminDisableMfaComponent {
  readonly user = input.required<UserDto>();
  readonly disabled = output<void>();

  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly email = signal('');
  readonly reason = signal('');

  readonly visible = computed(() => {
    const target = this.user();
    const self = this.auth?.user()?.email;
    return (this.auth?.hasAnyRole(['ROLE_SUPER_ADMIN']) ?? false) && target.isMfaEnabled === true
      && !(self && target.email?.toLowerCase() === self.toLowerCase());
  });

  constructor() {
    // A new user selected in the same panel must never inherit what was typed for the previous one.
    effect(() => {
      this.user().id;
      untracked(() => {
        this.email.set('');
        this.reason.set('');
      });
    });
  }

  async disable(): Promise<void> {
    const id = this.user().id;
    if (!id) return;
    if (!(await this.confirmDialog.confirm(tr("Désactiver la MFA de ce compte ? L’utilisateur sera déconnecté.")))) return;
    this.admin.disableUserMfa(id, { confirmEmail: this.email().trim(), reason: this.reason().trim() }).subscribe({
      next: () => {
        this.toast.success(tr("MFA désactivée"), tr("L’utilisateur peut se reconnecter sans second facteur."));
        this.disabled.emit();
      },
      error: (error: unknown) => this.toast.error(tr("Désactivation impossible"), apiErrorMessage(error))
    });
  }
}

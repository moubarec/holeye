import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { tr } from '../../core/i18n/translation.service';
import { AdminB2bService } from '../../core/services/admin-b2b.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { UserDto } from '../../api/models';

type StaffRole = 'ROLE_ADMIN' | 'ROLE_MODERATOR' | 'ROLE_SUPPORT';

/**
 * Creation of a staff member by a super administrator. No password is typed here:
 * the new member receives an e-mail with a link (valid 48 hours) to choose one.
 */
@Component({
  selector: 'app-admin-create-staff',
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      @if (!open()) {
        <button type="button" class="btn-primary btn-sm" (click)="open.set(true)">{{ 'Créer un membre du personnel' | translate }}</button>
      } @else {
        <form class="card space-y-3 p-4" (submit)="submit($event)">
          <p class="section-title text-sm">{{ 'Nouveau membre du personnel' | translate }}</p>
          <p class="text-[11px] text-ink-500">{{ 'Le membre reçoit un e-mail avec un lien (valable 48 heures) pour choisir son mot de passe.' | translate }}</p>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block"><span class="label">{{ 'E-mail *' | translate }}</span><input class="input input-sm mt-1" type="email" maxlength="254" autocomplete="off" [ngModel]="email()" (ngModelChange)="email.set($event)" name="staffEmail" required /></label>
            <label class="block"><span class="label">{{ 'Prénom' | translate }}</span><input class="input input-sm mt-1" maxlength="100" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" name="staffFirstName" /></label>
            <label class="block"><span class="label">{{ 'Nom' | translate }}</span><input class="input input-sm mt-1" maxlength="100" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" name="staffLastName" /></label>
            <label class="block">
              <span class="label">{{ 'Rôle *' | translate }}</span>
              <select class="input input-sm mt-1" [ngModel]="role()" (ngModelChange)="role.set($event)" name="staffRole">
                @for (r of roles; track r) { <option [value]="r">{{ r }}</option> }
              </select>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn-primary btn-sm" type="submit" [disabled]="admin.saving() || !canSubmit()">{{ 'Créer et envoyer l’invitation' | translate }}</button>
            <button class="btn-ghost btn-sm" type="button" (click)="cancel()">{{ 'Annuler' | translate }}</button>
          </div>
        </form>
      }
    }
  `
})
export class AdminCreateStaffComponent {
  readonly created = output<UserDto>();

  readonly admin = inject(AdminB2bService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly roles: StaffRole[] = ['ROLE_SUPPORT', 'ROLE_MODERATOR', 'ROLE_ADMIN'];
  readonly open = signal(false);
  readonly email = signal('');
  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly role = signal<StaffRole>('ROLE_SUPPORT');

  /** The backend allows this for SUPER_ADMIN only. */
  readonly visible = computed(() => this.auth?.hasAnyRole(['ROLE_SUPER_ADMIN']) ?? false);
  readonly canSubmit = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));

  submit(event: Event): void {
    event.preventDefault();
    if (!this.canSubmit() || this.admin.saving()) return;
    this.admin
      .createStaff({
        email: this.email().trim(),
        firstName: this.firstName().trim() || undefined,
        lastName: this.lastName().trim() || undefined,
        role: this.role()
      })
      .subscribe({
        next: (user) => {
          this.toast.success(tr("Membre créé"), tr("Une invitation a été envoyée par e-mail."));
          this.cancel();
          this.created.emit(user);
        },
        error: (error: unknown) => this.toast.error(tr("Création impossible"), apiErrorMessage(error))
      });
  }

  cancel(): void {
    this.open.set(false);
    this.email.set('');
    this.firstName.set('');
    this.lastName.set('');
    this.role.set('ROLE_SUPPORT');
  }
}

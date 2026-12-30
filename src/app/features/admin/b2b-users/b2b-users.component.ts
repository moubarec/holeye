import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService, CustomerGroup, KybStatus } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, initials } from '../../../core/utils/format';
import { B2BCompanyProfileDto, UserAddressDto, UserDto } from '../../../api/models';
import { AdminEraseCustomerComponent } from '../../../shared/components/admin-erase-customer.component';
import { AdminCreateStaffComponent } from '../../../shared/components/admin-create-staff.component';
import { AdminDisableMfaComponent } from '../../../shared/components/admin-disable-mfa.component';

type AdminRole = UserDto["role"];

@Component({
  selector: "app-b2b-users",
  standalone: true,
  imports: [TranslatePipe, FormsModule, AdminEraseCustomerComponent, AdminCreateStaffComponent, AdminDisableMfaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Utilisateurs &amp; rôles' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Recherchez un compte, modifiez son rôle et gérez l’accès.' | translate }}</p>
      </div>

      <app-admin-create-staff />

      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
          <div class="flex flex-wrap gap-1.5">
            @for (r of roles; track r) {
              <button type="button" class="chip" [class.chip-active]="roleFilter() === r" (click)="roleFilter.set(r)">{{ r.replace('ROLE_', '') }}</button>
            }
          </div>
          <input class="input input-sm w-60" [placeholder]="t('Nom, e-mail…')" [ngModel]="search()" (ngModelChange)="search.set($event)" name="userSearch" />
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-ink-50 text-[10px] uppercase tracking-wide text-ink-500">
              <tr>
                <th class="px-4 py-2">{{ 'Utilisateur' | translate }}</th>
                <th class="px-4 py-2">{{ 'Rôle' | translate }}</th>
                <th class="px-4 py-2">{{ 'Statut' | translate }}</th>
                <th class="px-4 py-2">{{ 'Créé le' | translate }}</th>
                <th class="px-4 py-2">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (u of filtered(); track u.id) {
                <tr class="hover:bg-ink-50/60">
                  <td class="px-4 py-2">
                    <div class="flex items-center gap-2">
                      <span class="flex h-7 w-7 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">{{ initials(u.name) }}</span>
                      <div>
                        <p class="font-semibold text-ink-900">{{ u.name }}</p>
                        <p class="text-[10px] text-ink-500">{{ u.email }}</p>
                      </div>
                    </div>
                  </td>
                  <td class="px-4 py-2">
                    <select class="input input-sm" [ngModel]="u.role" (ngModelChange)="changeRole(u, $event)" [disabled]="admin.saving() || !isSuperAdmin()" [name]="'role-' + u.id">
                      @for (r of roles; track r) {
                        <option [value]="r">{{ r }}</option>
                      }
                    </select>
                  </td>
                  <td class="px-4 py-2">
                    <span class="rounded-full px-2 py-0.5 text-[10px] font-bold" [class]="u.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'">{{ u.enabled ? t('Actif') : t('Suspendu') }}</span>
                  </td>
                  <td class="px-4 py-2 text-ink-500">{{ formatDate(u.createdAt) }}</td>
                  <td class="px-4 py-2">
                    <button class="btn-ghost text-[10px]" type="button" (click)="openDetail(u)">{{ 'Détail' | translate }}</button>
                    <button class="btn-ghost text-[10px]" type="button" [disabled]="admin.saving()" (click)="toggle(u)">{{ u.enabled ? t('Suspendre') : t('Réactiver') }}</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="p-4 text-center text-ink-500">{{ 'Aucun utilisateur.' | translate }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (detailUser(); as user) {
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <div>
              <p class="eyebrow">{{ 'Fiche utilisateur' | translate }}</p>
              <p class="font-display text-lg font-bold text-ink-900">{{ user.name }} · {{ user.email }}</p>
            </div>
            <button class="btn-ghost btn-sm" type="button" (click)="closeDetail()">{{ 'Fermer' | translate }}</button>
          </div>
          @if (detailLoading()) {
            <p class="p-4 text-xs text-ink-500">{{ 'Chargement de la fiche…' | translate }}</p>
          } @else if (detailError()) {
            <div class="p-4 text-xs text-red-700">
              <p>{{ detailError() }}</p>
              <button class="btn-outline btn-sm mt-2" type="button" (click)="openDetail(user)">{{ 'Réessayer' | translate }}</button>
            </div>
          } @else {
            <div class="grid gap-4 p-4 md:grid-cols-2">
              <div>
                <p class="label">{{ 'Identité' | translate }}</p>
                <dl class="mt-2 space-y-1 text-xs">
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Nom' | translate }}</dt><dd class="font-semibold text-ink-900">{{ user.name }}</dd></div>
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'E-mail' | translate }}</dt><dd class="font-semibold text-ink-900">{{ user.email }}</dd></div>
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Téléphone' | translate }}</dt><dd class="font-semibold text-ink-900">{{ user.phone || '—' }}</dd></div>
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Créé le' | translate }}</dt><dd class="font-semibold text-ink-900">{{ formatDate(user.createdAt) }}</dd></div>
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Dernière connexion' | translate }}</dt><dd class="font-semibold text-ink-900">{{ user.lastLoginAt ? formatDate(user.lastLoginAt) : '—' }}</dd></div>
                </dl>
              </div>
              <div>
                <p class="label">{{ 'Adresses' | translate }}</p>
                <dl class="mt-2 space-y-1 text-xs">
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Livraison' | translate }}</dt><dd class="text-right text-ink-900">{{ addressLabel(user.shippingAddress) }}</dd></div>
                  <div class="flex justify-between gap-3"><dt class="text-ink-500">{{ 'Facturation' | translate }}</dt><dd class="text-right text-ink-900">{{ addressLabel(user.billingAddress) }}</dd></div>
                </dl>
                <p class="label mt-4">{{ 'Société' | translate }}</p>
                <p class="mt-1 text-xs text-ink-700">{{ user.companyName || t('Aucune société renseignée') }}</p>
                <p class="text-[11px] text-ink-500">SIRET {{ user.siret || '—' }} {{ '· TVA' | translate }} {{ user.vatNumber || '—' }}{{ user.vatValidated ? ' (validée)' : '' }}</p>
              </div>
              <div>
                <p class="label">{{ 'Accès &amp; conditions' | translate }}</p>
                <div class="mt-2 space-y-2 text-xs">
                  <label class="block">
                    <span class="text-ink-500">{{ 'Rôle' | translate }}</span>
                    <select class="input input-sm mt-1 w-full" [ngModel]="user.role" (ngModelChange)="changeDetailRole($event)" [disabled]="admin.saving() || !isSuperAdmin()" name="detailRole">
                      @for (r of roles; track r) { <option [value]="r">{{ r }}</option> }
                    </select>
                  </label>
                  <label class="block">
                    <span class="text-ink-500">{{ 'Groupe client' | translate }}</span>
                    <select class="input input-sm mt-1 w-full" [ngModel]="user.customerGroup || ''" (ngModelChange)="changeCustomerGroup($event)" [disabled]="admin.saving()" name="detailGroup">
                      <option value="">{{ 'Aucun' | translate }}</option>
                      <option value="WHOLESALE">WHOLESALE</option>
                      <option value="B2B">B2B</option>
                    </select>
                  </label>
                  <button class="btn-outline btn-sm" type="button" [disabled]="admin.saving()" (click)="toggle(user)">{{ user.enabled ? t('Suspendre l’accès') : t('Réactiver l’accès') }}</button>
                </div>
              </div>
              <div>
                <p class="label">{{ 'KYB / conformité' | translate }}</p>
                @if (companyProfile(); as company) {
                  <label class="mt-2 block text-xs">
                    <span class="text-ink-500">{{ 'Statut' | translate }}</span>
                    <select class="input input-sm mt-1 w-full" [ngModel]="company.kybStatus || 'NOT_STARTED'" (ngModelChange)="changeKybStatus($event)" [disabled]="admin.saving() || !isSuperAdmin()" name="detailKyb">
                      @for (status of kybStatuses; track status) { <option [value]="status" [disabled]="status === 'REJECTED' && (company.kybStatus || 'NOT_STARTED') !== 'REJECTED'">{{ status }}</option> }
                    </select>
                  </label>
                  <p class="mt-2 text-[11px] text-ink-500">{{ company.kybReason || t('Aucun motif') }} {{ '· revu le' | translate }} {{ company.kybReviewedAt ? formatDate(company.kybReviewedAt) : '—' }}</p>
                } @else {
                  <p class="mt-2 text-xs text-ink-500">{{ 'Aucun profil société disponible pour cet utilisateur.' | translate }}</p>
                }
              </div>
              <app-admin-disable-mfa class="block md:col-span-2" [user]="user" (disabled)="onMfaDisabled(user)" />
              <app-admin-erase-customer class="block md:col-span-2" [user]="user" (erased)="onCustomerErased(user)" />
            </div>
          }
        </div>
      }
    </div>
  `
})
export class B2bUsersComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService, { optional: true });
  /** Role changes and KYB status changes are SUPER_ADMIN-only on the backend. */
  readonly isSuperAdmin = computed(() => this.auth?.hasAnyRole(['ROLE_SUPER_ADMIN']) ?? true);
  readonly formatDate = formatDate;
  readonly initials = initials;
  readonly roles: AdminRole[] = ['ROLE_SUPER_ADMIN', 'ROLE_ADMIN', 'ROLE_MODERATOR', 'ROLE_SUPPORT', 'ROLE_BUSINESS'];
  readonly roleFilter = signal<'ALL' | AdminRole>('ALL');
  readonly search = signal('');
  readonly users = signal<UserDto[]>([]);
  readonly detailUser = signal<UserDto | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly companyProfile = signal<B2BCompanyProfileDto | null>(null);
  readonly kybStatuses: KybStatus[] = ['NOT_STARTED', 'PENDING', 'IN_REVIEW', 'VERIFIED', 'REJECTED'];

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.users().filter((u) => {
      if (this.roleFilter() !== 'ALL' && u.role !== this.roleFilter()) return false;
      return !q || `${u.name} ${u.email}`.toLowerCase().includes(q);
    });
  });

  constructor() {
    this.refreshUsers();
  }

  /** VAT/KYB validations made by the customer in another tab should appear when returning here. */
  @HostListener('window:focus')
  onWindowFocus(): void {
    this.refreshUsers();
    const detail = this.detailUser();
    if (detail?.id) this.openDetail(detail);
  }

  refreshUsers(): void {
    this.admin.listUsersForRoles().subscribe({
      next: (res) => this.users.set(res.content ?? []),
      error: (error: unknown) => this.toast.error(tr("Chargement impossible"), apiErrorMessage(error))
    });
  }

  openDetail(user: UserDto): void {
    if (!user.id) return;
    this.detailUser.set(user);
    this.detailLoading.set(true);
    this.detailError.set(null);
    this.companyProfile.set(null);
    this.admin.loadUser(user.id).subscribe({
      next: (full) => {
        this.detailUser.set(full);
        this.users.update((items) => items.map((item) => (item.id === full.id ? full : item)));
      },
      error: (error: unknown) => {
        this.detailLoading.set(false);
        this.detailError.set(apiErrorMessage(error, tr("Fiche utilisateur indisponible.")));
        this.toast.error(tr("Fiche indisponible"), apiErrorMessage(error));
      },
      complete: () => this.detailLoading.set(false)
    });
    this.admin.loadCompanyProfile(user.id).subscribe({
      next: (company) => {
        this.companyProfile.set(company);
        this.syncDetailFromCompany(user.id, company);
      },
      error: () => this.companyProfile.set(null)
    });
  }

  private syncDetailFromCompany(userId: string, company: B2BCompanyProfileDto): void {
    const patch = (item: UserDto): UserDto =>
      item.id === userId
        ? {
            ...item,
            companyName: company.companyName ?? item.companyName,
            siret: company.siret ?? item.siret,
            vatNumber: company.vatNumber ?? item.vatNumber,
            vatValidated: company.vatValidated,
            kybStatus: company.kybStatus ?? item.kybStatus
          }
        : item;
    this.detailUser.update((current) => (current ? patch(current) : current));
    this.users.update((items) => items.map(patch));
  }

  onCustomerErased(user: UserDto): void {
    this.users.update((items) => items.filter((item) => item.id !== user.id));
    this.closeDetail();
  }

  closeDetail(): void {
    this.detailUser.set(null);
    this.detailError.set(null);
    this.companyProfile.set(null);
  }

  addressLabel(address?: UserAddressDto | null): string {
    if (!address) return '—';
    return [address.line1, [address.postalCode, address.city].filter(Boolean).join(' '), address.country]
      .filter(Boolean)
      .join(', ') || '—';
  }

  changeDetailRole(role: AdminRole): void {
    const user = this.detailUser();
    if (user) this.changeRole(user, role);
  }

  changeCustomerGroup(value: CustomerGroup | ''): void {
    const user = this.detailUser();
    if (!user || !value || !user.id) return;
    this.admin.updateCustomerGroup(user.id, value).subscribe({
      next: (updated) => {
        this.users.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.detailUser.set(updated);
        this.toast.success(tr("Groupe client mis à jour (action auditable)."));
      },
      error: (error: unknown) => this.toast.error(tr("Groupe client non mis à jour"), apiErrorMessage(error))
    });
  }

  changeKybStatus(status: KybStatus): void {
    const user = this.detailUser();
    if (!user?.id || !this.isSuperAdmin()) return;
    this.admin.updateKyb(user.id, status).subscribe({
      next: (company) => {
        this.companyProfile.set(company);
        this.syncDetailFromCompany(user.id, company);
        this.toast.success(tr("Statut KYB mis à jour (action auditable)."));
      },
      error: (error: unknown) => this.toast.error(tr("Statut KYB non mis à jour"), apiErrorMessage(error))
    });
  }

  onMfaDisabled(user: UserDto): void {
    this.detailUser.update((current) => (current && current.id === user.id ? { ...current, isMfaEnabled: false } : current));
  }

  async changeRole(user: UserDto, role: AdminRole): Promise<void> {
    if (!user.id || user.role === role || !this.isSuperAdmin()) return;
    if (!(await this.confirmDialog.confirm(tr("Confirmer le changement de rôle ?")))) return;
    this.admin.changeUserRole(user.id, role).subscribe({
      next: (updated) => {
        this.users.update((items) => items.map((u) => (u.id === updated.id ? updated : u)));
        if (this.detailUser()?.id === updated.id) this.detailUser.set(updated);
        this.toast.success(tr("Rôle mis à jour (action auditable)."));
      },
      error: (error: unknown) => this.toast.error(tr("Changement de rôle impossible"), apiErrorMessage(error))
    });
  }

  async toggle(user: UserDto): Promise<void> {
    if (!user.id) return;
    if (user.enabled && !(await this.confirmDialog.confirm(tr("Suspendre ce compte ? L’utilisateur ne pourra plus se connecter.")))) return;
    this.admin.toggleUserEnabled(user.id).subscribe({
      next: (updated) => {
        this.users.update((items) => items.map((u) => (u.id === updated.id ? { ...u, enabled: updated.enabled } : u)));
        if (this.detailUser()?.id === updated.id) {
          this.detailUser.update((current) => (current ? { ...current, enabled: updated.enabled } : current));
        }
        this.toast.success(tr("Accès mis à jour (action auditable)."));
      },
      error: (error: unknown) => this.toast.error(tr("Action impossible"), apiErrorMessage(error))
    });
  }
}

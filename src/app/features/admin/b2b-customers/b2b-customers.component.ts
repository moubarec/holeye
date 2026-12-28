import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminB2bService, CustomerGroup, KybStatus } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { B2BCompanyProfileDto, UserDto } from '../../../api/models';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, initials, money } from '../../../core/utils/format';
import { VatCheckState, vatCheckState, vatCheckTone } from '../../../core/utils/vat-status';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { AdminEraseCustomerComponent } from '../../../shared/components/admin-erase-customer.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

type CustomerFilter = 'ALL' | 'BUSINESS' | 'VERIFIED' | 'PENDING' | 'DISABLED';

interface CustomerRow {
  user: UserDto;
  kybStatus: string;
  initial: string;
  companyName: string;
}

@Component({
  selector: "app-b2b-customers",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent, StatusBadgeComponent, EmptyStateComponent, AdminEraseCustomerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Comptes professionnels' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Clients B2B & conformité KYB' | translate }}</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">{{ 'Contrôlez les comptes professionnels, instruisez les dossiers KYB, activez ou suspendez l’accès et identifiez les groupes tarifaires.' | translate }}</p>
        </div>
        <a routerLink="/admin/pricing" class="btn-outline"><app-icon name="tag" [size]="15" />{{ 'Tarifs dédiés' | translate }}</a>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="card p-4">
          <p class="label">{{ 'Comptes professionnels' | translate }}</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-ink-900">{{ businessAccounts().length }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">{{ 'hors administrateurs et support' | translate }}</p>
        </div>
        <div class="card p-4">
          <p class="label">{{ 'KYB vérifiés' | translate }}</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-emerald-700">{{ verifiedCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">{{ 'comptes validés pour le terme' | translate }}</p>
        </div>
        <div class="card p-4">
          <p class="label">{{ 'Dossiers à instruire' | translate }}</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-amber-700">{{ pendingCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">{{ 'KYB en attente ou en revue' | translate }}</p>
        </div>
        <div class="card p-4">
          <p class="label">{{ 'Accès suspendus' | translate }}</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-ink-900">{{ disabledCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">{{ 'comptes désactivés' | translate }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          @for (item of filters; track item.id) {
            <button type="button" class="chip" [class.chip-active]="filter() === item.id" (click)="filter.set(item.id)">
              {{ item.label }}
              <span class="ml-1 rounded-full bg-white/20 px-1.5 text-[10px] font-bold">{{ countFor(item.id) }}</span>
            </button>
          }
        </div>
        <div class="relative">
          <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="13" /></span>
          <input class="input input-sm w-56 pl-8" [placeholder]="t('Nom, email, société…')" [ngModel]="search()" (ngModelChange)="search.set($event)" name="customerSearch" />
        </div>
      </div>

      @if (admin.loading() && admin.users().length === 0) {
        <div class="card divide-y divide-ink-100">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="flex items-center gap-3 p-4">
              <div class="skeleton h-9 w-9 rounded-full"></div>
              <div class="flex-1 space-y-2">
                <div class="skeleton h-3 w-1/4"></div>
                <div class="skeleton h-4 w-1/3"></div>
              </div>
              <div class="skeleton h-7 w-24"></div>
            </div>
          }
        </div>
      } @else if (rows().length === 0) {
        <app-empty-state
          icon="users"
          [title]="t('Aucun compte ne correspond')"
          [message]="'Ajustez la recherche ou le filtre pour retrouver un compte professionnel.' | translate"
        />
      } @else {
        <div class="grid items-start gap-4 xl:grid-cols-[1fr_22rem]">
          <section class="card overflow-hidden">
            <div class="overflow-x-auto">
              <table class="table-dense min-w-[720px]">
                <thead>
                  <tr>
                    <th>{{ 'Compte' | translate }}</th>
                    <th>{{ 'Groupe & rôle' | translate }}</th>
                    <th>KYB</th>
                    <th>{{ 'Accès' | translate }}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of rows(); track row.user.email) {
                    <tr class="cursor-pointer" [class.bg-ink-50]="selected()?.id === row.user.id" (click)="select(row.user)">
                      <td>
                        <div class="flex items-center gap-2.5">
                          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-black text-white">{{ row.initial }}</span>
                          <div class="min-w-0">
                            <p class="truncate text-xs font-bold text-ink-900">{{ row.user.name }}</p>
                            <p class="truncate text-[10px] text-ink-500">{{ row.user.email }}</p>
                            <p class="truncate text-[10px] text-ink-400">{{ row.companyName }}</p>
                            @if (row.user.siret || row.user.vatNumber) {
                              <p class="truncate text-[9px] text-ink-400">
                                @if (row.user.siret) { SIRET {{ row.user.siret }} }
                                @if (row.user.siret && row.user.vatNumber) { · }
                                @if (row.user.vatNumber) { TVA {{ row.user.vatNumber }} }
                                @if (row.user.vatValidated) { · validée }
                              </p>
                            }
                          </div>
                        </div>
                      </td>
                      <td>
                        <p class="text-xs font-semibold text-ink-800">{{ row.user.customerGroup === 'WHOLESALE' ? 'WHOLESALE' : 'B2B' }}</p>
                        <p class="text-[10px] text-ink-400">{{ roleLabel(row.user.role) }}</p>
                      </td>
                      <td><app-status-badge kind="kyb" [status]="row.kybStatus" /></td>
                      <td>
                        @if (row.user.enabled === false) {
                          <span class="badge bg-red-100 text-red-700">{{ 'Suspendu' | translate }}</span>
                        } @else {
                          <span class="badge bg-emerald-100 text-emerald-800">{{ 'Actif' | translate }}</span>
                        }
                      </td>
                      <td class="text-right">
                        <button type="button" class="btn-ghost btn-sm" (click)="select(row.user); $event.stopPropagation()">{{ 'Dossier' | translate }}<app-icon name="chevron-right" [size]="12" /></button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <aside class="xl:sticky xl:top-20">
            @if (selected(); as user) {
              <div class="card overflow-hidden">
                <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex min-w-0 items-center gap-2.5">
                      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[11px] font-black text-white">{{ initials(user.name) }}</span>
                      <div class="min-w-0">
                        <p class="truncate font-display text-sm font-black text-ink-900">{{ user.name }}</p>
                        <p class="truncate text-[10px] text-ink-500">{{ user.email }}</p>
                      </div>
                    </div>
                    <button type="button" class="text-ink-400 hover:text-ink-700" (click)="selected.set(null)" [attr.aria-label]="t('Fermer')"><app-icon name="x" [size]="15" /></button>
                  </div>
                </div>

                <div class="space-y-4 p-4">
                  <div class="rounded-xl border border-ink-200 p-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="label">{{ 'Dossier KYB' | translate }}</p>
                      <app-status-badge kind="kyb" [status]="kybStatus(user)" />
                    </div>
                    <div class="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <p class="text-ink-400">{{ 'Société' | translate }}</p>
                        <p class="font-semibold text-ink-900">{{ companyName(user) }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">SIRET</p>
                        <p class="font-semibold text-ink-900">{{ companyProfile()?.siret || user.siret || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">{{ 'TVA' | translate }}</p>
                        <p class="font-semibold text-ink-900">{{ companyProfile()?.vatNumber || user.vatNumber || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">{{ 'TVA validée' | translate }}</p>
                        <p class="font-semibold" [class]="vatTone(vatStateOf(user)).text">
                          {{ vatLabel(vatStateOf(user)) }}
                        </p>
                        @if (companyProfile()?.vatCheckedAt) {
                          <p class="text-[10px] text-ink-500">{{ 'Dernière vérification :' | translate }} {{ formatDate(companyProfile()?.vatCheckedAt) }}</p>
                        }
                        @if (companyProfile()?.vatValidationConsultationNumber) {
                          <p class="font-mono text-[10px] text-ink-500">{{ 'Consultation' | translate }} {{ companyProfile()?.vatValidationConsultationNumber }}</p>
                        }
                        @if (user.vatNumber || companyProfile()?.vatNumber) {
                          <button type="button" class="mt-1 text-[11px] font-semibold text-brand-700 underline disabled:opacity-50" [disabled]="vatChecking()" (click)="recheckVat(user)">{{ (vatChecking() ? 'Vérification VIES…' : 'Relancer la vérification VIES') | translate }}</button>
                        }
                      </div>
                      <div>
                        <p class="text-ink-400">{{ 'Téléphone' | translate }}</p>
                        <p class="font-semibold text-ink-900">{{ user.phone || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">MFA</p>
                        <p class="font-semibold text-ink-900">{{ user.isMfaEnabled ? t('Activée') : t('Non activée') }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">{{ 'Dernière connexion' | translate }}</p>
                        <p class="font-semibold text-ink-900">{{ formatDate(user.lastLoginAt) }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">{{ 'Devise' | translate }}</p>
                        <p class="font-semibold text-ink-900">{{ user.currency || 'EUR' }}</p>
                      </div>
                    </div>
                    @if (companyProfile()?.kybReason || companyProfile()?.kybNotes) {
                      <div class="mt-2 rounded-lg bg-ink-50 px-2 py-1.5 text-[10px] leading-relaxed text-ink-600">
                        @if (companyProfile()?.kybReason) { <p><span class="font-bold">{{ 'Motif :' | translate }}</span> {{ companyProfile()?.kybReason }}</p> }
                        @if (companyProfile()?.kybNotes) { <p><span class="font-bold">{{ 'Notes :' | translate }}</span> {{ companyProfile()?.kybNotes }}</p> }
                      </div>
                    }
                    <div class="mt-2 space-y-2 border-t border-ink-100 pt-2">
                      <div>
                        <label class="label" [attr.for]="'kyb-reason-' + user.id">{{ 'Motif visible au client' | translate }}</label>
                        <input [id]="'kyb-reason-' + user.id" class="input input-sm" [ngModel]="kybReason()" (ngModelChange)="kybReason.set($event)" [name]="'kyb-reason-' + user.id" />
                      </div>
                      <div>
                        <label class="label" [attr.for]="'kyb-notes-' + user.id">{{ 'Note interne' | translate }}</label>
                        <textarea [id]="'kyb-notes-' + user.id" class="input h-14 text-[11px]" [ngModel]="kybNotes()" (ngModelChange)="kybNotes.set($event)" [name]="'kyb-notes-' + user.id"></textarea>
                      </div>
                    </div>
                    <div class="mt-2 grid grid-cols-3 gap-1">
                      <button type="button" class="rounded-lg border border-emerald-200 bg-emerald-50 px-1 py-1.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100" [disabled]="admin.saving() || !isSuperAdmin()" [attr.title]="isSuperAdmin() ? null : t('Réservé au super administrateur')" (click)="setKyb(user, 'VERIFIED')">{{ 'Valider' | translate }}</button>
                      <button type="button" class="rounded-lg border border-amber-200 bg-amber-50 px-1 py-1.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100" [disabled]="admin.saving() || !isSuperAdmin()" [attr.title]="isSuperAdmin() ? null : t('Réservé au super administrateur')" (click)="setKyb(user, 'IN_REVIEW')">{{ 'En revue' | translate }}</button>
                      <button type="button" class="rounded-lg border border-red-200 bg-red-50 px-1 py-1.5 text-[10px] font-bold text-red-700 hover:bg-red-100" [disabled]="admin.saving() || !isSuperAdmin()" [attr.title]="isSuperAdmin() ? null : t('Réservé au super administrateur')" (click)="setKyb(user, 'REJECTED')">{{ 'Refuser' | translate }}</button>
                    </div>
                  </div>

                  @if (user.billingAddress; as address) {
                    <div class="rounded-xl border border-ink-200 p-3 text-[11px] leading-relaxed">
                      <p class="label">{{ 'Adresse de facturation' | translate }}</p>
                      <p class="mt-1 font-semibold text-ink-900">{{ address.addressName || t('Siège') }}</p>
                      <p class="text-ink-600">
                        {{ address.line1 }}<br />
                        @if (address.line2) { {{ address.line2 }}<br /> }
                        {{ address.postalCode }} {{ address.city }}<br />
                        {{ address.country }}
                      </p>
                    </div>
                  }

                  <div class="rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
                    <p class="font-semibold text-ink-700">{{ 'Groupe tarifaire' | translate }}</p>
                    <p class="mt-1">{{ 'Le groupe détermine les règles de prix appliquées au compte.' | translate }}</p>
                    <select
                      class="input input-sm mt-2"
                      [ngModel]="user.customerGroup ?? 'B2B'"
                      (ngModelChange)="changeGroup(user, $event)"
                      [disabled]="admin.saving()"
                      [name]="'group-' + user.id"
                    >
                      <option value="B2B">{{ 'B2B standard' | translate }}</option>
                      <option value="WHOLESALE">{{ 'Grossiste' | translate }}</option>
                    </select>
                  </div>

                  <app-admin-erase-customer [user]="user" (erased)="onCustomerErased()" />

                  <button
                    type="button"
                    class="w-full rounded-xl border px-3 py-2 text-xs font-bold transition"
                    [class]="user.enabled === false ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'"
                    [disabled]="admin.saving()"
                    (click)="toggleAccess(user)"
                  >
                    <app-icon [name]="user.enabled === false ? 'check' : 'lock'" [size]="14" class="mr-1 inline" />
                    {{ user.enabled === false ? t('Réactiver le compte') : t('Suspendre l’accès') }}
                  </button>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">{{ 'Instruction KYB' | translate }}</p>
                <ol class="mt-3 space-y-2.5">
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span>{{ 'Vérifiez le SIRET, la TVA et les dirigeants.' | translate }}</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span>{{ 'Passez le dossier en revue puis validez ou refusez.' | translate }}</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span>{{ 'Activez les conditions de paiement à terme.' | translate }}</li>
                </ol>
                <p class="mt-3 border-t border-ink-100 pt-2 text-[10px] text-ink-400">{{ 'Sélectionnez un compte pour ouvrir son dossier.' | translate }}</p>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class B2bCustomersComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService, { optional: true });
  /** KYB status changes are SUPER_ADMIN-only on the backend. */
  readonly isSuperAdmin = computed(() => this.auth?.hasAnyRole(['ROLE_SUPER_ADMIN']) ?? true);

  readonly initials = initials;
  readonly money = money;
  readonly formatDate = formatDate;

  readonly filter = signal<CustomerFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<UserDto | null>(null);
  readonly companyProfile = signal<B2BCompanyProfileDto | null>(null);
  readonly companyLoading = signal(false);
  readonly vatChecking = signal(false);
  readonly vatTone = vatCheckTone;

  vatStateOf(user: UserDto): VatCheckState {
    const profile = this.companyProfile();
    return vatCheckState(profile ? profile : { vatValidated: user.vatValidated });
  }

  vatLabel(state: VatCheckState): string {
    switch (state) {
      case 'VALID': return tr('Validée via VIES');
      case 'INVALID': return tr('Non valide (VIES ne reconnaît pas ce numéro)');
      case 'UNAVAILABLE': return tr('Non vérifiée (service VIES indisponible)');
      default: return tr('Non vérifiée');
    }
  }

  recheckVat(user: UserDto): void {
    if (!user.id || this.vatChecking()) return;
    const userId = user.id;
    this.vatChecking.set(true);
    this.admin.revalidateVat(userId).subscribe({
      next: (profile) => {
        this.vatChecking.set(false);
        if (this.selected()?.id !== userId) return;
        this.companyProfile.set(profile);
        this.syncUserFromProfile(userId, profile);
        const state = vatCheckState(profile);
        if (state === 'VALID') this.toast.success(tr('TVA validée'), tr('Le numéro est valide dans le registre VIES.'));
        else if (state === 'INVALID') this.toast.error(tr('Numéro non reconnu par VIES'), tr('VIES ne reconnaît pas ce numéro.'));
        else this.toast.error(tr('Service VIES indisponible'), tr('Le service VIES ne répond pas pour le moment. Réessayez plus tard.'));
      },
      error: (error: unknown) => {
        this.vatChecking.set(false);
        this.toast.error(tr('Validation VIES impossible'), apiErrorMessage(error));
      }
    });
  }
  readonly kybReason = signal('');
  readonly kybNotes = signal('');

  readonly filters: Array<{ id: CustomerFilter; label: string }> = [
    { id: 'ALL', label: tr("Tous") },
    { id: 'BUSINESS', label: tr("Professionnels") },
    { id: 'VERIFIED', label: tr("KYB validés") },
    { id: 'PENDING', label: tr("À instruire") },
    { id: 'DISABLED', label: tr("Suspendus") }
  ];

  readonly businessAccounts = computed(() =>
    this.admin.users().filter((user) => user.role === 'ROLE_BUSINESS')
  );
  readonly verifiedCount = computed(
    () => this.businessAccounts().filter((user) => this.isVerified(this.kybStatus(user))).length
  );
  readonly pendingCount = computed(
    () => this.businessAccounts().filter((user) => !this.isVerified(this.kybStatus(user)) && this.kybStatus(user) !== 'REJECTED').length
  );
  readonly disabledCount = computed(
    () => this.businessAccounts().filter((user) => user.enabled === false).length
  );

  readonly rows = computed(() => {
    const search = this.search().trim().toLowerCase();
    const filter = this.filter();
    return this.businessAccounts()
      .map((user) => ({
        user,
        kybStatus: this.kybStatus(user),
        initial: initials(`${user.name}`),
        companyName:
          user.companyName || user.billingAddress?.addressName || tr("Société non renseignée")
      }))
      .filter((row) => {
        if (filter === 'VERIFIED' && !this.isVerified(row.kybStatus)) return false;
        if (filter === 'PENDING' && (this.isVerified(row.kybStatus) || row.kybStatus === 'REJECTED')) return false;
        if (filter === 'DISABLED' && row.user.enabled !== false) return false;
        if (!search) return true;
        const haystack = `${row.user.name} ${row.user.email} ${row.companyName} ${row.user.siret ?? ''} ${row.user.vatNumber ?? ''} ${row.user.phone ?? ''}`.toLowerCase();
        return haystack.includes(search);
      });
  });

  constructor() {
    this.refreshCustomers();
  }

  /** Customer VAT/KYB validations can happen in the customer portal while this tab stays open. */
  @HostListener('window:focus')
  onWindowFocus(): void {
    this.refreshCustomers();
  }

  refreshCustomers(): void {
    this.admin.loadAll();
    const selected = this.selected();
    if (selected?.id) this.loadCompanyProfile(selected.id);
  }

  private loadCompanyProfile(userId: string): void {
    this.companyLoading.set(true);
    this.admin.loadCompanyProfile(userId).subscribe({
      next: (profile) => {
        if (this.selected()?.id !== userId) return;
        this.companyProfile.set(profile);
        this.syncUserFromProfile(userId, profile);
        this.companyLoading.set(false);
      },
      error: () => { if (this.selected()?.id === userId) this.companyLoading.set(false); }
    });
  }

  private syncUserFromProfile(userId: string, profile: B2BCompanyProfileDto): void {
    const patch = (item: UserDto): UserDto =>
      item.id === userId
        ? {
            ...item,
            companyName: profile.companyName ?? item.companyName,
            siret: profile.siret ?? item.siret,
            vatNumber: profile.vatNumber ?? item.vatNumber,
            vatValidated: profile.vatValidated ?? item.vatValidated,
            kybStatus: (profile.kybStatus as KybStatus | undefined) ?? item.kybStatus
          }
        : item;
    this.selected.update((current) => (current ? patch(current) : current));
    this.admin.users.update((users) => users.map(patch));
  }

  countFor(filter: CustomerFilter): number {
    if (filter === 'ALL' || filter === 'BUSINESS') return this.businessAccounts().length;
    if (filter === 'VERIFIED') return this.verifiedCount();
    if (filter === 'PENDING') return this.pendingCount();
    return this.disabledCount();
  }

  roleLabel(role: UserDto["role"]): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN':
        return tr("Super administrateur");
      case 'ROLE_ADMIN':
        return tr("Administrateur");
      case 'ROLE_MODERATOR':
        return tr("Modérateur");
      case 'ROLE_SUPPORT':
        return tr("Support");
      default:
        return tr("Client B2B");
    }
  }

  kybStatus(user: UserDto): KybStatus {
    return (user.kybStatus as KybStatus | undefined) ?? 'NOT_STARTED';
  }

  select(user: UserDto): void {
    this.selected.set(user);
    this.companyProfile.set(null);
    if (!user.id) return;
    this.loadCompanyProfile(user.id);
  }

  companyName(user: UserDto): string {
    return this.companyProfile()?.companyName || user.companyName || '—';
  }

  changeGroup(user: UserDto, customerGroup: CustomerGroup): void {
    if (!user.id) return;
    this.admin.updateCustomerGroup(user.id, customerGroup).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.success(
          tr("Groupe tarifaire mis à jour"),
          `${updated.name} — ${updated.customerGroup === 'WHOLESALE' ? tr("Grossiste") : tr("B2B standard")}`
        );
      },
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  onCustomerErased(): void {
    this.selected.set(null);
  }

  async setKyb(user: UserDto, status: KybStatus): Promise<void> {
    if (!user.id) return;
    const id = user.id;
    if (status === 'REJECTED' && !this.kybReason().trim()) {
      this.toast.warning(tr("Motif requis"), tr("Indiquez un motif pour rejeter la vérification KYB."));
      return;
    }
    if (!(await this.confirmDialog.confirm(`${tr("Changer le statut KYB en")} ${status} ?`))) return;
    this.admin.updateKyb(id, status, {
      reason: this.kybReason().trim() || undefined,
      notes: this.kybNotes().trim() || undefined
    }).subscribe({
      next: (profile) => {
        const stored = (profile.kybStatus as KybStatus | undefined) ?? status;
        this.admin.users.update((users) =>
          users.map((item) =>
            item.id === id
              ? {
                  ...item,
                  companyName: profile.companyName ?? item.companyName,
                  siret: profile.siret ?? item.siret,
                  vatNumber: profile.vatNumber ?? item.vatNumber,
                  vatValidated: profile.vatValidated ?? item.vatValidated,
                  kybStatus: stored
                }
              : item
          )
        );
        this.kybReason.set('');
        this.kybNotes.set('');
        this.toast.success(tr("Statut KYB mis à jour"), `${user.name} — ${stored}`);
      },
      error: (error: unknown) => this.toast.error(tr("Mise à jour KYB impossible"), apiErrorMessage(error))
    });
  }

  async toggleAccess(user: UserDto): Promise<void> {
    if (!user.id) return;
    const msg = user.enabled === false ? tr("Réactiver ce compte ?") : tr("Suspendre ce compte ? L’utilisateur ne pourra plus se connecter.");
    if (!(await this.confirmDialog.confirm(msg))) return;
    this.admin.toggleUserEnabled(user.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.info(
          updated.enabled === false ? tr("Compte suspendu") : tr("Compte réactivé"),
          `${updated.name}`
        );
      },
      error: (error: unknown) => this.toast.error(tr("Action impossible"), apiErrorMessage(error))
    });
  }

  private isVerified(status: string): boolean {
    return status === 'VERIFIED';
  }
}

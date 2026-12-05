import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminB2bService, CustomerGroup, KybStatus } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { B2BCompanyProfileDto, UserDto } from '../../../api/models';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, initials, money } from '../../../core/utils/format';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';

type CustomerFilter = 'ALL' | 'BUSINESS' | 'VERIFIED' | 'PENDING' | 'DISABLED';

interface CustomerRow {
  user: UserDto;
  kybStatus: string;
  initial: string;
  companyName: string;
}

@Component({
  selector: 'app-b2b-customers',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, StatusBadgeComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Comptes professionnels</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Clients B2B & conformité KYB</h1>
          <p class="mt-1 max-w-3xl text-sm text-ink-500">
            Contrôlez les comptes professionnels, instruisez les dossiers KYB, activez ou suspendez l’accès et identifiez les groupes tarifaires.
          </p>
        </div>
        <a routerLink="/admin/pricing" class="btn-outline"><app-icon name="tag" [size]="15" /> Tarifs dédiés</a>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="card p-4">
          <p class="label">Comptes professionnels</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-ink-900">{{ businessAccounts().length }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">hors administrateurs et support</p>
        </div>
        <div class="card p-4">
          <p class="label">KYB vérifiés</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-emerald-700">{{ verifiedCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">comptes validés pour le terme</p>
        </div>
        <div class="card p-4">
          <p class="label">Dossiers à instruire</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-amber-700">{{ pendingCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">KYB en attente ou en revue</p>
        </div>
        <div class="card p-4">
          <p class="label">Accès suspendus</p>
          <p class="mt-1 font-display text-2xl font-black tabular-nums text-ink-900">{{ disabledCount() }}</p>
          <p class="mt-0.5 text-[11px] text-ink-500">comptes désactivés</p>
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
          <input class="input input-sm w-56 pl-8" placeholder="Nom, email, société…" [ngModel]="search()" (ngModelChange)="search.set($event)" name="customerSearch" />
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
          title="Aucun compte ne correspond"
          message="Ajustez la recherche ou le filtre pour retrouver un compte professionnel."
        />
      } @else {
        <div class="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
          <section class="card overflow-hidden">
            <div class="overflow-x-auto">
              <table class="table-dense min-w-[720px]">
                <thead>
                  <tr>
                    <th>Compte</th>
                    <th>Groupe & rôle</th>
                    <th>KYB</th>
                    <th>Accès</th>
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
                            <p class="truncate text-xs font-bold text-ink-900">{{ row.user.firstName }} {{ row.user.lastName }}</p>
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
                          <span class="badge bg-red-100 text-red-700">Suspendu</span>
                        } @else {
                          <span class="badge bg-emerald-100 text-emerald-800">Actif</span>
                        }
                      </td>
                      <td class="text-right">
                        <button type="button" class="btn-ghost btn-sm" (click)="select(row.user); $event.stopPropagation()">Dossier <app-icon name="chevron-right" [size]="12" /></button>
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
                        <p class="truncate font-display text-sm font-black text-ink-900">{{ user.firstName }} {{ user.lastName }}</p>
                        <p class="truncate text-[10px] text-ink-500">{{ user.email }}</p>
                      </div>
                    </div>
                    <button type="button" class="text-ink-400 hover:text-ink-700" (click)="selected.set(null)" aria-label="Fermer"><app-icon name="x" [size]="15" /></button>
                  </div>
                </div>

                <div class="space-y-4 p-4">
                  <div class="rounded-xl border border-ink-200 p-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="label">Dossier KYB</p>
                      <app-status-badge kind="kyb" [status]="kybStatus(user)" />
                    </div>
                    <div class="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <p class="text-ink-400">Société</p>
                        <p class="font-semibold text-ink-900">{{ companyName(user) }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">SIRET</p>
                        <p class="font-semibold text-ink-900">{{ companyProfile()?.siret || user.siret || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">TVA</p>
                        <p class="font-semibold text-ink-900">{{ companyProfile()?.vatNumber || user.vatNumber || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">TVA validée</p>
                        <p class="font-semibold" [class]="companyProfile()?.vatValidated || user.vatValidated ? 'text-emerald-700' : 'text-ink-500'">
                          {{ companyProfile()?.vatValidated || user.vatValidated ? 'Oui' : 'Non' }}
                        </p>
                      </div>
                      <div>
                        <p class="text-ink-400">Téléphone</p>
                        <p class="font-semibold text-ink-900">{{ user.phone || '—' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">MFA</p>
                        <p class="font-semibold text-ink-900">{{ user.isMfaEnabled ? 'Activée' : 'Non activée' }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">Dernière connexion</p>
                        <p class="font-semibold text-ink-900">{{ formatDate(user.lastLoginAt) }}</p>
                      </div>
                      <div>
                        <p class="text-ink-400">Devise</p>
                        <p class="font-semibold text-ink-900">{{ user.currency || 'EUR' }}</p>
                      </div>
                    </div>
                    @if (companyProfile()?.kybReason || companyProfile()?.kybNotes) {
                      <div class="mt-2 rounded-lg bg-ink-50 px-2 py-1.5 text-[10px] leading-relaxed text-ink-600">
                        @if (companyProfile()?.kybReason) { <p><span class="font-bold">Motif :</span> {{ companyProfile()?.kybReason }}</p> }
                        @if (companyProfile()?.kybNotes) { <p><span class="font-bold">Notes :</span> {{ companyProfile()?.kybNotes }}</p> }
                      </div>
                    }
                    <div class="mt-2 space-y-2 border-t border-ink-100 pt-2">
                      <div>
                        <label class="label" [attr.for]="'kyb-reason-' + user.id">Motif visible au client</label>
                        <input [id]="'kyb-reason-' + user.id" class="input input-sm" [ngModel]="kybReason()" (ngModelChange)="kybReason.set($event)" [name]="'kyb-reason-' + user.id" />
                      </div>
                      <div>
                        <label class="label" [attr.for]="'kyb-notes-' + user.id">Note interne</label>
                        <textarea [id]="'kyb-notes-' + user.id" class="input h-14 text-[11px]" [ngModel]="kybNotes()" (ngModelChange)="kybNotes.set($event)" [name]="'kyb-notes-' + user.id"></textarea>
                      </div>
                    </div>
                    <div class="mt-2 grid grid-cols-3 gap-1">
                      <button type="button" class="rounded-lg border border-emerald-200 bg-emerald-50 px-1 py-1.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100" [disabled]="admin.saving()" (click)="setKyb(user, 'VERIFIED')">Valider</button>
                      <button type="button" class="rounded-lg border border-amber-200 bg-amber-50 px-1 py-1.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100" [disabled]="admin.saving()" (click)="setKyb(user, 'IN_REVIEW')">En revue</button>
                      <button type="button" class="rounded-lg border border-red-200 bg-red-50 px-1 py-1.5 text-[10px] font-bold text-red-700 hover:bg-red-100" [disabled]="admin.saving()" (click)="setKyb(user, 'REJECTED')">Refuser</button>
                    </div>
                  </div>

                  @if (user.billingAddress; as address) {
                    <div class="rounded-xl border border-ink-200 p-3 text-[11px] leading-relaxed">
                      <p class="label">Adresse de facturation</p>
                      <p class="mt-1 font-semibold text-ink-900">{{ address.addressName || 'Siège' }}</p>
                      <p class="text-ink-600">
                        {{ address.line1 }}<br />
                        @if (address.line2) { {{ address.line2 }}<br /> }
                        {{ address.postalCode }} {{ address.city }}<br />
                        {{ address.country }}
                      </p>
                    </div>
                  }

                  <div class="rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
                    <p class="font-semibold text-ink-700">Groupe tarifaire</p>
                    <p class="mt-1">Le groupe détermine les règles de prix appliquées au compte.</p>
                    <select
                      class="input input-sm mt-2"
                      [ngModel]="user.customerGroup ?? 'B2B'"
                      (ngModelChange)="changeGroup(user, $event)"
                      [disabled]="admin.saving()"
                      [name]="'group-' + user.id"
                    >
                      <option value="B2B">B2B standard</option>
                      <option value="WHOLESALE">Grossiste</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    class="w-full rounded-xl border px-3 py-2 text-xs font-bold transition"
                    [class]="user.enabled === false ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'"
                    [disabled]="admin.saving()"
                    (click)="toggleAccess(user)"
                  >
                    <app-icon [name]="user.enabled === false ? 'check' : 'lock'" [size]="14" class="mr-1 inline" />
                    {{ user.enabled === false ? 'Réactiver le compte' : 'Suspendre l’accès' }}
                  </button>
                </div>
              </div>
            } @else {
              <div class="card p-5 text-xs leading-relaxed text-ink-500">
                <p class="section-title text-sm text-ink-900">Instruction KYB</p>
                <ol class="mt-3 space-y-2.5">
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span> Vérifiez le SIRET, la TVA et les dirigeants.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span> Passez le dossier en revue puis validez ou refusez.</li>
                  <li class="flex gap-2"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span> Activez les conditions de paiement à terme.</li>
                </ol>
                <p class="mt-3 border-t border-ink-100 pt-2 text-[10px] text-ink-400">Sélectionnez un compte pour ouvrir son dossier.</p>
              </div>
            }
          </aside>
        </div>
      }
    </div>
  `
})
export class B2bCustomersComponent {
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);

  readonly initials = initials;
  readonly money = money;
  readonly formatDate = formatDate;

  readonly filter = signal<CustomerFilter>('ALL');
  readonly search = signal('');
  readonly selected = signal<UserDto | null>(null);
  readonly companyProfile = signal<B2BCompanyProfileDto | null>(null);
  readonly companyLoading = signal(false);
  readonly kybReason = signal('');
  readonly kybNotes = signal('');

  readonly filters: Array<{ id: CustomerFilter; label: string }> = [
    { id: 'ALL', label: 'Tous' },
    { id: 'BUSINESS', label: 'Professionnels' },
    { id: 'VERIFIED', label: 'KYB validés' },
    { id: 'PENDING', label: 'À instruire' },
    { id: 'DISABLED', label: 'Suspendus' }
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
        initial: initials(`${user.firstName} ${user.lastName}`),
        companyName:
          user.companyName || user.billingAddress?.addressName || 'Société non renseignée'
      }))
      .filter((row) => {
        if (filter === 'VERIFIED' && !this.isVerified(row.kybStatus)) return false;
        if (filter === 'PENDING' && (this.isVerified(row.kybStatus) || row.kybStatus === 'REJECTED')) return false;
        if (filter === 'DISABLED' && row.user.enabled !== false) return false;
        if (!search) return true;
        const haystack = `${row.user.firstName} ${row.user.lastName} ${row.user.email} ${row.companyName} ${row.user.siret ?? ''} ${row.user.vatNumber ?? ''} ${row.user.phone ?? ''}`.toLowerCase();
        return haystack.includes(search);
      });
  });

  constructor() {
    if (this.admin.users().length === 0) this.admin.loadAll();
  }

  countFor(filter: CustomerFilter): number {
    if (filter === 'ALL' || filter === 'BUSINESS') return this.businessAccounts().length;
    if (filter === 'VERIFIED') return this.verifiedCount();
    if (filter === 'PENDING') return this.pendingCount();
    return this.disabledCount();
  }

  roleLabel(role: UserDto['role']): string {
    switch (role) {
      case 'ROLE_SUPER_ADMIN':
        return 'Super administrateur';
      case 'ROLE_ADMIN':
        return 'Administrateur';
      case 'ROLE_MODERATOR':
        return 'Modérateur';
      case 'ROLE_SUPPORT':
        return 'Support';
      default:
        return 'Client B2B';
    }
  }

  kybStatus(user: UserDto): KybStatus {
    return (user.kybStatus as KybStatus | undefined) ?? 'NOT_STARTED';
  }

  select(user: UserDto): void {
    this.selected.set(user);
    this.companyProfile.set(null);
    if (!user.id) return;
    this.companyLoading.set(true);
    this.admin.loadCompanyProfile(user.id).subscribe({
      next: (profile) => {
        this.companyProfile.set(profile);
        this.companyLoading.set(false);
      },
      error: () => this.companyLoading.set(false)
    });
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
          'Groupe tarifaire mis à jour',
          `${updated.firstName} ${updated.lastName} — ${updated.customerGroup === 'WHOLESALE' ? 'Grossiste' : 'B2B standard'}`
        );
      },
      error: (error: unknown) => this.toast.error('Mise à jour impossible', apiErrorMessage(error))
    });
  }

  setKyb(user: UserDto, status: KybStatus): void {
    if (!user.id) return;
    const id = user.id;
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
        this.toast.success('Statut KYB mis à jour', `${user.firstName} ${user.lastName} — ${stored}`);
      },
      error: (error: unknown) => this.toast.error('Mise à jour KYB impossible', apiErrorMessage(error))
    });
  }

  toggleAccess(user: UserDto): void {
    if (!user.id) return;
    this.admin.toggleUserEnabled(user.id).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.info(
          updated.enabled === false ? 'Compte suspendu' : 'Compte réactivé',
          `${updated.firstName} ${updated.lastName}`
        );
      },
      error: (error: unknown) => this.toast.error('Action impossible', apiErrorMessage(error))
    });
  }

  private isVerified(status: string): boolean {
    return status === 'VERIFIED' || status === 'APPROVED';
  }
}

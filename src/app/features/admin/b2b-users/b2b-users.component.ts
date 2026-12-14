import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate, initials } from '../../../core/utils/format';
import { UserDto } from '../../../api/models';

type AdminRole = UserDto['role'];

@Component({
  selector: 'app-b2b-users',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">Administration</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Utilisateurs &amp; rôles</h1>
        <p class="mt-1 text-sm text-ink-500">Recherchez un compte, modifiez son rôle et gérez l’accès.</p>
      </div>

      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
          <div class="flex flex-wrap gap-1.5">
            @for (r of roles; track r) {
              <button type="button" class="chip" [class.chip-active]="roleFilter() === r" (click)="roleFilter.set(r)">{{ r.replace('ROLE_', '') }}</button>
            }
          </div>
          <input class="input input-sm w-60" placeholder="Nom, e-mail…" [ngModel]="search()" (ngModelChange)="search.set($event)" name="userSearch" />
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-ink-50 text-[10px] uppercase tracking-wide text-ink-500">
              <tr>
                <th class="px-4 py-2">Utilisateur</th>
                <th class="px-4 py-2">Rôle</th>
                <th class="px-4 py-2">Statut</th>
                <th class="px-4 py-2">Créé le</th>
                <th class="px-4 py-2">Actions</th>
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
                    <select class="input input-sm" [ngModel]="u.role" (ngModelChange)="changeRole(u, $event)" [disabled]="admin.saving()" [name]="'role-' + u.id">
                      @for (r of roles; track r) {
                        <option [value]="r">{{ r }}</option>
                      }
                    </select>
                  </td>
                  <td class="px-4 py-2">
                    <span class="rounded-full px-2 py-0.5 text-[10px] font-bold" [class]="u.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'">{{ u.enabled ? 'Actif' : 'Suspendu' }}</span>
                  </td>
                  <td class="px-4 py-2 text-ink-500">{{ formatDate(u.createdAt) }}</td>
                  <td class="px-4 py-2">
                    <button class="btn-ghost text-[10px]" type="button" [disabled]="admin.saving()" (click)="toggle(u)">{{ u.enabled ? 'Suspendre' : 'Réactiver' }}</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="p-4 text-center text-ink-500">Aucun utilisateur.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class B2bUsersComponent {
  readonly admin = inject(AdminB2bService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  readonly initials = initials;
  readonly roles: AdminRole[] = ['ROLE_SUPER_ADMIN', 'ROLE_ADMIN', 'ROLE_MODERATOR', 'ROLE_SUPPORT', 'ROLE_BUSINESS'];
  readonly roleFilter = signal<'ALL' | AdminRole>('ALL');
  readonly search = signal('');
  readonly users = signal<UserDto[]>([]);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.users().filter((u) => {
      if (this.roleFilter() !== 'ALL' && u.role !== this.roleFilter()) return false;
      return !q || `${u.name} ${u.email}`.toLowerCase().includes(q);
    });
  });

  constructor() {
    this.admin.listUsersForRoles().subscribe({
      next: (res) => this.users.set(res.content ?? []),
      error: (error: unknown) => this.toast.error('Chargement impossible', apiErrorMessage(error))
    });
  }

  changeRole(user: UserDto, role: AdminRole): void {
    if (!user.id || user.role === role) return;
    this.admin.changeUserRole(user.id, role).subscribe({
      next: (updated) => {
        this.users.update((items) => items.map((u) => (u.id === updated.id ? updated : u)));
        this.toast.success('Rôle mis à jour.');
      },
      error: (error: unknown) => this.toast.error('Changement de rôle impossible', apiErrorMessage(error))
    });
  }

  toggle(user: UserDto): void {
    if (!user.id) return;
    this.admin.toggleUserEnabled(user.id).subscribe({
      next: (updated) => {
        this.users.update((items) => items.map((u) => (u.id === updated.id ? { ...u, enabled: updated.enabled } : u)));
        this.toast.success('Accès mis à jour.');
      },
      error: (error: unknown) => this.toast.error('Action impossible', apiErrorMessage(error))
    });
  }
}

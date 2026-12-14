import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { adminRoles, moderationRoles, supportRoles } from '../core/auth/role.guard';
import { AdminB2bService } from '../core/services/admin-b2b.service';
import { AuthService } from '../core/services/auth.service';
import { SiteSettingsService } from '../core/services/site-settings.service';
import { IconComponent, IconName } from '../shared/components/icon.component';
import { initials } from '../core/utils/format';

interface AdminNavItem {
  label: string;
  path: string;
  icon: IconName;
  hint: string;
  roles: string[];
}

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[16rem_1fr]">
      <!-- Sidebar -->
      <aside
        class="fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink-950 text-ink-200 transition-transform lg:static lg:translate-x-0"
        [class.-translate-x-full]="!sidebarOpen()"
      >
        <div class="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brass-400 text-ink-950">
            <app-icon name="settings" [size]="18" />
          </span>
          <div class="leading-tight">
            <p class="font-display text-sm font-black text-white">Back-office B2B</p>
            <p class="text-[10px] uppercase tracking-[0.16em] text-ink-400">{{ site.siteName() }}</p>
          </div>
          <button type="button" class="ml-auto text-ink-400 hover:text-white lg:hidden" (click)="sidebarOpen.set(false)" aria-label="Fermer">
            <app-icon name="x" [size]="18" />
          </button>
        </div>

        <nav class="flex-1 space-y-1 overflow-y-auto p-3">
          <p class="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">Pilotage commercial</p>
          @for (item of visibleNavItems(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-white/10 text-white"
              class="group flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-white/5 hover:text-white"
              (click)="sidebarOpen.set(false)"
            >
              <span class="mt-0.5 text-brass-300"><app-icon [name]="item.icon" [size]="17" /></span>
              <span class="min-w-0">
                <span class="block">{{ item.label }}</span>
                <span class="block text-[10px] font-medium text-ink-500 group-hover:text-ink-400">{{ item.hint }}</span>
              </span>
              @if (item.path.includes('quotes') && admin.pendingQuotes() > 0) {
                <span class="ml-auto rounded-full bg-brass-400 px-1.5 py-0.5 text-[10px] font-black text-ink-950">{{ admin.pendingQuotes() }}</span>
              }
            </a>
          }

          <p class="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">Boutique</p>
          <a routerLink="/" class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-white/5 hover:text-white">
            <span class="text-brass-300"><app-icon name="home" [size]="17" /></span>
            Retour au portail
          </a>
        </nav>

        <div class="border-t border-white/10 p-3">
          <div class="mb-2 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2">
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brass-400 text-[11px] font-black text-ink-950">{{ userInitials() }}</span>
            <div class="min-w-0">
              <p class="truncate text-xs font-bold text-white">{{ auth.displayName() }}</p>
              <p class="truncate text-[10px] text-ink-400">{{ roleLabel() }}</p>
            </div>
          </div>
          <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-ink-400 transition hover:bg-white/5 hover:text-white" (click)="logout()">
            <app-icon name="logout" [size]="15" /> Se déconnecter
          </button>
        </div>
      </aside>

      @if (sidebarOpen()) {
        <button type="button" class="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" (click)="sidebarOpen.set(false)" aria-label="Fermer la navigation"></button>
      }

      <!-- Contenu -->
      <div class="flex min-w-0 flex-col">
        <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button type="button" class="btn-ghost p-2 lg:hidden" (click)="sidebarOpen.set(true)" aria-label="Ouvrir la navigation">
            <app-icon name="menu" [size]="20" />
          </button>
          <div class="min-w-0">
            <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-400">Administration</p>
            <p class="truncate font-display text-sm font-bold text-ink-900">{{ headerSubtitle() }}</p>
          </div>
          <div class="ml-auto hidden items-center gap-4 text-xs text-ink-600 sm:flex">
            <span class="flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Connecté</span>
            <span class="rounded-full border border-ink-200 px-2.5 py-1 font-semibold">{{ admin.negotiatedPriceCount() }} tarifs négociés</span>
            <a routerLink="/" class="btn-outline btn-sm">Voir la boutique</a>
          </div>
        </header>
        <main class="min-w-0 flex-1 p-4 sm:p-6">
          <router-outlet />
        </main>
      </div>
    </div>
  `
})
export class AdminShellComponent {
  readonly auth = inject(AuthService);
  readonly admin = inject(AdminB2bService);
  readonly site = inject(SiteSettingsService);
  private readonly router = inject(Router);

  readonly sidebarOpen = signal(false);
  readonly userInitials = computed(() => initials(this.auth.displayName()));
  readonly roleLabel = computed(() => {
    const role = this.auth.role();
    if (role === 'ROLE_SUPER_ADMIN') return 'Super administrateur';
    if (role === 'ROLE_ADMIN') return 'Administrateur';
    if (role === 'ROLE_SUPPORT') return 'Support client';
    return 'Back-office';
  });
  readonly headerSubtitle = computed(() =>
    this.auth.isAdmin() ? 'Cockpit B2B — tarifs, comptes & devis' : 'Support — tickets & dossiers commandes'
  );
  readonly visibleNavItems = computed(() =>
    this.navItems.filter((item) => this.auth.hasAnyRole(item.roles))
  );

  readonly navItems: AdminNavItem[] = [
    { label: 'Tarification B2B', path: '/admin/pricing', roles: adminRoles, icon: 'tag', hint: 'Négociés & prix de groupe' },
    { label: 'Comptes professionnels', path: '/admin/customers', roles: adminRoles, icon: 'users', hint: 'KYB, groupes, activation' },
    { label: 'Devis clients', path: '/admin/quotes', roles: adminRoles, icon: 'file', hint: 'Chiffrage & envoi' },
    { label: 'Commandes B2B', path: '/admin/orders', roles: adminRoles, icon: 'box', hint: 'Suivi & encours' },
    { label: 'Expéditions', path: '/admin/shipments', roles: adminRoles, icon: 'truck', hint: 'Suivi transporteurs' },
    { label: 'Paiements & rapports', path: '/admin/finance', roles: adminRoles, icon: 'card', hint: 'Litiges, revenus, exports' },
    { label: 'Inventaire', path: '/admin/inventory', roles: adminRoles, icon: 'box', hint: 'Entrepôts & niveaux de stock' },
    { label: 'Taxes', path: '/admin/taxes', roles: adminRoles, icon: 'file', hint: 'Barèmes TVA par zone' },
    { label: 'Catalogue', path: '/admin/catalog', roles: adminRoles, icon: 'box', hint: 'Publication des produits' },
    { label: 'Système & modération', path: '/admin/system', roles: moderationRoles, icon: 'shield', hint: 'Santé, caches, revue' },
    { label: 'Support', path: '/admin/support', roles: supportRoles, icon: 'mail', hint: 'Tickets clients' },
    { label: 'Dossiers commandes', path: '/admin/support-orders', roles: supportRoles, icon: 'clipboard', hint: 'Remboursements & messages' },
    { label: 'Utilisateurs', path: '/admin/users', roles: adminRoles, icon: 'users', hint: 'Rôles & accès' },
    { label: 'Paramètres', path: '/admin/settings', roles: adminRoles, icon: 'settings', hint: 'Identité du site' }
  ];

  constructor() {
    this.site.load();
    if (this.auth.isAdmin()) this.admin.loadAll();
  }

  logout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigate(['/']),
      error: () => void this.router.navigate(['/'])
    });
  }
}

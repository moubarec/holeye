import { tr } from '../core/i18n/translation.service';
import { TranslatePipe } from '../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocaleService } from '../core/services/locale.service';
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
  selector: "app-admin-shell",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[16rem_1fr]">
      <!-- Sidebar -->
      <aside
        class="fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-ink-950 via-ink-950 to-[#131d2f] text-ink-200 shadow-2xl transition-transform lg:static lg:translate-x-0"
        [class.-translate-x-full]="!sidebarOpen()"
      >
        <div class="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brass-400 text-ink-950 shadow-lg ring-1 ring-brass-300/30">
            <app-icon name="settings" [size]="18" />
          </span>
          <div class="leading-tight">
            <p class="font-display text-sm font-black text-white">{{ 'Back-office B2B' | translate }}</p>
            <p class="text-[10px] uppercase tracking-[0.16em] text-ink-400">{{ site.siteName() }}</p>
          </div>
          <button type="button" class="ml-auto text-ink-400 hover:text-white lg:hidden" (click)="sidebarOpen.set(false)" [attr.aria-label]="t('Fermer')">
            <app-icon name="x" [size]="18" />
          </button>
        </div>

        <nav class="flex-1 space-y-1 overflow-y-auto p-3">
          <p class="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">{{ 'Pilotage commercial' | translate }}</p>
          @for (item of visibleNavItems(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-white/10 text-white ring-1 ring-brass-300/20 shadow-sm"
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

          <p class="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">{{ 'Boutique' | translate }}</p>
          <a routerLink="/" class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-white/5 hover:text-white">
            <span class="text-brass-300"><app-icon name="home" [size]="17" /></span>{{ 'Retour au portail' | translate }}</a>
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
            <app-icon name="logout" [size]="15" />{{ 'Se déconnecter' | translate }}</button>
        </div>
      </aside>

      @if (sidebarOpen()) {
        <button type="button" class="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" (click)="sidebarOpen.set(false)" [attr.aria-label]="t('Fermer la navigation')"></button>
      }

      <!-- Contenu -->
      <div class="flex min-w-0 flex-col">
        <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200/80 bg-white/90 px-4 shadow-sm backdrop-blur-xl sm:px-6">
          <button type="button" class="btn-ghost p-2 lg:hidden" (click)="sidebarOpen.set(true)" [attr.aria-label]="t('Ouvrir la navigation')">
            <app-icon name="menu" [size]="20" />
          </button>
          <div class="min-w-0">
            <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-400">{{ 'Administration' | translate }}</p>
            <p class="truncate font-display text-sm font-bold text-ink-900">{{ headerSubtitle() }}</p>
          </div>
          <div class="ml-auto flex items-center rounded-xl border border-ink-200 bg-ink-50 p-0.5">
            <select
              id="adminLanguageSelect"
              class="cursor-pointer rounded-lg bg-transparent px-2 py-1.5 text-[11px] font-bold text-ink-700 outline-none transition hover:bg-ink-100 focus:bg-ink-100"
              [attr.aria-label]="'shell.language' | translate"
              [ngModel]="locale.language()"
              (ngModelChange)="locale.setLanguage($event)"
              (focus)="locale.load()"
              name="adminLanguage"
            >
              @for (lang of locale.locales(); track lang.code) {
                <option [value]="lang.code">{{ lang.name }}</option>
              }
            </select>
          </div>
          <div class="hidden items-center gap-4 text-xs text-ink-600 sm:flex">
            <span class="flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>{{ 'Connecté' | translate }}</span>
            <span class="rounded-full border border-ink-200 px-2.5 py-1 font-semibold">{{ admin.negotiatedPriceCount() }} {{ 'tarifs négociés' | translate }}</span>
            <a routerLink="/" class="btn-outline btn-sm">{{ 'Voir la boutique' | translate }}</a>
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
  readonly t = tr;
  readonly auth = inject(AuthService);
  readonly admin = inject(AdminB2bService);
  readonly site = inject(SiteSettingsService);
  readonly locale = inject(LocaleService);
  private readonly router = inject(Router);

  readonly sidebarOpen = signal(false);
  readonly userInitials = computed(() => initials(this.auth.displayName()));
  readonly roleLabel = computed(() => {
    const role = this.auth.role();
    if (role === 'ROLE_SUPER_ADMIN') return tr("Super administrateur");
    if (role === 'ROLE_ADMIN') return tr("Administrateur");
    if (role === 'ROLE_SUPPORT') return tr("Support client");
    if (role === 'ROLE_MODERATOR') return tr("Modérateur");
    return tr("Back-office");
  });
  readonly headerSubtitle = computed(() =>
    this.auth.isAdmin() ? tr("Cockpit B2B — tarifs, comptes & devis") : tr("Support — tickets & dossiers commandes")
  );
  readonly visibleNavItems = computed(() =>
    this.navItems.filter((item) => this.auth.hasAnyRole(item.roles))
  );

  readonly navItems: AdminNavItem[] = [
    { label: tr("Tarification B2B"), path: '/admin/pricing', roles: adminRoles, icon: "tag", hint: tr("Négociés & prix de groupe") },
    { label: tr("Comptes professionnels"), path: '/admin/customers', roles: adminRoles, icon: "users", hint: tr("KYB, groupes, activation") },
    { label: tr("Devis clients"), path: '/admin/quotes', roles: adminRoles, icon: "file", hint: tr("Chiffrage & envoi") },
    { label: tr("Commandes B2B"), path: '/admin/orders', roles: adminRoles, icon: "box", hint: tr("Suivi & encours") },
    { label: tr("Expéditions"), path: '/admin/shipments', roles: adminRoles, icon: "truck", hint: tr("Suivi transporteurs") },
    { label: tr("Paiements & rapports"), path: '/admin/finance', roles: adminRoles, icon: "card", hint: tr("Litiges, revenus, exports") },
    { label: tr("Inventaire"), path: '/admin/inventory', roles: adminRoles, icon: "box", hint: tr("Entrepôts & niveaux de stock") },
    { label: tr("Taxes"), path: '/admin/taxes', roles: adminRoles, icon: "file", hint: tr("Barèmes TVA par zone") },
    { label: tr("Catalogue"), path: '/admin/catalog', roles: adminRoles, icon: "box", hint: tr("Publication des produits") },
    { label: tr("Système & modération"), path: '/admin/system', roles: moderationRoles, icon: "shield", hint: tr("Santé, caches, revue") },
    { label: tr("Support"), path: '/admin/support', roles: supportRoles, icon: "mail", hint: tr("Tickets clients") },
    { label: tr("Dossiers commandes"), path: '/admin/support-orders', roles: supportRoles, icon: "clipboard", hint: tr("Remboursements & messages") },
    { label: tr("Utilisateurs"), path: '/admin/users', roles: adminRoles, icon: "users", hint: tr("Rôles & accès") },
    { label: tr("Paramètres"), path: '/admin/settings', roles: adminRoles, icon: "settings", hint: tr("Identité du site") }
  ];

  constructor() {
    this.site.load();
    this.locale.load();
    // The user kept in localStorage is only a first paint: the server copy (role, name) always wins.
    if (this.auth.isAuthenticated()) this.auth.loadProfile().subscribe({ error: () => undefined });
    if (this.auth.isAdmin()) this.admin.loadAll();
  }

  logout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigate(['/']),
      error: () => void this.router.navigate(['/'])
    });
  }
}

import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { CartService } from '../core/services/cart.service';
import { CompanyProfileService } from '../core/services/company-profile.service';
import { SiteSettingsService } from '../core/services/site-settings.service';
import { UniverseService } from '../core/services/universe.service';
import { ToastService } from '../core/services/toast.service';
import { CatalogService } from '../core/services/catalog.service';
import { QuoteService } from '../core/services/quote.service';
import { environment } from '../../environments/environment';
import { IconComponent } from '../shared/components/icon.component';
import { StatusBadgeComponent } from '../shared/components/status-badge.component';
import { initials } from '../core/utils/format';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-b2b-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, IconComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col bg-ink-50">
      <!-- Bandeau légal / statut compte -->
      <div class="bg-ink-950 text-ink-100">
        <div class="container-page flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1.5 text-[11px]">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span class="flex items-center gap-1.5 font-semibold text-brass-300">
              <app-icon name="shield" [size]="13" />
              Portail professionnel — prix HT & conditions dédiées
            </span>
            @if (environment.demoMode) {
              <span class="rounded-full border border-brass-400/40 bg-brass-500/10 px-2 py-0.5 font-bold uppercase tracking-[0.1em] text-brass-300">
                Démo
              </span>
            }
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-300">
            @if (auth.isAuthenticated()) {
              <span class="flex items-center gap-1.5">
                <span class="text-ink-400">KYB</span>
                <app-status-badge kind="kyb" [status]="company.profile()?.kybStatus ?? 'NOT_STARTED'" />
              </span>
              @if (company.vatValidated()) {
                <span class="flex items-center gap-1 text-emerald-300">
                  <app-icon name="check" [size]="12" />
                  TVA VIES validée
                </span>
              } @else {
                <a routerLink="/account/company" class="flex items-center gap-1 text-brass-300 hover:text-brass-200">
                  <app-icon name="alert" [size]="12" />
                  Valider la TVA intracom.
                </a>
              }
            } @else {
              <span>Commandes réservées aux comptes pros validés</span>
            }
            <a href="mailto:pro&#64;holyeye.fr" class="hidden items-center gap-1.5 hover:text-white sm:flex">
              <app-icon name="mail" [size]="12" />
              pro&#64;holyeye.fr
            </a>
          </div>
        </div>
      </div>

      <!-- Header -->
      <header class="sticky top-0 z-40 border-b border-ink-200/80 bg-white/95 backdrop-blur">
        <div class="container-page flex h-16 items-center gap-3">
          <button type="button" class="btn-ghost -ml-2 p-2 lg:hidden" (click)="mobileOpen.set(!mobileOpen())" aria-label="Ouvrir la navigation">
            <app-icon [name]="mobileOpen() ? 'x' : 'menu'" [size]="20" />
          </button>

          <a routerLink="/" class="flex shrink-0 items-center gap-2.5" (click)="mobileOpen.set(false)">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-950 text-brass-300">
              <app-icon name="sparkles" [size]="19" />
            </span>
            <span class="leading-none">
              <span class="block font-display text-[17px] font-black tracking-tight text-ink-900">{{ site.siteName() }}</span>
              <span class="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.18em] text-ink-500 sm:block">B2B · 316L & beauty</span>
            </span>
          </a>

          <!-- Bascule univers -->
          <div class="ml-2 hidden items-center rounded-xl border border-ink-200 bg-ink-50 p-0.5 md:flex">
            @for (item of universe.universes; track item.id) {
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-[11px] font-bold transition"
                [class]="universe.universe() === item.id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'"
                (click)="switchUniverse(item.id)"
              >
                {{ item.shortLabel }}
              </button>
            }
          </div>

          <form class="ml-auto hidden min-w-0 flex-1 max-w-md items-center lg:flex" (submit)="submitSearch($event)">
            <div class="relative w-full">
              <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
                <app-icon name="search" [size]="16" />
              </span>
              <input
                type="search"
                class="input h-10 pl-9 pr-20"
                placeholder="Rechercher un produit, un SKU, une finition…"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event)"
                name="globalSearch"
              />
              <kbd class="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-ink-200 bg-ink-50 px-1.5 py-0.5 text-[10px] font-bold text-ink-400 xl:block">↵</kbd>
            </div>
          </form>

          <nav class="hidden items-center gap-0.5 xl:flex">
            <a routerLink="/catalog" routerLinkActive="bg-ink-100 text-ink-900" class="btn-ghost">Catalogue</a>
            <a routerLink="/quick-order" routerLinkActive="bg-ink-100 text-ink-900" class="btn-ghost">Commande rapide</a>
            @if (auth.isAuthenticated()) {
              <a routerLink="/account/quotes" routerLinkActive="bg-ink-100 text-ink-900" class="btn-ghost">
                Devis
                @if (quotes.pendingCount() > 0) {
                  <span class="rounded-full bg-brass-500 px-1.5 py-0.5 text-[10px] font-bold text-ink-950">{{ quotes.pendingCount() }}</span>
                }
              </a>
            }
          </nav>

          <div class="ml-auto flex items-center gap-1.5 xl:ml-0">
            <a routerLink="/quick-order" class="btn-ghost hidden p-2 sm:inline-flex" title="Commande rapide par SKU">
              <app-icon name="clipboard" [size]="18" />
            </a>
            <a routerLink="/cart" class="relative inline-flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm font-semibold text-ink-800 transition hover:border-ink-400">
              <app-icon name="cart" [size]="18" />
              <span class="hidden sm:inline">Panier</span>
              @if (cart.itemCount() > 0) {
                <span class="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brass-500 px-1 text-[10px] font-black text-ink-950">
                  {{ cart.itemCount() }}
                </span>
              }
            </a>

            @if (auth.isAuthenticated()) {
              <div class="relative">
                <button
                  type="button"
                  class="flex items-center gap-2 rounded-xl border border-transparent px-1.5 py-1.5 transition hover:border-ink-200 hover:bg-ink-50"
                  (click)="accountOpen.set(!accountOpen())"
                >
                  <span class="flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 text-[11px] font-bold text-brass-200">
                    {{ userInitials() }}
                  </span>
                  <span class="hidden text-left leading-tight md:block">
                    <span class="block max-w-28 truncate text-xs font-bold text-ink-900">{{ auth.displayName() }}</span>
                    <span class="block text-[10px] text-ink-500">{{ auth.user()?.customerGroup === 'WHOLESALE' ? 'Grossiste' : 'Compte B2B' }}</span>
                  </span>
                  <app-icon name="chevron-down" [size]="14" class="hidden text-ink-400 md:block" />
                </button>
                @if (accountOpen()) {
                  <button type="button" class="fixed inset-0 z-40 cursor-default" (click)="accountOpen.set(false)" aria-label="Fermer le menu compte"></button>
                  <div class="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-ink-200 bg-white p-1.5 shadow-lift animate-rise">
                    <div class="border-b border-ink-100 px-3 py-2">
                      <p class="truncate text-sm font-bold text-ink-900">{{ auth.displayName() }}</p>
                      <p class="truncate text-xs text-ink-500">{{ auth.user()?.email }}</p>
                    </div>
                    <a routerLink="/account/profile" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                      <app-icon name="user" [size]="16" /> Mon profil & sécurité
                    </a>
                    <a routerLink="/account/company" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                      <app-icon name="building" [size]="16" /> Profil société
                    </a>
                    <a routerLink="/account/support" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                      <app-icon name="mail" [size]="16" /> Support
                    </a>
                    <a routerLink="/account/quotes" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                      <app-icon name="file" [size]="16" /> Mes devis
                    </a>
                    <a routerLink="/account/orders" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                      <app-icon name="box" [size]="16" /> Mes commandes
                    </a>
                    @if (auth.isAdmin()) {
                      <a routerLink="/admin" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50" (click)="accountOpen.set(false)">
                        <app-icon name="settings" [size]="16" /> Back-office B2B
                      </a>
                    }
                    <div class="my-1 border-t border-ink-100"></div>
                    <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" (click)="logout()">
                      <app-icon name="logout" [size]="16" /> Se déconnecter
                    </button>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/auth/login" class="btn-primary hidden sm:inline-flex">Se connecter</a>
            }
          </div>
        </div>

        <!-- Mobile nav -->
        @if (mobileOpen()) {
          <div class="border-t border-ink-200 bg-white px-4 py-3 lg:hidden">
            <form class="mb-3 flex items-center" (submit)="submitSearch($event)">
              <div class="relative w-full">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="16" /></span>
                <input type="search" class="input h-10 pl-9" placeholder="Rechercher…" [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" name="mobileSearch" />
              </div>
            </form>
            <div class="mb-3 flex gap-1.5">
              @for (item of universe.universes; track item.id) {
                <button type="button" class="chip flex-1 justify-center" [class.chip-active]="universe.universe() === item.id" (click)="switchUniverse(item.id)">
                  {{ item.shortLabel }}
                </button>
              }
            </div>
            <nav class="grid gap-1">
              <a routerLink="/catalog" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                <app-icon name="search" [size]="17" /> Catalogue
              </a>
              <a routerLink="/quick-order" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                <app-icon name="clipboard" [size]="17" /> Commande rapide
              </a>
              <a routerLink="/cart" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                <app-icon name="cart" [size]="17" /> Panier ({{ cart.itemCount() }})
              </a>
              @if (auth.isAuthenticated()) {
                <a routerLink="/account/quotes" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                  <app-icon name="file" [size]="17" /> Mes devis
                </a>
                <a routerLink="/account/orders" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                  <app-icon name="box" [size]="17" /> Mes commandes
                </a>
                <a routerLink="/account/support" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                  <app-icon name="mail" [size]="17" /> Support
                </a>
                <a routerLink="/account/profile" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                  <app-icon name="user" [size]="17" /> Mon profil & sécurité
                </a>
                <a routerLink="/account/company" class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50" (click)="mobileOpen.set(false)">
                  <app-icon name="building" [size]="17" /> Profil société
                </a>
              } @else {
                <a routerLink="/auth/login" class="btn-primary mt-1" (click)="mobileOpen.set(false)">Se connecter</a>
              }
            </nav>
          </div>
        }
      </header>

      <main class="flex-1 pb-16">
        <router-outlet />
      </main>

      <footer class="border-t border-ink-200 bg-white">
        <div class="container-page grid gap-8 py-10 md:grid-cols-4">
          <div class="md:col-span-2">
            <div class="flex items-center gap-2">
              <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-950 text-brass-300"><app-icon name="sparkles" [size]="16" /></span>
              <span class="font-display text-base font-black text-ink-900">{{ site.siteName() }}</span>
            </div>
            <p class="mt-3 max-w-md text-sm leading-relaxed text-ink-500">
              Apprêts et fournitures en acier inoxydable 316L pour la bijouterie, consommables et outillage pour les instituts de beauté. Prix HT professionnels, TVA intracommunautaire et conformité documentaire.
            </p>
            <p class="mt-3 text-xs text-ink-400">Holyeye SAS · 12 rue de la Fabrique, 75011 Paris · RCS Paris 842 519 663</p>
          </div>
          <div>
            <p class="eyebrow">Catalogue</p>
            <ul class="mt-3 space-y-2 text-sm text-ink-600">
              <li><a routerLink="/catalog" [queryParams]="{ universe: 'jewelry' }" class="hover:text-ink-900">Apprêts & bijouterie 316L</a></li>
              <li><a routerLink="/catalog" [queryParams]="{ universe: 'beauty' }" class="hover:text-ink-900">Fournitures & beauté pro</a></li>
              <li><a routerLink="/quick-order" class="hover:text-ink-900">Commande rapide par SKU</a></li>
            </ul>
          </div>
          <div>
            <p class="eyebrow">Compte</p>
            <ul class="mt-3 space-y-2 text-sm text-ink-600">
              <li><a routerLink="/account/company" class="hover:text-ink-900">Profil société & TVA</a></li>
              <li><a routerLink="/contact" class="hover:text-ink-900">Contact support</a></li>
              <li><a routerLink="/account/quotes" class="hover:text-ink-900">Devis B2B</a></li>
              <li><a routerLink="/account/orders" class="hover:text-ink-900">Commandes & factures</a></li>
              <li><a href="mailto:pro&#64;holyeye.fr" class="hover:text-ink-900">pro&#64;holyeye.fr</a></li>
            </ul>
          </div>
        </div>
        <div class="border-t border-ink-100">
          <div class="container-page flex flex-wrap items-center justify-between gap-2 py-4 text-[11px] text-ink-400">
            <span>© {{ year }} Holyeye SAS — Tous droits réservés.</span>
            <span>Prix HT · TVA 20 % · Autoliquidation UE sur justificatif VIES</span>
          </div>
        </div>
      </footer>
    </div>
  `,
  host: { class: 'block' }
})
export class B2bShellComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly company = inject(CompanyProfileService);
  readonly site = inject(SiteSettingsService);
  readonly universe = inject(UniverseService);
  readonly quotes = inject(QuoteService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly environment = environment;
  readonly accountOpen = signal(false);
  readonly mobileOpen = signal(false);
  readonly searchQuery = signal('');
  readonly year = new Date().getFullYear();

  readonly userInitials = computed(() => initials(this.auth.displayName()));

  constructor() {
    this.site.load();
    this.cart.load();
    if (this.auth.isAuthenticated()) {
      this.company.load();
      this.company.loadAddresses();
      this.quotes.load();
      if (!this.auth.user()) {
        this.auth.loadProfile().subscribe({
          next: () => this.company.load(true),
          error: () => this.toast.error('Session expirée', 'Veuillez vous reconnecter.')
        });
      }
    }
  }

  switchUniverse(universe: 'jewelry' | 'beauty'): void {
    this.universe.setUniverse(universe);
    this.catalog.patchFilters({ universe });
    this.catalog.search();
    this.mobileOpen.set(false);
    void this.router.navigate(['/catalog']);
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    const query = this.searchQuery().trim();
    this.catalog.patchFilters({ query });
    this.catalog.search();
    this.mobileOpen.set(false);
    void this.router.navigate(['/catalog'], { queryParams: query ? { q: query } : {} });
  }

  logout(): void {
    this.accountOpen.set(false);
    this.auth.logout().subscribe({
      next: () => {
        this.cart.cart.set(null);
        this.quotes.quotes.set([]);
        this.company.profile.set(null);
        void this.router.navigate(['/']);
      },
      error: () => void this.router.navigate(['/'])
    });
  }

  @HostListener('document:keydown.escape')
  closeOverlays(): void {
    this.accountOpen.set(false);
    this.mobileOpen.set(false);
  }
}

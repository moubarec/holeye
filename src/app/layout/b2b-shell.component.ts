import { tr } from '../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { CartService } from '../core/services/cart.service';
import { CompanyProfileService } from '../core/services/company-profile.service';
import { LegalInfoService } from '../core/services/legal-info.service';
import { SiteSettingsService } from '../core/services/site-settings.service';
import { UniverseService } from '../core/services/universe.service';
import { ToastService } from '../core/services/toast.service';
import { CatalogService } from '../core/services/catalog.service';
import { QuoteService } from '../core/services/quote.service';
import { OrderService } from '../core/services/order.service';
import { LocaleService } from '../core/services/locale.service';
import { TranslationService } from '../core/i18n/translation.service';
import { TranslatePipe } from '../core/i18n/translate.pipe';
import { environment } from '../../environments/environment';
import { IconComponent } from '../shared/components/icon.component';
import { StatusBadgeComponent } from '../shared/components/status-badge.component';
import { initials } from '../core/utils/format';
import { FormsModule } from '@angular/forms';
import { CurrencyInfo, LocaleInfo } from '../api/models';

@Component({
  selector: "app-b2b-shell",
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, IconComponent, StatusBadgeComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col bg-ink-50">
      <a href="#main-content" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white">
        {{ 'Aller au contenu' | translate }}
      </a>
      <!-- Bandeau légal / statut compte -->
      <div class="topbar border-b border-white/5 text-ink-100">
        <div class="container-page flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1.5 text-[11px]">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span class="flex items-center gap-1.5 font-semibold text-brass-300">
              <app-icon name="shield" [size]="13" />
              {{ 'shell.b2b_portal' | translate }}
            </span>
            @if (environment.demoMode) {
              <span class="rounded-full border border-brass-400/40 bg-brass-500/10 px-2 py-0.5 font-bold uppercase tracking-[0.1em] text-brass-300">
                {{ 'shell.demo' | translate }}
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
                  {{ 'shell.validated_vat' | translate }}
                </span>
              } @else {
                <a routerLink="/account/company" class="flex items-center gap-1 text-brass-300 hover:text-brass-200">
                  <app-icon name="alert" [size]="12" />
                  {{ 'shell.validate_vat' | translate }}
                </a>
              }
            } @else {
              <span>{{ 'shell.accounts_only' | translate }}</span>
            }
            <a [href]="'mailto:' + ('shell.support_mail' | translate)" class="hidden items-center gap-1.5 hover:text-white sm:flex">
              <app-icon name="mail" [size]="12" />
              {{ 'shell.support_mail' | translate }}
            </a>
          </div>
        </div>
      </div>

      <!-- Header -->
      <header class="sticky top-0 z-40 border-b border-white/10 bg-ink-950/95 text-white shadow-[0_18px_42px_-28px_rgba(2,6,23,0.95)] backdrop-blur-xl">
        <div class="container-page flex h-16 items-center gap-3">
          <button type="button" class="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:bg-white/10 lg:hidden" (click)="mobileOpen.set(!mobileOpen())" [attr.aria-label]="'Ouvrir la navigation' | translate">
            <app-icon [name]="mobileOpen() ? 'x' : 'menu'" [size]="20" />
          </button>

          <a routerLink="/" class="flex shrink-0 items-center gap-2.5" (click)="mobileOpen.set(false)">
            <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brass-300 via-brass-400 to-brass-600 text-ink-950 shadow-[0_10px_24px_-12px_rgba(192,134,63,0.9)] ring-1 ring-brass-200/60">
              <app-icon name="sparkles" [size]="20" />
            </span>
            <span class="leading-none">
              <span class="block font-display text-[17px] font-black tracking-tight text-white">{{ site.siteName() }}</span>
              <span class="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.18em] text-ink-400 sm:block">{{ 'site.header_subline' | translate }}</span>
            </span>
          </a>

          <!-- Bascule univers -->
          <div class="ml-2 hidden items-center rounded-xl border border-white/10 bg-white/5 p-0.5 md:flex">
            @for (item of universe.universes(); track item.id) {
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-[11px] font-bold transition"
                [class]="universe.universe() === item.id ? 'bg-brass-300 text-ink-950 shadow-sm' : 'text-ink-300 hover:bg-white/10 hover:text-white'"
                (click)="switchUniverse(item.id)"
              >
                {{ 'universe.' + item.id + '.short_label' | translate }}
              </button>
            }
          </div>

          <!-- Langue / devise -->
          <div class="ml-2 hidden items-center rounded-xl border border-white/10 bg-white/5 p-0.5 md:flex">
            <select
              id="languageSelect"
              class="cursor-pointer rounded-lg bg-transparent px-2 py-1.5 text-[11px] font-bold text-ink-200 outline-none transition hover:bg-white/10 focus:bg-white/10 [&>option]:text-ink-900"
              [attr.aria-label]="'shell.language' | translate"
              [ngModel]="locale.language()"
              (ngModelChange)="switchLanguage($event)"
              (focus)="locale.load()"
              name="language"
            >
              @for (lang of locale.locales(); track lang.code) {
                <option [value]="lang.code">{{ lang.name }}</option>
              }
            </select>
            <select
              id="currencySelect"
              class="ml-1 cursor-pointer rounded-lg bg-transparent px-2 py-1.5 text-[11px] font-bold text-ink-700 outline-none transition hover:bg-ink-100 focus:bg-ink-100"
              [attr.aria-label]="'shell.currency' | translate"
              [ngModel]="locale.currency()"
              (ngModelChange)="switchCurrency($event)"
              (focus)="locale.load()"
              name="currency"
            >
              @for (curr of locale.currencies(); track curr.code) {
                <option [value]="curr.code">{{ curr.code }} {{ curr.symbol }}</option>
              }
            </select>
          </div>

          <form class="ml-auto hidden min-w-[11rem] flex-1 max-w-md items-center lg:flex" (submit)="submitSearch($event)">
            <div class="relative w-full">
              <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
                <app-icon name="search" [size]="16" />
              </span>
              <input
                type="search"
                class="input h-10 border-white/10 bg-white/10 pl-9 pr-9 text-white placeholder:text-ink-400 shadow-inner focus:border-brass-400/60 focus:bg-white/15 focus:ring-brass-400/20"
                [placeholder]="'Rechercher…' | translate"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event)"
                name="globalSearch"
              />
              <kbd class="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-ink-400 2xl:block">↵</kbd>
            </div>
          </form>

          <nav class="hidden items-center gap-1 xl:flex">
            <a routerLink="/catalog" routerLinkActive="nav-link-active" class="nav-link">{{ 'shell.catalogue' | translate }}</a>
            <a routerLink="/quick-order" routerLinkActive="nav-link-active" class="nav-link">{{ 'shell.quick_order' | translate }}</a>
            @if (auth.isAuthenticated()) {
              <a routerLink="/account/quotes" routerLinkActive="nav-link-active" class="nav-link">
                {{ 'shell.quotes' | translate }}
                @if (quotes.pendingCount() > 0) {
                  <span class="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-brass-500 px-1.5 py-0.5 text-[10px] font-bold text-ink-950">{{ quotes.pendingCount() }}</span>
                }
              </a>
            }
          </nav>

          <div class="ml-auto flex items-center gap-1.5 xl:ml-0">
            <a routerLink="/quick-order" class="hidden h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink-200 transition hover:border-white/20 hover:bg-white/10 hover:text-white sm:inline-flex xl:hidden" [title]="'Commande rapide par SKU' | translate">
              <app-icon name="clipboard" [size]="18" />
            </a>
            <a routerLink="/cart" class="relative inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:border-brass-300/50 hover:bg-white/10 hover:shadow-md">
              <app-icon name="cart" [size]="18" />
              <span class="hidden sm:inline">{{ 'shell.cart' | translate }}</span>
              @if (cart.itemCount() > 0) {
                <span class="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brass-400 px-1 text-[10px] font-black text-ink-950 shadow-sm ring-2 ring-ink-950">
                  {{ cart.itemCount() }}
                </span>
              }
            </a>

            @if (auth.isAuthenticated()) {
              <div class="relative">
                <button
                  type="button"
                  class="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-1.5 py-1.5 transition hover:border-white/20 hover:bg-white/10 md:gap-2"
                  (click)="accountOpen.set(!accountOpen())"
                  [attr.aria-expanded]="accountOpen()"
                  aria-haspopup="menu"
                  [attr.aria-label]="'shell.my_profile' | translate"
                >
                  <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brass-300 text-[11px] font-bold text-ink-950 shadow-sm">
                    {{ userInitials() }}
                  </span>
                  <span class="hidden text-left leading-tight md:block">
                    <span class="block max-w-28 truncate text-xs font-bold text-white">{{ auth.displayName() }}</span>
                    <span class="block text-[10px] text-ink-400">{{ auth.user()?.customerGroup === 'WHOLESALE' ? ('account.customer_group_wholesale' | translate) : ('account.customer_group_b2b' | translate) }}</span>
                  </span>
                  <app-icon name="chevron-down" [size]="14" class="text-ink-300 transition" [class.rotate-180]="accountOpen()" />
                </button>
                @if (accountOpen()) {
                  <button type="button" class="fixed inset-0 z-40 cursor-default" (click)="accountOpen.set(false)" [attr.aria-label]="'Fermer le menu compte' | translate"></button>
                  <div class="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-ink-200/80 bg-white/95 p-1.5 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-xl animate-rise">
                    <div class="border-b border-ink-100 px-3 py-2">
                      <p class="truncate text-sm font-bold text-ink-900">{{ auth.displayName() }}</p>
                      <p class="truncate text-xs text-ink-500">{{ auth.user()?.email }}</p>
                      <p class="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-brass-700">{{ auth.user()?.customerGroup === 'WHOLESALE' ? ('account.customer_group_wholesale' | translate) : ('account.customer_group_b2b' | translate) }}</p>
                    </div>
                    <a routerLink="/account/profile" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                      <app-icon name="user" [size]="16" /> {{ 'shell.my_profile' | translate }}
                    </a>
                    <a routerLink="/account/company" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                      <app-icon name="building" [size]="16" /> {{ 'shell.company_profile' | translate }}
                    </a>
                    <a routerLink="/account/support" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                      <app-icon name="mail" [size]="16" /> {{ 'shell.support' | translate }}
                    </a>
                    <a routerLink="/account/quotes" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                      <app-icon name="file" [size]="16" /> {{ 'shell.my_quotes' | translate }}
                    </a>
                    <a routerLink="/account/orders" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                      <app-icon name="box" [size]="16" /> {{ 'shell.my_orders' | translate }}
                    </a>
                    @if (auth.isAdmin()) {
                      <a routerLink="/admin" class="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-900" (click)="accountOpen.set(false)">
                        <app-icon name="settings" [size]="16" /> {{ 'shell.back_office' | translate }}
                      </a>
                    }
                    <div class="my-1 border-t border-ink-100"></div>
                    <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" (click)="logout()">
                      <app-icon name="logout" [size]="16" /> {{ 'shell.logout' | translate }}
                    </button>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/auth/register" class="btn hidden border border-white/15 bg-white/5 px-3 py-2 text-white hover:border-white/25 hover:bg-white/10 sm:inline-flex">{{ 'Créer un compte' | translate }}</a>
              <a routerLink="/auth/login" class="btn-accent hidden px-3 py-2 sm:inline-flex">{{ 'shell.login' | translate }}</a>
              <!-- Mobile : une icône utilisateur ouvre les deux actions -->
              <div class="relative sm:hidden">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-white transition hover:bg-white/10"
                  (click)="accountOpen.set(!accountOpen())"
                  [attr.aria-expanded]="accountOpen()"
                  aria-haspopup="menu"
                  [attr.aria-label]="'shell.login' | translate"
                >
                  <app-icon name="user" [size]="18" />
                  <app-icon name="chevron-down" [size]="14" class="text-ink-300 transition" [class.rotate-180]="accountOpen()" />
                </button>
                @if (accountOpen()) {
                  <button type="button" class="fixed inset-0 z-40 cursor-default" (click)="accountOpen.set(false)" [attr.aria-label]="'Fermer le menu compte' | translate"></button>
                  <div class="absolute right-0 z-50 mt-2 grid w-56 gap-2 rounded-xl border border-ink-200 bg-white p-3 shadow-lg" role="menu">
                    <a routerLink="/auth/login" class="btn-primary justify-center" role="menuitem" (click)="accountOpen.set(false)">{{ 'shell.login' | translate }}</a>
                    <a routerLink="/auth/register" class="btn-outline justify-center" role="menuitem" (click)="accountOpen.set(false)">{{ 'Créer un compte' | translate }}</a>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Mobile nav -->
        @if (mobileOpen()) {
          <div class="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-ink-200 bg-white/95 px-4 py-4 shadow-lift backdrop-blur-xl lg:hidden">
            <form class="mb-3 flex items-center" (submit)="submitSearch($event)">
              <div class="relative w-full">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><app-icon name="search" [size]="16" /></span>
                <input type="search" class="input h-10 pl-9" [placeholder]="'Rechercher…' | translate" [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" name="mobileSearch" />
              </div>
            </form>
            <div class="mb-3 flex gap-1.5">
              @for (item of universe.universes(); track item.id) {
                <button type="button" class="chip flex-1 justify-center" [class.chip-active]="universe.universe() === item.id" (click)="switchUniverse(item.id)">
                  {{ 'universe.' + item.id + '.short_label' | translate }}
                </button>
              }
            </div>
            <div class="mb-3 grid grid-cols-2 gap-2">
              <select
                class="input h-9 cursor-pointer text-xs font-semibold"
                [attr.aria-label]="'shell.language' | translate"
                [ngModel]="locale.language()"
                (ngModelChange)="switchLanguage($event)"
                (focus)="locale.load()"
                name="mobileLanguage"
              >
                @for (lang of locale.locales(); track lang.code) {
                  <option [value]="lang.code">{{ lang.name }}</option>
                }
              </select>
              <select
                class="input h-9 cursor-pointer text-xs font-semibold"
                [attr.aria-label]="'shell.currency' | translate"
                [ngModel]="locale.currency()"
                (ngModelChange)="switchCurrency($event)"
                (focus)="locale.load()"
                name="mobileCurrency"
              >
                @for (curr of locale.currencies(); track curr.code) {
                  <option [value]="curr.code">{{ curr.code }} {{ curr.symbol }}</option>
                }
              </select>
            </div>
            <nav class="grid gap-1">
              <a routerLink="/catalog" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                <app-icon name="search" [size]="17" /> {{ 'shell.catalogue' | translate }}
              </a>
              <a routerLink="/quick-order" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                <app-icon name="clipboard" [size]="17" /> {{ 'shell.quick_order' | translate }}
              </a>
              <a routerLink="/cart" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                <app-icon name="cart" [size]="17" /> {{ 'shell.cart' | translate }} ({{ cart.itemCount() }})
              </a>
              @if (auth.isAuthenticated()) {
                <a routerLink="/account/quotes" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                  <app-icon name="file" [size]="17" /> {{ 'shell.my_quotes' | translate }}
                </a>
                <a routerLink="/account/orders" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                  <app-icon name="box" [size]="17" /> {{ 'shell.my_orders' | translate }}
                </a>
                <a routerLink="/account/support" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                  <app-icon name="mail" [size]="17" /> {{ 'shell.support' | translate }}
                </a>
                <a routerLink="/account/profile" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                  <app-icon name="user" [size]="17" /> {{ 'shell.my_profile' | translate }}
                </a>
                <a routerLink="/account/company" class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-800 transition hover:bg-ink-50 hover:text-ink-900" (click)="mobileOpen.set(false)">
                  <app-icon name="building" [size]="17" /> {{ 'shell.company_profile' | translate }}
                </a>
              } @else {
                <a routerLink="/auth/login" class="btn-primary mt-1" (click)="mobileOpen.set(false)">{{ 'shell.login' | translate }}</a>
                <a routerLink="/auth/register" class="btn-outline" (click)="mobileOpen.set(false)">{{ 'Créer un compte' | translate }}</a>
              }
            </nav>
          </div>
        }
      </header>

      <main id="main-content" class="flex-1 pb-8">
        <router-outlet />
      </main>

      <footer class="border-t border-white/5 bg-gradient-to-b from-ink-950 via-ink-950 to-[#0d1524] text-ink-300">
        <div class="container-page grid gap-8 py-10 md:grid-cols-4">
          <div class="md:col-span-2">
            <div class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brass-300 to-brass-500 text-ink-950 shadow-md ring-1 ring-brass-200/40"><app-icon name="sparkles" [size]="17" /></span>
              <span class="font-display text-base font-black tracking-tight text-white">{{ site.siteName() }}</span>
            </div>
            <p class="mt-3 max-w-md text-sm leading-relaxed text-ink-400">{{ 'site.footer_description' | translate }}</p>
            <p class="mt-3 text-xs text-ink-500">{{ site.legalName() }}@if (legalInfo.companyLine()) { · {{ legalInfo.companyLine() }} }</p>
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-brass-300">{{ 'Catalogue' | translate }}</p>
            <ul class="mt-3 space-y-2 text-sm text-ink-400">
              <li><a routerLink="/catalog" [queryParams]="{ universe: 'jewelry' }" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'universe.jewelry.label' | translate }}</a></li>
              <li><a routerLink="/catalog" [queryParams]="{ universe: 'beauty' }" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'universe.beauty.label' | translate }}</a></li>
              <li><a routerLink="/quick-order" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Commande rapide par SKU' | translate }}</a></li>
            </ul>
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-brass-300">{{ 'Compte' | translate }}</p>
            <ul class="mt-3 space-y-2 text-sm text-ink-400">
              <li><a routerLink="/account/company" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Profil société & TVA' | translate }}</a></li>
              <li><a routerLink="/contact" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Contact support' | translate }}</a></li>
              <li><a routerLink="/account/quotes" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Devis B2B' | translate }}</a></li>
              <li><a routerLink="/account/orders" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Commandes & factures' | translate }}</a></li>
              <li><a [href]="'mailto:' + ('shell.support_mail' | translate)" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'shell.support_mail' | translate }}</a></li>
            </ul>
          </div>
        </div>
        <div class="border-t border-white/10">
          <div class="container-page flex flex-wrap items-center justify-between gap-3 py-4 text-[11px] text-ink-500">
            <span>© {{ year }} {{ site.legalName() }} - {{ 'Tous droits réservés.' | translate }}</span>
            <nav class="flex flex-wrap gap-x-4 gap-y-1" [attr.aria-label]="'Informations légales' | translate">
              <a routerLink="/legal/mentions" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Mentions légales' | translate }}</a>
              <a routerLink="/legal/cgv" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'CGV' | translate }}</a>
              <a routerLink="/legal/confidentialite" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Confidentialité' | translate }}</a>
              <a routerLink="/legal/cookies" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Cookies' | translate }}</a>
              <a routerLink="/legal/accessibilite" class="transition hover:text-white hover:underline hover:underline-offset-4">{{ 'Accessibilité' | translate }}</a>
            </nav>
            <span>{{ 'site.footer_vat_note' | translate }}</span>
          </div>
        </div>
      </footer>
    </div>
  `,
  host: { class: "block" }
})
export class B2bShellComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly company = inject(CompanyProfileService);
  readonly site = inject(SiteSettingsService);
  readonly legalInfo = inject(LegalInfoService);
  readonly universe = inject(UniverseService);
  readonly quotes = inject(QuoteService);
  private readonly orders = inject(OrderService);
  readonly locale = inject(LocaleService);
  readonly translation = inject(TranslationService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly environment = environment;
  readonly accountOpen = signal(false);
  readonly mobileOpen = signal(false);
  readonly searchQuery = signal('');
  readonly year = new Date().getFullYear();

  readonly userInitials = computed(() => initials(this.auth.displayName()));

  /** Picks up cart changes made from another device when the tab becomes active again. */
  @HostListener('document:visibilitychange')
  @HostListener('window:focus')
  onTabActive(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && this.auth.isAuthenticated()) {
      this.cart.refreshQuietly();
      this.company.refreshQuietly();
      this.orders.refreshQuietly();
      this.quotes.refreshQuietly();
    }
  }

  constructor() {
    // Light polling while the tab is visible: a cart paid or emptied elsewhere updates by itself.
    const cartPoll = setInterval(() => this.onTabActive(), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(cartPoll));
    this.site.load();
    this.legalInfo.load();
    this.cart.load();
    this.locale.load();
    if (this.auth.isAuthenticated()) {
      this.company.load();
      this.company.loadAddresses();
      this.quotes.load();
      // The user kept in the browser (localStorage) is only a first paint: the server copy always wins.
      const hadStoredUser = Boolean(this.auth.user());
      this.auth.loadProfile().subscribe({
        next: () => this.company.load(true),
        error: () => {
          if (!hadStoredUser) this.toast.error(tr("Session expirée"), tr("Veuillez vous reconnecter."));
        }
      });
    }
  }

  switchLanguage(code: string): void {
    this.locale.setLanguage(code);
    this.mobileOpen.set(false);
    this.accountOpen.set(false);
  }

  switchCurrency(code: string): void {
    this.locale.setCurrency(code);
    this.catalog.patchFilters({});
    this.catalog.search();
    this.mobileOpen.set(false);
    this.accountOpen.set(false);
  }

  switchUniverse(universe: "jewelry" | "beauty"): void {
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

  @HostListener("document:keydown.escape")
  closeOverlays(): void {
    this.accountOpen.set(false);
    this.mobileOpen.set(false);
  }
}

import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { safeReturnUrl } from '../../core/utils/safe-url';
import { environment } from '../../../environments/environment';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: "app-login",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid min-h-screen bg-ink-50 lg:grid-cols-[1.05fr_1fr]">
      <!-- Panneau marque -->
      <section class="relative hidden overflow-hidden bg-ink-950 p-12 text-white lg:flex lg:flex-col">
        <div class="absolute inset-0 opacity-[0.09] bg-grid-fade [background-size:32px_32px]"></div>
        <div class="absolute -right-24 top-10 h-72 w-72 rounded-full bg-brass-500/20 blur-3xl"></div>
        <div class="absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-steel-500/20 blur-3xl"></div>

        <a routerLink="/" class="relative flex items-center gap-3">
          <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brass-400 text-ink-950">
            <app-icon name="sparkles" [size]="21" />
          </span>
          <span class="leading-none">
            <span class="block font-display text-lg font-black">{{ 'site.brand_login' | translate }}</span>
            <span class="mt-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-ink-400">{{ 'site.portal_b2b' | translate }}</span>
          </span>
        </a>

        <div class="relative mt-auto max-w-lg">
          <p class="eyebrow text-brass-300">{{ 'login.eyebrow' | translate }}</p>
          <h1 class="mt-3 font-display text-4xl font-black leading-[1.05] tracking-tight">{{ 'login.headline' | translate }}</h1>
          <p class="mt-4 text-sm leading-relaxed text-ink-300">{{ 'login.description' | translate }}</p>

          <div class="mt-8 grid grid-cols-3 gap-3">
            <div class="stat-card">
              <p class="font-display text-xl font-black text-brass-300">{{ 'login.stat.steel_value' | translate }}</p>
              <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'login.stat.steel_label' | translate }}</p>
            </div>
            <div class="rounded-xl border border-white/10 bg-white/5 p-3">
              <p class="font-display text-xl font-black text-brass-300">{{ 'login.stat.reach_value' | translate }}</p>
              <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'login.stat.reach_label' | translate }}</p>
            </div>
            <div class="rounded-xl border border-white/10 bg-white/5 p-3">
              <p class="font-display text-xl font-black text-brass-300">{{ 'login.stat.vies_value' | translate }}</p>
              <p class="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-ink-400">{{ 'login.stat.vies_label' | translate }}</p>
            </div>
          </div>
        </div>

        <div class="relative mt-10 flex items-center gap-6 border-t border-white/10 pt-5 text-[11px] text-ink-400">
          <span class="flex items-center gap-1.5"><app-icon name="shield" [size]="13" />{{ 'login.trust.eu' | translate }}</span>
          <span class="flex items-center gap-1.5"><app-icon name="truck" [size]="13" />{{ 'shipping.express' | translate }}</span>
        </div>
      </section>

      <!-- Formulaire -->
      <section class="relative flex items-center justify-center px-5 py-10 sm:px-10">
        <div class="relative w-full max-w-md rounded-3xl border border-ink-200/70 bg-white/90 p-6 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
          <a routerLink="/" class="btn-outline btn-sm mb-6 lg:hidden">
            <app-icon name="arrow-right" [size]="15" class="rotate-180" />{{ 'Retour à la boutique' | translate }}</a>

          <div class="mb-7">
            <p class="eyebrow">{{ mfaStep() ? t('Vérification en deux étapes') : t('Connexion') }}</p>
            <h2 class="mt-2 font-display text-2xl font-black tracking-tight text-ink-900">
              {{ mfaStep() ? t('Saisissez votre code TOTP') : t('Accédez à votre espace pro') }}
            </h2>
            <p class="mt-1.5 text-sm text-ink-500">
              {{ mfaStep()
                ? t('Ouvrez votre application d’authentification et renseignez le code à 6 chiffres.')
                : t('Identifiez-vous avec votre adresse professionnelle et votre mot de passe.') }}
            </p>
          </div>

          @if (!mfaStep()) {
            <form class="space-y-4" (submit)="submit($event)">
              <div>
                <label class="label" for="email">{{ 'Adresse e-mail professionnelle' | translate }}</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autocomplete="username"
                  class="input"
                  [placeholder]="'login.email_placeholder' | translate"
                  [ngModel]="email()"
                  (ngModelChange)="email.set($event)"
                  required
                />
              </div>
              <div>
                <div class="flex items-center justify-between">
                  <label class="label mb-1.5" for="password">{{ 'Mot de passe' | translate }}</label>
                  <div class="flex items-center gap-3">
                    <a routerLink="/auth/forgot-password" class="text-[11px] font-semibold text-ink-500 hover:text-ink-900">{{ 'Mot de passe oublié' | translate }}</a>
                    <button type="button" class="text-[11px] font-semibold text-ink-500 hover:text-ink-900" (click)="showPassword.set(!showPassword())">
                      {{ showPassword() ? t('Masquer') : t('Afficher') }}
                    </button>
                  </div>
                </div>
                <input
                  id="password"
                  name="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  class="input"
                  placeholder="••••••••"
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  required
                />
              </div>

              @if (error()) {
                <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                  <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                  <span>{{ error() }}</span>
                </div>
              }

              <button type="submit" class="btn-primary w-full py-3" [disabled]="submitting()">
                @if (submitting()) {
                  <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                  {{ 'login.submitting' | translate }}
                } @else {
                  {{ 'login.submit' | translate }}
                  <app-icon name="arrow-right" [size]="16" />
                }
              </button>
            </form>

            @if (environment.demoMode) {
              <div class="mt-6 rounded-xl border border-brass-200 bg-brass-50 p-3.5">
                <p class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-brass-800">
                  <app-icon name="sparkles" [size]="13" />{{ 'Comptes de démonstration' | translate }}</p>
                <div class="mt-2 grid gap-1.5">
                  <button type="button" class="flex items-center justify-between rounded-lg bg-white px-2.5 py-2 text-left text-xs transition hover:bg-brass-100" (click)="fillDemo(false)">
                    <span>
                      <span class="block font-semibold text-ink-900">{{ 'Compte acheteur B2B' | translate }}</span>
                      <span class="block text-[10px] text-ink-500">{{ environment.demoEmail }}</span>
                    </span>
                    <span class="font-mono text-[10px] text-ink-500">{{ environment.demoPassword }}</span>
                  </button>
                  <button type="button" class="flex items-center justify-between rounded-lg bg-white px-2.5 py-2 text-left text-xs transition hover:bg-brass-100" (click)="fillDemo(true)">
                    <span>
                      <span class="block font-semibold text-ink-900">{{ 'Compte administrateur' | translate }}</span>
                      <span class="block text-[10px] text-ink-500">{{ environment.demoAdminEmail }}</span>
                    </span>
                    <span class="font-mono text-[10px] text-ink-500">{{ environment.demoAdminPassword }}</span>
                  </button>
                </div>
              </div>
            }
          } @else {
            <form class="space-y-4" (submit)="submitMfa($event)">
              <div>
                <label class="label" for="code">{{ 'Code d’authentification' | translate }}</label>
                <input
                  id="code"
                  name="code"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  class="input text-center font-mono text-lg tracking-[0.4em]"
                  placeholder="000000"
                  maxlength="6"
                  [ngModel]="code()"
                  (ngModelChange)="code.set($event)"
                  required
                />
              </div>

              @if (error()) {
                <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                  <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                  <span>{{ error() }}</span>
                </div>
              }

              <button type="submit" class="btn-primary w-full py-3" [disabled]="submitting()">
                @if (submitting()) {
                  <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                  {{ 'login.mfa_submitting' | translate }}
                } @else {
                  {{ 'login.mfa_submit' | translate }}
                  <app-icon name="check" [size]="16" />
                }
              </button>
              <button type="button" class="btn-ghost w-full" (click)="backToCredentials()">
                <app-icon name="arrow-right" [size]="15" class="rotate-180" />{{ 'Revenir à la connexion' | translate }}</button>
            </form>
          }

          <div class="mt-6 space-y-2 text-center text-xs text-ink-500">
            <p>{{ 'Pas encore de compte professionnel ?' | translate }}<a routerLink="/auth/register" class="link">{{ 'Créer un compte' | translate }}</a></p>
            <p><a routerLink="/auth/mfa-reset" class="link">{{ 'Problème avec la double authentification ?' | translate }}</a></p>
            <p><a routerLink="/verify-email" class="link">{{ 'Renvoyer un e-mail de vérification' | translate }}</a></p>
          </div>
        </div>
      </section>
    </div>
  `
})
export class LoginComponent {
  readonly t = tr;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly environment = environment;
  readonly email = signal(environment.demoMode ? environment.demoEmail : '');
  readonly password = signal(environment.demoMode ? environment.demoPassword : '');
  readonly code = signal('');
  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly mfaStep = signal(false);
  private mfaToken: string | undefined;

  fillDemo(admin: boolean): void {
    this.email.set(admin ? environment.demoAdminEmail : environment.demoEmail);
    this.password.set(admin ? environment.demoAdminPassword : environment.demoPassword);
    this.error.set(null);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    this.error.set(null);

    const email = this.email().trim();
    const password = this.password();
    if (!email || !password) {
      this.error.set(tr("Renseignez votre adresse e-mail et votre mot de passe."));
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      this.error.set(tr("Cette adresse e-mail n’est pas valide."));
      return;
    }

    this.submitting.set(true);
    this.auth.login(email, password).subscribe({
      next: (outcome) => {
        if (outcome.mfaRequired) {
          this.mfaToken = outcome.mfaToken;
          this.mfaStep.set(true);
          this.submitting.set(false);
          return;
        }
        this.completeLogin();
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, tr("Connexion impossible. Vérifiez vos identifiants.")));
        this.submitting.set(false);
      }
    });
  }

  submitMfa(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (!this.mfaToken) {
      this.error.set(tr("Jeton MFA absent. Recommencez la connexion."));
      return;
    }
    const code = this.code().trim();
    if (!/^\d{6}$/.test(code)) {
      this.error.set(tr("Saisissez le code à 6 chiffres de votre application d’authentification."));
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.verifyMfaLogin(this.mfaToken, code).subscribe({
      next: () => this.completeLogin(),
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, tr("Code invalide ou expiré.")));
        this.submitting.set(false);
      }
    });
  }

  backToCredentials(): void {
    this.mfaStep.set(false);
    this.code.set('');
    this.error.set(null);
  }

  private completeLogin(): void {
    this.auth.loadProfile().subscribe({
      next: () => {
        const returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        const target = returnUrl ?? (this.auth.isAdmin() ? '/admin' : '/');
        this.toast.success(tr("Bienvenue"), tr("Votre espace professionnel est prêt."));
        void this.router.navigateByUrl(target);
      },
      error: () => {
        this.submitting.set(false);
        const target = this.auth.isAdmin() ? '/admin' : '/';
        void this.router.navigateByUrl(target);
      }
    });
  }
}

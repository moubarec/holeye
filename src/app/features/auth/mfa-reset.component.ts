import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: "app-mfa-reset",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <section class="w-full max-w-md rounded-3xl border border-ink-200/70 bg-white/90 p-7 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
        <p class="eyebrow">{{ 'Sécurité' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Réinitialiser l’authentification 2FA' | translate }}</h1>

        @if (token) {
          @if (confirmed()) {
            <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{{ 'La 2FA a été réinitialisée. Reconnectez-vous puis reconfigurez-la.' | translate }}</div>
            <a class="btn-primary mt-6 w-full" routerLink="/auth/login">{{ 'Se connecter' | translate }}</a>
          } @else {
            <p class="mt-3 text-sm text-ink-600">{{ 'Confirmez la réinitialisation de votre 2FA avec ce lien sécurisé.' | translate }}</p>
            @if (error()) { <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error() }}</p> }
            <button class="btn-primary mt-6 w-full" type="button" [disabled]="submitting()" (click)="confirm()">
              {{ submitting() ? t('Confirmation…') : t('Confirmer la réinitialisation 2FA') }}
            </button>
          }
        } @else if (sent()) {
          <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{{ 'Si les identifiants sont valides, un e-mail de réinitialisation 2FA a été envoyé.' | translate }}</div>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">{{ 'Retour à la connexion' | translate }}</a>
        } @else {
          <p class="mt-2 text-sm text-ink-600">{{ 'Perdu l’accès à votre application d’authentification ? Demandez un lien de réinitialisation.' | translate }}</p>
          <form class="mt-6 space-y-4" (submit)="request($event)">
            <div>
              <label class="label" for="email">{{ 'Adresse e-mail' | translate }}</label>
              <input id="email" name="email" type="email" class="input" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
            </div>
            <div>
              <label class="label" for="password">{{ 'Mot de passe' | translate }}</label>
              <input id="password" name="password" type="password" class="input" [ngModel]="password()" (ngModelChange)="password.set($event)" required />
            </div>
            @if (error()) {
              <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                <span>{{ error() }}</span>
              </div>
            }
            <button class="btn-primary w-full" type="submit" [disabled]="submitting()">{{ submitting() ? t('Envoi…') : t('Envoyer le lien') }}</button>
          </form>
          <p class="mt-5 text-center text-xs text-ink-500"><a routerLink="/auth/login" class="link">{{ 'Retour à la connexion' | translate }}</a></p>
        }
      </section>
    </main>
  `
})
export class MfaResetComponent {
  readonly t = tr;
  private readonly auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly email = signal('');
  readonly password = signal('');
  readonly submitting = signal(false);
  readonly sent = signal(false);
  readonly confirmed = signal(false);
  readonly error = signal<string | null>(null);

  request(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);
    this.auth.requestMfaReset(this.email().trim(), this.password()).subscribe({
      next: () => { this.sent.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Impossible d’envoyer la demande."))); this.submitting.set(false); }
    });
  }

  confirm(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);
    this.auth.confirmMfaReset(this.token).subscribe({
      next: () => { this.confirmed.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Lien invalide ou expiré."))); this.submitting.set(false); }
    });
  }
}

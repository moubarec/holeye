import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: "app-forgot-password",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <section class="w-full max-w-md rounded-3xl border border-ink-200/70 bg-white/90 p-7 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
        <p class="eyebrow">{{ 'Connexion' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Réinitialiser le mot de passe' | translate }}</h1>
        <p class="mt-2 text-sm text-ink-600">{{ 'Saisissez votre e-mail professionnel. Si un compte existe, un lien de réinitialisation sera envoyé.' | translate }}</p>

        @if (sent()) {
          <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{{ 'Si un compte correspond à' | translate }}<strong>{{ email() }}</strong>{{ ', un e-mail de réinitialisation a été envoyé.' | translate }}</div>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">{{ 'Retour à la connexion' | translate }}</a>
        } @else {
          <form class="mt-6 space-y-4" (submit)="submit($event)">
            <div>
              <label class="label" for="email">{{ 'Adresse e-mail' | translate }}</label>
              <input id="email" name="email" type="email" class="input" [ngModel]="email()" (ngModelChange)="email.set($event)" required autocomplete="username" />
            </div>
            @if (error()) {
              <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                <span>{{ error() }}</span>
              </div>
            }
            <button class="btn-primary w-full" type="submit" [disabled]="submitting()">
              {{ submitting() ? t('Envoi…') : t('Envoyer le lien') }}
            </button>
          </form>
          <p class="mt-5 text-center text-xs text-ink-500"><a routerLink="/auth/login" class="link">{{ 'Retour à la connexion' | translate }}</a></p>
        }
      </section>
    </main>
  `
})
export class ForgotPasswordComponent {
  readonly t = tr;
  private readonly auth = inject(AuthService);
  readonly email = signal('');
  readonly submitting = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    const email = this.email().trim();
    if (!email) { this.error.set('Adresse e-mail requise.'); return; }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.requestPasswordReset(email).subscribe({
      next: () => { this.sent.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Impossible d’envoyer la demande."))); this.submitting.set(false); }
    });
  }
}

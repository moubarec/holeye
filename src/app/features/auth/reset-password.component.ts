import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: "app-reset-password",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <section class="w-full max-w-md rounded-3xl border border-ink-200/70 bg-white/90 p-7 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
        <p class="eyebrow">{{ 'Connexion' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Choisir un nouveau mot de passe' | translate }}</h1>

        @if (!token) {
          <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ 'Le lien de réinitialisation est absent ou incomplet.' | translate }}</p>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/forgot-password">{{ 'Demander un nouveau lien' | translate }}</a>
        } @else if (done()) {
          <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{{ 'Votre mot de passe a été mis à jour.' | translate }}</div>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">{{ 'Se connecter' | translate }}</a>
        } @else {
          <form class="mt-6 space-y-4" (submit)="submit($event)">
            <div>
              <label class="label" for="password">{{ 'Nouveau mot de passe' | translate }}</label>
              <input id="password" name="password" [type]="show() ? 'text' : 'password'" class="input" [ngModel]="password()" (ngModelChange)="password.set($event)" required autocomplete="new-password" />
            </div>
            <div>
              <label class="label" for="confirm">{{ 'Confirmer le mot de passe' | translate }}</label>
              <input id="confirm" name="confirm" [type]="show() ? 'text' : 'password'" class="input" [ngModel]="confirm()" (ngModelChange)="confirm.set($event)" required autocomplete="new-password" />
            </div>
            <label class="flex items-center gap-2 text-xs text-ink-600">
              <input type="checkbox" [checked]="show()" (change)="show.set(!show())" />{{ 'Afficher les mots de passe' | translate }}</label>
            @if (error()) {
              <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                <span>{{ error() }}</span>
              </div>
            }
            <button class="btn-primary w-full" type="submit" [disabled]="submitting()">
              {{ submitting() ? t('Mise à jour…') : t('Mettre à jour le mot de passe') }}
            </button>
          </form>
        }
      </section>
    </main>
  `
})
export class ResetPasswordComponent {
  readonly t = tr;
  private readonly auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly password = signal('');
  readonly confirm = signal('');
  readonly show = signal(false);
  readonly submitting = signal(false);
  readonly done = signal(false);
  readonly error = signal<string | null>(null);

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (this.password().length < 8) { this.error.set(tr("Le mot de passe doit contenir au moins 8 caractères.")); return; }
    if (this.password() !== this.confirm()) { this.error.set(tr("Les mots de passe ne correspondent pas.")); return; }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.resetPassword({ token: this.token, newPassword: this.password() }).subscribe({
      next: () => { this.done.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Lien invalide ou expiré."))); this.submitting.set(false); }
    });
  }
}

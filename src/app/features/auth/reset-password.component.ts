import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen items-center justify-center bg-ink-50 px-5 py-12">
      <section class="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-8 shadow-sm">
        <p class="eyebrow">Connexion</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">Choisir un nouveau mot de passe</h1>

        @if (!token) {
          <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">Le lien de réinitialisation est absent ou incomplet.</p>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/forgot-password">Demander un nouveau lien</a>
        } @else if (done()) {
          <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">Votre mot de passe a été mis à jour.</div>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">Se connecter</a>
        } @else {
          <form class="mt-6 space-y-4" (submit)="submit($event)">
            <div>
              <label class="label" for="password">Nouveau mot de passe</label>
              <input id="password" name="password" [type]="show() ? 'text' : 'password'" class="input" [ngModel]="password()" (ngModelChange)="password.set($event)" required autocomplete="new-password" />
            </div>
            <div>
              <label class="label" for="confirm">Confirmer le mot de passe</label>
              <input id="confirm" name="confirm" [type]="show() ? 'text' : 'password'" class="input" [ngModel]="confirm()" (ngModelChange)="confirm.set($event)" required autocomplete="new-password" />
            </div>
            <label class="flex items-center gap-2 text-xs text-ink-600">
              <input type="checkbox" [checked]="show()" (change)="show.set(!show())" /> Afficher les mots de passe
            </label>
            @if (error()) {
              <div class="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                <span>{{ error() }}</span>
              </div>
            }
            <button class="btn-primary w-full" type="submit" [disabled]="submitting()">
              {{ submitting() ? 'Mise à jour…' : 'Mettre à jour le mot de passe' }}
            </button>
          </form>
        }
      </section>
    </main>
  `
})
export class ResetPasswordComponent {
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
    if (this.password().length < 8) { this.error.set('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    if (this.password() !== this.confirm()) { this.error.set('Les mots de passe ne correspondent pas.'); return; }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.resetPassword({ token: this.token, newPassword: this.password() }).subscribe({
      next: () => { this.done.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, 'Lien invalide ou expiré.')); this.submitting.set(false); }
    });
  }
}

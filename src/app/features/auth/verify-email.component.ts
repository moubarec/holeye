import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen items-center justify-center bg-ink-50 px-5 py-12">
      <section class="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-8 shadow-sm">
        <p class="eyebrow">Vérification de l’adresse e-mail</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">Confirmez votre adresse</h1>
        @if (verified()) {
          <p class="mt-4 text-sm text-green-700">Votre adresse e-mail est vérifiée. Vous pouvez vous connecter.</p>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">Aller à la connexion</a>
        } @else {
          <p class="mt-4 text-sm text-ink-600">
            Le lien ne sera utilisé qu’après votre confirmation.
          </p>
          @if (error()) {
            <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error() }}</p>
          }
          @if (token) {
            <button class="btn-primary mt-6 w-full" type="button" [disabled]="submitting()" (click)="confirm()">
              {{ submitting() ? 'Vérification…' : 'Confirmer mon adresse e-mail' }}
            </button>
          }

          <div class="mt-8 border-t border-ink-100 pt-5">
            <p class="text-xs font-semibold text-ink-700">Lien manquant ou expiré ?</p>
            <form class="mt-3 space-y-3" (submit)="resend($event)">
              <input class="input" type="email" name="email" placeholder="prenom@entreprise.fr" [ngModel]="email()" (ngModelChange)="email.set($event)" />
              <button class="btn-secondary w-full" type="submit" [disabled]="resending()">{{ resending() ? 'Envoi…' : 'Renvoyer un lien' }}</button>
            </form>
            @if (resent()) { <p class="mt-2 text-xs text-green-700">Si un compte correspond, un nouveau lien a été envoyé.</p> }
          </div>
        }
      </section>
    </main>
  `
})
export class VerifyEmailComponent {
  private readonly auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly email = signal('');
  readonly submitting = signal(false);
  readonly resending = signal(false);
  readonly verified = signal(false);
  readonly resent = signal(false);
  readonly error = signal(this.token ? '' : 'Le lien de vérification est absent ou incomplet. Vous pouvez demander un nouveau lien ci-dessous.');

  confirm(): void {
    if (!this.token || this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    this.auth.confirmEmail(this.token).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => this.verified.set(true),
      error: (err: unknown) => this.error.set(apiErrorMessage(err, 'Ce lien est invalide ou expiré. Demandez un nouveau lien de vérification.'))
    });
  }

  resend(event: Event): void {
    event.preventDefault();
    const email = this.email().trim();
    if (!email) { this.error.set('Saisissez votre adresse e-mail pour recevoir un nouveau lien.'); return; }
    this.resending.set(true);
    this.error.set('');
    this.auth.requestEmailVerification(email).pipe(finalize(() => this.resending.set(false))).subscribe({
      next: () => this.resent.set(true),
      error: (err: unknown) => this.error.set(apiErrorMessage(err, 'Impossible d’envoyer le lien pour le moment.'))
    });
  }
}

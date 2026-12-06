import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { contextWithoutAuth } from '../../core/auth/auth-context';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink],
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
          <button class="btn-primary mt-6 w-full" type="button" [disabled]="!token || submitting()" (click)="confirm()">
            {{ submitting() ? 'Vérification…' : 'Confirmer mon adresse e-mail' }}
          </button>
        }
      </section>
    </main>
  `
})
export class VerifyEmailComponent {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiConfiguration);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly submitting = signal(false);
  readonly verified = signal(false);
  readonly error = signal(this.token ? '' : 'Le lien de vérification est absent ou incomplet.');

  confirm(): void {
    if (!this.token || this.submitting()) return;

    this.submitting.set(true);
    this.error.set('');
    this.http.post(
      `${this.api.rootUrl}/api/v1/auth/verify-email`,
      { token: this.token },
      { context: contextWithoutAuth() }
    ).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => this.verified.set(true),
      error: () => this.error.set('Ce lien est invalide ou expiré. Demandez un nouveau lien de vérification.')
    });
  }
}

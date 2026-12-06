import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { contextWithoutAuth } from '../../core/auth/auth-context';

@Component({
  selector: 'app-unsubscribe',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen items-center justify-center bg-ink-50 px-5 py-12">
      <section class="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-8 shadow-sm">
        <p class="eyebrow">Préférences e-mail</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">Se désabonner</h1>
        @if (done()) {
          <p class="mt-4 text-sm text-green-700">Votre demande de désabonnement a été prise en compte.</p>
          <a class="btn-primary mt-6 w-full" routerLink="/">Retour à la boutique</a>
        } @else {
          <p class="mt-4 text-sm text-ink-600">
            Confirmez pour ne plus recevoir les notifications e-mail non essentielles.
          </p>
          @if (error()) {
            <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error() }}</p>
          }
          <button class="btn-primary mt-6 w-full" type="button" [disabled]="!token || submitting()" (click)="confirm()">
            {{ submitting() ? 'Mise à jour…' : 'Confirmer le désabonnement' }}
          </button>
        }
      </section>
    </main>
  `
})
export class UnsubscribeComponent {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiConfiguration);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly submitting = signal(false);
  readonly done = signal(false);
  readonly error = signal(this.token ? '' : 'Le lien de désabonnement est absent ou incomplet.');

  confirm(): void {
    if (!this.token || this.submitting()) return;

    this.submitting.set(true);
    this.error.set('');
    const url = `${this.api.rootUrl}/api/v1/emails/unsubscribe?token=${encodeURIComponent(this.token)}`;
    const body = new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }).toString();
    this.http.post(url, body, {
      headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
      context: contextWithoutAuth(),
      responseType: 'text'
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => this.done.set(true),
      error: () => this.error.set('Le lien est invalide ou expiré.')
    });
  }
}

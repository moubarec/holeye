import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from "rxjs";
import { Api } from '../../api/api';
import { contextWithoutAuth } from '../../core/auth/auth-context';
import { emailUnsubscribeControllerUnsubscribe as unsubscribe } from '../../api/fn/email-unsubscribe/email-unsubscribe-controller-unsubscribe';

@Component({
  selector: "app-unsubscribe",
  standalone: true,
  imports: [TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <section class="w-full max-w-md rounded-3xl border border-ink-200/70 bg-white/90 p-7 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
        <p class="eyebrow">{{ 'Préférences e-mail' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Se désabonner' | translate }}</h1>
        @if (done()) {
          <p class="mt-4 text-sm text-green-700">{{ 'Votre demande de désabonnement a été prise en compte.' | translate }}</p>
          <a class="btn-primary mt-6 w-full" routerLink="/">{{ 'Retour à la boutique' | translate }}</a>
        } @else {
          <p class="mt-4 text-sm text-ink-600">{{ 'Confirmez pour ne plus recevoir les notifications e-mail non essentielles.' | translate }}</p>
          @if (error()) {
            <p class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error() }}</p>
          }
          <button class="btn-primary mt-6 w-full" type="button" [disabled]="!token || submitting()" (click)="confirm()">
            {{ submitting() ? t('Mise à jour…') : t('Confirmer le désabonnement') }}
          </button>
        }
      </section>
    </main>
  `
})
export class UnsubscribeComponent {
  readonly t = tr;
  private readonly api = inject(Api);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  readonly submitting = signal(false);
  readonly done = signal(false);
  readonly error = signal(this.token ? '' : tr("Le lien de désabonnement est absent ou incomplet."));

  confirm(): void {
    if (!this.token || this.submitting()) return;

    this.submitting.set(true);
    this.error.set('');
    this.api.invoke(unsubscribe, {
      body: { token: this.token, 'List-Unsubscribe': tr("One-Click") }
    }, contextWithoutAuth()).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => this.done.set(true),
      error: () => this.error.set(tr("Le lien est invalide ou expiré."))
    });
  }
}

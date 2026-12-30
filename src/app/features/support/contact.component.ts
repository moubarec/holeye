import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { contextWithoutAuth } from '../../core/auth/auth-context';
import { contactUsControllerSubmit } from '../../api/fn/contact-us-controller/contact-us-controller-submit';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: "app-contact",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-8">
      <div class="mx-auto max-w-2xl">
        <p class="eyebrow">{{ 'Support' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Contacter Holyeye' | translate }}</h1>
        <p class="mt-2 text-sm text-ink-500">{{ 'Une question sur un produit, une commande ou votre compte pro ? Écrivez-nous.' | translate }}</p>

        @if (sent()) {
          <div class="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5 text-sm text-green-800">{{ 'Votre message a été envoyé. Notre équipe vous répondra dès que possible.' | translate }}</div>
          <a routerLink="/catalog" class="btn-primary mt-6 inline-flex">{{ 'Retour au catalogue' | translate }}</a>
        } @else {
          <form class="mt-6 space-y-4 rounded-2xl border border-ink-200 bg-white p-5" (submit)="submit($event)">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="label" for="name">{{ 'Nom' | translate }}</label>
                <input id="name" name="name" class="input" [ngModel]="name()" (ngModelChange)="name.set($event)" required />
              </div>
              <div>
                <label class="label" for="email">{{ 'E-mail' | translate }}</label>
                <input id="email" name="email" type="email" class="input" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
              </div>
            </div>
            <div>
              <label class="label" for="subject">{{ 'Sujet' | translate }}</label>
              <input id="subject" name="subject" class="input" [ngModel]="subject()" (ngModelChange)="subject.set($event)" required />
            </div>
            <div>
              <label class="label" for="message">{{ 'Message' | translate }}</label>
              <textarea id="message" name="message" class="input min-h-32" [ngModel]="message()" (ngModelChange)="message.set($event)" required></textarea>
            </div>
            @if (error()) {
              <div class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error() }}</div>
            }
            <button class="btn-primary" type="submit" [disabled]="submitting()">{{ submitting() ? t('Envoi…') : t('Envoyer le message') }}</button>
          </form>
        }
      </div>
    </div>
  `
})
export class ContactComponent {
  readonly t = tr;
  private readonly api = inject(Api);
  readonly name = signal('');
  readonly email = signal('');
  readonly subject = signal('');
  readonly message = signal('');
  readonly submitting = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    const body = { name: this.name().trim(), email: this.email().trim(), subject: this.subject().trim(), message: this.message().trim() };
    if (!body.name || !body.subject || !body.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      this.error.set(tr("Renseignez tous les champs avec une adresse e-mail valide."));
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.api.invoke(contactUsControllerSubmit, {
      body
    }, contextWithoutAuth()).subscribe({
      next: () => { this.sent.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Message non envoyé."))); this.submitting.set(false); }
    });
  }
}

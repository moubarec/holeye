import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: "app-register",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <section class="w-full max-w-lg rounded-3xl border border-ink-200/70 bg-white/90 p-7 shadow-lift ring-1 ring-ink-950/[0.03] backdrop-blur-sm sm:p-8">
        <p class="eyebrow">{{ 'Espace professionnel' | translate }}</p>
        <h1 class="mt-2 font-display text-2xl font-black text-ink-900">{{ 'Créer un compte pro' | translate }}</h1>
        <p class="mt-2 text-sm text-ink-600">{{ 'Votre compte sera soumis à validation avant l’accès aux conditions B2B.' | translate }}</p>

        @if (done()) {
          <div class="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{{ 'Compte créé. Vérifiez votre e-mail pour confirmer votre adresse, puis connectez-vous.' | translate }}</div>
          <a class="btn-primary mt-6 w-full" routerLink="/auth/login">{{ 'Aller à la connexion' | translate }}</a>
        } @else {
          <form class="mt-6 grid gap-4 sm:grid-cols-2" (submit)="submit($event)">
            <div>
              <label class="label" for="firstName">{{ 'Prénom' | translate }}</label>
              <input id="firstName" name="firstName" class="input" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" required />
            </div>
            <div>
              <label class="label" for="lastName">{{ 'Nom' | translate }}</label>
              <input id="lastName" name="lastName" class="input" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" required />
            </div>
            <div class="sm:col-span-2">
              <label class="label" for="email">{{ 'E-mail professionnel' | translate }}</label>
              <input id="email" name="email" type="email" class="input" [ngModel]="email()" (ngModelChange)="email.set($event)" required autocomplete="username" />
            </div>
            <div class="sm:col-span-2">
              <label class="label" for="password">{{ 'Mot de passe' | translate }}</label>
              <input id="password" name="password" type="password" class="input" [ngModel]="password()" (ngModelChange)="password.set($event)" required autocomplete="new-password" />
              <p class="mt-1 text-[11px] text-ink-500">{{ '8+ caractères, avec majuscule, minuscule, chiffre et caractère spécial.' | translate }}</p>
            </div>
            @if (error()) {
              <div class="sm:col-span-2 flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <app-icon name="alert" [size]="16" class="mt-0.5 shrink-0" />
                <span>{{ error() }}</span>
              </div>
            }
            <label class="sm:col-span-2 flex items-start gap-2.5 text-xs text-ink-600" for="acceptTerms">
              <input id="acceptTerms" name="acceptTerms" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300" [ngModel]="acceptTerms()" (ngModelChange)="acceptTerms.set($event)" required />
              <span>
                {{ 'J’accepte les' | translate }}
                <a routerLink="/legal/cgv" class="underline" target="_blank">{{ 'conditions générales de vente' | translate }}</a>
                {{ 'et la' | translate }}
                <a routerLink="/legal/confidentialite" class="underline" target="_blank">{{ 'politique de confidentialité' | translate }}</a>.
              </span>
            </label>
            <div class="sm:col-span-2">
              <button class="btn-primary w-full" type="submit" [disabled]="submitting()">{{ submitting() ? t('Création…') : t('Créer mon compte') }}</button>
            </div>
          </form>
          <p class="mt-5 text-center text-xs text-ink-500">{{ 'Déjà un compte ?' | translate }}<a routerLink="/auth/login" class="link">{{ 'Se connecter' | translate }}</a></p>
        }
      </section>
    </main>
  `
})
export class RegisterComponent {
  readonly t = tr;
  private readonly auth = inject(AuthService);
  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly acceptTerms = signal(false);
  readonly submitting = signal(false);
  readonly done = signal(false);
  readonly error = signal<string | null>(null);

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    this.error.set(null);
    const body = { firstName: this.firstName().trim(), lastName: this.lastName().trim(), email: this.email().trim(), password: this.password(), acceptTerms: this.acceptTerms() };
    if (body.password.length < 8) { this.error.set(tr("Le mot de passe doit contenir au moins 8 caractères.")); return; }
    if (!body.firstName || !body.lastName || !body.email || !body.password) { this.error.set(tr("Tous les champs sont requis.")); return; }
    if (!body.acceptTerms) { this.error.set(tr("Vous devez accepter les conditions pour créer un compte.")); return; }
    this.submitting.set(true);
    this.auth.register(body).subscribe({
      next: () => { this.done.set(true); this.submitting.set(false); },
      error: (err: unknown) => { this.error.set(apiErrorMessage(err, tr("Impossible de créer le compte."))); this.submitting.set(false); }
    });
  }
}

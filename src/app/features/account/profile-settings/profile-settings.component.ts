import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LocaleService } from '../../../core/services/locale.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { otpauthQrDataUrl } from '../../../core/utils/qr-code';
import { NotificationPreferenceDto } from '../../../api/models';

@Component({
  selector: "app-profile-settings",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page space-y-4 py-6">
      <div class="page-hero">
        <p class="eyebrow text-brass-300">{{ 'Compte' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black text-white sm:text-3xl">{{ 'Profil et sécurité' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-300">{{ 'Gérez vos informations personnelles, mot de passe, MFA et notifications.' | translate }}</p>
      </div>

      <div class="grid items-start gap-4 xl:grid-cols-2">
        <div class="flex flex-col gap-4">
          <section class="card p-4">
            <h2 class="text-sm font-bold text-ink-900">{{ 'Informations personnelles' | translate }}</h2>
            <form class="mt-3 grid gap-2.5 sm:grid-cols-2" (submit)="saveProfile($event)">
              <div><label class="label" for="ps-firstName">{{ 'Prénom' | translate }}</label><input id="ps-firstName" class="input" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" name="firstName" /></div>
              <div><label class="label" for="ps-lastName">{{ 'Nom' | translate }}</label><input id="ps-lastName" class="input" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" name="lastName" /></div>
              <div class="sm:col-span-2"><label class="label" for="ps-phone">{{ 'Téléphone' | translate }}</label><input id="ps-phone" class="input" [ngModel]="phone()" (ngModelChange)="phone.set($event)" name="phone" /></div>
              <div><label class="label" for="ps-language">{{ 'Langue' | translate }}</label><select id="ps-language" class="input" [value]="language()" (change)="applyLanguage($any($event.target).value)" name="language"><option value="fr" [selected]="language() === 'fr'">Français</option><option value="en" [selected]="language() === 'en'">English</option><option value="de" [selected]="language() === 'de'">Deutsch</option><option value="es" [selected]="language() === 'es'">Español</option><option value="it" [selected]="language() === 'it'">Italiano</option><option value="nl" [selected]="language() === 'nl'">Nederlands</option></select></div>
              <div><label class="label" for="ps-currency">{{ 'Devise' | translate }}</label><select id="ps-currency" class="input" [value]="currency()" (change)="applyCurrency($any($event.target).value)" name="currency"><option value="EUR" [selected]="currency() === 'EUR'">EUR €</option><option value="USD" [selected]="currency() === 'USD'">USD $</option><option value="GBP" [selected]="currency() === 'GBP'">GBP £</option><option value="CHF" [selected]="currency() === 'CHF'">CHF</option></select></div>
              <div class="sm:col-span-2"><button class="btn-primary" type="submit" [disabled]="savingProfile()">{{ savingProfile() ? t('Enregistrement…') : t('Enregistrer le profil') }}</button></div>
            </form>
          </section>

          <section class="card p-4">
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-sm font-bold text-ink-900">{{ 'Préférences de notification' | translate }}</h2>
              <button class="btn-ghost text-xs" type="button" (click)="loadPreferences()">{{ 'Actualiser' | translate }}</button>
            </div>
            <div class="mt-3 space-y-2.5">
              @for (pref of preferences(); track pref.type ?? pref.id) {
                <label class="flex items-center justify-between gap-3 rounded-xl border border-ink-100 px-3 py-2">
                  <span class="text-sm text-ink-800">{{ preferenceLabel(pref.type) }}</span>
                  <input type="checkbox" [checked]="pref.enabled" [attr.aria-label]="preferenceLabel(pref.type)" (change)="togglePreference(pref, $any($event.target).checked)" />
                </label>
              } @empty {
                <p class="text-sm text-ink-500">{{ 'Aucune préférence chargée.' | translate }}<button type="button" class="link" (click)="loadPreferences()">{{ 'Charger' | translate }}</button></p>
              }
            </div>
          </section>

          <section class="card p-4">
            <h2 class="text-sm font-bold text-ink-900">{{ 'Mes données personnelles' | translate }}</h2>
            <p class="mt-2 text-sm text-ink-600">{{ 'Téléchargez une copie de vos données : profil, commandes, factures, adresses et préférences.' | translate }}</p>
            <button class="btn-secondary mt-3" type="button" [disabled]="exporting()" (click)="downloadMyData()">{{ exporting() ? t('Préparation…') : t('Télécharger mes données') }}</button>
          </section>
        </div>
        <div class="flex flex-col gap-4">
          <section class="card p-4">
            <h2 class="text-sm font-bold text-ink-900">{{ 'Changer le mot de passe' | translate }}</h2>
            <form class="mt-3 space-y-2.5" (submit)="savePassword($event)">
              <div><label class="label" for="ps-currentPassword">{{ 'Mot de passe actuel' | translate }}</label><input id="ps-currentPassword" class="input" type="password" [ngModel]="currentPassword()" (ngModelChange)="currentPassword.set($event)" name="currentPassword" required /></div>
              <div><label class="label" for="ps-newPassword">{{ 'Nouveau mot de passe' | translate }}</label><input id="ps-newPassword" class="input" type="password" [ngModel]="newPassword()" (ngModelChange)="newPassword.set($event)" name="newPassword" required /></div>
              <div><label class="label" for="ps-confirmationPassword">{{ 'Confirmation' | translate }}</label><input id="ps-confirmationPassword" class="input" type="password" [ngModel]="confirmationPassword()" (ngModelChange)="confirmationPassword.set($event)" name="confirmationPassword" required /></div>
              <button class="btn-primary" type="submit" [disabled]="savingPassword()">{{ savingPassword() ? t('Mise à jour…') : t('Mettre à jour le mot de passe') }}</button>
            </form>

            <div class="mt-4 border-t border-ink-100 pt-4">
              <h3 class="text-sm font-bold text-ink-900">{{ 'Changer l’e-mail' | translate }}</h3>
              <form class="mt-3 space-y-3" (submit)="saveEmail($event)">
                <div><label class="label" for="ps-newEmail">{{ 'Nouvel e-mail' | translate }}</label><input id="ps-newEmail" class="input" type="email" [ngModel]="newEmail()" (ngModelChange)="newEmail.set($event)" name="newEmail" required /></div>
                <div><label class="label" for="ps-emailPassword">{{ 'Mot de passe actuel' | translate }}</label><input id="ps-emailPassword" class="input" type="password" [ngModel]="emailPassword()" (ngModelChange)="emailPassword.set($event)" name="emailPassword" required /></div>
                <button class="btn-secondary" type="submit" [disabled]="savingEmail()">{{ savingEmail() ? t('Envoi…') : t('Demander le changement') }}</button>
              </form>
            </div>
          </section>

          <section class="card p-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="text-sm font-bold text-ink-900">{{ 'Double authentification (MFA)' | translate }}</h2>
                <p class="mt-1 text-xs text-ink-500">{{ 'Protégez votre compte avec une application TOTP.' | translate }}</p>
              </div>
              @if (auth.user()?.isMfaEnabled) {
                <span class="rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-bold text-green-700">{{ 'Activée' | translate }}</span>
              } @else {
                <span class="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-bold text-ink-600">{{ 'Désactivée' | translate }}</span>
              }
            </div>

            @if (!auth.user()?.isMfaEnabled) {
              <div class="mt-3 space-y-2.5">
                <button class="btn-secondary" type="button" (click)="setupMfa()" [disabled]="mfaBusy()">{{ mfaBusy() ? t('Préparation…') : t('Configurer la MFA') }}</button>
                @if (mfaSecret()) {
                  <div class="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs">
                    <p class="font-semibold text-ink-800">{{ 'Ajoutez ce compte dans votre application d’authentification' | translate }}</p>
                    @if (mfaQrImage(); as qrImage) {
                      <img class="mx-auto mt-3 h-48 w-48 rounded-lg border border-ink-200 bg-white p-2" [src]="qrImage" width="192" height="192" [alt]="t('QR code de configuration de la MFA')" />
                      <p class="mt-2 text-center text-ink-600">{{ 'Scannez ce QR code avec votre application d’authentification' | translate }}</p>
                    }
                    <p class="mt-3 font-semibold text-ink-800">{{ 'Ou saisissez le secret manuellement' | translate }}</p>
                    <div class="mt-1 flex items-center gap-2">
                      <p class="break-all font-mono text-ink-700">{{ mfaSecret() }}</p>
                      <button type="button" class="btn-ghost text-[10px]" (click)="copySecret()">{{ 'Copier' | translate }}</button>
                    </div>
                  </div>
                  <form class="flex gap-2" (submit)="enableMfa($event)">
                    <input class="input" name="mfaCode" inputmode="numeric" autocomplete="one-time-code" [attr.aria-label]="t('Code à 6 chiffres')" [placeholder]="t('Code à 6 chiffres')" [ngModel]="mfaCode()" (ngModelChange)="mfaCode.set($event)" />
                    <button class="btn-primary shrink-0" type="submit" [disabled]="mfaBusy()">{{ 'Activer' | translate }}</button>
                  </form>
                }
              </div>
            } @else {
              <form class="mt-4 space-y-3" (submit)="disableMfa($event)">
                <p class="text-xs text-ink-500">{{ 'Pour désactiver/réinitialiser, confirmez avec votre mot de passe actuel.' | translate }}</p>
                <input class="input" type="password" name="mfaPassword" autocomplete="current-password" [attr.aria-label]="t('Mot de passe actuel')" [placeholder]="t('Mot de passe actuel')" [ngModel]="mfaPassword()" (ngModelChange)="mfaPassword.set($event)" />
                <button class="btn-secondary" type="submit" [disabled]="mfaBusy()">{{ 'Réinitialiser la MFA' | translate }}</button>
              </form>
            }
          </section>

          <section class="card border-red-200 p-4">
            <h2 class="text-sm font-bold text-red-700">{{ 'Supprimer mon compte' | translate }}</h2>
            <p class="mt-2 text-sm text-ink-600">{{ 'Votre identité, vos adresses et votre historique de connexion sont effacés. Les commandes et factures sont conservées sans lien avec votre identité, comme l’exige la loi comptable. Cette action est définitive.' | translate }}</p>
            <form class="mt-3 space-y-3" (submit)="eraseAccount($event)">
              <div><label class="label" for="ps-eraseEmail">{{ 'Retapez votre e-mail pour confirmer' | translate }}</label><input id="ps-eraseEmail" class="input" type="email" autocomplete="off" [ngModel]="eraseEmail()" (ngModelChange)="eraseEmail.set($event)" name="eraseEmail" required /></div>
              <div><label class="label" for="ps-erasePassword">{{ 'Mot de passe actuel' | translate }}</label><input id="ps-erasePassword" class="input" type="password" autocomplete="current-password" [ngModel]="erasePassword()" (ngModelChange)="erasePassword.set($event)" name="erasePassword" /></div>
              <button class="btn-primary !bg-red-600 hover:!bg-red-700" type="submit" [disabled]="erasing() || !eraseEmail().trim()">{{ erasing() ? t('Suppression…') : t('Supprimer définitivement mon compte') }}</button>
            </form>
          </section>
        </div>
      </div>

      <div class="card-flat p-3 text-sm text-ink-700">
        <p class="font-semibold text-ink-900">{{ 'Profil société / adresses' | translate }}</p>
        <p class="mt-1">{{ 'La gestion société, TVA et adresses est disponible sur' | translate }}<a routerLink="/account/company" class="link">{{ 'Profil société' | translate }}</a>.</p>
      </div>
    </div>
  `
})
export class ProfileSettingsComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly auth = inject(AuthService);
  readonly locale = inject(LocaleService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly firstName = signal(this.auth.user()?.firstName ?? '');
  readonly lastName = signal(this.auth.user()?.lastName ?? '');
  readonly phone = signal(this.auth.user()?.phone ?? '');
  readonly language = this.locale.language;
  readonly currency = this.locale.currency;
  readonly savingProfile = signal(false);

  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmationPassword = signal('');
  readonly savingPassword = signal(false);

  readonly newEmail = signal('');
  readonly emailPassword = signal('');
  readonly savingEmail = signal(false);

  readonly exporting = signal(false);
  readonly erasing = signal(false);
  readonly eraseEmail = signal('');
  readonly erasePassword = signal('');

  readonly mfaBusy = signal(false);
  readonly mfaSecret = signal<string | null>(null);
  readonly mfaQr = signal<string | null>(null);
  /** QR code rendered locally from the otpauth URI (the secret never leaves the browser). */
  readonly mfaQrImage = computed(() => otpauthQrDataUrl(this.mfaQr()));
  readonly mfaCode = signal('');
  readonly mfaPassword = signal('');

  applyLanguage(value: string): void {
    const lang = (value ?? '').trim().toLowerCase();
    if (!/^[a-z]{2}(-[a-z]{2})?$/.test(lang) || lang === this.language()) return;
    this.locale.setLanguage(lang);
  }

  applyCurrency(value: string): void {
    const cur = (value ?? '').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(cur) || cur === this.currency()) return;
    this.locale.setCurrency(cur);
  }

  copySecret(): void {
    const secret = this.mfaSecret();
    if (!secret) return;
    void navigator.clipboard?.writeText(secret).then(() => this.toast.success(tr("Secret copié.")));
  }

  readonly preferences = signal<NotificationPreferenceDto[]>([]);

  constructor() {
    this.auth.loadProfile().subscribe({ next: (u) => {
      this.firstName.set(u.firstName ?? '');
      this.lastName.set(u.lastName ?? '');
      this.phone.set(u.phone ?? '');
    }, error: () => {} });
    this.loadPreferences();
  }

  saveProfile(event: Event): void {
    event.preventDefault();
    if (this.savingProfile()) return;
    this.savingProfile.set(true);
    this.auth.updateProfile({
      firstName: this.firstName().trim() || undefined,
      lastName: this.lastName().trim() || undefined,
      phone: this.phone().trim() || undefined
    }).subscribe({
      next: () => { this.toast.success(tr("Profil mis à jour.")); this.savingProfile.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Mise à jour impossible."))); this.savingProfile.set(false); }
    });
  }

  savePassword(event: Event): void {
    event.preventDefault();
    if (this.savingPassword()) return;
    if (this.newPassword() !== this.confirmationPassword()) { this.toast.error(tr("La confirmation du mot de passe ne correspond pas.")); return; }
    this.savingPassword.set(true);
    this.auth.changePassword({ oldPassword: this.currentPassword(), newPassword: this.newPassword() }).subscribe({
      next: () => { this.toast.success(tr("Mot de passe mis à jour.")); this.currentPassword.set(''); this.newPassword.set(''); this.confirmationPassword.set(''); this.savingPassword.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Mot de passe non modifié."))); this.savingPassword.set(false); }
    });
  }

  downloadMyData(): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.auth.exportPersonalData().subscribe({
      next: (data) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Export impossible."))); this.exporting.set(false); }
    });
  }

  async eraseAccount(event: Event): Promise<void> {
    event.preventDefault();
    if (this.erasing() || !this.eraseEmail().trim()) return;
    if (!(await this.confirmDialog.confirm(tr("Supprimer définitivement votre compte ? Cette action est irréversible.")))) return;
    this.erasing.set(true);
    this.auth.eraseAccount({ confirmEmail: this.eraseEmail().trim(), password: this.erasePassword() || undefined }).subscribe({
      next: () => {
        this.toast.success(tr("Votre compte a été supprimé."));
        void this.router.navigateByUrl('/');
      },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Suppression impossible."))); this.erasing.set(false); }
    });
  }

  saveEmail(event: Event): void {
    event.preventDefault();
    if (this.savingEmail()) return;
    this.savingEmail.set(true);
    this.auth.changeEmail({ email: this.newEmail().trim(), password: this.emailPassword() }).subscribe({
      next: () => { this.toast.success(tr("Demande de changement d’e-mail envoyée.")); this.newEmail.set(''); this.emailPassword.set(''); this.savingEmail.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Changement d’e-mail impossible."))); this.savingEmail.set(false); }
    });
  }

  setupMfa(): void {
    if (this.mfaBusy()) return;
    this.mfaBusy.set(true);
    this.auth.setupMfa().subscribe({
      next: (res) => { this.mfaSecret.set(res.secret ?? null); this.mfaQr.set(res.otpauth_uri ?? null); this.mfaBusy.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Impossible de configurer la MFA."))); this.mfaBusy.set(false); }
    });
  }

  enableMfa(event: Event): void {
    event.preventDefault();
    if (this.mfaBusy() || !this.mfaCode().trim()) return;
    this.mfaBusy.set(true);
    this.auth.enableMfa(this.mfaCode().trim()).subscribe({
      next: () => { this.toast.success(tr("MFA activée.")); this.mfaCode.set(''); this.mfaSecret.set(null); this.mfaQr.set(null); this.auth.loadProfile().subscribe(); this.mfaBusy.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Code MFA invalide."))); this.mfaBusy.set(false); }
    });
  }

  disableMfa(event: Event): void {
    event.preventDefault();
    if (this.mfaBusy() || !this.mfaPassword()) return;
    this.mfaBusy.set(true);
    this.auth.resetMfa(this.mfaPassword()).subscribe({
      next: () => { this.toast.success(tr("MFA réinitialisée.")); this.mfaPassword.set(''); this.auth.loadProfile().subscribe(); this.mfaBusy.set(false); },
      error: (err: unknown) => { this.toast.error(apiErrorMessage(err, tr("Réinitialisation MFA impossible."))); this.mfaBusy.set(false); }
    });
  }

  loadPreferences(): void {
    this.auth.getNotificationPreferences().subscribe({
      next: (prefs) => this.preferences.set(prefs ?? []),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Préférences indisponibles.")))
    });
  }

  togglePreference(pref: NotificationPreferenceDto, enabled: boolean): void {
    if (!pref.type) return;
    this.auth.setNotificationPreference({ type: pref.type, enabled }).subscribe({
      next: (updated) => this.preferences.update((items) => items.map((i) => i.type === updated.type ? updated : i)),
      error: (err: unknown) => {
        this.toast.error(apiErrorMessage(err, tr("Préférence non mise à jour.")));
        // Resynchronise la case à cocher avec l'état serveur.
        this.loadPreferences();
      }
    });
  }

  preferenceLabel(type?: string | null): string {
    switch (type) {
      case 'ORDER_CONFIRMATION': return tr("Confirmation de commande");
      case 'PAYMENT_CONFIRMATION': return tr("Confirmation de paiement");
      case 'SHIPPING_CONFIRMATION': return tr("Confirmation d’expédition");
      case 'DELIVERY_CONFIRMATION': return tr("Confirmation de livraison");
      case 'CANCELLATION': return tr("Annulation de commande");
      case 'RETURN_UPDATE': return tr("Suivi des retours");
      case 'REFUND_CONFIRMATION': return tr("Confirmation de remboursement");
      case 'CART_ABANDONMENT': return tr("Rappel de panier abandonné (e-mail)");
      default:
        // Unknown type from a newer back: show a readable fallback rather than nothing.
        return (type ?? '').toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
    }
  }
}

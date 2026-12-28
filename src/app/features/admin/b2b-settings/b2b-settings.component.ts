import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { LegalInfoDto, SiteSettingsDto } from '../../../api/models';
import { LegalInfoService } from '../../../core/services/legal-info.service';
import { legalNoticeComplete } from '../../../core/utils/legal';

@Component({
  selector: "app-b2b-settings",
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Paramètres du site' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Nom, slogan, logo et mentions légales affichés dans le portail.' | translate }}</p>
      </div>

      @if (loading()) {
        <p class="text-sm text-ink-500">{{ 'Chargement…' | translate }}</p>
      } @else {
        <form class="card max-w-3xl space-y-4 p-5" (submit)="save($event)">
          <div>
            <label class="label" for="siteName">{{ 'Nom du site' | translate }}</label>
            <input id="siteName" name="siteName" class="input mt-1" [ngModel]="siteName()" (ngModelChange)="siteName.set($event)" required />
          </div>
          <div>
            <label class="label" for="tagline">{{ 'Slogan' | translate }}</label>
            <input id="tagline" name="tagline" class="input mt-1" [ngModel]="tagline()" (ngModelChange)="tagline.set($event)" />
          </div>
          <div>
            <label class="label" for="legalName">{{ 'Raison sociale' | translate }}</label>
            <input id="legalName" name="legalName" class="input mt-1" [ngModel]="legalName()" (ngModelChange)="legalName.set($event)" required />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="logoUrl">{{ 'URL du logo' | translate }}</label>
              <input id="logoUrl" name="logoUrl" class="input mt-1" [ngModel]="logoUrl()" (ngModelChange)="logoUrl.set($event)" />
            </div>
            <div>
              <label class="label" for="faviconUrl">{{ 'URL du favicon' | translate }}</label>
              <input id="faviconUrl" name="faviconUrl" class="input mt-1" [ngModel]="faviconUrl()" (ngModelChange)="faviconUrl.set($event)" />
            </div>
          </div>
          <div class="flex justify-end">
            <button class="btn-primary" type="submit" [disabled]="saving()">{{ 'Enregistrer' | translate }}</button>
          </div>
        </form>

        <form class="card max-w-3xl space-y-4 p-5" (submit)="saveLegal($event)">
          <div>
            <h2 class="font-display text-lg font-black text-ink-900">{{ 'Informations légales' | translate }}</h2>
            <p class="mt-1 text-sm text-ink-500">{{ 'Affichées sur les mentions légales, les CGV, la politique de confidentialité et les factures.' | translate }}</p>
            @if (!legalComplete()) {
              <p class="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{{ 'Mentions légales incomplètes : forme juridique, capital, siège, RCS, TVA, directeur de la publication et hébergeur sont obligatoires.' | translate }}</p>
            }
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            @for (field of legalFields; track field.key) {
              <div [class.sm:col-span-2]="field.wide">
                <label class="label" [for]="'legal-' + field.key">{{ field.label | translate }}</label>
                <input [id]="'legal-' + field.key" [name]="field.key" class="input mt-1" [attr.maxlength]="field.max"
                       [ngModel]="legalForm()[field.key]" (ngModelChange)="setLegal(field.key, $event)" [required]="!!field.required" />
              </div>
            }
          </div>
          <div class="flex justify-end">
            <button class="btn-primary" type="submit" [disabled]="savingLegal()">{{ 'Enregistrer' | translate }}</button>
          </div>
        </form>
      }
    </div>
  `
})
export class B2bSettingsComponent {
  readonly t = tr;
  private readonly admin = inject(AdminB2bService);
  private readonly site = inject(SiteSettingsService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly siteName = signal('');
  readonly tagline = signal('');
  readonly legalName = signal('');
  readonly logoUrl = signal('');
  readonly faviconUrl = signal('');

  private readonly legalInfo = inject(LegalInfoService);
  readonly savingLegal = signal(false);
  readonly legalFields: { key: string; label: string; max: number; wide?: boolean; required?: boolean }[] = [
    { key: 'legalForm', label: 'Forme juridique', max: 100 },
    { key: 'shareCapital', label: 'Capital social', max: 100 },
    { key: 'registeredAddress', label: 'Siège social', max: 500, wide: true },
    { key: 'phone', label: 'Téléphone', max: 50 },
    { key: 'email', label: 'E-mail de contact', max: 254 },
    { key: 'rcsNumber', label: 'Numéro RCS', max: 100 },
    { key: 'rcsCity', label: 'Ville du greffe RCS', max: 100 },
    { key: 'siret', label: 'SIRET', max: 30 },
    { key: 'vatNumber', label: 'TVA intracommunautaire', max: 30 },
    { key: 'publicationDirector', label: 'Directeur de la publication', max: 255 },
    { key: 'hostName', label: 'Hébergeur (nom)', max: 255 },
    { key: 'hostPhone', label: 'Hébergeur (téléphone)', max: 50 },
    { key: 'hostAddress', label: 'Hébergeur (adresse)', max: 500, wide: true },
    { key: 'paymentTermsDays', label: 'Délai de paiement (jours, 60 max)', max: 2, required: true },
    { key: 'latePaymentRate', label: 'Taux des pénalités de retard', max: 255, wide: true, required: true },
    { key: 'jurisdiction', label: 'Juridiction compétente', max: 255, wide: true, required: true },
    { key: 'dpoEmail', label: 'E-mail du délégué à la protection des données', max: 254, wide: true }
  ];
  readonly legalForm = signal<Record<string, string>>({});
  readonly legalComplete = computed(() => legalNoticeComplete(this.legalForm()));

  constructor() {
    effect(() => this.applyLegal(this.legalInfo.info()));
    this.legalInfo.load(true);
    this.admin.loadAdminSiteSettings().subscribe({
      next: (settings) => this.apply(settings),
      error: (error: unknown) => {
        this.apply(this.site.settings());
        this.toast.error(tr("Chargement impossible"), apiErrorMessage(error));
      }
    });
  }

  setLegal(key: string, value: string): void {
    this.legalForm.update((form) => ({ ...form, [key]: value }));
  }

  saveLegal(event: Event): void {
    event.preventDefault();
    const form = this.legalForm();
    const text = (key: string): string => (form[key] ?? '').trim();
    const days = Number(text('paymentTermsDays') || 30);
    if (!Number.isInteger(days) || days < 0 || days > 60) {
      this.toast.error(tr("Enregistrement impossible"), tr("Le délai de paiement doit être compris entre 0 et 60 jours."));
      return;
    }
    this.savingLegal.set(true);
    this.legalInfo.save({
      legalForm: text('legalForm'), shareCapital: text('shareCapital'), registeredAddress: text('registeredAddress'),
      phone: text('phone'), email: text('email'), rcsNumber: text('rcsNumber'), rcsCity: text('rcsCity'),
      siret: text('siret'), vatNumber: text('vatNumber'), publicationDirector: text('publicationDirector'),
      hostName: text('hostName'), hostAddress: text('hostAddress'), hostPhone: text('hostPhone'),
      paymentTermsDays: days, latePaymentRate: text('latePaymentRate'), jurisdiction: text('jurisdiction'),
      dpoEmail: text('dpoEmail')
    }).subscribe({
      next: (info) => {
        this.applyLegal(info);
        this.toast.success(tr("Informations légales enregistrées."));
        this.savingLegal.set(false);
      },
      error: (error: unknown) => {
        this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error));
        this.savingLegal.set(false);
      }
    });
  }

  private applyLegal(info: LegalInfoDto | null): void {
    const next: Record<string, string> = {};
    for (const field of this.legalFields) {
      const value = info ? (info as unknown as Record<string, unknown>)[field.key] : '';
      next[field.key] = value === null || value === undefined ? '' : String(value);
    }
    this.legalForm.set(next);
  }

  private apply(settings: SiteSettingsDto | null): void {
    this.siteName.set(settings?.siteName ?? '');
    this.tagline.set(settings?.tagline ?? '');
    this.legalName.set(settings?.legalName ?? '');
    this.logoUrl.set(settings?.logoUrl ?? '');
    this.faviconUrl.set(settings?.faviconUrl ?? '');
    this.loading.set(false);
  }

  save(event: Event): void {
    event.preventDefault();
    this.saving.set(true);
    this.admin.saveAdminSiteSettings({
      siteName: this.siteName().trim(),
      tagline: this.tagline().trim() || undefined,
      legalName: this.legalName().trim(),
      logoUrl: this.logoUrl().trim() || undefined,
      faviconUrl: this.faviconUrl().trim() || undefined
    }).subscribe({
      next: (settings) => {
        this.apply(settings);
        this.site.settings.set(settings);
        this.site.load(true);
        this.toast.success(tr("Paramètres enregistrés."));
        this.saving.set(false);
      },
      error: (error: unknown) => {
        this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error));
        this.saving.set(false);
      }
    });
  }
}

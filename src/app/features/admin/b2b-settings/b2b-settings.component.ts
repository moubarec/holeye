import { contentDefault, tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage, apiFieldErrors } from '../../../core/utils/api-error';
import { LegalInfoDto, SiteSettingsDto } from '../../../api/models';
import { LegalInfoService } from '../../../core/services/legal-info.service';
import { legalNoticeComplete } from '../../../core/utils/legal';
import {
  EDITABLE_CONTENT,
  EDITABLE_CONTENT_DEFAULTS,
  EDITABLE_CONTENT_LOCALES,
  EDITABLE_CONTENT_SECTIONS,
  EditableContentField,
  EditableContentLocale,
  EditableContentSection
} from '../../../core/config/editable-content';

type IdentityField = 'siteName' | 'tagline' | 'legalName' | 'logoUrl' | 'faviconUrl';
type FormKind = 'identity' | 'content' | 'legal';

const IDENTITY_KEYS: IdentityField[] = ['siteName', 'tagline', 'legalName', 'logoUrl', 'faviconUrl'];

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
        <p class="mt-1 text-sm text-ink-500">{{ 'Nom, slogan, logo, contenus éditoriaux et mentions légales affichés dans le portail.' | translate }}</p>
      </div>

      @if (loading()) {
        <p class="text-sm text-ink-500">{{ 'Chargement…' | translate }}</p>
      } @else {
        <form class="card max-w-3xl space-y-4 p-5" (submit)="save($event)" novalidate>
          <h2 class="font-display text-lg font-black text-ink-900">{{ 'Identité du site' | translate }}</h2>
          @if (identityErrorCount() > 0) {
            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700" role="alert">
              {{ 'Certains champs obligatoires sont manquants ou invalides. Ils sont signalés en rouge ci-dessous.' | translate }}
            </p>
          }
          <div>
            <label class="label" [class.label-error]="!!identityErrors()['siteName']" for="siteName">{{ 'Nom du site' | translate }} *</label>
            <input
              id="siteName"
              name="siteName"
              class="input mt-1"
              [class.input-error]="!!identityErrors()['siteName']"
              [attr.aria-invalid]="identityErrors()['siteName'] ? 'true' : null"
              [attr.aria-describedby]="identityErrors()['siteName'] ? 'siteName-error' : null"
              [ngModel]="siteName()"
              (ngModelChange)="setIdentity('siteName', $event)"
              required
            />
            @if (identityErrors()['siteName']) {
              <p id="siteName-error" class="hint-error" role="alert">{{ identityErrors()['siteName'] }}</p>
            }
          </div>
          <div>
            <label class="label" [class.label-error]="!!identityErrors()['tagline']" for="tagline">{{ 'Slogan' | translate }}</label>
            <input
              id="tagline"
              name="tagline"
              class="input mt-1"
              [class.input-error]="!!identityErrors()['tagline']"
              [attr.aria-invalid]="identityErrors()['tagline'] ? 'true' : null"
              [attr.aria-describedby]="identityErrors()['tagline'] ? 'tagline-error' : null"
              [attr.maxlength]="500"
              [ngModel]="tagline()"
              (ngModelChange)="setIdentity('tagline', $event)"
            />
            @if (identityErrors()['tagline']) {
              <p id="tagline-error" class="hint-error" role="alert">{{ identityErrors()['tagline'] }}</p>
            }
          </div>
          <div>
            <label class="label" [class.label-error]="!!identityErrors()['legalName']" for="legalName">{{ 'Raison sociale' | translate }} *</label>
            <input
              id="legalName"
              name="legalName"
              class="input mt-1"
              [class.input-error]="!!identityErrors()['legalName']"
              [attr.aria-invalid]="identityErrors()['legalName'] ? 'true' : null"
              [attr.aria-describedby]="identityErrors()['legalName'] ? 'legalName-error' : null"
              [ngModel]="legalName()"
              (ngModelChange)="setIdentity('legalName', $event)"
              required
            />
            @if (identityErrors()['legalName']) {
              <p id="legalName-error" class="hint-error" role="alert">{{ identityErrors()['legalName'] }}</p>
            }
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" [class.label-error]="!!identityErrors()['logoUrl']" for="logoUrl">{{ 'URL du logo' | translate }}</label>
              <input
                id="logoUrl"
                name="logoUrl"
                class="input mt-1"
                [class.input-error]="!!identityErrors()['logoUrl']"
                [attr.aria-invalid]="identityErrors()['logoUrl'] ? 'true' : null"
                [attr.aria-describedby]="identityErrors()['logoUrl'] ? 'logoUrl-error' : null"
                [ngModel]="logoUrl()"
                (ngModelChange)="setIdentity('logoUrl', $event)"
              />
              @if (identityErrors()['logoUrl']) {
                <p id="logoUrl-error" class="hint-error" role="alert">{{ identityErrors()['logoUrl'] }}</p>
              }
            </div>
            <div>
              <label class="label" [class.label-error]="!!identityErrors()['faviconUrl']" for="faviconUrl">{{ 'URL du favicon' | translate }}</label>
              <input
                id="faviconUrl"
                name="faviconUrl"
                class="input mt-1"
                [class.input-error]="!!identityErrors()['faviconUrl']"
                [attr.aria-invalid]="identityErrors()['faviconUrl'] ? 'true' : null"
                [attr.aria-describedby]="identityErrors()['faviconUrl'] ? 'faviconUrl-error' : null"
                [ngModel]="faviconUrl()"
                (ngModelChange)="setIdentity('faviconUrl', $event)"
              />
              @if (identityErrors()['faviconUrl']) {
                <p id="faviconUrl-error" class="hint-error" role="alert">{{ identityErrors()['faviconUrl'] }}</p>
              }
            </div>
          </div>
          <div class="flex justify-end">
            <button class="btn-primary" type="submit" [disabled]="saving()">{{ 'Enregistrer' | translate }}</button>
          </div>
        </form>

        <form class="card max-w-3xl space-y-4 p-5" (submit)="saveContent($event)" novalidate>
          <div>
            <h2 class="font-display text-lg font-black text-ink-900">{{ 'Contenus éditoriaux' | translate }}</h2>
            <p class="mt-1 text-sm text-ink-500">{{ 'Textes affichés sur la boutique, la connexion, le panier, le paiement et les pages légales. Chaque langue se personnalise séparément ; laisser vide pour revenir au texte par défaut.' | translate }}</p>
          </div>
          @if (contentServerError()) {
            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700" role="alert">{{ contentServerError() }}</p>
          }
          <div class="space-y-1.5">
            <p class="label !mb-0">{{ 'Langue affichée' | translate }}</p>
            <div class="flex flex-wrap gap-1.5 rounded-xl border border-ink-100 bg-ink-50/70 p-1.5" role="tablist" [attr.aria-label]="'Langue du contenu' | translate">
              @for (locale of contentLocales; track locale.code) {
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="contentLocale() === locale.code"
                  class="rounded-lg px-2.5 py-1 text-xs font-bold transition"
                  [class]="contentLocale() === locale.code
                    ? (hasLocaleErrors(locale.code) ? 'bg-red-600 text-white shadow-sm' : 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200')
                    : (hasLocaleErrors(locale.code) ? 'bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100' : 'text-ink-500 hover:text-ink-900')"
                  (click)="contentLocale.set(locale.code)"
                >{{ locale.label }}</button>
              }
            </div>
            <p class="text-[11px] text-ink-500">{{ 'Les champs marqués « Personnalisé » remplacent la traduction par défaut pour la langue sélectionnée.' | translate }}</p>
          </div>
          <div class="flex flex-wrap gap-1.5 border-b border-ink-100 pb-3" role="tablist">
            @for (section of contentSections; track section.id) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeSection() === section.id"
                class="rounded-lg px-3 py-1.5 text-xs font-bold transition"
                [class]="activeSection() === section.id
                  ? (hasSectionErrors(section.id) ? 'bg-red-600 text-white shadow-sm' : 'bg-ink-950 text-white shadow-sm')
                  : (hasSectionErrors(section.id) ? 'bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100' : 'bg-ink-50 text-ink-600 hover:bg-ink-100')"
                (click)="activeSection.set(section.id)"
              >{{ section.label | translate }}@if (hasSectionErrors(section.id)) { <span class="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span> }</button>
            }
          </div>
          @if (activeSectionInfo(); as info) {
            <p class="text-xs text-ink-500">{{ info.description | translate }}</p>
          }
          <div class="grid gap-4 sm:grid-cols-2">
            @for (field of activeFields(); track field.key) {
              <div [class.sm:col-span-2]="!!field.multiline">
                <div class="flex items-center justify-between gap-2">
                  <label class="label !mb-0" [class.label-error]="!!contentErrors()[contentKey(field.key)]" [for]="'content-' + field.key">
                    {{ field.label | translate }}@if (field.shared) { <span class="ml-1 normal-case tracking-normal text-ink-400">({{ 'toutes langues' | translate }})</span> }@if (isContentCustom(field)) { <span class="ml-1 rounded-full bg-brass-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-brass-800">{{ 'Personnalisé' | translate }}</span> }
                  </label>
                  @if (isContentCustom(field)) {
                    <button type="button" class="text-[10px] font-semibold text-ink-400 hover:text-ink-800" (click)="resetContent(field)">{{ 'Réinitialiser' | translate }}</button>
                  }
                </div>
                @if (field.multiline) {
                  <textarea
                    [id]="'content-' + field.key"
                    [name]="field.key"
                    class="input mt-1 min-h-[4.5rem] text-xs"
                    [class.input-error]="!!contentErrors()[contentKey(field.key)]"
                    [attr.aria-invalid]="contentErrors()[contentKey(field.key)] ? 'true' : null"
                    [attr.aria-describedby]="contentErrors()[contentKey(field.key)] ? 'content-' + field.key + '-error' : null"
                    [attr.maxlength]="4000"
                    [ngModel]="contentForm()[contentKey(field.key)]"
                    (ngModelChange)="setContent(field.key, $event)"
                  ></textarea>
                } @else {
                  <input
                    [id]="'content-' + field.key"
                    [name]="field.key"
                    class="input mt-1"
                    [class.input-error]="!!contentErrors()[contentKey(field.key)]"
                    [attr.aria-invalid]="contentErrors()[contentKey(field.key)] ? 'true' : null"
                    [attr.aria-describedby]="contentErrors()[contentKey(field.key)] ? 'content-' + field.key + '-error' : null"
                    [attr.maxlength]="4000"
                    [ngModel]="contentForm()[contentKey(field.key)]"
                    (ngModelChange)="setContent(field.key, $event)"
                  />
                }
                @if (contentErrors()[contentKey(field.key)]) {
                  <p [id]="'content-' + field.key + '-error'" class="hint-error" role="alert">{{ contentErrors()[contentKey(field.key)] }}</p>
                }
              </div>
            }
          </div>
          <div class="flex justify-end">
            <button class="btn-primary" type="submit" [disabled]="savingContent()">{{ 'Enregistrer' | translate }}</button>
          </div>
        </form>

        <form class="card max-w-3xl space-y-4 p-5" (submit)="saveLegal($event)" novalidate>
          <div>
            <h2 class="font-display text-lg font-black text-ink-900">{{ 'Informations légales' | translate }}</h2>
            <p class="mt-1 text-sm text-ink-500">{{ 'Affichées sur les mentions légales, les CGV, la politique de confidentialité et les factures.' | translate }}</p>
            @if (!legalComplete()) {
              <p class="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{{ 'Mentions légales incomplètes : forme juridique, capital, siège, RCS, TVA, directeur de la publication et hébergeur sont obligatoires.' | translate }}</p>
            }
            @if (legalErrorCount() > 0) {
              <p class="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700" role="alert">
                {{ 'Certains champs obligatoires sont manquants ou invalides. Ils sont signalés en rouge ci-dessous.' | translate }}
              </p>
            }
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            @for (field of legalFields; track field.key) {
              <div [class.sm:col-span-2]="field.wide">
                <label class="label" [class.label-error]="!!legalErrors()[field.key]" [for]="'legal-' + field.key">{{ field.label | translate }}@if (field.required) { * }</label>
                <input
                  [id]="'legal-' + field.key"
                  [name]="field.key"
                  class="input mt-1"
                  [class.input-error]="!!legalErrors()[field.key]"
                  [attr.aria-invalid]="legalErrors()[field.key] ? 'true' : null"
                  [attr.aria-describedby]="legalErrors()[field.key] ? 'legal-' + field.key + '-error' : null"
                  [attr.maxlength]="field.max"
                  [ngModel]="legalForm()[field.key]"
                  (ngModelChange)="setLegal(field.key, $event)"
                  [required]="!!field.required"
                />
                @if (legalErrors()[field.key]) {
                  <p [id]="'legal-' + field.key + '-error'" class="hint-error" role="alert">{{ legalErrors()[field.key] }}</p>
                }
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
  readonly savingContent = signal(false);
  readonly siteName = signal('');
  readonly tagline = signal('');
  readonly legalName = signal('');
  readonly logoUrl = signal('');
  readonly faviconUrl = signal('');
  readonly identityErrors = signal<Record<string, string>>({});
  readonly identityErrorCount = computed(() => Object.keys(this.identityErrors()).length);

  readonly contentSections = EDITABLE_CONTENT_SECTIONS;
  readonly contentLocales = EDITABLE_CONTENT_LOCALES;
  readonly contentLocale = signal<EditableContentLocale>('fr');
  readonly activeSection = signal<EditableContentSection>('identity');
  readonly activeFields = computed(() => EDITABLE_CONTENT.filter((field) => field.section === this.activeSection()));
  readonly activeSectionInfo = computed(() => this.contentSections.find((section) => section.id === this.activeSection()));
  readonly contentForm = signal<Record<string, string>>({ ...EDITABLE_CONTENT_DEFAULTS });
  readonly contentErrors = signal<Record<string, string>>({});
  readonly contentServerError = signal<string | null>(null);
  private readonly loadedOverrides = signal<Record<string, string>>({});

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
  readonly legalErrors = signal<Record<string, string>>({});
  readonly legalErrorCount = computed(() => Object.keys(this.legalErrors()).length);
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

  setIdentity(field: IdentityField, value: string): void {
    switch (field) {
      case 'siteName': this.siteName.set(value); break;
      case 'tagline': this.tagline.set(value); break;
      case 'legalName': this.legalName.set(value); break;
      case 'logoUrl': this.logoUrl.set(value); break;
      case 'faviconUrl': this.faviconUrl.set(value); break;
    }
    this.clearError('identity', field);
  }

  setLegal(key: string, value: string): void {
    this.legalForm.update((form) => ({ ...form, [key]: value }));
    this.clearError('legal', key);
  }

  /** Composite form key: shared fields are language-independent, the others are scoped by locale. */
  contentKey(fieldKey: string): string {
    const field = EDITABLE_CONTENT.find((item) => item.key === fieldKey);
    return field?.shared ? `shared::${fieldKey}` : `${this.contentLocale()}::${fieldKey}`;
  }

  defaultFor(field: EditableContentField): string {
    const locale = field.shared ? 'fr' : this.contentLocale();
    return contentDefault(locale, field.key);
  }

  isContentCustom(field: EditableContentField): boolean {
    const value = (this.contentForm()[this.contentKey(field.key)] ?? '').trim();
    return value !== this.defaultFor(field).trim();
  }

  resetContent(field: EditableContentField): void {
    const key = this.contentKey(field.key);
    const value = this.defaultFor(field);
    this.contentForm.update((form) => ({ ...form, [key]: value }));
    this.contentServerError.set(null);
    this.clearError('content', key);
  }

  setContent(key: string, value: string): void {
    const composite = this.contentKey(key);
    this.contentForm.update((form) => ({ ...form, [composite]: value }));
    this.contentServerError.set(null);
    this.clearError('content', composite);
  }

  hasSectionErrors(section: EditableContentSection): boolean {
    const errors = this.contentErrors();
    return EDITABLE_CONTENT.some((field) => {
      if (field.section !== section) return false;
      if (field.shared) return Boolean(errors[`shared::${field.key}`]);
      return EDITABLE_CONTENT_LOCALES.some((locale) => Boolean(errors[`${locale.code}::${field.key}`]));
    });
  }

  hasLocaleErrors(locale: EditableContentLocale): boolean {
    const prefix = `${locale}::`;
    return Object.keys(this.contentErrors()).some((key) => key.startsWith(prefix));
  }

  saveContent(event: Event): void {
    event.preventDefault();
    const form = this.contentForm();
    const errors: Record<string, string> = {};
    for (const field of EDITABLE_CONTENT) {
      if (field.shared) {
        const key = `shared::${field.key}`;
        const value = form[key] ?? '';
        if (field.key === 'site.default_vat_rate') {
          const raw = value.trim();
          const vatRate = Number(raw);
          if (!raw || !Number.isFinite(vatRate) || vatRate <= 0 || vatRate > 100) {
            errors[key] = tr("Le taux de TVA par défaut doit être compris entre 0 et 100 %.");
          }
        } else if (value.length > 4000) {
          errors[key] = tr("Ce contenu dépasse 4000 caractères.");
        }
        continue;
      }
      for (const locale of EDITABLE_CONTENT_LOCALES) {
        const key = `${locale.code}::${field.key}`;
        if ((form[key] ?? '').length > 4000) {
          errors[key] = tr("Ce contenu dépasse 4000 caractères.");
        }
      }
    }
    this.contentErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.contentServerError.set(null);
      const firstKey = Object.keys(errors)[0];
      this.revealContentField(firstKey);
      this.toast.warning(tr("Formulaire incomplet"), tr("Corrigez les champs signalés en rouge avant d’enregistrer."));
      return;
    }

    const overrides = this.buildContentOverrides(form);
    if (Object.keys(overrides).length > 500) {
      const message = tr("Trop de traductions personnalisées (500 maximum).");
      this.contentServerError.set(message);
      this.toast.error(tr("Enregistrement impossible"), message);
      return;
    }
    this.savingContent.set(true);
    this.contentServerError.set(null);
    this.admin.saveAdminSiteSettings({
      siteName: this.siteName().trim() || this.site.settings()?.siteName || '',
      legalName: this.legalName().trim() || this.site.settings()?.legalName || '',
      contentOverrides: overrides
    }).subscribe({
      next: (settings) => {
        this.apply(settings);
        this.site.settings.set(settings);
        this.site.load(true);
        this.toast.success(tr("Paramètres enregistrés."));
        this.savingContent.set(false);
      },
      error: (error: unknown) => {
        const serverErrors = apiFieldErrors(error);
        const fieldMatches: Record<string, string> = {};
        for (const [key, message] of Object.entries(serverErrors)) {
          const field = EDITABLE_CONTENT.find((item) => item.key === key);
          if (field) {
            const composite = field.shared ? `shared::${field.key}` : `${this.contentLocale()}::${field.key}`;
            fieldMatches[composite] = message;
          }
        }
        if (Object.keys(fieldMatches).length > 0) {
          this.contentErrors.set(fieldMatches);
          this.revealContentField(Object.keys(fieldMatches)[0]);
        }
        const identityMatches: Record<string, string> = {};
        for (const key of IDENTITY_KEYS) {
          if (serverErrors[key]) identityMatches[key] = serverErrors[key];
        }
        if (Object.keys(identityMatches).length > 0) {
          this.identityErrors.set(identityMatches);
          this.focusField(Object.keys(identityMatches)[0]);
        }
        const message = apiErrorMessage(error);
        this.contentServerError.set(message);
        this.toast.error(tr("Enregistrement impossible"), message);
        this.savingContent.set(false);
      }
    });
  }

  /** Sends only created/changed overrides and blank removals for previously saved ones. */
  private buildContentOverrides(form: Record<string, string>): Record<string, string> {
    const overrides: Record<string, string> = {};
    const loaded = this.loadedOverrides();
    for (const field of EDITABLE_CONTENT) {
      if (field.shared) {
        const value = (form[`shared::${field.key}`] ?? '').trim();
        const fallback = contentDefault('fr', field.key).trim();
        if (value && value !== fallback) overrides[field.key] = value;
        else if (field.key in loaded) overrides[field.key] = '';
        continue;
      }
      for (const locale of EDITABLE_CONTENT_LOCALES) {
        const value = (form[`${locale.code}::${field.key}`] ?? '').trim();
        const fallback = contentDefault(locale.code, field.key).trim();
        const scopedKey = `${field.key}@${locale.code}`;
        if (value && value !== fallback) overrides[scopedKey] = value;
        else if (scopedKey in loaded) overrides[scopedKey] = '';
      }
      // Migrates/removes any old unscoped override so each language resolves independently.
      if (field.key in loaded) overrides[field.key] = '';
    }
    return overrides;
  }

  saveLegal(event: Event): void {
    event.preventDefault();
    const errors = this.validateLegal();
    this.legalErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      const firstKey = Object.keys(errors)[0];
      this.toast.warning(tr("Formulaire incomplet"), tr("Corrigez les champs signalés en rouge avant d’enregistrer."));
      this.focusField('legal-' + firstKey);
      return;
    }
    const form = this.legalForm();
    const text = (key: string): string => (form[key] ?? '').trim();
    this.savingLegal.set(true);
    this.legalInfo.save({
      legalForm: text('legalForm'), shareCapital: text('shareCapital'), registeredAddress: text('registeredAddress'),
      phone: text('phone'), email: text('email'), rcsNumber: text('rcsNumber'), rcsCity: text('rcsCity'),
      siret: text('siret'), vatNumber: text('vatNumber'), publicationDirector: text('publicationDirector'),
      hostName: text('hostName'), hostAddress: text('hostAddress'), hostPhone: text('hostPhone'),
      paymentTermsDays: Number(text('paymentTermsDays')), latePaymentRate: text('latePaymentRate'), jurisdiction: text('jurisdiction'),
      dpoEmail: text('dpoEmail')
    }).subscribe({
      next: (info) => {
        this.applyLegal(info);
        this.toast.success(tr("Informations légales enregistrées."));
        this.savingLegal.set(false);
      },
      error: (error: unknown) => {
        const serverErrors = apiFieldErrors(error);
        const legalKeys = new Set(this.legalFields.map((field) => field.key));
        const matched: Record<string, string> = {};
        for (const [key, message] of Object.entries(serverErrors)) {
          if (legalKeys.has(key)) matched[key] = message;
        }
        if (Object.keys(matched).length > 0) {
          this.legalErrors.set(matched);
          this.focusField('legal-' + Object.keys(matched)[0]);
        }
        this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error));
        this.savingLegal.set(false);
      }
    });
  }

  private validateLegal(): Record<string, string> {
    const errors: Record<string, string> = {};
    const form = this.legalForm();
    const text = (key: string): string => (form[key] ?? '').trim();
    const daysText = text('paymentTermsDays');
    const days = Number(daysText);
    if (!daysText || !/^\d+$/.test(daysText) || !Number.isInteger(days) || days < 0 || days > 60) {
      errors['paymentTermsDays'] = tr("Le délai de paiement est obligatoire et doit être compris entre 0 et 60 jours.");
    }
    if (!text('latePaymentRate')) {
      errors['latePaymentRate'] = tr("Le taux des pénalités de retard est obligatoire.");
    }
    if (!text('jurisdiction')) {
      errors['jurisdiction'] = tr("La juridiction compétente est obligatoire.");
    }
    for (const key of ['email', 'dpoEmail']) {
      const value = text(key);
      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors[key] = tr("Adresse e-mail invalide.");
      }
    }
    for (const field of this.legalFields) {
      if (text(field.key).length > field.max) {
        errors[field.key] = tr("Ce champ ne doit pas dépasser {{max}} caractères.", { max: field.max });
      }
    }
    return errors;
  }

  private validateIdentity(): Record<string, string> {
    const errors: Record<string, string> = {};
    const siteName = this.siteName().trim();
    if (!siteName) errors['siteName'] = tr("Le nom du site est obligatoire.");
    else if (siteName.length > 255) errors['siteName'] = tr("Le nom du site ne doit pas dépasser 255 caractères.");
    const tagline = this.tagline().trim();
    if (tagline.length > 500) errors['tagline'] = tr("Le slogan ne doit pas dépasser 500 caractères.");
    const legalName = this.legalName().trim();
    if (!legalName) errors['legalName'] = tr("La raison sociale est obligatoire.");
    else if (legalName.length > 255) errors['legalName'] = tr("La raison sociale ne doit pas dépasser 255 caractères.");
    for (const key of ['logoUrl', 'faviconUrl'] as const) {
      const value = (key === 'logoUrl' ? this.logoUrl() : this.faviconUrl()).trim();
      if (value.length > 2000) {
        errors[key] = tr("L’URL ne doit pas dépasser 2000 caractères.");
      } else if (value && !/^(https?:\/\/|\/)\S*$/.test(value)) {
        errors[key] = tr("L’URL doit commencer par http(s):// ou /.");
      }
    }
    return errors;
  }

  private applyLegal(info: LegalInfoDto | null): void {
    const next: Record<string, string> = {};
    for (const field of this.legalFields) {
      const value = info ? (info as unknown as Record<string, unknown>)[field.key] : '';
      next[field.key] = value === null || value === undefined ? '' : String(value);
    }
    this.legalForm.set(next);
    this.legalErrors.set({});
  }

  private apply(settings: SiteSettingsDto | null): void {
    this.siteName.set(settings?.siteName ?? '');
    this.tagline.set(settings?.tagline ?? '');
    this.legalName.set(settings?.legalName ?? '');
    this.logoUrl.set(settings?.logoUrl ?? '');
    this.faviconUrl.set(settings?.faviconUrl ?? '');
    const overrides = settings?.contentOverrides ?? {};
    const content: Record<string, string> = {};
    for (const field of EDITABLE_CONTENT) {
      if (field.shared) {
        content[`shared::${field.key}`] = overrides[field.key] ?? contentDefault('fr', field.key);
        continue;
      }
      for (const locale of EDITABLE_CONTENT_LOCALES) {
        const scoped = overrides[`${field.key}@${locale.code}`];
        const legacy = overrides[field.key];
        content[`${locale.code}::${field.key}`] = scoped ?? legacy ?? contentDefault(locale.code, field.key);
      }
    }
    this.contentForm.set(content);
    this.loadedOverrides.set(overrides);
    this.identityErrors.set({});
    this.contentErrors.set({});
    this.contentServerError.set(null);
    this.loading.set(false);
  }

  save(event: Event): void {
    event.preventDefault();
    const errors = this.validateIdentity();
    this.identityErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.toast.warning(tr("Formulaire incomplet"), tr("Corrigez les champs signalés en rouge avant d’enregistrer."));
      this.focusField(Object.keys(errors)[0]);
      return;
    }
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
        const serverErrors = apiFieldErrors(error);
        const matched: Record<string, string> = {};
        for (const key of IDENTITY_KEYS) {
          if (serverErrors[key]) matched[key] = serverErrors[key];
        }
        if (Object.keys(matched).length > 0) {
          this.identityErrors.set(matched);
          this.focusField(Object.keys(matched)[0]);
        }
        this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error));
        this.saving.set(false);
      }
    });
  }

  private clearError(kind: FormKind, key: string): void {
    const remove = (errors: Record<string, string>): Record<string, string> => {
      if (!(key in errors)) return errors;
      const next = { ...errors };
      delete next[key];
      return next;
    };
    if (kind === 'identity') this.identityErrors.update(remove);
    else if (kind === 'content') this.contentErrors.update(remove);
    else this.legalErrors.update(remove);
  }

  private revealContentField(compositeKey: string): void {
    const separator = compositeKey.indexOf('::');
    const prefix = separator >= 0 ? compositeKey.slice(0, separator) : '';
    const fieldKey = separator >= 0 ? compositeKey.slice(separator + 2) : compositeKey;
    if (prefix && prefix !== 'shared' && prefix !== this.contentLocale()) {
      this.contentLocale.set(prefix as EditableContentLocale);
    }
    const field = EDITABLE_CONTENT.find((item) => item.key === fieldKey);
    if (field) this.activeSection.set(field.section);
    this.focusField('content-' + fieldKey);
  }

  private focusField(id: string): void {
    if (typeof document === 'undefined') return;
    setTimeout(() => {
      const element = document.getElementById(id);
      if (!element) return;
      if (typeof element.scrollIntoView === 'function') {
        element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      if (typeof (element as HTMLElement).focus === 'function') {
        (element as HTMLElement).focus({ preventScroll: true });
      }
    }, 50);
  }
}

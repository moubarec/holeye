import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CompanyProfileService } from '../../../core/services/company-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatDate } from '../../../core/utils/format';
import { B2BCompanyProfileDto, UserAddressDto } from '../../../api/models';
import { CompanyDraft } from '../../../core/models/ui.models';
import { IconComponent } from '../../../shared/components/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge.component';
import { vatCheckState, vatCheckTone } from '../../../core/utils/vat-status';
import { VatNoticeComponent } from '../../../shared/components/vat-notice.component';
import { companyIdForStorage, companyIdFormat, countryFromVat, isValidCompanyId } from '../../../core/utils/company-id';

@Component({
  selector: "app-company-profile",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent, StatusBadgeComponent, VatNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="page-hero flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow text-brass-300">{{ 'Mon compte' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">{{ 'Profil société' | translate }}</h1>
          <p class="mt-1 max-w-2xl text-sm text-ink-300">{{ 'Renseignez vos identifiants légaux, validez votre TVA intracommunautaire et gérez vos adresses de livraison et de facturation.' | translate }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a routerLink="/account/orders" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10"><app-icon name="box" [size]="15" />{{ 'Commandes' | translate }}</a>
          <a routerLink="/account/quotes" class="btn border border-white/15 bg-white/5 text-white hover:border-white/25 hover:bg-white/10"><app-icon name="file" [size]="15" />{{ 'Devis' | translate }}</a>
        </div>
      </div>

      @if (company.error(); as loadError) {
        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          <span>{{ loadError }}</span>
          <button type="button" class="btn-outline btn-sm" (click)="reload()">{{ 'Réessayer' | translate }}</button>
        </div>
      }

      @if (company.loading() && !company.profile()) {
        <div class="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div class="skeleton h-64 rounded-2xl"></div>
          <div class="skeleton h-64 rounded-2xl"></div>
        </div>
      } @else {
        <div class="mt-4 grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
          <div class="space-y-4">
            <!-- Identité société -->
            <section class="card overflow-hidden">
              <div class="flex items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                <div>
                  <p class="section-title text-sm">{{ 'Identité légale' | translate }}</p>
                  <p class="mt-0.5 text-xs text-ink-500">{{ 'Ces informations apparaissent sur vos factures et documents douaniers.' | translate }}</p>
                </div>
                <app-status-badge kind="kyb" [status]="company.profile()?.kybStatus ?? 'NOT_STARTED'" />
              </div>

              <form class="space-y-4 p-4" (submit)="saveCompany($event)">
                <div>
                  <label class="label" [class.label-error]="!!errors().companyName" for="companyName">{{ 'Raison sociale' | translate }}</label>
                  <input id="companyName" class="input read-only:bg-ink-50 read-only:text-ink-600" [class.input-error]="!!errors().companyName" [attr.aria-invalid]="errors().companyName ? 'true' : null" [readonly]="company.kybVerified()" [ngModel]="draft().companyName" (ngModelChange)="patchDraft({ companyName: $event })" name="companyName" required />
                  @if (errors().companyName) {
                    <p class="hint-error" role="alert">{{ errors().companyName }}</p>
                  }
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label class="label" [class.label-error]="!!errors().siret" for="siret">{{ companyIdFormat().name | translate }}</label>
                    <input id="siret" class="input font-mono tabular-nums read-only:bg-ink-50 read-only:text-ink-600" [class.input-error]="!!errors().siret" [attr.aria-invalid]="errors().siret ? 'true' : null" [readonly]="company.kybVerified()" maxlength="24" [placeholder]="companyIdFormat().example" [ngModel]="draft().siret" (ngModelChange)="patchDraft({ siret: $event })" name="siret" />
                    @if (errors().siret) {
                      <p class="hint-error" role="alert">{{ errors().siret }}</p>
                    } @else {
                      <p class="hint">{{ companyIdFormat().hint | translate }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" [class.label-error]="!!errors().vatNumber" for="vatNumber">{{ 'TVA intracommunautaire' | translate }}</label>
                    <input id="vatNumber" class="input font-mono uppercase read-only:bg-ink-50 read-only:text-ink-600" [class.input-error]="!!errors().vatNumber" [attr.aria-invalid]="errors().vatNumber ? 'true' : null" [readonly]="company.kybVerified()" placeholder="FR12345678901" [ngModel]="draft().vatNumber" (ngModelChange)="patchDraft({ vatNumber: $event })" name="vatNumber" />
                    @if (errors().vatNumber) {
                      <p class="hint-error" role="alert">{{ errors().vatNumber }}</p>
                    } @else {
                      <p class="hint">{{ 'Format FR + clé + SIREN.' | translate }}</p>
                    }
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3">
                  <p class="text-[11px] text-ink-500">{{ 'Dernière mise à jour :' | translate }} {{ formatDate(company.profile()?.vatValidatedAt) }}</p>
                  @if (company.kybVerified()) {
                    <p class="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <app-icon name="shield" [size]="14" />{{ 'Dossier vérifié par notre équipe — contactez le support pour modifier ces informations.' | translate }}
                    </p>
                  } @else {
                    <button type="submit" class="btn-primary" [disabled]="company.saving()">
                      @if (company.saving()) {
                        <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                        {{ 'Enregistrement…' | translate }}
                      } @else {
                        <app-icon name="check" [size]="15" /> {{ 'Enregistrer' | translate }}
                      }
                    </button>
                  }
                </div>
              </form>
            </section>

            <!-- Adresses -->
            <section class="card overflow-hidden">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                <div>
                  <p class="section-title text-sm">{{ 'Adresses' | translate }}</p>
                  <p class="mt-0.5 text-xs text-ink-500">{{ company.addresses().length }} {{ 'adresse(s) enregistrée(s)' | translate }}</p>
                </div>
                <button type="button" class="btn-outline btn-sm" (click)="openAddressForm()">
                  <app-icon name="plus" [size]="13" />{{ 'Nouvelle adresse' | translate }}</button>
              </div>

              @if (addressFormOpen()) {
                <form class="space-y-3 border-b border-ink-200 bg-brass-50/50 p-4" (submit)="saveAddress($event)">
                  <div class="flex items-center justify-between">
                    <p class="text-xs font-bold text-ink-900">{{ editingAddressId() ? t('Modifier l’adresse') : t('Ajouter une adresse') }}</p>
                    <button type="button" class="text-ink-400 hover:text-ink-700" (click)="closeAddressForm()" [attr.aria-label]="t('Fermer')">
                      <app-icon name="x" [size]="15" />
                    </button>
                  </div>
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="sm:col-span-2">
                      <label class="label" for="addressName">{{ 'Libellé' | translate }}</label>
                      <input id="addressName" class="input" [placeholder]="t('Siège, Entrepôt, Atelier…')" [ngModel]="addressDraft().addressName" (ngModelChange)="patchAddress({ addressName: $event })" name="addressName" />
                    </div>
                    <div>
                      <label class="label" for="firstName">{{ 'Prénom' | translate }}</label>
                      <input id="firstName" class="input" [ngModel]="addressDraft().firstName" (ngModelChange)="patchAddress({ firstName: $event })" name="firstName" />
                    </div>
                    <div>
                      <label class="label" for="lastName">{{ 'Nom' | translate }}</label>
                      <input id="lastName" class="input" [ngModel]="addressDraft().lastName" (ngModelChange)="patchAddress({ lastName: $event })" name="lastName" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="line1">{{ 'Adresse' | translate }}</label>
                      <input id="line1" class="input" [ngModel]="addressDraft().line1" (ngModelChange)="patchAddress({ line1: $event })" name="line1" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="line2">{{ 'Complément' | translate }}</label>
                      <input id="line2" class="input" [ngModel]="addressDraft().line2" (ngModelChange)="patchAddress({ line2: $event })" name="line2" />
                    </div>
                    <div>
                      <label class="label" for="postalCode">{{ 'Code postal' | translate }}</label>
                      <input id="postalCode" class="input tabular-nums" [ngModel]="addressDraft().postalCode" (ngModelChange)="patchAddress({ postalCode: $event })" name="postalCode" />
                    </div>
                    <div>
                      <label class="label" for="city">{{ 'Ville' | translate }}</label>
                      <input id="city" class="input" [ngModel]="addressDraft().city" (ngModelChange)="patchAddress({ city: $event })" name="city" />
                    </div>
                    <div>
                      <label class="label" for="country">{{ 'Pays' | translate }}</label>
                      <input id="country" class="input" [ngModel]="addressDraft().country" (ngModelChange)="patchAddress({ country: $event })" name="country" />
                    </div>
                    <div>
                      <label class="label" for="countryCode">{{ 'Code pays' | translate }}</label>
                      <input id="countryCode" class="input uppercase" maxlength="2" [ngModel]="addressDraft().countryCode" (ngModelChange)="patchAddress({ countryCode: ($event || '').toUpperCase() })" name="countryCode" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="label" for="phone">{{ 'Téléphone' | translate }}</label>
                      <input id="phone" class="input" [ngModel]="addressDraft().phone" (ngModelChange)="patchAddress({ phone: $event })" name="phone" />
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-4">
                    <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
                      <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="addressDraft().isDefaultShipping" (change)="patchAddress({ isDefaultShipping: !addressDraft().isDefaultShipping })" />{{ 'Livraison par défaut' | translate }}</label>
                    <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700">
                      <input type="checkbox" class="h-4 w-4 rounded border-ink-300" [checked]="addressDraft().isDefaultBilling" (change)="patchAddress({ isDefaultBilling: !addressDraft().isDefaultBilling })" />{{ 'Facturation par défaut' | translate }}</label>
                  </div>
                  <div class="flex justify-end gap-2">
                    <button type="button" class="btn-ghost btn-sm" (click)="closeAddressForm()">{{ 'Annuler' | translate }}</button>
                    <button type="submit" class="btn-primary btn-sm">{{ 'Enregistrer l’adresse' | translate }}</button>
                  </div>
                </form>
              }

              <div class="divide-y divide-ink-100">
                @for (address of company.addresses(); track address.id) {
                  <div class="flex items-start gap-3 p-4">
                    <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600">
                      <app-icon name="pin" [size]="15" />
                    </span>
                    <div class="min-w-0 flex-1 text-xs">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <p class="font-bold text-ink-900">{{ address.addressName || t('Adresse') }}</p>
                        @if (address.isDefaultShipping) {
                          <span class="badge bg-emerald-100 text-emerald-800">{{ 'Livraison' | translate }}</span>
                        }
                        @if (address.isDefaultBilling) {
                          <span class="badge bg-steel-100 text-steel-800">{{ 'Facturation' | translate }}</span>
                        }
                      </div>
                      <p class="mt-1 leading-relaxed text-ink-600">
                        {{ address.firstName }} {{ address.lastName }}<br />
                        {{ address.line1 }}<br />
                        @if (address.line2) { {{ address.line2 }}<br /> }
                        {{ address.postalCode }} {{ address.city }} · {{ address.country }}
                      </p>
                      @if (address.phone) {
                        <p class="mt-1 text-[11px] text-ink-400">{{ address.phone }}</p>
                      }
                    </div>
                    <div class="flex shrink-0 flex-col gap-1">
                      <div class="flex gap-1">
                        <button type="button" class="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-800" (click)="editAddress(address)" [attr.aria-label]="t('Modifier')">
                          <app-icon name="settings" [size]="14" />
                        </button>
                        <button type="button" class="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" (click)="removeAddress(address)" [attr.aria-label]="t('Supprimer')">
                          <app-icon name="trash" [size]="14" />
                        </button>
                      </div>
                      <button type="button" class="rounded-lg px-1.5 py-1 text-[10px] font-semibold text-ink-500 hover:bg-ink-100" (click)="setDefault(address, 'shipping')" [disabled]="address.isDefaultShipping">{{ 'Livraison défaut' | translate }}</button>
                      <button type="button" class="rounded-lg px-1.5 py-1 text-[10px] font-semibold text-ink-500 hover:bg-ink-100" (click)="setDefault(address, 'billing')" [disabled]="address.isDefaultBilling">{{ 'Facturation défaut' | translate }}</button>
                    </div>
                  </div>
                } @empty {
                  <div class="p-6 text-center text-xs text-ink-500">{{ 'Aucune adresse enregistrée. Ajoutez au moins une adresse de livraison pour commander.' | translate }}</div>
                }
              </div>
            </section>
          </div>

          <!-- Colonne conformité -->
          <aside class="space-y-4">
            <section class="card overflow-hidden">
              <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                <p class="section-title text-sm">{{ 'TVA intracommunautaire' | translate }}</p>
              </div>
              <div class="p-4">
                <div class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5" [class]="company.vatSettled() ? 'border-emerald-200 bg-emerald-50' : vatTone().box">
                  <div class="flex items-center gap-2 text-xs">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full" [class]="company.vatSettled() ? 'bg-emerald-100 text-emerald-700' : vatState() === 'INVALID' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'">
                      <app-icon [name]="company.vatSettled() ? 'check' : 'alert'" [size]="14" />
                    </span>
                    <div>
                      <p class="font-bold text-ink-900">{{ company.vatValidated() ? t('TVA validée via VIES') : company.kybVerified() ? t('TVA validée par notre équipe') : vatState() === 'INVALID' ? t('Numéro non reconnu par VIES') : vatState() === 'UNAVAILABLE' ? t('Service VIES indisponible') : t('Validation VIES requise') }}</p>
                      <p class="text-[10px] text-ink-500">{{ company.profile()?.vatNumber || t('Renseignez votre numéro de TVA') }}</p>
                    </div>
                  </div>
                </div>

                @if (company.vatValidated()) {
                  <dl class="mt-3 space-y-1.5 text-xs">
                    <div class="flex justify-between gap-2"><dt class="text-ink-500">{{ 'Consultation' | translate }}</dt><dd class="font-mono text-[10px] font-semibold text-ink-900">{{ company.profile()?.vatValidationConsultationNumber || '—' }}</dd></div>
                    <div class="flex justify-between gap-2"><dt class="text-ink-500">{{ 'Validée le' | translate }}</dt><dd class="font-semibold text-ink-900">{{ formatDate(company.profile()?.vatValidatedAt) }}</dd></div>
                  </dl>
                } @else if (!company.kybVerified()) {
                  @if (vatState() === 'INVALID') {
                    <p class="mt-3 text-xs font-semibold text-red-700">{{ 'VIES ne reconnaît pas ce numéro. Vérifiez-le, corrigez-le puis relancez la vérification.' | translate }}</p>
                  } @else if (vatState() === 'UNAVAILABLE') {
                    <p class="mt-3 text-xs font-semibold text-amber-700">{{ 'Le service VIES ne répond pas pour le moment. Votre numéro n’est pas refusé : réessayez plus tard.' | translate }}</p>
                  }
                  @if (company.profile()?.vatCheckedAt) {
                    <p class="mt-1 text-[11px] text-ink-500">{{ 'Dernière vérification :' | translate }} {{ formatDate(company.profile()?.vatCheckedAt) }}</p>
                  }
                  <p class="mt-3 text-xs leading-relaxed text-ink-500">{{ 'La validation VIES permet l’application de l’autoliquidation de la TVA sur vos commandes intracommunautaires.' | translate }}</p>
                  <button type="button" class="btn-primary mt-3 w-full" [disabled]="company.validatingVat() || !draft().vatNumber" (click)="validateVat()">
                    @if (company.validatingVat()) {
                      <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                      {{ 'Vérification VIES…' | translate }}
                    } @else {
                      <app-icon name="shield" [size]="15" /> {{ (vatState() === 'NOT_CHECKED' ? 'Vérifier mon numéro' : 'Relancer la vérification') | translate }}
                    }
                  </button>
                }

                @if (company.vatValidated() && company.isEu()) {
                  <div class="mt-3">
                    <app-vat-notice [applied]="true" [notice]="t('Votre compte est configuré pour l’autoliquidation intracommunautaire. La TVA sera due par votre société sur les factures éligibles.')" />
                  </div>
                }
              </div>
            </section>

            <section class="card p-4">
              <p class="section-title text-sm">{{ 'Vérification KYB' | translate }}</p>
              <div class="mt-2 flex items-center gap-2">
                <app-status-badge kind="kyb" [status]="company.profile()?.kybStatus ?? 'NOT_STARTED'" />
                @if (company.kybVerified()) {
                  <span class="text-[11px] text-emerald-700">{{ 'Compte professionnel vérifié' | translate }}</span>
                }
              </div>
              <p class="mt-2 text-xs leading-relaxed text-ink-500">{{ 'La vérification d’entreprise (KYB) contrôle l’existence légale, le SIRET et les dirigeants. Elle est requise pour les paiements à terme et les tarifs négociés.' | translate }}</p>
              @if (company.profile()?.kybReason) {
                <p class="mt-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800"><span class="font-bold">{{ 'Motif :' | translate }}</span> {{ company.profile()?.kybReason }}</p>
              }
              @if (company.profile()?.kybNotes) {
                <p class="mt-2 rounded-lg bg-ink-50 p-2 text-[11px] text-ink-600"><span class="font-bold">{{ 'Note :' | translate }}</span> {{ company.profile()?.kybNotes }}</p>
              }
              @if (company.profile()?.kybReviewedAt) {
                <p class="mt-2 text-[11px] text-ink-500">Dernier examen : {{ formatDate(company.profile()?.kybReviewedAt) }} @if (company.profile()?.kybReviewedBy) { par {{ company.profile()?.kybReviewedBy }} }</p>
              }
              <div class="mt-3 space-y-1.5 text-[11px] text-ink-600">
                <p class="flex items-center gap-1.5">
                  <app-icon [name]="draft().companyName ? 'check' : 'clock'" [size]="12" [class]="draft().companyName ? 'text-emerald-600' : 'text-ink-400'" />{{ 'Raison sociale renseignée' | translate }}</p>
                <p class="flex items-center gap-1.5">
                  <app-icon [name]="hasSiret() ? 'check' : 'clock'" [size]="12" [class]="hasSiret() ? 'text-emerald-600' : 'text-ink-400'" />{{ 'Numéro d’immatriculation valide' | translate }}</p>
                <p class="flex items-center gap-1.5">
                  <app-icon [name]="company.vatValidated() ? 'check' : 'clock'" [size]="12" [class]="company.vatValidated() ? 'text-emerald-600' : 'text-ink-400'" />{{ 'TVA contrôlée VIES' | translate }}</p>
              </div>
            </section>

            <section class="card p-4">
              <p class="section-title text-sm">{{ 'Interlocuteur dédié' | translate }}</p>
              <p class="mt-2 text-xs leading-relaxed text-ink-500">{{ 'Votre chargé de compte B2B vous accompagne sur les tarifs, les volumes et les conditions de règlement.' | translate }}</p>
              <div class="mt-3 space-y-1.5 text-xs">
                <a [href]="'mailto:' + ('shell.support_mail' | translate)" class="flex items-center gap-2 font-semibold text-ink-800 hover:text-brass-700"><app-icon name="mail" [size]="14" /> {{ 'shell.support_mail' | translate }}</a>
                <a href="tel:+33184250112" class="flex items-center gap-2 font-semibold text-ink-800 hover:text-brass-700"><app-icon name="phone" [size]="14" /> +33 1 84 25 01 12</a>
              </div>
            </section>
          </aside>
        </div>
      }
    </div>
  `
})
export class CompanyProfileComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly company = inject(CompanyProfileService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly formatDate = formatDate;

  readonly draft = signal<CompanyDraft>({ companyName: '', siret: '', vatNumber: '' });
  readonly addressDraft = signal<UserAddressDto>(this.emptyAddress());
  readonly editingAddressId = signal<string | null>(null);
  readonly addressFormOpen = signal(false);
  readonly errors = signal<Record<string, string>>({});
  private initialized = false;
  private savingAddress = false;

  readonly companyCountry = computed(() => countryFromVat(this.draft().vatNumber));
  readonly companyIdFormat = computed(() => companyIdFormat(this.companyCountry()));
  readonly hasSiret = computed(() => {
    const value = this.draft().siret.trim();
    return value.length > 0 && isValidCompanyId(value, this.companyCountry());
  });

  constructor() {
    this.company.load();
    this.company.loadAddresses();
    effect(() => {
      const profile = this.company.profile();
      if (!profile || this.initialized) return;
      this.initialized = true;
      this.draft.set({
        companyName: profile.companyName ?? '',
        siret: profile.siret ?? '',
        vatNumber: profile.vatNumber ?? ''
      });
    });
  }

  reload(): void {
    this.company.load(true);
    this.company.loadAddresses(true);
  }

  patchDraft(patch: Partial<CompanyDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...patch }));
    this.errors.update((errors) => {
      const next = { ...errors };
      for (const key of Object.keys(patch)) delete next[key];
      return next;
    });
  }

  private focusField(id: string): void {
    if (typeof document === 'undefined') return;
    setTimeout(() => {
      const element = document.getElementById(id) as HTMLElement | null;
      if (!element) return;
      if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      element.focus({ preventScroll: true });
    }, 50);
  }

  saveCompany(event: Event): void {
    event.preventDefault();
    const draft = this.draft();
    const errors: Record<string, string> = {};
    if (!draft.companyName.trim()) errors["companyName"] = tr("La raison sociale est obligatoire.");
    const siret = companyIdForStorage(draft.siret);
    if (siret && !isValidCompanyId(siret, countryFromVat(draft.vatNumber))) {
      errors["siret"] = tr("Numéro d’immatriculation invalide pour ce pays. Exemple : {{example}}", { example: companyIdFormat(countryFromVat(draft.vatNumber)).example || '—' });
    }
    const vat = draft.vatNumber.replace(/\s/g, '').toUpperCase();
    if (vat && !/^[A-Z]{2}[A-Z0-9]{2,13}$/.test(vat)) errors["vatNumber"] = tr("Numéro de TVA intracommunautaire invalide.");
    this.errors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.toast.warning(tr("Formulaire incomplet"), tr("Corrigez les champs signalés avant d’enregistrer."));
      this.focusField(Object.keys(errors)[0]);
      return;
    }

    const profile = this.company.profile();
    const payload: B2BCompanyProfileDto = {
      ...(profile ?? { companyName: '', vatValidated: false }),
      companyName: draft.companyName.trim(),
      siret: siret || undefined,
      vatNumber: vat || undefined
    };
    this.company.save(payload).subscribe({
      next: () => this.toast.success(tr("Profil mis à jour"), tr("Vos informations légales ont été enregistrées.")),
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  readonly vatState = computed(() => vatCheckState(this.company.profile()));
  readonly vatTone = computed(() => vatCheckTone(this.vatState()));

  validateVat(): void {
    if (this.company.vatSettled()) return;
    const profile = this.company.profile();
    if (!profile) {
      this.toast.error(tr("Validation impossible"), tr("Enregistrez d’abord les informations société."));
      return;
    }
    const payload: B2BCompanyProfileDto = {
      ...profile,
      companyName: this.draft().companyName.trim(),
      siret: companyIdForStorage(this.draft().siret) || undefined,
      vatNumber: this.draft().vatNumber.replace(/\s/g, '').toUpperCase() || undefined
    };
    if (!payload.companyName || !payload.vatNumber) {
      this.toast.error(tr("Validation impossible"), tr("Renseignez la raison sociale et le numéro TVA avant la validation."));
      return;
    }
    this.company.validateVatNumber(payload).subscribe({
      next: (profile) => {
        const state = vatCheckState(profile);
        if (state === 'VALID') {
          this.toast.success(tr("TVA validée"), tr("Votre numéro est conforme au registre VIES. L’autoliquidation est activée."));
        } else if (state === 'INVALID') {
          this.toast.error(tr("Numéro non reconnu par VIES"), tr("VIES ne reconnaît pas ce numéro. Vérifiez-le, corrigez-le puis relancez la vérification."));
        } else {
          this.toast.error(tr("Service VIES indisponible"), tr("Le service VIES ne répond pas pour le moment. Votre numéro n’est pas refusé : réessayez plus tard."));
        }
      },
      error: (error: unknown) => this.toast.error(tr("Validation VIES impossible"), apiErrorMessage(error))
    });
  }

  openAddressForm(): void {
    this.editingAddressId.set(null);
    this.addressDraft.set(this.emptyAddress());
    this.addressFormOpen.set(true);
  }

  editAddress(address: UserAddressDto): void {
    this.editingAddressId.set(address.id ?? null);
    this.addressDraft.set({ ...address });
    this.addressFormOpen.set(true);
  }

  closeAddressForm(): void {
    this.addressFormOpen.set(false);
    this.editingAddressId.set(null);
  }

  patchAddress(patch: Partial<UserAddressDto>): void {
    this.addressDraft.update((address) => ({ ...address, ...patch }));
  }

  saveAddress(event: Event): void {
    event.preventDefault();
    const draft = this.addressDraft();
    if (!draft.firstName || !draft.lastName || !draft.line1 || !draft.postalCode || !draft.city) {
      this.toast.warning(tr("Adresse incomplète"), tr("Renseignez le nom, l’adresse, le code postal et la ville."));
      return;
    }
    if (!/^[A-Za-z]{2}$/.test((draft.countryCode ?? '').trim())) {
      this.toast.warning(tr("Adresse incomplète"), tr("Le code pays doit contenir 2 lettres (ex. FR)."));
      return;
    }
    if (this.savingAddress) return;
    this.savingAddress = true;
    const id = this.editingAddressId();
    const payload = { ...draft, countryCode: draft.countryCode!.trim().toUpperCase(), ...(id ? { id } : {}) };
    this.company.saveAddress(payload).pipe(finalize(() => { this.savingAddress = false; })).subscribe({
      next: () => {
        this.toast.success(id ? tr("Adresse mise à jour") : tr("Adresse ajoutée"), draft.addressName || `${draft.postalCode} ${draft.city}`);
        this.closeAddressForm();
      },
      error: (error: unknown) => this.toast.error(tr("Adresse non enregistrée"), apiErrorMessage(error))
    });
  }

  async removeAddress(address: UserAddressDto): Promise<void> {
    if (!address.id) return;
    if (!(await this.confirmDialog.confirm(tr("Supprimer cette adresse ?")))) return;
    this.company.removeAddress(address.id).subscribe({
      next: () => this.toast.info(tr("Adresse supprimée"), address.addressName || address.line1),
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }

  setDefault(address: UserAddressDto, type: "shipping" | "billing"): void {
    if (!address.id) return;
    const updates = this.company.addresses()
      .filter((a) => !!a.id)
      .filter((a) => type === "shipping" ? (a.isDefaultShipping || a.id === address.id) : (a.isDefaultBilling || a.id === address.id))
      .map((a) => ({
        id: a.id!,
        address: {
          ...a,
          isDefaultShipping: type === "shipping" ? a.id === address.id : !!a.isDefaultShipping,
          isDefaultBilling: type === "billing" ? a.id === address.id : !!a.isDefaultBilling
        }
      }));
    if (updates.length === 0) return;
    this.company.bulkAddressOps(updates.map((u) => ({ type: 'UPDATE' as const, id: u.id, address: u.address }))).subscribe({
      next: () => { this.toast.success(type === "shipping" ? tr("Adresse de livraison par défaut mise à jour.") : tr("Adresse de facturation par défaut mise à jour.")); this.company.load(true); },
      error: (error: unknown) => this.toast.error(tr("Mise à jour impossible"), apiErrorMessage(error))
    });
  }

  private emptyAddress(): UserAddressDto {
    return {
      addressName: '',
      firstName: this.auth.user()?.firstName ?? '',
      lastName: this.auth.user()?.lastName ?? '',
      line1: '',
      line2: '',
      postalCode: '',
      city: '',
      country: tr("France"),
      countryCode: 'FR',
      phone: this.auth.user()?.phone ?? '',
      isDefaultShipping: this.company.addresses().length === 0,
      isDefaultBilling: this.company.addresses().length === 0
    } as unknown as UserAddressDto;
  }
}

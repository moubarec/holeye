import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminTaxesService } from '../../../core/services/admin-taxes.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { numberFr } from '../../../core/utils/format';
import { TaxDto } from '../../../api/models';

@Component({
  selector: "app-b2b-taxes",
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">{{ 'Administration' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Taxes' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Barèmes de TVA par pays/région utilisés dans le calcul de prix.' | translate }}</p>
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-2">
          <p class="section-title text-sm">{{ 'Barèmes' | translate }}</p>
          <span class="flex gap-1">
            <button class="btn-ghost btn-xs" type="button" [disabled]="taxes.page() === 0" (click)="taxes.load(taxes.page() - 1)">{{ 'Précédent' | translate }}</button>
            <button class="btn-ghost btn-xs" type="button" [disabled]="taxes.page() + 1 >= taxes.totalPages()" (click)="taxes.load(taxes.page() + 1)">{{ 'Suivant' | translate }}</button>
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[44rem] text-left text-xs">
            <thead class="border-b border-ink-200 bg-ink-50/70 text-ink-500">
              <tr>
                <th class="px-4 py-2 font-semibold">{{ 'Nom' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Zone' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Code taxe' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Taux' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Port' | translate }}</th>
                <th class="px-4 py-2 font-semibold">{{ 'Statut' | translate }}</th>
                <th class="px-4 py-2 text-right font-semibold">{{ 'Actions' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100">
              @for (tax of taxes.taxes(); track tax.id) {
                <tr>
                  <td class="px-4 py-2 font-medium text-ink-900">{{ tax.name }}</td>
                  <td class="px-4 py-2 text-ink-600">{{ zoneLabel(tax) }}</td>
                  <td class="px-4 py-2 font-mono text-[10px] text-ink-500">{{ tax.taxCode || '—' }}</td>
                  <td class="px-4 py-2 text-right tabular-nums">{{ numberFr(tax.rate, 2) }} %</td>
                  <td class="px-4 py-2 text-ink-600">{{ tax.applicableToShipping ? t('Oui') : t('Non') }}</td>
                  <td class="px-4 py-2">
                    <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [class]="tax.active ? 'bg-emerald-100 text-emerald-700' : 'bg-ink-100 text-ink-500'">{{ tax.active ? t('Actif') : t('Inactif') }}</span>
                  </td>
                  <td class="px-4 py-2 text-right">
                    <button class="btn-ghost btn-xs" type="button" (click)="editTax(tax)">{{ 'Modifier' | translate }}</button>
                    <button class="btn-ghost btn-xs text-red-600" type="button" [disabled]="taxes.saving()" (click)="deleteTax(tax)">{{ 'Supprimer' | translate }}</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="px-4 py-4 text-ink-500">{{ taxes.loading() ? t('Chargement des barèmes…') : t('Aucun barème de taxe.') }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="border-t border-ink-100 px-4 py-2 text-[10px] text-ink-500">{{ 'Page' | translate }} {{ taxes.page() + 1 }} / {{ taxes.totalPages() }} · {{ taxes.totalElements() }} {{ 'barèmes' | translate }}</p>
      </div>

      <div class="card p-4">
        <p class="section-title text-sm">{{ editingId() ? t('Modifier le barème') : t('Nouveau barème') }}</p>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label class="block">
            <span class="label">{{ 'Nom *' | translate }}</span>
            <input class="input input-sm mt-1" [placeholder]="t('TVA France standard')" [ngModel]="name()" (ngModelChange)="name.set($event)" name="taxName" />
          </label>
          <label class="block">
            <span class="label">{{ 'Code pays (ISO 2) *' | translate }}</span>
            <input class="input input-sm mt-1 uppercase" maxlength="2" placeholder="FR" [ngModel]="countryCode()" (ngModelChange)="countryCode.set($event)" name="taxCountryCode" />
          </label>
          <label class="block">
            <span class="label">{{ 'État / région' | translate }}</span>
            <input class="input input-sm mt-1" [ngModel]="stateCode()" (ngModelChange)="stateCode.set($event)" name="taxStateCode" />
          </label>
          <label class="block">
            <span class="label">{{ 'Ville' | translate }}</span>
            <input class="input input-sm mt-1" [ngModel]="city()" (ngModelChange)="city.set($event)" name="taxCity" />
          </label>
          <label class="block">
            <span class="label">{{ 'Taux (%) *' | translate }}</span>
            <input class="input input-sm mt-1 tabular-nums" type="number" min="0" step="0.1" placeholder="20" [ngModel]="rate()" (ngModelChange)="rate.set($event)" name="taxRate" />
          </label>
          <label class="block">
            <span class="label">{{ 'Code taxe' | translate }}</span>
            <input class="input input-sm mt-1" placeholder="FR-STANDARD" [ngModel]="taxCode()" (ngModelChange)="taxCode.set($event)" name="taxCode" />
          </label>
          <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700">
            <input type="checkbox" [checked]="applicableToShipping()" (change)="applicableToShipping.set($any($event.target).checked)" />{{ 'Applicable au port' | translate }}</label>
          <label class="flex items-center gap-1.5 pt-6 text-xs text-ink-700">
            <input type="checkbox" [checked]="active()" (change)="active.set($any($event.target).checked)" />{{ 'Actif' | translate }}</label>
        </div>
        <div class="mt-3 flex items-center gap-2">
          <button class="btn-primary btn-sm" type="button" [disabled]="taxes.saving() || !formValid()" (click)="saveTax()">
            {{ taxes.saving() ? 'Enregistrement…' : editingId() ? t('Enregistrer') : t('Créer') }}
          </button>
          @if (editingId()) {
            <button class="btn-ghost btn-sm" type="button" (click)="resetForm()">{{ 'Annuler' | translate }}</button>
          }
        </div>
      </div>
    </div>
  `
})
export class B2bTaxesComponent {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly taxes = inject(AdminTaxesService);
  private readonly toast = inject(ToastService);
  readonly numberFr = numberFr;

  readonly editingId = signal('');
  readonly name = signal('');
  readonly countryCode = signal('');
  readonly stateCode = signal('');
  readonly city = signal('');
  readonly rate = signal<number | null>(null);
  readonly taxCode = signal('');
  readonly applicableToShipping = signal(false);
  readonly active = signal(true);

  constructor() {
    this.taxes.load();
  }

  formValid(): boolean {
    return this.name().trim().length > 0 && this.countryCode().trim().length >= 2 && this.rate() != null && Number(this.rate()) >= 0 && Number(this.rate()) <= 100;
  }

  zoneLabel(tax: TaxDto): string {
    return [tax.countryCode, tax.stateCode, tax.city].filter(Boolean).join(' · ') || '—';
  }

  editTax(tax: TaxDto): void {
    this.editingId.set(tax.id);
    this.name.set(tax.name ?? '');
    this.countryCode.set(tax.countryCode ?? '');
    this.stateCode.set(tax.stateCode ?? '');
    this.city.set(tax.city ?? '');
    this.rate.set(tax.rate ?? null);
    this.taxCode.set(tax.taxCode ?? '');
    this.applicableToShipping.set(tax.applicableToShipping ?? false);
    this.active.set(tax.active ?? true);
  }

  resetForm(): void {
    this.editingId.set('');
    this.name.set('');
    this.countryCode.set('');
    this.stateCode.set('');
    this.city.set('');
    this.rate.set(null);
    this.taxCode.set('');
    this.applicableToShipping.set(false);
    this.active.set(true);
  }

  saveTax(): void {
    if (!this.formValid()) return;
    const body = {
      name: this.name().trim(),
      countryCode: this.countryCode().trim().toUpperCase(),
      stateCode: this.stateCode().trim() || null,
      city: this.city().trim() || null,
      rate: Number(this.rate()),
      taxCode: this.taxCode().trim() || null,
      applicableToShipping: this.applicableToShipping(),
      active: this.active()
    };
    const editingId = this.editingId();
    const request$ = editingId ? this.taxes.update(editingId, body) : this.taxes.create(body);
    request$.subscribe({
      next: () => {
        this.toast.success(editingId ? tr("Barème mis à jour.") : tr("Barème créé."));
        this.resetForm();
      },
      error: (error: unknown) => this.toast.error(tr("Enregistrement impossible"), apiErrorMessage(error))
    });
  }

  async deleteTax(tax: TaxDto): Promise<void> {
    if (!(await this.confirmDialog.confirm(tr("Supprimer ce barème de taxe ?")))) return;
    this.taxes.delete(tax.id).subscribe({
      next: () => {
        if (this.editingId() === tax.id) this.resetForm();
        this.toast.success(tr("Barème supprimé."));
      },
      error: (error: unknown) => this.toast.error(tr("Suppression impossible"), apiErrorMessage(error))
    });
  }
}

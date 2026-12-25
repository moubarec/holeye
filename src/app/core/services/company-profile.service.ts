import { tr } from '../i18n/translation.service';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, switchMap, tap } from "rxjs";
import { Api } from '../../api/api';
import { B2BCompanyProfileDto, UserAddressDto } from '../../api/models';
import { b2BCompanyProfileControllerGet as get } from '../../api/fn/b-2-b-company-profile/b-2-b-company-profile-controller-get';
import { b2BCompanyProfileControllerUpdate as update4 } from '../../api/fn/b-2-b-company-profile/b-2-b-company-profile-controller-update';
import { b2BCompanyProfileControllerCreate as createProfile } from '../../api/fn/b-2-b-company-profile/b-2-b-company-profile-controller-create';
import { b2BCompanyProfileControllerValidateVat as validateVat } from '../../api/fn/b-2-b-company-profile/b-2-b-company-profile-controller-validate-vat';
import { profileControllerAddAddress as addAddress } from '../../api/fn/user-profile/profile-controller-add-address';
import { profileControllerDeleteAddress as deleteAddress } from '../../api/fn/user-profile/profile-controller-delete-address';
import { profileControllerGetAddresses as getAddresses } from '../../api/fn/user-profile/profile-controller-get-addresses';
import { profileControllerUpdateAddress as updateAddress } from '../../api/fn/user-profile/profile-controller-update-address';
import { profileControllerPatchAddress as patchAddress } from '../../api/fn/user-profile/profile-controller-patch-address';
import { profileControllerBulkAddressOperations as bulkAddressOperations } from '../../api/fn/user-profile/profile-controller-bulk-address-operations';
import { apiErrorMessage } from '../utils/api-error';

@Injectable({ providedIn: "root" })
export class CompanyProfileService {
  private readonly api = inject(Api);

  readonly profile = signal<B2BCompanyProfileDto | null>(null);
  readonly addresses = signal<UserAddressDto[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly validatingVat = signal(false);
  readonly error = signal<string | null>(null);

  readonly kybVerified = computed(() => {
    const status = this.profile()?.kybStatus ?? '';
    return status === 'VERIFIED';
  });
  readonly vatValidated = computed(() => Boolean(this.profile()?.vatValidated));
  /** The VAT number is settled: validated through VIES or approved with the whole KYB file. */
  readonly vatSettled = computed(() => this.vatValidated() || this.kybVerified());
  readonly isEu = computed(() => {
    const country = this.addresses()[0]?.countryCode ?? 'FR';
    return country !== 'FR';
  });

  /** Re-reads the profile without a loading flag: picks up a KYB decision taken by an admin. */
  refreshQuietly(): void {
    if (this.loading() || this.saving() || this.validatingVat()) return;
    this.api.invoke(get, {}).subscribe({
      next: (profile: B2BCompanyProfileDto) => {
        const current = this.profile();
        if (!current || current.kybStatus !== profile.kybStatus || current.vatValidated !== profile.vatValidated
          || current.kybReviewedAt !== profile.kybReviewedAt) {
          this.profile.set(profile);
        }
      },
      error: () => undefined
    });
  }

  load(force = false): void {
    if (this.profile() && !force) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .invoke(get, {})
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (profile: B2BCompanyProfileDto) => this.profile.set(profile),
        error: (error: unknown) => {
          const status = (error as { status?: number })?.status;
          if (status === 404) {
            this.profile.set(null);
            return;
          }
          this.error.set(apiErrorMessage(error, tr("Profil société indisponible.")));
        }
      });
  }

  loadAddresses(force = false): void {
    if (this.addresses().length > 0 && !force) return;
    this.api.invoke(getAddresses, {}).subscribe({
      next: (addresses) => this.addresses.set(addresses),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, tr("Adresses indisponibles.")))
    });
  }

  save(draft: B2BCompanyProfileDto): Observable<B2BCompanyProfileDto> {
    this.saving.set(true);
    const hasProfile = !!this.profile()?.userId || !!this.profile()?.companyName;
    const call = hasProfile ? update4 : createProfile;
    return this.api.invoke(call, { body: draft }).pipe(
      tap((profile: B2BCompanyProfileDto) => this.profile.set(profile)),
      finalize(() => this.saving.set(false))
    );
  }

  validateVatNumber(draft?: B2BCompanyProfileDto): Observable<B2BCompanyProfileDto> {
    this.validatingVat.set(true);
    const profile = draft ?? this.profile();
    if (!profile) {
      this.validatingVat.set(false);
      throw new Error(tr("Le profil société doit être renseigné avant la validation TVA."));
    }
    return this.api.invoke(update4, { body: profile }).pipe(
      tap((saved: B2BCompanyProfileDto) => this.profile.set(saved)),
      switchMap(() => this.api.invoke(validateVat, {})),
      tap((profile: B2BCompanyProfileDto) => this.profile.set(profile)),
      finalize(() => this.validatingVat.set(false))
    );
  }

  createAddress(address: UserAddressDto): Observable<UserAddressDto> {
    return this.api.invoke(addAddress, { body: address }).pipe(
      tap((created: UserAddressDto) => this.addresses.update((items) => [...items, created]))
    );
  }

  updateAddress(id: string, address: UserAddressDto): Observable<UserAddressDto> {
    return this.api.invoke(updateAddress, { id, body: address }).pipe(
      tap((updated: UserAddressDto) => this.addresses.update((items) => items.map((item) => (item.id === id ? updated : item))))
    );
  }

  patchAddress(id: string, address: Partial<UserAddressDto>): Observable<UserAddressDto> {
    return this.api.invoke(patchAddress, { id, body: address as UserAddressDto }).pipe(
      tap((updated: UserAddressDto) => this.addresses.update((items) => items.map((item) => (item.id === id ? { ...item, ...updated } : item))))
    );
  }

  saveAddress(address: UserAddressDto): Observable<UserAddressDto> {
    return address.id ? this.patchAddress(address.id, address) : this.createAddress(address);
  }

  bulkAddressOps(operations: Array<{ type: 'CREATE' | 'UPDATE' | 'DELETE'; id?: string; address?: UserAddressDto }>) {
    return this.api.invoke(bulkAddressOperations, { body: { operations } }).pipe(
      tap((response) => {
        // Le backend est atomique : une opération en échec renvoie une erreur HTTP et rien n'est appliqué.
        // On garde ce garde-fou au cas où une réponse 200 porterait encore des erreurs.
        const failures = response?.errors ?? [];
        if (failures.length > 0) throw new Error(failures.join(' · '));
      }),
      tap(() => this.loadAddresses(true))
    );
  }

  removeAddress(id: string): Observable<void> {
    return this.api.invoke(deleteAddress, { id }).pipe(
      tap(() => this.addresses.update((items) => items.filter((item) => item.id !== id)))
    );
  }

  defaultShippingAddress(): UserAddressDto | null {
    return (
      this.addresses().find((address) => address.isDefaultShipping) ?? this.addresses()[0] ?? null
    );
  }

  defaultBillingAddress(): UserAddressDto | null {
    return (
      this.addresses().find((address) => address.isDefaultBilling) ?? this.addresses()[0] ?? null
    );
  }
}

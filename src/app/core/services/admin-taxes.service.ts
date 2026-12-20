import { tr } from '../i18n/translation.service';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, tap } from "rxjs";
import { Api } from '../../api/api';
import { TaxDto, TaxDtoRequest } from '../../api/models';
import { taxAdminControllerListPage as listPage } from '../../api/fn/taxes-admin/tax-admin-controller-list-page';
import { taxAdminControllerCreate as createTaxRequest } from '../../api/fn/taxes-admin/tax-admin-controller-create';
import { taxAdminControllerUpdate as updateTaxRequest } from '../../api/fn/taxes-admin/tax-admin-controller-update';
import { taxAdminControllerDelete as deleteTaxRequest } from '../../api/fn/taxes-admin/tax-admin-controller-delete';

@Injectable({ providedIn: "root" })
export class AdminTaxesService {
  private readonly api = inject(Api);

  readonly taxes = signal<TaxDto[]>([]);
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly totalElements = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);

  load(page = this.page()): void {
    this.page.set(Math.max(0, page));
    this.loading.set(true);
    this.api
      .invoke(listPage, { page: this.page(), size: 20 })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.taxes.set(res.content ?? []);
          this.totalPages.set(res.page?.totalPages ?? 1);
          this.totalElements.set(res.page?.totalElements ?? res.content?.length ?? 0);
        },
        error: () => this.taxes.set([])
      });
  }

  create(body: TaxDtoRequest): Observable<TaxDto> {
    this.saving.set(true);
    return this.api.invoke(createTaxRequest, { body }).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }

  update(id: string, body: TaxDtoRequest): Observable<TaxDto> {
    this.saving.set(true);
    return this.api.invoke(updateTaxRequest, { id, body }).pipe(
      tap((updated) => this.taxes.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))),
      finalize(() => this.saving.set(false))
    );
  }

  delete(id: string): Observable<void> {
    this.saving.set(true);
    return this.api.invoke(deleteTaxRequest, { id }).pipe(
      tap(() => this.load(this.page())),
      finalize(() => this.saving.set(false))
    );
  }
}

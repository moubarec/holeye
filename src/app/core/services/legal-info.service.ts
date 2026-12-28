import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api } from '../../api/api';
import { LegalInfoDto, LegalInfoUpdateRequest } from '../../api/models';
import { legalInfoControllerGet as getLegalInfo } from '../../api/fn/legal/legal-info-controller-get';
import { legalInfoControllerUpdate as updateLegalInfo } from '../../api/fn/legal/legal-info-controller-update';
import { companyLine } from '../utils/legal';

/** Legal identity of the seller: legal notice, terms, privacy pages and footer read it. */
@Injectable({ providedIn: 'root' })
export class LegalInfoService {
  private readonly api = inject(Api);
  private loaded = false;

  readonly info = signal<LegalInfoDto | null>(null);
  readonly loading = signal(false);
  readonly companyLine = computed(() => companyLine(this.info()));

  load(force = false): void {
    if ((this.loaded && !force) || this.loading()) return;
    this.loading.set(true);
    this.api.invoke(getLegalInfo, {}).subscribe({
      next: (info) => {
        this.info.set(info);
        this.loaded = true;
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  save(body: LegalInfoUpdateRequest): Observable<LegalInfoDto> {
    return this.api.invoke(updateLegalInfo, { body }).pipe(tap((info) => this.info.set(info)));
  }
}

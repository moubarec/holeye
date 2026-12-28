import { setContentOverrides, tr } from '../i18n/translation.service';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Api } from '../../api/api';
import { SiteSettingsDto } from '../../api/models';
import { siteSettingsControllerGet as get4 } from '../../api/fn/site-settings/site-settings-controller-get';
import { environment } from '../../../environments/environment';
import { apiErrorMessage } from '../utils/api-error';

@Injectable({ providedIn: "root" })
export class SiteSettingsService {
  private readonly api = inject(Api);
  private readonly storageKey = "holyeye.site-settings";

  readonly settings = signal<SiteSettingsDto | null>(this.readCache());
  readonly loading = signal(false);
  readonly siteName = computed(() => this.settings()?.siteName || environment.siteName);
  readonly tagline = computed(
    () => this.settings()?.tagline || tr("Apprêts 316L & fournitures professionnelles")
  );
  readonly logoUrl = computed(() => this.settings()?.logoUrl || '');
  readonly faviconUrl = computed(() => this.settings()?.faviconUrl || '/favicon.svg');
  readonly legalName = computed(() => this.settings()?.legalName || this.siteName());
  readonly defaultVatRate = computed(() => {
    const rate = Number(tr('site.default_vat_rate'));
    return Number.isFinite(rate) && rate > 0 ? rate : 20;
  });

  private loaded = false;

  constructor() {
    effect(() => setContentOverrides(this.settings()?.contentOverrides));
    effect(() => {
      const favicon = this.faviconUrl();
      const link = document.querySelector<HTMLLinkElement>("link[rel=\"icon\"]");
      if (link && favicon) link.href = favicon;
      document.title = `${this.siteName()} ${tr("— Portail B2B")}`;
    });
  }

  load(force = false): void {
    if (this.loaded && !force) return;
    this.loading.set(true);
    this.api.invoke(get4, {}).subscribe({
      next: (settings) => {
        this.settings.set(settings);
        this.loaded = true;
        this.loading.set(false);
        try {
          localStorage.setItem(this.storageKey, JSON.stringify(settings));
        } catch {
          /* stockage indisponible : on ignore */
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        console.warn(apiErrorMessage(error, tr("Paramètres du site indisponibles.")));
      }
    });
  }

  private readCache(): SiteSettingsDto | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? (JSON.parse(raw) as SiteSettingsDto) : null;
    } catch {
      return null;
    }
  }
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { SiteSettingsDto } from '../../../api/models';

@Component({
  selector: 'app-b2b-settings',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">Administration</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Paramètres du site</h1>
        <p class="mt-1 text-sm text-ink-500">Nom, slogan, logo et mentions légales affichés dans le portail.</p>
      </div>

      @if (loading()) {
        <p class="text-sm text-ink-500">Chargement…</p>
      } @else {
        <form class="card max-w-3xl space-y-4 p-5" (submit)="save($event)">
          <div>
            <label class="label" for="siteName">Nom du site</label>
            <input id="siteName" name="siteName" class="input mt-1" [ngModel]="siteName()" (ngModelChange)="siteName.set($event)" required />
          </div>
          <div>
            <label class="label" for="tagline">Slogan</label>
            <input id="tagline" name="tagline" class="input mt-1" [ngModel]="tagline()" (ngModelChange)="tagline.set($event)" />
          </div>
          <div>
            <label class="label" for="legalName">Raison sociale</label>
            <input id="legalName" name="legalName" class="input mt-1" [ngModel]="legalName()" (ngModelChange)="legalName.set($event)" required />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="logoUrl">URL du logo</label>
              <input id="logoUrl" name="logoUrl" class="input mt-1" [ngModel]="logoUrl()" (ngModelChange)="logoUrl.set($event)" />
            </div>
            <div>
              <label class="label" for="faviconUrl">URL du favicon</label>
              <input id="faviconUrl" name="faviconUrl" class="input mt-1" [ngModel]="faviconUrl()" (ngModelChange)="faviconUrl.set($event)" />
            </div>
          </div>
          <div class="flex justify-end">
            <button class="btn-primary" type="submit" [disabled]="saving()">Enregistrer</button>
          </div>
        </form>
      }
    </div>
  `
})
export class B2bSettingsComponent {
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

  constructor() {
    this.admin.loadAdminSiteSettings().subscribe({
      next: (settings) => this.apply(settings),
      error: (error: unknown) => {
        this.apply(this.site.settings());
        this.toast.error('Chargement impossible', apiErrorMessage(error));
      }
    });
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
        this.toast.success('Paramètres enregistrés.');
        this.saving.set(false);
      },
      error: (error: unknown) => {
        this.toast.error('Enregistrement impossible', apiErrorMessage(error));
        this.saving.set(false);
      }
    });
  }
}

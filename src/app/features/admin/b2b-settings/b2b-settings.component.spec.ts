import '@angular/compiler';
import {
  DestroyRef,
  Injector,
  runInInjectionContext,
  signal,
  ɵChangeDetectionScheduler as ChangeDetectionScheduler,
  ɵEffectScheduler as EffectScheduler
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SiteSettingsDto } from '../../../api/models';
import { EDITABLE_CONTENT_DEFAULTS } from '../../../core/config/editable-content';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { LegalInfoService } from '../../../core/services/legal-info.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { B2bSettingsComponent } from './b2b-settings.component';

const baseSettings = {
  id: 's1',
  siteName: 'Holyeye Pro',
  legalName: 'Holyeye SAS',
  contentOverrides: { 'shell.support_mail': 'achats@holyeye.fr' }
} as SiteSettingsDto;

function setup(settings: SiteSettingsDto = baseSettings) {
  const adminStub = {
    loadAdminSiteSettings: vi.fn(() => of(settings)),
    saveAdminSiteSettings: vi.fn((body: any) => of({ ...settings, ...body, contentOverrides: body.contentOverrides ?? settings.contentOverrides }))
  };
  const siteStub = { settings: signal<SiteSettingsDto | null>(null), load: vi.fn() };
  const legalStub = { info: signal(null), load: vi.fn(), save: vi.fn(() => of(null)) };
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
  const injector = Injector.create({
    providers: [
      { provide: EffectScheduler, useValue: { add: () => undefined, schedule: () => undefined, remove: () => undefined, flush: () => undefined } },
      { provide: ChangeDetectionScheduler, useValue: { notify: () => undefined, runningTick: false } },
      { provide: DestroyRef, useValue: { onDestroy: vi.fn() } },
      { provide: AdminB2bService, useValue: adminStub },
      { provide: SiteSettingsService, useValue: siteStub },
      { provide: LegalInfoService, useValue: legalStub },
      { provide: ToastService, useValue: toast }
    ]
  });
  const component = runInInjectionContext(injector, () => new B2bSettingsComponent());
  return { component, adminStub, siteStub, legalStub, toast };
}

describe('B2bSettingsComponent editorial content', () => {
  it('loads stored overrides and falls back to built-in defaults per language', () => {
    const { component, adminStub } = setup();

    expect(adminStub.loadAdminSiteSettings).toHaveBeenCalled();
    expect(component.loading()).toBe(false);
    expect(component.contentForm()['fr::shell.support_mail']).toBe('achats@holyeye.fr');
    expect(component.contentForm()['fr::shell.b2b_portal']).toBe(EDITABLE_CONTENT_DEFAULTS['shell.b2b_portal']);
    expect(component.contentForm()['en::shell.support_mail']).toBe('achats@holyeye.fr');
    expect(component.contentForm()['en::shell.b2b_portal']).toContain('B2B Portal');
    expect(component.contentForm()['de::shell.b2b_portal']).toContain('B2B-Portal');
    expect(component.contentForm()['en::cart.quote_submit']).toBe('Send request');
    expect(component.contentForm()['fr::cart.quote_submit']).toBe(EDITABLE_CONTENT_DEFAULTS['cart.quote_submit']);
  });

  it('saves only changed language overrides and clears previously stored ones', () => {
    const { component, adminStub, siteStub } = setup();

    component.setContent('shell.support_mail', 'ventes@holyeye.fr');
    component.saveContent(new Event('submit'));

    const body = adminStub.saveAdminSiteSettings.mock.calls[0][0];
    expect(body.siteName).toBe('Holyeye Pro');
    expect(body.legalName).toBe('Holyeye SAS');
    expect(body.contentOverrides['shell.support_mail@fr']).toBe('ventes@holyeye.fr');
    expect(body.contentOverrides['shell.support_mail']).toBe('');
    expect(body.contentOverrides['shell.b2b_portal@en']).toBeUndefined();
    expect(Object.keys(body.contentOverrides).length).toBeLessThan(10);
    expect(siteStub.settings()?.contentOverrides).toEqual(body.contentOverrides);
  });

  it('edits one language without overwriting the other translations', () => {
    const { component, adminStub } = setup();

    component.contentLocale.set('en');
    component.setContent('cart.quote_submit', 'Submit quote request');
    component.saveContent(new Event('submit'));

    const body = adminStub.saveAdminSiteSettings.mock.calls[0][0];
    expect(body.contentOverrides['cart.quote_submit@en']).toBe('Submit quote request');
    expect(body.contentOverrides['cart.quote_submit@fr']).toBeUndefined();
    // French default stays intact on the form for its own tab.
    expect(component.contentForm()['fr::cart.quote_submit']).toBe(EDITABLE_CONTENT_DEFAULTS['cart.quote_submit']);
  });

  it('reveals and flags the invalid default VAT rate field before calling the API', () => {
    const { component, adminStub } = setup();

    component.setContent('site.default_vat_rate', '-5');
    component.saveContent(new Event('submit'));

    expect(adminStub.saveAdminSiteSettings).not.toHaveBeenCalled();
    expect(component.activeSection()).toBe('identity');
    expect(component.contentErrors()['shared::site.default_vat_rate']).toBeTruthy();
    expect(component.hasSectionErrors('identity')).toBe(true);
  });

  it('highlights required identity fields instead of calling the API when blank', () => {
    const { component, adminStub } = setup();

    component.setIdentity('siteName', '   ');
    component.setIdentity('legalName', '');
    component.setIdentity('logoUrl', 'ftp://example.com/logo.png');
    component.save(new Event('submit'));

    expect(adminStub.saveAdminSiteSettings).not.toHaveBeenCalled();
    expect(component.identityErrors()['siteName']).toBeTruthy();
    expect(component.identityErrors()['legalName']).toBeTruthy();
    expect(component.identityErrors()['logoUrl']).toBeTruthy();
  });

  it('highlights the field reported by a server validation error', () => {
    const { component, adminStub } = setup();
    adminStub.saveAdminSiteSettings.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({
        status: 422,
        error: {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'siteName', message: 'Site name is required' }]
        }
      }))
    );

    component.save(new Event('submit'));

    expect(component.identityErrors()['siteName']).toBe('Site name is required');
  });

  it('flags required legal fields before calling the API', () => {
    const { component, legalStub } = setup();

    component.saveLegal(new Event('submit'));

    expect(legalStub.save).not.toHaveBeenCalled();
    expect(component.legalErrors()['paymentTermsDays']).toBeTruthy();
    expect(component.legalErrors()['latePaymentRate']).toBeTruthy();
    expect(component.legalErrors()['jurisdiction']).toBeTruthy();
  });
});

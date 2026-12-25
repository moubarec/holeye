import { ConfirmService } from '../../../core/services/confirm.service';
import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { B2BCompanyProfileDto, UserDto } from '../../../api/models';
import { AdminB2bService } from '../../../core/services/admin-b2b.service';
import { ToastService } from '../../../core/services/toast.service';
import { B2bUsersComponent } from './b2b-users.component';

const baseUser = {
  id: 'u1',
  name: 'Claire Durand',
  firstName: 'Claire',
  lastName: 'Durand',
  email: 'contact@atelier-lumiere.fr',
  role: 'ROLE_BUSINESS',
  enabled: true,
  createdAt: '2026-01-01T00:00:00Z',
  customerGroup: 'B2B'
} as UserDto;

const fullUser = {
  ...baseUser,
  phone: '0102030405',
  shippingAddress: { line1: '12 rue de la Paix', postalCode: '75002', city: 'Paris', country: 'FR' },
  billingAddress: { line1: '8 avenue Victor Hugo', postalCode: '75016', city: 'Paris', country: 'FR' }
} as UserDto;

const company = {
  companyName: 'Atelier Lumiere',
  vatValidated: true,
  kybStatus: 'PENDING'
} as B2BCompanyProfileDto;

function setup() {
  vi.stubGlobal('confirm', vi.fn(() => true));
  const adminStub = {
    saving: signal(false),
    listUsersForRoles: vi.fn(() => of({ content: [baseUser], page: { totalElements: 1 } })),
    loadUser: vi.fn(() => of(fullUser)),
    loadCompanyProfile: vi.fn(() => of(company)),
    changeUserRole: vi.fn(() => of({ ...baseUser, role: 'ROLE_ADMIN' })),
    toggleUserEnabled: vi.fn(() => of({ ...baseUser, enabled: false })),
    updateCustomerGroup: vi.fn(() => of({ ...fullUser, customerGroup: 'WHOLESALE' })),
    updateKyb: vi.fn(() => of({ ...company, kybStatus: 'VERIFIED' }))
  };
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  const injector = Injector.create({
    providers: [
      { provide: AdminB2bService, useValue: adminStub },
      { provide: ToastService, useValue: toast },
      { provide: ConfirmService, useValue: { confirm: vi.fn(async () => true) } }
    ]
  });
  const component = runInInjectionContext(injector, () => new B2bUsersComponent());
  return { component, adminStub, toast };
}

describe('B2bUsersComponent admin user detail', () => {
  it('loads the full user record and company profile for the drawer', () => {
    const { component, adminStub } = setup();

    component.openDetail(baseUser);

    expect(adminStub.loadUser).toHaveBeenCalledWith('u1');
    expect(adminStub.loadCompanyProfile).toHaveBeenCalledWith('u1');
    expect(component.detailUser()?.phone).toBe('0102030405');
    expect(component.addressLabel(component.detailUser()?.shippingAddress)).toBe(
      '12 rue de la Paix, 75002 Paris, FR'
    );
    expect(component.companyProfile()?.companyName).toBe('Atelier Lumiere');
    expect(component.detailLoading()).toBe(false);
  });

  it('surfaces a stale user record with a retryable error', () => {
    const { component, adminStub } = setup();
    adminStub.loadUser.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Introuvable' } }))
    );

    component.openDetail(baseUser);

    expect(component.detailError()).toContain('Introuvable');
    expect(component.detailLoading()).toBe(false);
    component.closeDetail();
    expect(component.detailUser()).toBeNull();
  });

  it('uses the dedicated customer-group endpoint instead of PUT /users', () => {
    const { component, adminStub, toast } = setup();
    component.openDetail(baseUser);

    component.changeCustomerGroup('WHOLESALE');

    expect(adminStub.updateCustomerGroup).toHaveBeenCalledWith('u1', 'WHOLESALE');
    expect(component.detailUser()?.customerGroup).toBe('WHOLESALE');
    expect(toast.success).toHaveBeenCalled();
  });

  it('updates KYB status through the audited admin endpoint', () => {
    const { component, adminStub } = setup();
    component.openDetail(baseUser);

    component.changeKybStatus('VERIFIED');

    expect(adminStub.updateKyb).toHaveBeenCalledWith('u1', 'VERIFIED');
    expect(component.companyProfile()?.kybStatus).toBe('VERIFIED');
  });
});

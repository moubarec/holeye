import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { AuthService } from './auth.service';

describe('AuthService.changePassword', () => {
  beforeEach(() => localStorage.clear());

  it('applies the new tokens found in the response data', () => {
    const api = {
      invoke: vi.fn(() => of({ data: { accessToken: 'new-access', refreshToken: 'new-refresh' } }))
    };
    const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
    const service = runInInjectionContext(injector, () => new AuthService());
    service.accessToken.set('old-access');
    service.refreshTokenValue.set('old-refresh');

    service.changePassword({ currentPassword: 'a', newPassword: 'b' } as any).subscribe();

    expect(service.accessToken()).toBe('new-access');
    expect(service.refreshTokenValue()).toBe('new-refresh');
    expect(localStorage.getItem('holyeye.access-token')).toBe('new-access');
    expect(localStorage.getItem('holyeye.refresh-token')).toBe('new-refresh');
  });
});

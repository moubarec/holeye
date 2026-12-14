import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { AuthService } from '../services/auth.service';
import { adminGuard, moderationGuard, roleGuard, supportGuard } from './role.guard';

function setup(role: string | null) {
  localStorage.clear();
  if (role) {
    localStorage.setItem('holyeye.access-token', 'test-token');
    localStorage.setItem('holyeye.user', JSON.stringify({ id: 'u-1', email: 'test@holyeye.fr', role }));
  }
  const router = {
    url: '/admin/orders',
    createUrlTree: vi.fn((commands: unknown[], extras?: unknown) => ({ commands, extras }))
  };
  const injector = Injector.create({
    providers: [
      { provide: Api, useValue: { invoke: vi.fn(() => of({})) } },
      { provide: AuthService, useClass: AuthService },
      { provide: Router, useValue: router }
    ]
  });
  const run = <T>(guard: (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => T): T =>
    runInInjectionContext(injector, () => guard({ data: {} } as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  const auth = runInInjectionContext(injector, () => injector.get(AuthService));
  return { run, router, auth };
}

describe('role guards', () => {
  beforeEach(() => localStorage.clear());

  it('redirects unauthenticated users to login with a returnUrl', () => {
    const { run, router } = setup(null);

    const result = run(adminGuard) as unknown as { commands: unknown[]; extras: any };

    expect(router.createUrlTree).toHaveBeenCalledWith(['/auth/login'], { queryParams: { returnUrl: '/admin/orders' } });
    expect(result.commands).toEqual(['/auth/login']);
  });

  it('allows admins and super admins through adminGuard', () => {
    expect(setup('ROLE_ADMIN').run(adminGuard)).toBe(true);
    expect(setup('ROLE_SUPER_ADMIN').run(adminGuard)).toBe(true);
  });

  it('redirects business and support users away from adminGuard', () => {
    for (const role of ['ROLE_BUSINESS', 'ROLE_SUPPORT', 'ROLE_MODERATOR']) {
      const { run, router } = setup(role);
      const result = run(adminGuard) as unknown as { commands: unknown[] };
      expect(result.commands).toEqual(['/']);
      expect(router.createUrlTree).toHaveBeenCalledWith(['/']);
    }
  });

  it('allows support users through supportGuard but not business users', () => {
    expect(setup('ROLE_SUPPORT').run(supportGuard)).toBe(true);
    expect(setup('ROLE_ADMIN').run(supportGuard)).toBe(true);
    const { run } = setup('ROLE_BUSINESS');
    expect((run(supportGuard) as unknown as { commands: unknown[] }).commands).toEqual(['/']);
  });

  it('allows moderators through moderationGuard', () => {
    expect(setup('ROLE_MODERATOR').run(moderationGuard)).toBe(true);
    expect(setup('ROLE_SUPER_ADMIN').run(moderationGuard)).toBe(true);
    const { run } = setup('ROLE_SUPPORT');
    expect((run(moderationGuard) as unknown as { commands: unknown[] }).commands).toEqual(['/']);
  });

  it('roleGuard without route roles allows any authenticated user', () => {
    const { run } = setup('ROLE_BUSINESS');
    expect(run(roleGuard)).toBe(true);
  });

  it('AuthService.hasAnyRole treats empty role lists as allowed', () => {
    const { auth } = setup('ROLE_BUSINESS');
    expect(auth.hasAnyRole(undefined)).toBe(true);
    expect(auth.hasAnyRole([])).toBe(true);
    expect(auth.hasAnyRole(['ROLE_BUSINESS'])).toBe(true);
    expect(auth.hasAnyRole(['ROLE_ADMIN'])).toBe(false);
  });
});

import { tr } from '../i18n/translation.service';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminRoles = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN'];
export const supportRoles = ['ROLE_SUPPORT', ...adminRoles];
export const backOfficeRoles = ['ROLE_MODERATOR', ...supportRoles];
export const moderationRoles = ['ROLE_MODERATOR', ...adminRoles];

function requireAnyRole(roles: string[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state?.url || router.url } });
    }
    if (auth.hasAnyRole(roles)) return true;
    return router.createUrlTree(['/']);
  };
}

export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state?.url || router.url } });
  }
  const roles = route.data?.["roles"] as string[] | undefined;
  if (auth.hasAnyRole(roles)) return true;
  return router.createUrlTree(['/']);
};

export const adminGuard = requireAnyRole(adminRoles);
export const supportGuard = requireAnyRole(supportRoles);
export const backOfficeGuard = requireAnyRole(backOfficeRoles);
export const moderationGuard = requireAnyRole(moderationRoles);

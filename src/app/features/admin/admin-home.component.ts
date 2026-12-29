import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { supportRoles } from '../../core/auth/role.guard';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: "app-admin-home",
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminHomeComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    const target = this.auth.isAdmin()
      ? '/admin/pricing'
      : this.auth.hasAnyRole(supportRoles) ? '/admin/support' : '/admin/system';
    void this.router.navigateByUrl(target, { replaceUrl: true });
  }
}

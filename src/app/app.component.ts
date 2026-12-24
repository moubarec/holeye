import { tr } from './core/i18n/translation.service';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastHostComponent } from './shared/components/toast-host.component';
import { ConfirmDialogHostComponent } from './shared/components/confirm-dialog-host.component';

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, ToastHostComponent, ConfirmDialogHostComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    <app-toast-host />
    <app-confirm-dialog-host />
  `
})
export class AppComponent {}

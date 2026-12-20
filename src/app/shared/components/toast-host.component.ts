import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: "app-toast-host",
  standalone: true,
  imports: [TranslatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
      @for (toast of toastService.messages(); track toast.id) {
        <div
          class="pointer-events-auto relative flex w-full max-w-sm gap-3 overflow-hidden rounded-xl border bg-white/95 p-3.5 pl-4 shadow-lift backdrop-blur animate-rise"
          [class]="borderClass(toast.type)"
          role="status"
        >
          <span class="absolute inset-y-0 left-0 w-1" [class]="accentClass(toast.type)"></span>
          <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full" [class]="iconBgClass(toast.type)">
            <app-icon [name]="iconName(toast.type)" [size]="15" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-ink-900">{{ toast.title }}</p>
            @if (toast.message) {
              <p class="mt-0.5 text-xs leading-relaxed text-ink-600">{{ toast.message }}</p>
            }
          </div>
          <button
            type="button"
            class="shrink-0 rounded-lg p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
            (click)="toastService.dismiss(toast.id)"
            [attr.aria-label]="'Fermer la notification' | translate"
          >
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `
})
export class ToastHostComponent {
  readonly toastService = inject(ToastService);

  iconName(type: string): "check" | "alert" | 'x' | "sparkles" {
    if (type === "success") return "check";
    if (type === "error") return 'x';
    if (type === "warning") return "alert";
    return "sparkles";
  }

  iconBgClass(type: string): string {
    if (type === "success") return "bg-emerald-100 text-emerald-700";
    if (type === "error") return "bg-red-100 text-red-700";
    if (type === "warning") return "bg-amber-100 text-amber-700";
    return "bg-brass-100 text-brass-700";
  }

  borderClass(type: string): string {
    if (type === "success") return "border-emerald-200";
    if (type === "error") return "border-red-200";
    if (type === "warning") return "border-amber-200";
    return "border-ink-200";
  }

  accentClass(type: string): string {
    if (type === "success") return "bg-emerald-500";
    if (type === "error") return "bg-red-500";
    if (type === "warning") return "bg-amber-500";
    return "bg-brass-500";
  }
}

import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

@Component({
  selector: "app-empty-state",
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative isolate flex flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border border-dashed border-ink-300/90 bg-gradient-to-b from-white via-white to-ink-50/70 px-6 py-14 text-center shadow-card">
      <div class="pointer-events-none absolute -top-24 left-1/2 -z-10 h-52 w-52 -translate-x-1/2 rounded-full bg-brass-200/35 blur-3xl"></div>
      <span class="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-white to-ink-100 text-ink-600 shadow-card ring-1 ring-brass-200/70">
        <app-icon [name]="icon()" [size]="28" />
      </span>
      <div class="relative">
        <p class="font-display text-lg font-bold tracking-tight text-ink-900">{{ title() }}</p>
        @if (message()) {
          <p class="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-500">{{ message() }}</p>
        }
      </div>
      @if (actionLabel()) {
        <button type="button" class="btn-primary relative mt-1" (click)="action.emit()">
          {{ actionLabel() }}<app-icon name="arrow-right" [size]="15" />
        </button>
      }
    </div>
  `
})
export class EmptyStateComponent {
  readonly icon = input<IconName>("box");
  readonly title = input('No results');
  readonly message = input<string | undefined>(undefined);
  readonly actionLabel = input<string | undefined>(undefined);
  readonly action = output<void>();
}

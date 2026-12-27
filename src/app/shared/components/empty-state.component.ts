import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

@Component({
  selector: "app-empty-state",
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-ink-300 bg-gradient-to-b from-white to-ink-50/60 px-6 py-14 text-center shadow-sm">
      <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-100 text-ink-500 ring-1 ring-ink-200/80 shadow-sm">
        <app-icon [name]="icon()" [size]="26" />
      </span>
      <div>
        <p class="font-display text-lg font-bold tracking-tight text-ink-900">{{ title() }}</p>
        @if (message()) {
          <p class="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-500">{{ message() }}</p>
        }
      </div>
      @if (actionLabel()) {
        <button type="button" class="btn-primary mt-1" (click)="action.emit()">{{ actionLabel() }}</button>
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

import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { IconComponent } from './icon.component';
import { clampQuantity, numberFr } from '../../core/utils/format';
import { TranslationService } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: "app-quantity-stepper",
  standalone: true,
  imports: [IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-1.5">
      @if (label()) {
        <span class="label mb-0">{{ label() }}</span>
      }
      <div class="flex items-stretch overflow-hidden rounded-xl border border-ink-300 bg-white shadow-sm transition focus-within:border-ink-900 focus-within:ring-2 focus-within:ring-brass-400/20" [class.opacity-60]="disabled()">
        <button
          type="button"
          class="flex w-9 items-center justify-center border-r border-ink-200 text-ink-700 transition hover:bg-ink-50 active:bg-ink-100 disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="disabled() || !canDecrease()"
          (click)="stepBy(-1)"
          aria-label="{{ 'qty.decrease_aria' | translate }}"
        >
          <app-icon name="minus" [size]="15" />
        </button>
        <input
          type="text"
          inputmode="numeric"
          class="w-16 bg-white px-1 py-2 text-center text-sm font-semibold tabular-nums text-ink-900 focus:outline-none"
          [value]="display()"
          [disabled]="disabled()"
          (change)="onChange($event)"
          (blur)="onChange($event)"
          [attr.aria-label]="label() || ('qty.label' | translate)"
        />
        <button
          type="button"
          class="flex w-9 items-center justify-center border-l border-ink-200 text-ink-700 transition hover:bg-ink-50 active:bg-ink-100 disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="disabled() || !canIncrease()"
          (click)="stepBy(1)"
          aria-label="{{ 'qty.increase_aria' | translate }}"
        >
          <app-icon name="plus" [size]="15" />
        </button>
      </div>
      @if (hint()) {
        <span class="text-[11px] leading-snug text-ink-500">{{ hint() }}</span>
      }
    </div>
  `
})
export class QuantityStepperComponent {
  private readonly translation = inject(TranslationService);
  readonly value = model(1);
  readonly minimum = input(1);
  readonly step = input(1);
  readonly maximum = input<number | null>(null);
  readonly label = input('');
  readonly disabled = input(false);

  readonly hint = computed(() => {
    const min = Math.max(1, this.minimum());
    const step = Math.max(1, this.step());
    return this.translation.translate('qty.min_step', { min: numberFr(min), step: numberFr(step) });
  });

  readonly display = computed(() => String(this.value()));

  readonly canDecrease = computed(() => this.value() > this.minimum() && !this.disabled());
  readonly canIncrease = computed(() => {
    if (this.disabled()) return false;
    const max = this.maximum();
    return max == null || this.value() + this.step() <= max;
  });

  stepBy(direction: 1 | -1): void {
    const candidate = this.value() + direction * Math.max(1, this.step());
    this.apply(candidate);
  }

  onChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const parsed = Number(target.value.replace(/[^\d]/g, ''));
    this.apply(parsed);
    target.value = String(this.value());
  }

  private apply(candidate: number): void {
    const minimum = Math.max(1, this.minimum());
    const maximum = this.maximum();
    let next = clampQuantity(candidate, minimum, this.step());
    if (maximum != null && next > maximum) {
      next = Math.max(minimum, minimum + Math.floor((maximum - minimum) / Math.max(1, this.step())) * this.step());
    }
    this.value.set(next);
  }
}

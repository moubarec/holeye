import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { money, priceSourceLabel } from '../../core/utils/format';
import { TranslationService } from '../../core/i18n/translation.service';

@Component({
  selector: "app-price-display",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-0.5" [class.text-right]="align() === 'right'">
      <div class="flex items-baseline gap-1.5" [class.justify-end]="align() === 'right'">
        <span
          class="font-display font-bold tabular-nums text-ink-900"
          [class.text-lg]="size() === 'sm'"
          [class.text-xl]="size() === 'md'"
          [class.text-2xl]="size() === 'lg'"
          [class.text-3xl]="size() === 'xl'"
        >
          {{ formattedHt() }}
        </span>
        <span class="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-500">{{ translation.translate('price.ht') }}</span>
      </div>
      @if (showTtc() && amountTtc() != null) {
        <span class="text-xs tabular-nums text-ink-500">{{ formattedTtc() }} {{ translation.translate('price.ttc') }}</span>
      }
      @if (showSource() && source()) {
        <span class="mt-0.5 inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]" [class]="sourceInfo().tone" [class.ml-auto]="align() === 'right'">
          {{ translation.translate(sourceInfo().key) }}
        </span>
      }
      @if (caption()) {
        <span class="text-[11px] text-ink-500">{{ caption() }}</span>
      }
    </div>
  `
})
export class PriceDisplayComponent {
  readonly translation = inject(TranslationService);
  readonly amount = input<number | null | undefined>(0);
  readonly amountTtc = input<number | null | undefined>(null);
  readonly currency = input('EUR');
  readonly source = input<string | undefined>(undefined);
  readonly caption = input<string | undefined>(undefined);
  readonly showTtc = input(true);
  readonly showSource = input(false);
  readonly size = input<"sm" | "md" | "lg" | "xl">("md");
  readonly align = input<"left" | "right">("left");

  readonly formattedHt = computed(() => money(this.amount(), this.currency()));
  readonly formattedTtc = computed(() => money(this.amountTtc(), this.currency()));
  readonly sourceInfo = computed(() => priceSourceLabel(this.source()));
}

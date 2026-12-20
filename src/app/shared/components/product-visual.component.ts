import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ProductDto } from '../../api/models';

const PALETTES: Record<string, string> = {
  'c-fermoirs': "from-brass-300 via-brass-200 to-brass-100",
  'c-chaines': "from-steel-300 via-steel-200 to-steel-100",
  'c-bijoux': "from-brass-200 via-amber-100 to-orange-50",
  'c-outillage': "from-slate-300 via-slate-200 to-slate-100",
  'c-consommables': "from-sage-200 via-sage-100 to-emerald-50",
  'c-kits': "from-rose-200 via-rose-100 to-amber-50"
};

@Component({
  selector: "app-product-visual",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative flex items-center justify-center overflow-hidden bg-gradient-to-br"
      [class]="palette()"
      [class.rounded-xl]="rounded() === 'xl'"
      [class.rounded-2xl]="rounded() === '2xl'"
      [style.aspect-ratio]="ratio()"
    >
      <div class="absolute inset-0 opacity-[0.18] bg-grid-fade [background-size:18px_18px]"></div>
      <div class="absolute -right-6 -top-8 h-24 w-24 rounded-full border border-white/50"></div>
      <div class="absolute -bottom-10 -left-8 h-28 w-28 rounded-full border border-white/40"></div>
      <div class="relative flex flex-col items-center gap-1.5 px-3 text-center">
        <span class="font-display text-2xl font-black tracking-tight text-ink-900/70">{{ monogram() }}</span>
        @if (showLabel()) {
          <span class="max-w-[11rem] text-[10px] font-bold uppercase tracking-[0.14em] text-ink-900/50">{{ label() }}</span>
        }
      </div>
      <span class="absolute bottom-2 left-2 rounded-full bg-white/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-ink-700 backdrop-blur">
        {{ product()?.brandName || 'Holyeye' }}
      </span>
    </div>
  `
})
export class ProductVisualComponent {
  readonly product = input<ProductDto | null | undefined>(null);
  readonly label = input('Holyeye');
  readonly showLabel = input(false);
  readonly rounded = input<"xl" | "2xl">("xl");
  readonly ratio = input('4 / 3');

  readonly monogram = computed(() => {
    const source = this.product()?.name ?? this.label();
    return source
      .split(/\s+/)
      .filter((part) => part.length > 2)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'HY';
  });

  readonly palette = computed(() => {
    const category = this.product()?.categoryIds?.[0] ?? '';
    return PALETTES[category] ?? "from-ink-200 via-ink-100 to-white";
  });
}

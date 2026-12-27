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
      class="relative flex items-center justify-center overflow-hidden bg-gradient-to-br ring-1 ring-ink-900/[0.04]"
      [class]="palette()"
      [class.rounded-xl]="rounded() === 'xl'"
      [class.rounded-2xl]="rounded() === '2xl'"
      [style.aspect-ratio]="ratio()"
    >
      <div class="absolute inset-0 opacity-[0.16] bg-grid-fade [background-size:20px_20px]"></div>
      <div class="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.75),transparent_45%)]"></div>
      <div class="absolute -right-8 -top-10 h-28 w-28 rounded-full border border-white/60 bg-white/10"></div>
      <div class="absolute -bottom-12 -left-10 h-32 w-32 rounded-full border border-white/50 bg-white/10"></div>
      <div class="relative flex flex-col items-center gap-2 px-4 text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/55 font-display text-2xl font-black tracking-tight text-ink-900/70 shadow-sm ring-1 ring-white/70 backdrop-blur-sm">
          {{ monogram() }}
        </span>
        @if (showLabel()) {
          <span class="max-w-[11rem] text-[10px] font-bold uppercase tracking-[0.16em] text-ink-900/50">{{ label() }}</span>
        }
      </div>
      <span class="absolute bottom-2.5 left-2.5 rounded-full bg-white/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-ink-700 shadow-sm ring-1 ring-white/70 backdrop-blur">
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

import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: "app-vat-notice",
  standalone: true,
  imports: [TranslatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (applied() || notice()) {
      <div class="flex gap-3 rounded-xl border border-steel-200 bg-steel-50 px-4 py-3 text-steel-900">
        <app-icon name="shield" [size]="20" class="mt-0.5 shrink-0 text-steel-600" />
        <div class="text-xs leading-relaxed">
          <p class="font-bold uppercase tracking-[0.08em] text-steel-800">{{ 'Autoliquidation de la TVA' | translate }}</p>
          <p class="mt-1 text-steel-700">
            {{ notice() || ('TVA due par le preneur — autoliquidation applicable pour les livraisons intracommunautaires (article 283-2 du CGI).' | translate) }}
          </p>
          @if (mention()) {
            <p class="mt-1 font-semibold text-steel-800">{{ mention() }}</p>
          }
        </div>
      </div>
    }
  `
})
export class VatNoticeComponent {
  readonly applied = input(false);
  readonly notice = input<string | undefined>('');
  readonly mention = input<string | undefined>(undefined);
  readonly visible = computed(() => this.applied() || Boolean(this.notice()));
}

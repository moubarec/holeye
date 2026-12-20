import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  kybStatusLabel,
  kybStatusTone,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
  quoteStatusLabel,
  quoteStatusTone,
  shipmentStatusLabel,
  shipmentStatusTone
} from '../../core/utils/format';

export type BadgeKind = "order" | "quote" | "kyb" | "payment" | "shipment" | "custom";

@Component({
  selector: "app-status-badge",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge" [class]="tone()">
      <span class="h-1.5 w-1.5 rounded-full bg-current opacity-70"></span>
      {{ label() }}
    </span>
  `
})
export class StatusBadgeComponent {
  readonly status = input<string | undefined>(undefined);
  readonly kind = input<BadgeKind>("custom");
  readonly customLabel = input<string | undefined>(undefined);
  readonly customTone = input<string | undefined>(undefined);

  readonly label = computed(() => {
    if (this.customLabel()) return this.customLabel();
    switch (this.kind()) {
      case 'order':
        return orderStatusLabel(this.status());
      case 'quote':
        return quoteStatusLabel(this.status());
      case 'kyb':
        return kybStatusLabel(this.status());
      case 'payment':
        return paymentStatusLabel(this.status());
      case 'shipment':
        return shipmentStatusLabel(this.status());
      default:
        return this.status() ?? '—';
    }
  });

  readonly tone = computed(() => {
    if (this.customTone()) return this.customTone();
    switch (this.kind()) {
      case 'order':
        return orderStatusTone(this.status());
      case 'quote':
        return quoteStatusTone(this.status());
      case 'kyb':
        return kybStatusTone(this.status());
      case 'payment':
        return paymentStatusTone(this.status());
      case 'shipment':
        return shipmentStatusTone(this.status());
      default:
        return "bg-ink-100 text-ink-700";
    }
  });
}

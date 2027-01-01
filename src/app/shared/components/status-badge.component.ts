import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  customerOrderStatusLabel,
  customerOrderStatusTone,
  customerPaymentStatusLabel,
  customerPaymentStatusTone,
  customerShipmentStatusLabel,
  customerShipmentStatusTone,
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
export type BadgeView = "staff" | "customer";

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
  /** Staff screens see detailed operational statuses; customer screens see generic milestones. */
  readonly view = input<BadgeView>("staff");
  readonly customLabel = input<string | undefined>(undefined);
  readonly customTone = input<string | undefined>(undefined);

  readonly label = computed(() => {
    if (this.customLabel()) return this.customLabel();
    const customer = this.view() === 'customer';
    switch (this.kind()) {
      case 'order':
        return customer ? customerOrderStatusLabel(this.status()) : orderStatusLabel(this.status());
      case 'quote':
        return quoteStatusLabel(this.status());
      case 'kyb':
        return kybStatusLabel(this.status());
      case 'payment':
        return customer ? customerPaymentStatusLabel(this.status()) : paymentStatusLabel(this.status());
      case 'shipment':
        return customer ? customerShipmentStatusLabel(this.status()) : shipmentStatusLabel(this.status());
      default:
        return this.status() ?? '-';
    }
  });

  readonly tone = computed(() => {
    if (this.customTone()) return this.customTone();
    const customer = this.view() === 'customer';
    switch (this.kind()) {
      case 'order':
        return customer ? customerOrderStatusTone(this.status()) : orderStatusTone(this.status());
      case 'quote':
        return quoteStatusTone(this.status());
      case 'kyb':
        return kybStatusTone(this.status());
      case 'payment':
        return customer ? customerPaymentStatusTone(this.status()) : paymentStatusTone(this.status());
      case 'shipment':
        return customer ? customerShipmentStatusTone(this.status()) : shipmentStatusTone(this.status());
      default:
        return "bg-ink-100 text-ink-700";
    }
  });
}

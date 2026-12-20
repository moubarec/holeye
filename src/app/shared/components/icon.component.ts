import { tr } from '../../core/i18n/translation.service';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type IconName =
  | "home"
  | "search"
  | "cart"
  | "box"
  | "file"
  | "building"
  | "users"
  | "tag"
  | "shield"
  | "truck"
  | "card"
  | "lock"
  | "check"
  | 'x'
  | "plus"
  | "minus"
  | "trash"
  | "download"
  | "upload"
  | "chevron-down"
  | "chevron-right"
  | "arrow-right"
  | "menu"
  | "logout"
  | "sparkles"
  | "alert"
  | "clock"
  | "external"
  | "clipboard"
  | "chart"
  | "settings"
  | "mail"
  | "phone"
  | "user"
  | "pin";

const ICONS: Record<IconName, string[]> = {
  home: ['M3 10.5 12 3l9 7.5', 'M5.5 9.5V21h13V9.5', 'M9.5 21v-6h5v6'],
  search: ['M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z', 'M16 16l5 5'],
  cart: ['M3 4h2l2.2 10.4a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L20.5 7H6', 'M9.5 20.5h.01', 'M17.5 20.5h.01'],
  box: ['M21 8.2 12 3 3 8.2v7.6L12 21l9-5.2V8.2Z', 'M3 8.2 12 13.4l9-5.2', 'M12 13.4V21'],
  file: ['M6 3h7l5 5v13H6V3Z', 'M13 3v5h5', 'M9 13h6', 'M9 17h6'],
  building: ['M4 21V4h10v17', 'M14 9h6v12', 'M7 8h4', 'M7 12h4', 'M7 16h4', 'M17 13h1', 'M17 17h1', 'M2 21h20'],
  users: ['M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 18.4V20', 'M9.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M21 20v-1.4a3.4 3.4 0 0 0-2.5-3.3', 'M16.5 4.6a3.4 3.4 0 0 1 0 6.6'],
  tag: ['M20.5 13.5 13 21l-9.5-9.5V3H11l9.5 9.5a1.4 1.4 0 0 1 0 1Z', 'M7 7h.01'],
  shield: ['M12 3 4.5 6v6c0 4.4 3.2 7.6 7.5 9 4.3-1.4 7.5-4.6 7.5-9V6L12 3Z', 'M9 12l2 2 4-4'],
  truck: ['M3 6h10v10H3z', 'M13 9h4l3 3v4h-7', 'M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'M17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z'],
  card: ['M3 5.5h18v13H3z', 'M3 10h18', 'M7 15h3'],
  lock: ['M6 10h12v11H6z', 'M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10', 'M12 14v3'],
  check: ['M5 12.5 9.5 17 19 7'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v5', 'M14 11v5'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 20h16'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-right': ['M9 6l6 6-6 6'],
  'arrow-right': ['M4 12h16', 'M14 6l6 6-6 6'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  logout: ['M9 4H5v16h4', 'M15 8l4 4-4 4', 'M19 12H9'],
  sparkles: ['M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z'],
  alert: ['M12 4 3 20h18L12 4Z', 'M12 10v4', 'M12 17h.01'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M19 14v6H4V5h6'],
  clipboard: ['M9 4h6v3H9z', 'M8 5H5v16h14V5h-3', 'M8 11h8', 'M8 15h8'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  settings: ['M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M19.4 13.5a7.8 7.8 0 0 0 0-3l2-1.5-2-3.4-2.4 1a7.8 7.8 0 0 0-2.6-1.5L14 2h-4l-.4 2.6a7.8 7.8 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5a7.8 7.8 0 0 0 0 3l-2 1.5 2 3.4 2.4-1a7.8 7.8 0 0 0 2.6 1.5L10 22h4l.4-2.6a7.8 7.8 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.5Z'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
  phone: ['M6.5 3h3l1.5 4-2 1.5a13 13 0 0 0 6.5 6.5L17 13l4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.2 2 2 0 0 1 6 3Z'],
  user: ['M20 21a8 8 0 0 0-16 0', 'M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z'],
  pin: ['M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z', 'M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z']
};

@Component({
  selector: "app-icon",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @for (path of paths(); track $index) {
        <path [attr.d]="path" />
      }
    </svg>
  `
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(18);
  readonly strokeWidth = input(1.7);
  readonly paths = computed(() => ICONS[this.name()] ?? []);
}

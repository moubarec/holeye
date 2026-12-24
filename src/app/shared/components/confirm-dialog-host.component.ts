import { ChangeDetectionStrategy, Component, ElementRef, HostListener, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../../core/services/confirm.service';
import { IconComponent } from './icon.component';

/** Modal host for ConfirmService. Mounted once in the root component. */
@Component({
  selector: 'app-confirm-dialog-host',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirm.current(); as request) {
      <div
        class="fixed inset-0 z-[110] flex items-end justify-center bg-ink-950/50 p-4 backdrop-blur-sm sm:items-center"
        (mousedown)="onBackdrop($event)"
      >
        <div
          #panel
          class="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-ink-950/5 animate-rise"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-message"
        >
          <div class="flex gap-4 p-5">
            <span
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              [class]="request.tone === 'danger' ? 'bg-red-100 text-red-600' : 'bg-brass-100 text-brass-700'"
            >
              <app-icon [name]="request.tone === 'danger' ? 'alert' : 'shield'" [size]="20" />
            </span>
            <div class="min-w-0 flex-1">
              <h2 id="confirm-dialog-title" class="font-display text-base font-black text-ink-900">{{ request.title }}</h2>
              <p id="confirm-dialog-message" class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-600">{{ request.message }}</p>
            </div>
          </div>
          <div class="flex flex-col-reverse gap-2 border-t border-ink-100 bg-ink-50/70 px-5 py-3 sm:flex-row sm:justify-end">
            <button type="button" class="btn-outline justify-center" (click)="confirm.cancel()">{{ request.cancelLabel }}</button>
            <button
              #acceptButton
              type="button"
              class="justify-center"
              [class]="request.tone === 'danger' ? 'btn bg-red-600 text-white hover:bg-red-700' : 'btn-primary'"
              (click)="confirm.accept()"
            >{{ request.confirmLabel }}</button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmDialogHostComponent {
  readonly confirm = inject(ConfirmService);
  private readonly acceptButton = viewChild<ElementRef<HTMLButtonElement>>('acceptButton');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const button = this.acceptButton()?.nativeElement;
      if (button) {
        this.previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        button.focus();
      } else if (this.previouslyFocused) {
        this.previouslyFocused.focus?.();
        this.previouslyFocused = null;
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.current()) this.confirm.cancel();
  }

  /** Keeps Tab inside the dialog while it is open. */
  @HostListener('document:keydown.tab', ['$event'])
  onTab(event: Event): void {
    const panel = this.panel()?.nativeElement;
    if (!this.confirm.current() || !panel) return;
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled])'));
    if (!focusable.length) return;
    const keyboard = event as KeyboardEvent;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (keyboard.shiftKey && document.activeElement === first) {
      keyboard.preventDefault();
      last.focus();
    } else if (!keyboard.shiftKey && document.activeElement === last) {
      keyboard.preventDefault();
      first.focus();
    }
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.confirm.cancel();
  }
}

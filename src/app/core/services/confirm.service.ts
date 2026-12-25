import { Injectable, signal } from '@angular/core';
import { tr } from '../i18n/translation.service';

export interface ConfirmOptions {
  readonly message: string;
  readonly title?: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  /** "danger" paints the confirm button red. Default: guessed from the message. */
  readonly tone?: 'danger' | 'primary';
}

export interface ConfirmRequest extends Required<Omit<ConfirmOptions, 'tone'>> {
  readonly tone: 'danger' | 'primary';
}

const DANGER_PATTERN = /supprim|retir|annul|suspend|vider|d[ée]finitiv|irr[ée]versible|rembours|clôtur|delete|remove|cancel/i;

/**
 * Replacement for window.confirm(): opens a modal rendered by ConfirmDialogHostComponent
 * and resolves to true (confirmed) or false (cancelled, Escape, backdrop click).
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<ConfirmRequest | null>(null);
  private resolver: ((value: boolean) => void) | null = null;

  confirm(input: string | ConfirmOptions): Promise<boolean> {
    const options: ConfirmOptions = typeof input === 'string' ? { message: input } : input;
    // A new question replaces an unanswered one: the previous caller gets "no".
    this.settle(false);

    const tone = options.tone ?? (DANGER_PATTERN.test(options.message) ? 'danger' : 'primary');
    this.current.set({
      message: options.message,
      title: options.title ?? (tone === 'danger' ? tr('Confirmer cette action') : tr('Confirmation')),
      confirmLabel: options.confirmLabel ?? tr('Confirmer'),
      cancelLabel: options.cancelLabel ?? tr('Retour'),
      tone
    });
    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  accept(): void {
    this.settle(true);
  }

  cancel(): void {
    this.settle(false);
  }

  private settle(value: boolean): void {
    const resolve = this.resolver;
    this.resolver = null;
    this.current.set(null);
    resolve?.(value);
  }
}

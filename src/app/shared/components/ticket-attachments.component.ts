import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { tr } from '../../core/i18n/translation.service';
import { TicketAttachmentService } from '../../core/services/ticket-attachment.service';
import { ToastService } from '../../core/services/toast.service';
import { ATTACHMENT_ACCEPT, formatFileSize, selectAttachments } from '../../core/utils/ticket-attachments';

/** Download links of the files attached to one ticket message. */
@Component({
  selector: 'app-ticket-attachment-links',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length > 0) {
      <ul class="mt-2 flex flex-wrap gap-2">
        @for (item of items(); track item.id) {
          <li>
            <button type="button" class="btn-ghost btn-xs inline-flex items-center gap-1 rounded border border-ink-200" [attr.aria-label]="('Télécharger' | translate) + ' ' + item.fileName" (click)="download(item)">
              <span aria-hidden="true">📎</span> {{ item.fileName }} <span class="text-ink-400">({{ size(item.sizeBytes) }})</span>
            </button>
          </li>
        }
      </ul>
    }
  `
})
export class TicketAttachmentLinksComponent {
  private readonly attachments = inject(TicketAttachmentService);
  private readonly toast = inject(ToastService);
  readonly messageId = input.required<string | undefined>();
  readonly items = computed(() => this.attachments.forMessage(this.messageId()));
  readonly size = formatFileSize;

  download(item: ReturnType<TicketAttachmentService['items']>[number]): void {
    this.attachments.download(item).subscribe({
      next: (ok) => { if (!ok) this.toast.error(tr('Téléchargement impossible.')); },
      error: () => this.toast.error(tr('Téléchargement impossible.'))
    });
  }
}

/** Picks the files to send with the next message. Limits: 5 files, 5 Mo each, PDF and images. */
@Component({
  selector: 'app-ticket-file-picker',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-1">
      <label class="btn-ghost btn-sm inline-flex cursor-pointer items-center gap-1 rounded border border-ink-200">
        <span aria-hidden="true">📎</span> {{ 'Joindre un fichier' | translate }}
        <input type="file" class="sr-only" multiple [accept]="accept" [attr.aria-label]="'Joindre un fichier' | translate" (change)="onPick($event)" />
      </label>
      <p class="text-[11px] text-ink-500">{{ 'PDF, PNG, JPEG, GIF ou WebP · 5 fichiers de 5 Mo au maximum' | translate }}</p>
      @if (error()) { <p class="text-[11px] text-red-600" role="alert">{{ error() }}</p> }
      @if (files().length > 0) {
        <ul class="flex flex-wrap gap-2">
          @for (file of files(); track $index) {
            <li class="inline-flex items-center gap-1 rounded bg-ink-100 px-2 py-0.5 text-[11px] text-ink-700">
              {{ file.name }} ({{ size(file.size) }})
              <button type="button" class="text-red-600" [attr.aria-label]="('Retirer' | translate) + ' ' + file.name" (click)="remove($index)">×</button>
            </li>
          }
        </ul>
      }
    </div>
  `
})
export class TicketFilePickerComponent {
  readonly files = model<File[]>([]);
  readonly error = signal('');
  readonly accept = ATTACHMENT_ACCEPT;
  readonly size = formatFileSize;

  onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const result = selectAttachments(this.files(), Array.from(input.files ?? []));
    this.files.set(result.files);
    this.error.set(result.errors.join(' '));
    input.value = '';
  }

  remove(index: number): void {
    this.files.update((files) => files.filter((_, i) => i !== index));
    this.error.set('');
  }
}

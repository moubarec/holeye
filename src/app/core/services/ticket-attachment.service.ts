import { inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, concat, defer, map, of, tap, toArray } from 'rxjs';
import { Api } from '../../api/api';
import { TicketAttachmentDto } from '../../api/models';
import { supportTicketControllerListAttachments as listAttachments } from '../../api/fn/tickets/support-ticket-controller-list-attachments';
import { supportTicketControllerAddAttachment as addAttachment } from '../../api/fn/tickets/support-ticket-controller-add-attachment';
import { supportTicketControllerDownloadAttachment as downloadAttachment } from '../../api/fn/tickets/support-ticket-controller-download-attachment';
import { downloadBlob } from '../utils/format';

/** Files attached to the messages of the open ticket. Customers and support staff use the same endpoints. */
@Injectable({ providedIn: 'root' })
export class TicketAttachmentService {
  private readonly api = inject(Api);

  readonly items = signal<TicketAttachmentDto[]>([]);

  load(ticketId: string): Observable<TicketAttachmentDto[]> {
    return this.api.invoke(listAttachments, { ticketId }).pipe(
      tap((items) => this.items.set(items ?? [])),
      catchError(() => {
        this.items.set([]);
        return of([] as TicketAttachmentDto[]);
      })
    );
  }

  forMessage(messageId: string | undefined): TicketAttachmentDto[] {
    return messageId ? this.items().filter((item) => item.messageId === messageId) : [];
  }

  /** Sends the files one by one. Emits the number of files that failed, then reloads the list. */
  upload(ticketId: string, messageId: string, files: readonly File[]): Observable<number> {
    if (files.length === 0) return of(0);
    return concat(
      ...files.map((file) =>
        defer(() => this.api.invoke(addAttachment, { ticketId, messageId, body: { file } })).pipe(
          map(() => 0),
          catchError(() => of(1))
        )
      )
    ).pipe(
      toArray(),
      map((results) => results.reduce<number>((sum, value) => sum + value, 0)),
      tap(() => this.load(ticketId).subscribe())
    );
  }

  download(attachment: TicketAttachmentDto): Observable<boolean> {
    return this.api
      .invoke(downloadAttachment, { ticketId: attachment.ticketId!, attachmentId: attachment.id! })
      .pipe(map((blob) => downloadBlob(blob as unknown as Blob, attachment.fileName ?? 'piece-jointe')));
  }
}

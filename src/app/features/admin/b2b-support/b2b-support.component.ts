import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSupportService } from '../../../core/services/admin-support.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/format';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { createAutoRefresh } from '../../../core/utils/auto-refresh';
import { SupportTicketDto } from '../../../api/models';
import { TicketAttachmentService } from '../../../core/services/ticket-attachment.service';
import { TicketAttachmentLinksComponent, TicketFilePickerComponent } from '../../../shared/components/ticket-attachments.component';
import { map, switchMap } from 'rxjs';

@Component({
  selector: "app-b2b-support",
  standalone: true,
  imports: [TranslatePipe, FormsModule, TicketAttachmentLinksComponent, TicketFilePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div>
        <p class="eyebrow">{{ 'Support' | translate }}</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Tickets clients' | translate }}</h1>
        <p class="mt-1 text-sm text-ink-500">{{ 'Consultez, assignez et répondez aux demandes support.' | translate }}</p>
      </div>

      <div class="grid items-start gap-4 xl:grid-cols-[1fr_1.4fr]">
        <section class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
            <p class="section-title text-sm">{{ 'Tous les tickets' | translate }}</p>
            <div class="flex flex-wrap items-center gap-1.5">
              <select class="input input-sm w-auto" name="ticketSort" [ngModel]="support.ticketSort()" (ngModelChange)="support.setTicketSort($event)">
                <option value="createdAt,desc">{{ 'Plus récents' | translate }}</option>
                <option value="createdAt,asc">{{ 'Plus anciens' | translate }}</option>
                <option value="status,asc">{{ 'Statut (A–Z)' | translate }}</option>
                <option value="subject,asc">{{ 'Sujet (A–Z)' | translate }}</option>
              </select>
              <select class="input input-sm w-auto" name="ticketPageSize" [ngModel]="support.ticketPageSize()" (ngModelChange)="support.setTicketPageSize(+$event)">
                <option [ngValue]="10">10</option>
                <option [ngValue]="20">20</option>
                <option [ngValue]="50">50</option>
                <option [ngValue]="100">100</option>
              </select>
              <button class="btn-ghost text-[11px]" type="button" [disabled]="support.ticketLoading()" (click)="refresh()">{{ 'Actualiser' | translate }}</button>
              <label class="flex items-center gap-1 text-[11px] text-ink-600">
                <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" />{{ 'Auto (30 s)' | translate }}</label>
            </div>
          </div>
          <div class="divide-y divide-ink-100">
            @for (ticket of support.tickets(); track ticket.id) {
              <button type="button" class="block w-full px-4 py-3 text-left hover:bg-ink-50" (click)="select(ticket)">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-sm font-semibold text-ink-900">{{ ticket.subject || ticket.id }}</p>
                  <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ ticket.status }}</span>
                </div>
                <p class="mt-1 text-[11px] text-ink-500">{{ formatDate(ticket.createdAt) }} · {{ ticket.userName || ticket.userId || t('Client') }}</p>
              </button>
            } @empty { <p class="p-4 text-sm text-ink-500">{{ support.ticketLoading() ? t('Chargement…') : t('Aucun ticket.') }}</p> }
          </div>
          <div class="flex items-center justify-between gap-2 border-t border-ink-200 px-4 py-2 text-[10px] text-ink-500">
            <span>{{ 'Page' | translate }} {{ support.ticketPage() + 1 }} / {{ support.ticketTotalPages() }} · {{ support.ticketTotalElements() }} {{ 'tickets' | translate }}</span>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.ticketLoading() || support.ticketPage() === 0" (click)="goToPage(support.ticketPage() - 1)">{{ 'Précédent' | translate }}</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.ticketLoading() || support.ticketPage() + 1 >= support.ticketTotalPages()" (click)="goToPage(support.ticketPage() + 1)">{{ 'Suivant' | translate }}</button>
            </span>
          </div>
        </section>

        <section class="card overflow-hidden">
          @if (support.current(); as ticket) {
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p class="section-title text-sm">{{ ticket.subject || ticket.id }}</p>
                  <p class="mt-1 text-[11px] text-ink-500">{{ ticket.userName || ticket.userId || t('Client') }} · {{ formatDate(ticket.createdAt) }}</p>
                </div>
                <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ ticket.status }}</span>
              </div>
              <div class="flex flex-wrap gap-2">
                <select class="input input-sm w-52" [ngModel]="status()" (ngModelChange)="status.set($event)" name="status">
                  <option value="OPEN">OPEN</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="WAITING_ON_CUSTOMER">WAITING_ON_CUSTOMER</option><option value="RESOLVED">RESOLVED</option><option value="CLOSED">CLOSED</option>
                </select>
                <button class="btn-secondary btn-sm" type="button" [disabled]="support.saving()" (click)="saveStatus(ticket.id!)">{{ 'Mettre à jour statut' | translate }}</button>
                <input class="input input-sm w-56" [placeholder]="t('ID assigné')" [ngModel]="assigneeId()" (ngModelChange)="assigneeId.set($event)" name="assignee" />
                <button class="btn-secondary btn-sm" type="button" [disabled]="support.saving() || !assigneeId().trim()" (click)="assign(ticket.id!)">{{ 'Assigner' | translate }}</button>
              </div>
              @if (ticket.description) { <p class="text-sm text-ink-700">{{ ticket.description }}</p> }
            </div>
            <div #ticketMessages class="max-h-[28rem] space-y-2 overflow-auto p-4">
              @for (m of support.messages(); track m.id) {
                <div class="rounded-lg p-3 text-sm" [class]="m.internal ? 'bg-amber-50 border border-amber-100' : 'bg-ink-50'">
                  <p class="text-[11px] font-semibold text-ink-700">{{ m.senderName || t('Support') }} @if (m.internal) { <span class="text-amber-700">{{ '(interne)' | translate }}</span> } <span class="font-normal text-ink-400">· {{ formatDate(m.createdAt) }}</span></p>
                  <p class="mt-1 text-ink-800">{{ m.content }}</p>
                  <app-ticket-attachment-links [messageId]="m.id" />
                </div>
              } @empty { <p class="text-sm text-ink-500">{{ 'Aucun message.' | translate }}</p> }
            </div>
            <form class="border-t border-ink-200 p-4 space-y-2" (submit)="reply($event, ticket.id!)">
              <textarea class="input min-h-24" name="reply" [ngModel]="replyText()" (ngModelChange)="replyText.set($event)" [placeholder]="t('Réponse au client…')"></textarea>
              <app-ticket-file-picker [(files)]="files" />
              <label class="flex items-center gap-2 text-xs text-ink-600"><input type="checkbox" [checked]="internal()" (change)="internal.set($any($event.target).checked)" />{{ 'Note interne' | translate }}</label>
              <div class="flex justify-end"><button class="btn-primary" type="submit" [disabled]="support.saving()">{{ 'Envoyer' | translate }}</button></div>
            </form>
          } @else {
            <div class="p-6 text-sm text-ink-500">{{ 'Sélectionnez un ticket.' | translate }}</div>
          }
        </section>
      </div>
    </div>
  `
})
export class B2bSupportComponent implements OnDestroy {
  readonly t = tr;
  private readonly confirmDialog = inject(ConfirmService);
  readonly support = inject(AdminSupportService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>("ticketMessages");
  private readonly autoRefresh = createAutoRefresh(() => this.refreshPreservingSelection());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;
  readonly replyText = signal('');
  readonly files = signal<File[]>([]);
  private readonly attachments = inject(TicketAttachmentService);
  readonly internal = signal(false);
  readonly status = signal<'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED'>('OPEN');
  readonly assigneeId = signal('');

  constructor() { this.support.load(); }

  toggleAutoRefresh(): void {
    this.autoRefresh.toggle();
  }

  refresh(): void {
    this.support.load(this.support.ticketPage(), true);
  }

  private refreshPreservingSelection(): void {
    const selectedId = this.support.current()?.id;
    const scrollTop = this.messagePanel()?.nativeElement.scrollTop ?? null;
    this.refresh();
    if (selectedId) {
      this.attachments.load(selectedId).subscribe();
      this.support.loadMessages(selectedId).subscribe({
        complete: () => this.restoreScroll(scrollTop)
      });
    }
  }

  private restoreScroll(scrollTop: number | null): void {
    if (scrollTop !== null && this.messagePanel()) {
      this.messagePanel()!.nativeElement.scrollTop = scrollTop;
    }
  }

  ngOnDestroy(): void {
    this.autoRefresh.stop();
  }

  goToPage(page: number): void {
    if (page < 0 || page >= this.support.ticketTotalPages()) return;
    this.support.load(page, true);
  }

  select(t: SupportTicketDto): void {
    if (!t.id) return;
    this.status.set((t.status as any) ?? 'OPEN');
    this.assigneeId.set(t.assignedToId ?? '');
    this.files.set([]);
    this.attachments.load(t.id).subscribe();
    this.support.select(t.id).subscribe();
  }

  reply(event: Event, ticketId: string): void {
    event.preventDefault();
    const content = this.replyText().trim();
    if (!content) return;
    const files = this.files();
    this.support.reply(ticketId, content, this.internal()).pipe(
      switchMap((posted) => this.attachments.upload(ticketId, posted.id, files).pipe(map((failed) => ({ failed }))))
    ).subscribe({
      next: ({ failed }) => {
        this.replyText.set(''); this.internal.set(false); this.files.set([]);
        if (failed > 0) this.toast.warning(tr("Message envoyé"), tr("Certaines pièces jointes n’ont pas pu être envoyées."));
        else this.toast.success(tr("Message envoyé."));
      },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Envoi impossible.")))
    });
  }

  async saveStatus(ticketId: string): Promise<void> {
    if (this.status() === 'CLOSED' && !(await this.confirmDialog.confirm(tr("Clôturer ce ticket ?")))) return;
    this.support.setStatus(ticketId, this.status()).subscribe({
      next: () => this.toast.success(tr("Statut mis à jour.")),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Statut non mis à jour.")))
    });
  }

  assign(ticketId: string): void {
    const id = this.assigneeId().trim();
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)) {
      this.toast.warning(tr("Assignation impossible."), tr("Indiquez un identifiant utilisateur valide (UUID)."));
      return;
    }
    this.support.assign(ticketId, id).subscribe({
      next: () => this.toast.success(tr("Ticket assigné.")),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Assignation impossible.")))
    });
  }
}

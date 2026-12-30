import { tr } from '../../core/i18n/translation.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { map, switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { SupportTicketService } from '../../core/services/support-ticket.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDate } from '../../core/utils/format';
import { apiErrorMessage } from '../../core/utils/api-error';
import { createAutoRefresh } from '../../core/utils/auto-refresh';
import { SupportTicketDto } from '../../api/models';
import { TicketAttachmentService } from '../../core/services/ticket-attachment.service';
import { TicketAttachmentLinksComponent, TicketFilePickerComponent } from '../../shared/components/ticket-attachments.component';

@Component({
  selector: "app-support-tickets",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, TicketAttachmentLinksComponent, TicketFilePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Mon compte' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Mes tickets support' | translate }}</h1>
          <p class="mt-1 text-sm text-ink-500">{{ 'Suivez vos demandes et échangez avec le support.' | translate }}</p>
        </div>
        <a routerLink="/contact" class="btn-outline">{{ 'Contact public' | translate }}</a>
      </div>

      <div class="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_1.4fr]">
        <section class="space-y-4">
          <div class="card p-4">
            <p class="section-title text-sm">{{ 'Nouveau ticket' | translate }}</p>
            <form class="mt-3 space-y-3" (submit)="create($event)">
              <input class="input" name="subject" [attr.aria-label]="t('Sujet')" [placeholder]="t('Sujet')" [ngModel]="subject()" (ngModelChange)="subject.set($event)" required />
              <textarea class="input min-h-24" name="description" [attr.aria-label]="t('Décrivez votre demande')" [placeholder]="t('Décrivez votre demande')" [ngModel]="description()" (ngModelChange)="description.set($event)" required></textarea>
              <div class="grid gap-3 sm:grid-cols-2">
                <input class="input" name="orderId" [attr.aria-label]="t('ID commande (optionnel)')" [placeholder]="t('ID commande (optionnel)')" [ngModel]="orderId()" (ngModelChange)="orderId.set($event)" />
                <select class="input" name="priority" [attr.aria-label]="t('Priorité')" [ngModel]="priority()" (ngModelChange)="priority.set($event)">
                  <option value="LOW">{{ 'Basse' | translate }}</option>
                  <option value="MEDIUM">{{ 'Moyenne' | translate }}</option>
                  <option value="HIGH">{{ 'Haute' | translate }}</option>
                  <option value="URGENT">{{ 'Urgente' | translate }}</option>
                </select>
              </div>
              <button class="btn-primary" type="submit" [disabled]="tickets.saving()">{{ tickets.saving() ? t('Création…') : t('Créer le ticket') }}</button>
            </form>
          </div>

          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
              <p class="section-title text-sm">{{ 'Mes tickets' | translate }}</p>
              <div class="flex flex-wrap items-center gap-1.5">
                <select class="input input-sm w-auto" name="myTicketSort" [attr.aria-label]="t('Trier')" [ngModel]="tickets.ticketSort()" (ngModelChange)="tickets.setTicketSort($event)">
                  <option value="createdAt,desc">{{ 'Plus récents' | translate }}</option>
                  <option value="createdAt,asc">{{ 'Plus anciens' | translate }}</option>
                  <option value="status,asc">{{ 'Statut (A–Z)' | translate }}</option>
                  <option value="subject,asc">{{ 'Sujet (A–Z)' | translate }}</option>
                </select>
                <select class="input input-sm w-auto" name="myTicketPageSize" [attr.aria-label]="t('Taille de page')" [ngModel]="tickets.ticketPageSize()" (ngModelChange)="tickets.setTicketPageSize(+$event)">
                  <option [ngValue]="10">10</option>
                  <option [ngValue]="20">20</option>
                  <option [ngValue]="50">50</option>
                  <option [ngValue]="100">100</option>
                </select>
                <button class="btn-ghost text-[11px]" type="button" [disabled]="tickets.ticketLoading()" (click)="refresh()">{{ 'Actualiser' | translate }}</button>
                <label class="flex items-center gap-1 text-[11px] text-ink-600">
                  <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" />{{ 'Auto (30 s)' | translate }}</label>
              </div>
            </div>
            @if (tickets.ticketError(); as ticketError) {
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                <span>{{ ticketError }}</span>
                <button type="button" class="btn-outline btn-sm" (click)="refresh()">{{ 'Réessayer' | translate }}</button>
              </div>
            }
            <div class="divide-y divide-ink-100">
              @for (ticket of tickets.tickets(); track ticket.id) {
                <button type="button" class="block w-full px-4 py-3 text-left hover:bg-ink-50" [class.bg-ink-50]="tickets.current()?.id === ticket.id" [attr.aria-current]="tickets.current()?.id === ticket.id ? 'true' : null" (click)="select(ticket)">
                  <div class="flex items-center justify-between gap-2">
                    <p class="truncate text-sm font-semibold text-ink-900">{{ ticket.subject || ticket.id }}</p>
                    <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ ticket.status }}</span>
                  </div>
                  <p class="mt-1 text-[11px] text-ink-500">{{ formatDate(ticket.createdAt) }} · {{ ticket.priority || '—' }}</p>
                </button>
              } @empty {
                <p class="p-4 text-sm text-ink-500">{{ tickets.ticketLoading() ? t('Chargement…') : t('Aucun ticket.') }}</p>
              }
            </div>
            <div class="flex items-center justify-between gap-2 border-t border-ink-200 px-4 py-2 text-[10px] text-ink-500">
              <span>{{ 'Page' | translate }} {{ tickets.ticketPage() + 1 }} / {{ tickets.ticketTotalPages() }} · {{ tickets.ticketTotalElements() }} {{ 'tickets' | translate }}</span>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="tickets.ticketLoading() || tickets.ticketPage() === 0" (click)="goToPage(tickets.ticketPage() - 1)">{{ 'Précédent' | translate }}</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="tickets.ticketLoading() || tickets.ticketPage() + 1 >= tickets.ticketTotalPages()" (click)="goToPage(tickets.ticketPage() + 1)">{{ 'Suivant' | translate }}</button>
              </span>
            </div>
          </div>
        </section>

        <section class="card overflow-hidden">
          @if (tickets.current(); as ticket) {
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
              <p class="section-title text-sm">{{ ticket.subject || ticket.id }}</p>
              <p class="mt-1 text-[11px] text-ink-500">{{ ticket.status }} · {{ ticket.priority || '—' }} · {{ formatDate(ticket.createdAt) }}</p>
              @if (ticket.description) { <p class="mt-2 text-sm text-ink-700">{{ ticket.description }}</p> }
            </div>
            <div #ticketMessages class="max-h-[28rem] space-y-2 overflow-auto p-4">
              @for (m of tickets.messages(); track m.id) {
                <div class="rounded-lg bg-ink-50 p-3 text-sm">
                  <p class="text-[11px] font-semibold text-ink-700">{{ m.senderName || t('Support') }} <span class="font-normal text-ink-400">· {{ formatDate(m.createdAt) }}</span></p>
                  <p class="mt-1 text-ink-800">{{ m.content }}</p>
                  <app-ticket-attachment-links [messageId]="m.id" />
                </div>
              } @empty {
                <p class="text-sm text-ink-500">{{ 'Aucun message.' | translate }}</p>
              }
            </div>
            <form class="border-t border-ink-200 p-4" (submit)="send($event, ticket.id)">
              <label class="label" for="ticketReply">{{ 'Répondre' | translate }}</label>
              <textarea id="ticketReply" class="input min-h-24" name="message" [ngModel]="message()" (ngModelChange)="message.set($event)"></textarea>
              <div class="mt-2"><app-ticket-file-picker [(files)]="files" /></div>
              <div class="mt-3 flex justify-end"><button class="btn-primary" type="submit" [disabled]="sending() || !message().trim()">{{ 'Envoyer' | translate }}</button></div>
            </form>
          } @else {
            <div class="p-6 text-sm text-ink-500">{{ 'Sélectionnez un ticket pour voir la conversation.' | translate }}</div>
          }
        </section>
      </div>
    </div>
  `
})
export class SupportTicketsComponent implements OnDestroy {
  readonly t = tr;
  readonly tickets = inject(SupportTicketService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>("ticketMessages");
  private readonly autoRefresh = createAutoRefresh(() => this.refreshPreservingSelection());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;

  readonly subject = signal('');
  readonly description = signal('');
  readonly orderId = signal('');
  readonly priority = signal<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  readonly message = signal('');
  readonly sending = signal(false);
  readonly files = signal<File[]>([]);
  private readonly attachments = inject(TicketAttachmentService);

  constructor() {
    this.tickets.load();
  }

  toggleAutoRefresh(): void {
    this.autoRefresh.toggle();
  }

  refresh(): void {
    this.tickets.load(this.tickets.ticketPage(), true);
  }

  /** Refresh list + conversation without losing the selected ticket or scroll. */
  private refreshPreservingSelection(): void {
    const selectedId = this.tickets.current()?.id;
    const scrollTop = this.messagePanel()?.nativeElement.scrollTop ?? null;
    this.refresh();
    if (selectedId) {
      this.attachments.load(selectedId).subscribe();
      this.tickets.loadMessages(selectedId).subscribe({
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
    if (page < 0 || page >= this.tickets.ticketTotalPages()) return;
    this.tickets.load(page, true);
  }

  select(ticket: SupportTicketDto): void {
    if (!ticket.id) return;
    this.files.set([]);
    this.attachments.load(ticket.id).subscribe();
    this.tickets.select(ticket.id).subscribe();
  }

  create(event: Event): void {
    event.preventDefault();
    if (this.tickets.saving()) return;
    if (!this.subject().trim() || !this.description().trim()) {
      this.toast.warning(tr("Ticket incomplet"), tr("Renseignez le sujet et la description."));
      return;
    }
    const orderId = this.orderId().trim();
    if (orderId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) {
      this.toast.warning(tr("Ticket incomplet"), tr("L’ID de commande n’est pas valide."));
      return;
    }
    this.tickets.create({
      subject: this.subject().trim(),
      description: this.description().trim(),
      orderId: orderId || undefined,
      priority: this.priority()
    }).subscribe({
      next: (t) => { this.toast.success(tr("Ticket créé.")); this.subject.set(''); this.description.set(''); this.orderId.set(''); this.tickets.select(t.id).subscribe(); this.attachments.items.set([]); },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, tr("Création du ticket impossible.")))
    });
  }

  send(event: Event, ticketId: string): void {
    event.preventDefault();
    const content = this.message().trim();
    if (!content || this.sending()) return;
    this.sending.set(true);
    const files = this.files();
    this.tickets.postMessage(ticketId, content).pipe(
      switchMap((posted) => this.attachments.upload(ticketId, posted.id, files).pipe(map((failed) => ({ failed }))))
    ).subscribe({
      next: ({ failed }) => {
        this.sending.set(false); this.message.set(''); this.files.set([]);
        if (failed > 0) this.toast.warning(tr("Message envoyé"), tr("Certaines pièces jointes n’ont pas pu être envoyées."));
        else this.toast.success(tr("Message envoyé."));
      },
      error: (err: unknown) => { this.sending.set(false); this.toast.error(apiErrorMessage(err, tr("Message non envoyé."))); }
    });
  }
}

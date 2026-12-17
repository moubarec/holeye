import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSupportService } from '../../../core/services/admin-support.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/format';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { createAutoRefresh } from '../../../core/utils/auto-refresh';
import { SupportTicketDto } from '../../../api/models';

@Component({
  selector: 'app-b2b-support',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div>
        <p class="eyebrow">Support</p>
        <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Tickets clients</h1>
        <p class="mt-1 text-sm text-ink-500">Consultez, assignez et répondez aux demandes support.</p>
      </div>

      <div class="grid items-start gap-5 xl:grid-cols-[1fr_1.4fr]">
        <section class="card overflow-hidden">
          <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
            <p class="section-title text-sm">Tous les tickets</p>
            <div class="flex flex-wrap items-center gap-1.5">
              <select class="input input-sm w-auto" name="ticketSort" [ngModel]="support.ticketSort()" (ngModelChange)="support.setTicketSort($event)">
                <option value="createdAt,desc">Plus récents</option>
                <option value="createdAt,asc">Plus anciens</option>
                <option value="status,asc">Statut (A–Z)</option>
                <option value="subject,asc">Sujet (A–Z)</option>
              </select>
              <select class="input input-sm w-auto" name="ticketPageSize" [ngModel]="support.ticketPageSize()" (ngModelChange)="support.setTicketPageSize(+$event)">
                <option [ngValue]="10">10</option>
                <option [ngValue]="20">20</option>
                <option [ngValue]="50">50</option>
                <option [ngValue]="100">100</option>
              </select>
              <button class="btn-ghost text-[11px]" type="button" [disabled]="support.ticketLoading()" (click)="refresh()">Actualiser</button>
              <label class="flex items-center gap-1 text-[11px] text-ink-600">
                <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" /> Auto (30 s)
              </label>
            </div>
          </div>
          <div class="divide-y divide-ink-100">
            @for (t of support.tickets(); track t.id) {
              <button type="button" class="block w-full px-4 py-3 text-left hover:bg-ink-50" (click)="select(t)">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-sm font-semibold text-ink-900">{{ t.subject || t.id }}</p>
                  <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ t.status }}</span>
                </div>
                <p class="mt-1 text-[11px] text-ink-500">{{ formatDate(t.createdAt) }} · {{ t.userName || t.userId || 'Client' }}</p>
              </button>
            } @empty { <p class="p-4 text-sm text-ink-500">{{ support.ticketLoading() ? 'Chargement…' : 'Aucun ticket.' }}</p> }
          </div>
          <div class="flex items-center justify-between gap-2 border-t border-ink-200 px-4 py-2 text-[10px] text-ink-500">
            <span>Page {{ support.ticketPage() + 1 }} / {{ support.ticketTotalPages() }} · {{ support.ticketTotalElements() }} tickets</span>
            <span class="flex gap-1">
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.ticketLoading() || support.ticketPage() === 0" (click)="goToPage(support.ticketPage() - 1)">Précédent</button>
              <button class="btn-ghost btn-xs" type="button" [disabled]="support.ticketLoading() || support.ticketPage() + 1 >= support.ticketTotalPages()" (click)="goToPage(support.ticketPage() + 1)">Suivant</button>
            </span>
          </div>
        </section>

        <section class="card overflow-hidden">
          @if (support.current(); as t) {
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p class="section-title text-sm">{{ t.subject || t.id }}</p>
                  <p class="mt-1 text-[11px] text-ink-500">{{ t.userName || t.userId || 'Client' }} · {{ formatDate(t.createdAt) }}</p>
                </div>
                <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ t.status }}</span>
              </div>
              <div class="flex flex-wrap gap-2">
                <select class="input input-sm w-52" [ngModel]="status()" (ngModelChange)="status.set($event)" name="status">
                  <option value="OPEN">OPEN</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="WAITING_ON_CUSTOMER">WAITING_ON_CUSTOMER</option><option value="RESOLVED">RESOLVED</option><option value="CLOSED">CLOSED</option>
                </select>
                <button class="btn-secondary btn-sm" type="button" [disabled]="support.saving()" (click)="saveStatus(t.id!)">Mettre à jour statut</button>
                <input class="input input-sm w-56" placeholder="ID assigné" [ngModel]="assigneeId()" (ngModelChange)="assigneeId.set($event)" name="assignee" />
                <button class="btn-secondary btn-sm" type="button" [disabled]="support.saving() || !assigneeId().trim()" (click)="assign(t.id!)">Assigner</button>
              </div>
              @if (t.description) { <p class="text-sm text-ink-700">{{ t.description }}</p> }
            </div>
            <div #ticketMessages class="max-h-[28rem] space-y-2 overflow-auto p-4">
              @for (m of support.messages(); track m.id) {
                <div class="rounded-lg p-3 text-sm" [class]="m.internal ? 'bg-amber-50 border border-amber-100' : 'bg-ink-50'">
                  <p class="text-[11px] font-semibold text-ink-700">{{ m.senderName || 'Support' }} @if (m.internal) { <span class="text-amber-700">(interne)</span> } <span class="font-normal text-ink-400">· {{ formatDate(m.createdAt) }}</span></p>
                  <p class="mt-1 text-ink-800">{{ m.content }}</p>
                </div>
              } @empty { <p class="text-sm text-ink-500">Aucun message.</p> }
            </div>
            <form class="border-t border-ink-200 p-4 space-y-2" (submit)="reply($event, t.id!)">
              <textarea class="input min-h-24" name="reply" [ngModel]="replyText()" (ngModelChange)="replyText.set($event)" placeholder="Réponse au client…"></textarea>
              <label class="flex items-center gap-2 text-xs text-ink-600"><input type="checkbox" [checked]="internal()" (change)="internal.set($any($event.target).checked)" /> Note interne</label>
              <div class="flex justify-end"><button class="btn-primary" type="submit" [disabled]="support.saving()">Envoyer</button></div>
            </form>
          } @else {
            <div class="p-6 text-sm text-ink-500">Sélectionnez un ticket.</div>
          }
        </section>
      </div>
    </div>
  `
})
export class B2bSupportComponent implements OnDestroy {
  readonly support = inject(AdminSupportService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>('ticketMessages');
  private readonly autoRefresh = createAutoRefresh(() => this.refreshPreservingSelection());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;
  readonly replyText = signal('');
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
    this.support.select(t.id).subscribe();
  }

  reply(event: Event, ticketId: string): void {
    event.preventDefault();
    const content = this.replyText().trim();
    if (!content) return;
    this.support.reply(ticketId, content, this.internal()).subscribe({
      next: () => { this.replyText.set(''); this.internal.set(false); this.toast.success('Message envoyé.'); },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, 'Envoi impossible.'))
    });
  }

  saveStatus(ticketId: string): void {
    this.support.setStatus(ticketId, this.status()).subscribe({
      next: () => this.toast.success('Statut mis à jour.'),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, 'Statut non mis à jour.'))
    });
  }

  assign(ticketId: string): void {
    const id = this.assigneeId().trim();
    if (!id) return;
    this.support.assign(ticketId, id).subscribe({
      next: () => this.toast.success('Ticket assigné.'),
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, 'Assignation impossible.'))
    });
  }
}

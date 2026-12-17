import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportTicketService } from '../../core/services/support-ticket.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDate } from '../../core/utils/format';
import { apiErrorMessage } from '../../core/utils/api-error';
import { createAutoRefresh } from '../../core/utils/auto-refresh';
import { SupportTicketDto } from '../../api/models';

@Component({
  selector: 'app-support-tickets',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Mon compte</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">Mes tickets support</h1>
          <p class="mt-1 text-sm text-ink-500">Suivez vos demandes et échangez avec le support.</p>
        </div>
        <a routerLink="/contact" class="btn-outline">Contact public</a>
      </div>

      <div class="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_1.4fr]">
        <section class="space-y-4">
          <div class="card p-4">
            <p class="section-title text-sm">Nouveau ticket</p>
            <form class="mt-3 space-y-3" (submit)="create($event)">
              <input class="input" name="subject" placeholder="Sujet" [ngModel]="subject()" (ngModelChange)="subject.set($event)" required />
              <textarea class="input min-h-24" name="description" placeholder="Décrivez votre demande" [ngModel]="description()" (ngModelChange)="description.set($event)" required></textarea>
              <div class="grid gap-3 sm:grid-cols-2">
                <input class="input" name="orderId" placeholder="ID commande (optionnel)" [ngModel]="orderId()" (ngModelChange)="orderId.set($event)" />
                <select class="input" name="priority" [ngModel]="priority()" (ngModelChange)="priority.set($event)">
                  <option value="LOW">Basse</option>
                  <option value="MEDIUM">Moyenne</option>
                  <option value="HIGH">Haute</option>
                  <option value="URGENT">Urgente</option>
                </select>
              </div>
              <button class="btn-primary" type="submit" [disabled]="tickets.saving()">{{ tickets.saving() ? 'Création…' : 'Créer le ticket' }}</button>
            </form>
          </div>

          <div class="card overflow-hidden">
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3 space-y-2">
              <p class="section-title text-sm">Mes tickets</p>
              <div class="flex flex-wrap items-center gap-1.5">
                <select class="input input-sm w-auto" name="myTicketSort" [ngModel]="tickets.ticketSort()" (ngModelChange)="tickets.setTicketSort($event)">
                  <option value="createdAt,desc">Plus récents</option>
                  <option value="createdAt,asc">Plus anciens</option>
                  <option value="status,asc">Statut (A–Z)</option>
                  <option value="subject,asc">Sujet (A–Z)</option>
                </select>
                <select class="input input-sm w-auto" name="myTicketPageSize" [ngModel]="tickets.ticketPageSize()" (ngModelChange)="tickets.setTicketPageSize(+$event)">
                  <option [ngValue]="10">10</option>
                  <option [ngValue]="20">20</option>
                  <option [ngValue]="50">50</option>
                  <option [ngValue]="100">100</option>
                </select>
                <button class="btn-ghost text-[11px]" type="button" [disabled]="tickets.ticketLoading()" (click)="refresh()">Actualiser</button>
                <label class="flex items-center gap-1 text-[11px] text-ink-600">
                  <input type="checkbox" [checked]="autoRefreshEnabled()" (change)="toggleAutoRefresh()" /> Auto (30 s)
                </label>
              </div>
            </div>
            <div class="divide-y divide-ink-100">
              @for (t of tickets.tickets(); track t.id) {
                <button type="button" class="block w-full px-4 py-3 text-left hover:bg-ink-50" (click)="select(t)">
                  <div class="flex items-center justify-between gap-2">
                    <p class="truncate text-sm font-semibold text-ink-900">{{ t.subject || t.id }}</p>
                    <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold text-ink-700">{{ t.status }}</span>
                  </div>
                  <p class="mt-1 text-[11px] text-ink-500">{{ formatDate(t.createdAt) }} · {{ t.priority || '—' }}</p>
                </button>
              } @empty {
                <p class="p-4 text-sm text-ink-500">{{ tickets.ticketLoading() ? 'Chargement…' : 'Aucun ticket.' }}</p>
              }
            </div>
            <div class="flex items-center justify-between gap-2 border-t border-ink-200 px-4 py-2 text-[10px] text-ink-500">
              <span>Page {{ tickets.ticketPage() + 1 }} / {{ tickets.ticketTotalPages() }} · {{ tickets.ticketTotalElements() }} tickets</span>
              <span class="flex gap-1">
                <button class="btn-ghost btn-xs" type="button" [disabled]="tickets.ticketLoading() || tickets.ticketPage() === 0" (click)="goToPage(tickets.ticketPage() - 1)">Précédent</button>
                <button class="btn-ghost btn-xs" type="button" [disabled]="tickets.ticketLoading() || tickets.ticketPage() + 1 >= tickets.ticketTotalPages()" (click)="goToPage(tickets.ticketPage() + 1)">Suivant</button>
              </span>
            </div>
          </div>
        </section>

        <section class="card overflow-hidden">
          @if (tickets.current(); as t) {
            <div class="border-b border-ink-200 bg-ink-50/70 px-4 py-3">
              <p class="section-title text-sm">{{ t.subject || t.id }}</p>
              <p class="mt-1 text-[11px] text-ink-500">{{ t.status }} · {{ t.priority || '—' }} · {{ formatDate(t.createdAt) }}</p>
              @if (t.description) { <p class="mt-2 text-sm text-ink-700">{{ t.description }}</p> }
            </div>
            <div #ticketMessages class="max-h-[28rem] space-y-2 overflow-auto p-4">
              @for (m of tickets.messages(); track m.id) {
                <div class="rounded-lg bg-ink-50 p-3 text-sm">
                  <p class="text-[11px] font-semibold text-ink-700">{{ m.senderName || 'Support' }} <span class="font-normal text-ink-400">· {{ formatDate(m.createdAt) }}</span></p>
                  <p class="mt-1 text-ink-800">{{ m.content }}</p>
                </div>
              } @empty {
                <p class="text-sm text-ink-500">Aucun message.</p>
              }
            </div>
            <form class="border-t border-ink-200 p-4" (submit)="send($event, t.id)">
              <label class="label">Répondre</label>
              <textarea class="input min-h-24" name="message" [ngModel]="message()" (ngModelChange)="message.set($event)"></textarea>
              <div class="mt-3 flex justify-end"><button class="btn-primary" type="submit">Envoyer</button></div>
            </form>
          } @else {
            <div class="p-6 text-sm text-ink-500">Sélectionnez un ticket pour voir la conversation.</div>
          }
        </section>
      </div>
    </div>
  `
})
export class SupportTicketsComponent implements OnDestroy {
  readonly tickets = inject(SupportTicketService);
  private readonly toast = inject(ToastService);
  readonly formatDate = formatDate;
  private readonly messagePanel = viewChild<ElementRef<HTMLDivElement>>('ticketMessages');
  private readonly autoRefresh = createAutoRefresh(() => this.refreshPreservingSelection());
  readonly autoRefreshEnabled = this.autoRefresh.enabled;

  readonly subject = signal('');
  readonly description = signal('');
  readonly orderId = signal('');
  readonly priority = signal<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  readonly message = signal('');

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
    if (ticket.id) this.tickets.select(ticket.id).subscribe();
  }

  create(event: Event): void {
    event.preventDefault();
    this.tickets.create({
      subject: this.subject().trim(),
      description: this.description().trim(),
      orderId: this.orderId().trim() || undefined,
      priority: this.priority()
    }).subscribe({
      next: (t) => { this.toast.success('Ticket créé.'); this.subject.set(''); this.description.set(''); this.orderId.set(''); this.tickets.select(t.id).subscribe(); },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, 'Création du ticket impossible.'))
    });
  }

  send(event: Event, ticketId: string): void {
    event.preventDefault();
    const content = this.message().trim();
    if (!content) return;
    this.tickets.postMessage(ticketId, content).subscribe({
      next: () => { this.message.set(''); this.toast.success('Message envoyé.'); },
      error: (err: unknown) => this.toast.error(apiErrorMessage(err, 'Message non envoyé.'))
    });
  }
}

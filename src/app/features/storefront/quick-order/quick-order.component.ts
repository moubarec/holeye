import { tr } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { numberFr, uniqueId } from '../../../core/utils/format';
import { QuickOrderLine } from '../../../core/models/ui.models';
import { IconComponent } from '../../../shared/components/icon.component';

@Component({
  selector: "app-quick-order",
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">{{ 'Commande rapide' | translate }}</p>
          <h1 class="mt-1 font-display text-2xl font-black tracking-tight text-ink-900">{{ 'Saisie par SKU' | translate }}</h1>
          <p class="mt-1 max-w-2xl text-sm text-ink-500">{{ 'Composez votre panier en un seul écran. Collez une liste depuis Excel ou votre ERP, les quantités sont automatiquement alignées au MOQ et au pas de commande.' | translate }}</p>
        </div>
        <div class="flex gap-2">
          <button type="button" class="btn-outline" (click)="loadExample()">
            <app-icon name="sparkles" [size]="15" />{{ 'Exemple' | translate }}</button>
          <button type="button" class="btn-ghost" (click)="resetLines()">
            <app-icon name="trash" [size]="15" />{{ 'Vider' | translate }}</button>
        </div>
      </div>

      <div class="mt-5 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <!-- Saisie -->
        <section class="card overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50/70 px-4 py-3">
            <p class="section-title text-sm">{{ 'Lignes de commande' | translate }}</p>
            <div class="flex items-center gap-2">
              <button type="button" class="btn-outline btn-sm" (click)="csvOpen.set(!csvOpen())">
                <app-icon name="upload" [size]="13" />{{ 'Importer CSV' | translate }}</button>
              <button type="button" class="btn-outline btn-sm" (click)="addLine()">
                <app-icon name="plus" [size]="13" />{{ 'Ligne' | translate }}</button>
            </div>
          </div>

          @if (csvOpen()) {
            <div class="border-b border-ink-200 bg-brass-50/60 p-4">
              <label class="label" for="csv">{{ 'Coller un CSV / copier-coller Excel' | translate }}</label>
              <textarea
                id="csv"
                class="input h-24 font-mono text-xs"
                placeholder="SKU;Quantité&#10;FER-MAG-316L-OR;50&#10;CHA-FOR-20-AG;10"
                [ngModel]="csvText()"
                (ngModelChange)="csvText.set($event)"
                name="csv"
              ></textarea>
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" class="btn-primary btn-sm" (click)="importCsv()">
                  <app-icon name="upload" [size]="13" />{{ 'Importer les lignes' | translate }}</button>
                <span class="text-[11px] text-ink-500">{{ 'Séparateurs acceptés : ; , tabulation. En-tête ignoré.' | translate }}</span>
              </div>
            </div>
          }

          <div class="overflow-x-auto">
            <table class="table-dense min-w-[520px]">
              <thead>
                <tr>
                  <th class="w-8">#</th>
                  <th>{{ 'SKU / référence' | translate }}</th>
                  <th class="w-28 text-right">{{ 'Quantité' | translate }}</th>
                  <th class="w-10"></th>
                </tr>
              </thead>
              <tbody>
                @for (line of lines(); track line.id; let index = $index) {
                  <tr>
                    <td class="text-xs text-ink-400">{{ index + 1 }}</td>
                    <td>
                      <input
                        class="input input-sm font-mono uppercase"
                        [placeholder]="t('Ex. FER-MAG-316L-OR')"
                        [ngModel]="line.sku"
                        (ngModelChange)="updateSku(line.id, $event)"
                        [name]="'sku-' + line.id"
                        (keydown.enter)="focusQuantity($event)"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="1"
                        class="input input-sm text-right tabular-nums"
                        [ngModel]="line.quantity"
                        (ngModelChange)="updateQuantity(line.id, $event)"
                        [name]="'qty-' + line.id"
                        (keydown.enter)="addLine()"
                      />
                    </td>
                    <td>
                      <button type="button" class="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" (click)="removeLine(line.id)" [attr.aria-label]="t('Supprimer la ligne')">
                        <app-icon name="trash" [size]="14" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 bg-ink-50/50 px-4 py-3">
            <p class="text-[11px] text-ink-500">
              <kbd class="rounded border border-ink-200 bg-white px-1 py-0.5 font-mono text-[10px]">{{ 'Entrée' | translate }}</kbd>{{ 'ajoute une ligne ·' | translate }}<kbd class="rounded border border-ink-200 bg-white px-1 py-0.5 font-mono text-[10px]">{{ 'Ctrl' | translate }}</kbd> +
              <kbd class="rounded border border-ink-200 bg-white px-1 py-0.5 font-mono text-[10px]">{{ 'Entrée' | translate }}</kbd>{{ 'valide' | translate }}</p>
            <button type="button" class="btn-primary" [disabled]="cart.mutating() || validLines().length === 0" (click)="submit()">
              @if (cart.mutating()) {
                <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                Ajout au panier…
              } @else {
                <app-icon name="cart" [size]="16" /> Ajouter {{ validLines().length }} ligne(s)
              }
            </button>
          </div>
        </section>

        <!-- Rapport & aide -->
        <aside class="space-y-4">
          @if (cart.lastQuickOrder().length > 0) {
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between border-b border-ink-200 bg-ink-50/70 px-4 py-3">
                <p class="section-title text-sm">{{ 'Rapport d’intégration' | translate }}</p>
                <span class="badge" [class]="allSuccess() ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
                  {{ successCount() }}/{{ cart.lastQuickOrder().length }} OK
                </span>
              </div>
              <div class="divide-y divide-ink-100">
                @for (feedback of cart.lastQuickOrder(); track $index) {
                  <div class="flex gap-2.5 px-4 py-2.5">
                    <span
                      class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      [class]="feedback.status === 'success' ? 'bg-emerald-100 text-emerald-700' : feedback.status === 'error' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'"
                    >
                      <app-icon [name]="feedback.status === 'success' ? 'check' : feedback.status === 'error' ? 'x' : 'alert'" [size]="12" />
                    </span>
                    <div class="min-w-0 text-xs">
                      <p class="font-mono font-semibold text-ink-900">{{ feedback.sku }}</p>
                      <p class="mt-0.5 leading-relaxed text-ink-500">{{ feedback.message }}</p>
                      <p class="mt-0.5 text-[10px] text-ink-400">{{ 'Demandé :' | translate }} {{ numberFr(feedback.requestedQuantity) }} {{ '· appliqué :' | translate }} {{ numberFr(feedback.appliedQuantity) }}
                      </p>
                    </div>
                  </div>
                }
              </div>
              <div class="border-t border-ink-200 bg-ink-50/50 px-4 py-3">
                <a routerLink="/cart" class="btn-primary w-full">{{ 'Voir le panier (' | translate }}{{ cart.itemCount() }})</a>
              </div>
            </div>
          } @else {
            <div class="card p-5">
              <p class="section-title text-sm">{{ 'Comment ça marche' | translate }}</p>
              <ol class="mt-3 space-y-3 text-xs text-ink-600">
                <li class="flex gap-2.5">
                  <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">1</span>{{ 'Saisissez les SKU ou collez votre liste Excel.' | translate }}</li>
                <li class="flex gap-2.5">
                  <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">2</span>{{ 'Les quantités sont alignées automatiquement sur le MOQ et le pas de conditionnement.' | translate }}</li>
                <li class="flex gap-2.5">
                  <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">3</span>{{ 'Les SKU inconnus sont signalés ligne à ligne — aucune ligne valide n’est perdue.' | translate }}</li>
              </ol>
              <div class="mt-4 rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
                <p class="flex items-center gap-1.5 font-semibold text-ink-700"><app-icon name="alert" [size]="13" />{{ 'Attention aux finitions' | translate }}</p>
                <p class="mt-1">{{ 'Le SKU inclut la finition (ex.' | translate }}<span class="font-mono">FER-MAG-316L-OR</span>{{ 'pour or,' | translate }}<span class="font-mono">-AG</span>{{ 'pour argent).' | translate }}</p>
              </div>
            </div>
          }

          <div class="card p-5">
            <p class="section-title text-sm">{{ 'Références fréquentes' | translate }}</p>
            <div class="mt-3 space-y-1.5">
              @for (sample of samples; track sample.sku) {
                <button type="button" class="flex w-full items-center gap-2 rounded-lg border border-ink-200 px-2.5 py-2 text-left transition hover:border-ink-400 hover:bg-ink-50" (click)="addSample(sample.sku)">
                  <span class="font-mono text-[10px] font-semibold text-ink-700">{{ sample.sku }}</span>
                  <span class="ml-auto truncate text-[10px] text-ink-400">{{ sample.label }}</span>
                  <app-icon name="plus" [size]="12" class="shrink-0 text-ink-400" />
                </button>
              }
            </div>
          </div>
        </aside>
      </div>
    </div>
  `
})
export class QuickOrderComponent {
  readonly t = tr;
  readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  readonly numberFr = numberFr;

  readonly lines = signal<QuickOrderLine[]>(this.createInitialLines());
  readonly csvOpen = signal(false);
  readonly csvText = signal('');

  readonly validLines = computed(() =>
    this.lines().filter((line) => line.sku.trim().length > 0 && line.quantity > 0)
  );
  readonly successCount = computed(
    () => this.cart.lastQuickOrder().filter((feedback) => feedback.status === "success").length
  );
  readonly allSuccess = computed(
    () =>
      this.cart.lastQuickOrder().length > 0 &&
      this.cart.lastQuickOrder().every((feedback) => feedback.status === "success")
  );

  readonly samples = [
    { sku: 'FER-MAG-316L-OR', label: tr("Fermoir magnétique or") },
    { sku: 'CHA-FOR-20-AG', label: tr("Chaîne forçat 2 mm") },
    { sku: 'CRE-LIS-20-OR', label: tr("Créoles 20 mm") },
    { sku: 'CON-GAN-M100-STD', label: tr("Gants nitrile M") },
    { sku: 'OUT-SPA-02-STD', label: tr("Spatule inox") }
  ];

  private createInitialLines(): QuickOrderLine[] {
    return Array.from({ length: 4 }, () => ({ id: uniqueId(), sku: '', quantity: 1 }));
  }

  addLine(): void {
    this.lines.update((lines) => [...lines, { id: uniqueId(), sku: '', quantity: 1 }]);
  }

  removeLine(id: string): void {
    this.lines.update((lines) => (lines.length > 1 ? lines.filter((line) => line.id !== id) : lines));
  }

  updateSku(id: string, sku: string): void {
    this.lines.update((lines) => lines.map((line) => (line.id === id ? { ...line, sku } : line)));
  }

  updateQuantity(id: string, quantity: number | string): void {
    const parsed = Number(quantity) || 1;
    this.lines.update((lines) =>
      lines.map((line) => (line.id === id ? { ...line, quantity: Math.max(1, Math.round(parsed)) } : line))
    );
  }

  addSample(sku: string): void {
    const empty = this.lines().find((line) => !line.sku.trim());
    if (empty) {
      this.updateSku(empty.id, sku);
    } else {
      this.lines.update((lines) => [...lines, { id: uniqueId(), sku, quantity: 1 }]);
    }
  }

  loadExample(): void {
    this.lines.set([
      { id: uniqueId(), sku: 'FER-MAG-316L-OR', quantity: 50 },
      { id: uniqueId(), sku: 'CHA-FOR-20-AG', quantity: 12 },
      { id: uniqueId(), sku: 'CON-GAN-M100-STD', quantity: 5 },
      { id: uniqueId(), sku: 'SKU-INCONNU-01', quantity: 2 }
    ]);
    this.csvOpen.set(false);
  }

  resetLines(): void {
    this.lines.set(this.createInitialLines());
    this.csvText.set('');
    this.cart.lastQuickOrder.set([]);
  }

  importCsv(): void {
    const parsed: QuickOrderLine[] = [];
    const rows = this.csvText().split(/\r?\n/);
    for (const row of rows) {
      const trimmed = row.trim();
      if (!trimmed) continue;
      const cells = trimmed.split(/[;,\t]/).map((cell) => cell.trim());
      if (cells.length < 2) continue;
      const sku = cells[0];
      if (/^sku$/i.test(sku)) continue;
      const quantity = Number(cells[1].replace(/[^\d]/g, '')) || 1;
      parsed.push({ id: uniqueId(), sku: sku.toUpperCase(), quantity });
    }
    if (parsed.length === 0) {
      this.toast.warning(tr("Import CSV vide"), tr("Utilisez le format SKU;Quantité, une ligne par référence."));
      return;
    }
    this.lines.set(parsed);
    this.csvOpen.set(false);
    this.toast.success(tr("Lignes importées"), `${parsed.length} ${tr("ligne(s) prêtes à être ajoutées.")}`);
  }

  submit(): void {
    if (this.validLines().length === 0 || this.cart.mutating()) return;
    const payload = this.validLines().map((line) => ({
      sku: line.sku.trim().toUpperCase(),
      quantity: line.quantity
    }));
    this.cart.runQuickOrder(payload).subscribe({
      next: (response) => {
        const results = response.results ?? [];
        const notFound = results.filter((result) => (result.status ?? '').toUpperCase() === 'NOT_FOUND').length;
        const adjusted = results.filter((result) => (result.status ?? '').toUpperCase() === 'ADJUSTED').length;
        if (notFound > 0) {
          this.toast.warning(tr("Commande partielle"), `${notFound} ${tr("SKU introuvable(s),")} ${adjusted} ${tr("quantité(s) ajustée(s).")}`);
        } else if (adjusted > 0) {
          this.toast.warning(tr("Quantités ajustées"), `${adjusted} ${tr("ligne(s) alignée(s) sur le conditionnement.")}`);
        } else {
          this.toast.success(tr("Panier mis à jour"), `${results.length} ${tr("ligne(s) ajoutée(s).")}`);
        }
      },
      error: (error: unknown) => this.toast.error(tr("Import impossible"), apiErrorMessage(error))
    });
  }

  focusQuantity(event: Event): void {
    event.preventDefault();
    const input = event.target as HTMLElement;
    const cell = input.closest('td');
    const next = cell?.nextElementSibling?.querySelector("input");
    next?.focus();
  }

  @HostListener("document:keydown", ['$event'])
  onShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === tr("Enter")) {
      event.preventDefault();
      this.submit();
    }
  }
}

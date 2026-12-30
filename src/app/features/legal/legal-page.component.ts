import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { LegalInfoService } from '../../core/services/legal-info.service';
import { SiteSettingsService } from '../../core/services/site-settings.service';
import { LEGAL_PAGES, LegalPage, isLegalPage } from '../../core/utils/legal';
import { TranslationService } from '../../core/i18n/translation.service';

const TITLES: Record<LegalPage, string> = {
  mentions: 'legal.title.mentions',
  cgv: 'legal.title.cgv',
  confidentialite: 'legal.title.privacy',
  cookies: 'legal.title.cookies',
  accessibilite: 'legal.title.accessibility'
};

/** Legal pages (LCEN, Code de commerce, RGPD, accessibilité). The data comes from the legal identity set by an admin. */
@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-8">
      <nav class="mb-6 flex flex-wrap gap-2 text-sm" [attr.aria-label]="'Pages légales' | translate">
        @for (item of pages; track item.key) {
          <a [routerLink]="['/legal', item.key]" class="rounded-full border px-3 py-1"
             [class]="item.key === page() ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 text-ink-600 hover:border-ink-400'"
             [attr.aria-current]="item.key === page() ? 'page' : null">{{ item.title | translate }}</a>
        }
      </nav>

      <article class="prose-legal max-w-3xl space-y-4 text-sm leading-relaxed text-ink-700">
        <h1 class="font-display text-2xl font-black tracking-tight text-ink-900">{{ title() | translate }}</h1>

        @if (translation.language() !== 'fr') {
          <p class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="note">{{ "Traduction fournie pour information. En cas de divergence, la version française fait foi." | translate }}</p>
        }

        @switch (page()) {
          @case ('mentions') {
            <h2>{{ 'Éditeur du site' | translate }}</h2>
            <ul>
              <li>{{ 'Dénomination sociale' | translate }} : <strong>{{ site.legalName() }}</strong></li>
              <li>{{ 'Forme juridique' | translate }} : {{ v(i()?.legalForm) }}</li>
              <li>{{ 'Capital social' | translate }} : {{ v(i()?.shareCapital) }}</li>
              <li>{{ 'Siège social' | translate }} : {{ v(i()?.registeredAddress) }}</li>
              <li>{{ 'Téléphone' | translate }} : {{ v(i()?.phone) }}</li>
              <li>{{ 'E-mail' | translate }} : {{ v(i()?.email) }}</li>
              <li>{{ 'RCS' | translate }} : {{ i()?.rcsNumber ? ((i()?.rcsCity ?? '') + ' ' + i()?.rcsNumber) : '-' }}</li>
              <li>{{ 'SIRET' | translate }} : {{ v(i()?.siret) }}</li>
              <li>{{ 'N° de TVA intracommunautaire' | translate }} : {{ v(i()?.vatNumber) }}</li>
            </ul>
            <h2>{{ 'Directeur de la publication' | translate }}</h2>
            <p>{{ v(i()?.publicationDirector) }}</p>
            <h2>{{ 'Hébergeur' | translate }}</h2>
            <ul>
              <li>{{ 'Dénomination' | translate }} : {{ v(i()?.hostName) }}</li>
              <li>{{ 'Adresse' | translate }} : {{ v(i()?.hostAddress) }}</li>
              <li>{{ 'Téléphone' | translate }} : {{ v(i()?.hostPhone) }}</li>
            </ul>
            <h2>{{ 'Propriété intellectuelle' | translate }}</h2>
            <p>{{ 'legal.mentions.ip' | translate }}</p>
          }
          @case ('cgv') {
            <p>{{ 'legal.cgv.intro_before' | translate }} {{ site.legalName() }} {{ 'legal.cgv.intro_after' | translate }}</p>
            <h2>1. {{ 'Prix' | translate }}</h2>
            <p>{{ 'legal.cgv.prices' | translate }}</p>
            <h2>2. {{ 'Commande' | translate }}</h2>
            <p>{{ 'legal.cgv.order' | translate }}</p>
            <h2>3. {{ 'Conditions de règlement' | translate }}</h2>
            <ul>
              <li>{{ 'legal.cgv.payment_delay_before' | translate }} <strong>{{ i()?.paymentTermsDays ?? 30 }} {{ 'jours' | translate }}</strong> {{ 'legal.cgv.payment_delay_after' | translate }}</li>
              <li>{{ 'legal.cgv.penalty_before' | translate }} <strong>{{ i()?.latePaymentRate }}</strong>{{ 'legal.cgv.penalty_after' | translate }}</li>
              <li>{{ 'legal.cgv.compensation' | translate }}</li>
              <li>{{ 'legal.cgv.no_discount' | translate }}</li>
            </ul>
            <h2>4. {{ 'Livraison' | translate }}</h2>
            <p>{{ 'legal.cgv.delivery' | translate }}</p>
            <h2>5. {{ 'Retours et échanges' | translate }}</h2>
            <p>{{ 'legal.cgv.returns' | translate }}</p>
            <h2>6. {{ 'Réserve de propriété' | translate }}</h2>
            <p>{{ 'legal.cgv.ownership' | translate }}</p>
            <h2>7. {{ 'Responsabilité' | translate }}</h2>
            <p>{{ 'legal.cgv.liability' | translate }}</p>
            <h2>8. {{ 'Données personnelles' | translate }}</h2>
            <p>{{ 'legal.cgv.data_before_link' | translate }} <a [routerLink]="['/legal', 'confidentialite']">{{ 'politique de confidentialité' | translate }}</a>{{ 'legal.cgv.data_after_link' | translate }}</p>
            <h2>9. {{ 'Droit applicable et juridiction' | translate }}</h2>
            <p>{{ 'legal.cgv.law' | translate }} <strong>{{ i()?.jurisdiction }}</strong>.</p>
          }
          @case ('confidentialite') {
            <h2>{{ 'Responsable du traitement' | translate }}</h2>
            <p>{{ site.legalName() }}, {{ v(i()?.registeredAddress) }}. {{ 'Contact' | translate }} : {{ v(i()?.dpoEmail || i()?.email) }}.</p>
            <h2>{{ 'Données collectées et finalités' | translate }}</h2>
            <ul>
              <li>{{ 'legal.privacy.collected_1' | translate }}</li>
              <li>{{ 'legal.privacy.collected_2' | translate }}</li>
              <li>{{ 'legal.privacy.collected_3' | translate }}</li>
              <li>{{ 'legal.privacy.collected_4' | translate }}</li>
              <li>{{ 'legal.privacy.collected_5' | translate }}</li>
              <li>{{ 'legal.privacy.collected_6' | translate }}</li>
            </ul>
            <h2>{{ 'Durées de conservation' | translate }}</h2>
            <ul>
              <li>{{ 'legal.privacy.retention_1' | translate }}</li>
              <li>{{ 'legal.privacy.retention_2' | translate }}</li>
              <li>{{ 'legal.privacy.retention_3' | translate }}</li>
              <li>{{ 'legal.privacy.retention_4' | translate }}</li>
            </ul>
            <h2>{{ 'Destinataires' | translate }}</h2>
            <p>{{ 'legal.privacy.recipients' | translate }}</p>
            <h2>{{ 'Vos droits' | translate }}</h2>
            <p>{{ 'legal.privacy.rights_before_link' | translate }} <a routerLink="/account/profile">{{ 'votre profil' | translate }}</a>{{ 'legal.privacy.rights_middle' | translate }} {{ v(i()?.dpoEmail || i()?.email) }}{{ 'legal.privacy.rights_after_contact' | translate }}</p>
          }
          @case ('cookies') {
            <p>{{ 'legal.cookies.intro' | translate }}</p>
            <ul>
              <li>{{ 'legal.cookies.item_1' | translate }}</li>
              <li>{{ 'legal.cookies.item_2' | translate }}</li>
              <li>{{ 'legal.cookies.item_3' | translate }}</li>
              <li>{{ 'legal.cookies.item_4' | translate }}</li>
            </ul>
            <p>{{ 'legal.cookies.future' | translate }}</p>
          }
          @case ('accessibilite') {
            <p>{{ site.legalName() }} {{ 'legal.accessibility.commitment' | translate }}</p>
            <h2>{{ 'État de conformité' | translate }}</h2>
            <p>{{ 'legal.accessibility.state' | translate }}</p>
            <h2>{{ 'Signaler un défaut' | translate }}</h2>
            <p>{{ 'legal.accessibility.report_before' | translate }} {{ v(i()?.email) }}{{ 'legal.accessibility.report_after' | translate }}</p>
            <h2>{{ 'Voies de recours' | translate }}</h2>
            <p>{{ 'legal.accessibility.appeal' | translate }}</p>
          }
        }
        <p class="text-xs text-ink-400">{{ 'legal.last_updated' | translate }} {{ updated() }}</p>
      </article>
    </div>
  `,
  styles: [`
    :host ::ng-deep article h2 { margin-top: 1.25rem; font-size: 1rem; font-weight: 800; color: #0f172a; }
    :host ::ng-deep article ul { list-style: disc; padding-left: 1.25rem; }
    :host ::ng-deep article a { text-decoration: underline; }
  `]
})
export class LegalPageComponent {
  private readonly legal = inject(LegalInfoService);
  readonly site = inject(SiteSettingsService);
  readonly translation = inject(TranslationService);
  private readonly route = inject(ActivatedRoute);

  readonly pages = LEGAL_PAGES.map((key) => ({ key, title: TITLES[key] }));
  readonly i = this.legal.info;
  private readonly param = toSignal(this.route.paramMap.pipe(map((params) => params.get('page'))), { initialValue: null });
  readonly page = computed<LegalPage>(() => {
    const value = this.param();
    return isLegalPage(value) ? value : 'mentions';
  });
  readonly title = computed(() => TITLES[this.page()]);
  readonly updated = computed(() => {
    const at = this.legal.info()?.updatedAt;
    const lang = this.translation.language();
    return at ? new Date(at).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'en' ? 'en-GB' : lang) : '-';
  });

  constructor() {
    this.legal.load();
  }

  /** Shows a dash for a missing value. */
  v(value: string | null | undefined): string {
    return value && value.trim() ? value : '-';
  }
}

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { LegalInfoService } from '../../core/services/legal-info.service';
import { SiteSettingsService } from '../../core/services/site-settings.service';
import { LEGAL_PAGES, LegalPage, isLegalPage } from '../../core/utils/legal';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationService } from '../../core/i18n/translation.service';

const TITLES: Record<LegalPage, string> = {
  mentions: 'Mentions légales',
  cgv: 'Conditions générales de vente',
  confidentialite: 'Politique de confidentialité',
  cookies: 'Cookies et traceurs',
  accessibilite: 'Accessibilité'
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
            <h2>{{ "Éditeur du site" | translate }}</h2>
            <ul>
              <li>{{ "Dénomination sociale :" | translate }} <strong>{{ site.legalName() }}</strong></li>
              <li>{{ "Forme juridique :" | translate }} {{ v(i()?.legalForm) }}</li>
              <li>{{ "Capital social :" | translate }} {{ v(i()?.shareCapital) }}</li>
              <li>{{ "Siège social :" | translate }} {{ v(i()?.registeredAddress) }}</li>
              <li>{{ "Téléphone :" | translate }} {{ v(i()?.phone) }}</li>
              <li>{{ "E-mail :" | translate }} {{ v(i()?.email) }}</li>
              <li>{{ "RCS :" | translate }} {{ i()?.rcsNumber ? ((i()?.rcsCity ?? '') + ' ' + i()?.rcsNumber) : '—' }}</li>
              <li>SIRET : {{ v(i()?.siret) }}</li>
              <li>{{ "N° de TVA intracommunautaire :" | translate }} {{ v(i()?.vatNumber) }}</li>
            </ul>
            <h2>{{ "Directeur de la publication" | translate }}</h2>
            <p>{{ v(i()?.publicationDirector) }}</p>
            <h2>{{ "Hébergeur" | translate }}</h2>
            <ul>
              <li>{{ "Dénomination :" | translate }} {{ v(i()?.hostName) }}</li>
              <li>{{ "Adresse :" | translate }} {{ v(i()?.hostAddress) }}</li>
              <li>{{ "Téléphone :" | translate }} {{ v(i()?.hostPhone) }}</li>
            </ul>
            <h2>{{ "Propriété intellectuelle" | translate }}</h2>
            <p>{{ "Les textes, photographies, logos et marques présents sur le site sont protégés. Toute reproduction sans autorisation écrite est interdite." | translate }}</p>
          }
          @case ('cgv') {
            <p>{{ "Ces conditions s'appliquent aux ventes conclues entre {{name}} et ses clients professionnels (B2B). Elles sont communiquées à tout acheteur professionnel qui en fait la demande." | translate:{ name: site.legalName() } }}</p>
            <h2>{{ "1. Prix" | translate }}</h2>
            <p>{{ "Les prix sont indiqués en euros ou dans la devise affichée, hors taxes (HT). La TVA applicable est ajoutée à la commande. L'autoliquidation de la TVA s'applique aux livraisons intracommunautaires lorsque le numéro de TVA du client est validé dans le registre VIES. Les prix négociés et les remises de quantité sont indiqués sur les devis et dans le panier." | translate }}</p>
            <h2>{{ "2. Commande" | translate }}</h2>
            <p>{{ "La commande est ferme après confirmation sur le site ou acceptation d'un devis. Le vendeur peut refuser une commande en cas de litige en cours, de dossier KYB non validé ou de stock indisponible." | translate }}</p>
            <h2>{{ "3. Conditions de règlement" | translate }}</h2>
            <ul>
              <li>{{ "Délai de paiement :" | translate }} <strong>{{ "{{days}} jours" | translate:{ days: i()?.paymentTermsDays ?? 30 } }}</strong> {{ "à compter de la date d'émission de la facture (plafond légal : 60 jours net, ou 45 jours fin de mois)." | translate }}</li>
              <li>{{ "Pénalités de retard :" | translate }} <strong>{{ i()?.latePaymentRate }}</strong>, {{ "exigibles sans rappel dès le lendemain de la date d'échéance." | translate }}</li>
              <li>{{ "Indemnité forfaitaire pour frais de recouvrement :" | translate }} <strong>40 €</strong> {{ "par facture en retard (art. L441-10 et D441-5 du Code de commerce)." | translate }}</li>
              <li>{{ "Aucun escompte n'est accordé pour paiement anticipé." | translate }}</li>
            </ul>
            <h2>{{ "4. Livraison" | translate }}</h2>
            <p>{{ "Les délais sont indicatifs. Les risques sont transférés au client à la remise du colis au transporteur ou au client. Le client vérifie le colis à la réception et émet ses réserves auprès du transporteur." | translate }}</p>
            <h2>{{ "5. Retours et échanges" | translate }}</h2>
            <p>{{ "Le client professionnel ne bénéficie pas du droit de rétractation du consommateur. Le vendeur accepte les retours pour produit non conforme ou défectueux, sur demande depuis l'espace commande." | translate }}</p>
            <h2>{{ "6. Réserve de propriété" | translate }}</h2>
            <p>{{ "Les marchandises restent la propriété du vendeur jusqu'au paiement complet du prix (loi n° 80-335 du 12 mai 1980)." | translate }}</p>
            <h2>{{ "7. Responsabilité" | translate }}</h2>
            <p>{{ "La responsabilité du vendeur est limitée au montant des sommes payées pour la commande concernée, sauf faute lourde ou dolosive." | translate }}</p>
            <h2>{{ "8. Données personnelles" | translate }}</h2>
            <p>{{ "Le traitement des données est décrit dans la" | translate }} <a [routerLink]="['/legal', 'confidentialite']">{{ "politique de confidentialité" | translate }}</a>.</p>
            <h2>{{ "9. Droit applicable et juridiction" | translate }}</h2>
            <p>{{ "Le droit français s'applique. En cas de litige, et à défaut d'accord amiable, le litige est porté devant le" | translate }} <strong>{{ i()?.jurisdiction }}</strong>.</p>
          }
          @case ('confidentialite') {
            <h2>{{ "Responsable du traitement" | translate }}</h2>
            <p>{{ "{{name}}, {{address}}. Contact : {{contact}}." | translate:{ name: site.legalName(), address: v(i()?.registeredAddress), contact: v(i()?.dpoEmail || i()?.email) } }}</p>
            <h2>{{ "Données collectées et finalités" | translate }}</h2>
            <ul>
              <li>{{ "Création et gestion du compte professionnel (identité, e-mail, téléphone, société, SIRET, TVA) : exécution du contrat." | translate }}</li>
              <li>{{ "Commandes, livraison, paiement, facturation : exécution du contrat et obligation légale." | translate }}</li>
              <li>{{ "Contrôle KYB et validation du numéro de TVA (VIES) : intérêt légitime et obligation légale." | translate }}</li>
              <li>{{ "Sécurité (historique de connexion, adresse IP, double authentification) : intérêt légitime." | translate }}</li>
              <li>{{ "Support client et réponse aux demandes de contact : exécution du contrat ou intérêt légitime." | translate }}</li>
              <li>{{ "Prospection par e-mail pour des produits en rapport avec votre activité : intérêt légitime. Chaque envoi contient un lien de désabonnement." | translate }}</li>
            </ul>
            <h2>{{ "Durées de conservation" | translate }}</h2>
            <ul>
              <li>{{ "Compte client : pendant la relation commerciale, puis 3 ans après la dernière activité." | translate }}</li>
              <li>{{ "Factures et pièces comptables : 10 ans (art. L123-22 du Code de commerce)." | translate }}</li>
              <li>{{ "Historique de connexion : 12 mois." | translate }}</li>
              <li>{{ "Demandes de contact et tickets : 3 ans après la clôture." | translate }}</li>
            </ul>
            <h2>{{ "Destinataires" | translate }}</h2>
            <p>{{ "Les données sont transmises, pour la stricte exécution du service, à l'hébergeur, au prestataire de paiement (Stripe), au transporteur (Boxtal et ses transporteurs), au service de validation de TVA de la Commission européenne (VIES) et au prestataire d'envoi d'e-mails. Aucune donnée n'est vendue." | translate }}</p>
            <h2>{{ "Vos droits" | translate }}</h2>
            <p>{{ "Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité. Depuis" | translate }} <a routerLink="/account/profile">{{ "votre profil" | translate }}</a>, {{ "vous pouvez exporter vos données et supprimer votre compte. Vous pouvez aussi écrire à {{email}}. Les factures restent conservées pour la durée légale. En cas de désaccord, vous pouvez saisir la CNIL (www.cnil.fr)." | translate:{ email: v(i()?.dpoEmail || i()?.email) } }}</p>
          }
          @case ('cookies') {
            <p>{{ "Le site n'utilise" | translate }} <strong>{{ "aucun cookie publicitaire ni traceur de mesure d'audience tiers" | translate }}</strong>. {{ "Seuls des stockages strictement nécessaires au service sont utilisés. Ils sont exemptés de consentement, c'est pourquoi aucun bandeau de choix n'est affiché." | translate }}</p>
            <ul>
              <li>{{ "Session et authentification : jetons de connexion (stockage local du navigateur)." | translate }}</li>
              <li>{{ "Préférences : langue, devise, univers du catalogue." | translate }}</li>
              <li>{{ "Panier visiteur : identifiant de session anonyme." | translate }}</li>
              <li>{{ "Paiement : le module Stripe peut déposer des éléments techniques nécessaires à la sécurité du paiement et à la prévention de la fraude." | translate }}</li>
            </ul>
            <p>{{ "Si un traceur non essentiel est ajouté plus tard, un bandeau de consentement sera affiché avant son dépôt." | translate }}</p>
          }
          @case ('accessibilite') {
            <p>{{ "{{name}} s'engage à rendre ce site accessible, conformément à la directive (UE) 2019/882 et au référentiel RGAA." | translate:{ name: site.legalName() } }}</p>
            <h2>{{ "État de conformité" | translate }}</h2>
            <p>{{ "Le site est en cours d'amélioration. Une navigation au clavier, des contrastes suffisants et des étiquettes pour les lecteurs d'écran sont prévus sur les parcours principaux (catalogue, panier, commande, compte). Un audit de conformité complet reste à réaliser." | translate }}</p>
            <h2>{{ "Signaler un défaut" | translate }}</h2>
            <p>{{ "Si vous ne pouvez pas accéder à un contenu, écrivez à {{email}}. Nous répondons sous 15 jours ouvrés." | translate:{ email: v(i()?.email) } }}</p>
            <h2>{{ "Voies de recours" | translate }}</h2>
            <p>{{ "Sans réponse satisfaisante, vous pouvez saisir le Défenseur des droits (www.defenseurdesdroits.fr)." | translate }}</p>
          }
        }
        <p class="text-xs text-ink-400">{{ "Dernière mise à jour :" | translate }} {{ updated() }}</p>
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
    return at ? new Date(at).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'en' ? 'en-GB' : lang) : '—';
  });

  constructor() {
    this.legal.load();
  }

  /** Shows a dash for a missing value. */
  v(value: string | null | undefined): string {
    return value && value.trim() ? value : '—';
  }
}

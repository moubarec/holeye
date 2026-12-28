import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { LegalInfoService } from '../../core/services/legal-info.service';
import { SiteSettingsService } from '../../core/services/site-settings.service';
import { LEGAL_PAGES, LegalPage, isLegalPage } from '../../core/utils/legal';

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
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page py-8">
      <nav class="mb-6 flex flex-wrap gap-2 text-sm" aria-label="Pages légales">
        @for (item of pages; track item.key) {
          <a [routerLink]="['/legal', item.key]" class="rounded-full border px-3 py-1"
             [class]="item.key === page() ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 text-ink-600 hover:border-ink-400'"
             [attr.aria-current]="item.key === page() ? 'page' : null">{{ item.title }}</a>
        }
      </nav>

      <article class="prose-legal max-w-3xl space-y-4 text-sm leading-relaxed text-ink-700">
        <h1 class="font-display text-2xl font-black tracking-tight text-ink-900">{{ title() }}</h1>

        @switch (page()) {
          @case ('mentions') {
            <h2>Éditeur du site</h2>
            <ul>
              <li>Dénomination sociale : <strong>{{ site.legalName() }}</strong></li>
              <li>Forme juridique : {{ v(i()?.legalForm) }}</li>
              <li>Capital social : {{ v(i()?.shareCapital) }}</li>
              <li>Siège social : {{ v(i()?.registeredAddress) }}</li>
              <li>Téléphone : {{ v(i()?.phone) }}</li>
              <li>E-mail : {{ v(i()?.email) }}</li>
              <li>RCS : {{ i()?.rcsNumber ? ((i()?.rcsCity ?? '') + ' ' + i()?.rcsNumber) : '—' }}</li>
              <li>SIRET : {{ v(i()?.siret) }}</li>
              <li>N° de TVA intracommunautaire : {{ v(i()?.vatNumber) }}</li>
            </ul>
            <h2>Directeur de la publication</h2>
            <p>{{ v(i()?.publicationDirector) }}</p>
            <h2>Hébergeur</h2>
            <ul>
              <li>Dénomination : {{ v(i()?.hostName) }}</li>
              <li>Adresse : {{ v(i()?.hostAddress) }}</li>
              <li>Téléphone : {{ v(i()?.hostPhone) }}</li>
            </ul>
            <h2>Propriété intellectuelle</h2>
            <p>Les textes, photographies, logos et marques présents sur le site sont protégés. Toute reproduction sans autorisation écrite est interdite.</p>
          }
          @case ('cgv') {
            <p>Ces conditions s'appliquent aux ventes conclues entre {{ site.legalName() }} et ses clients professionnels (B2B). Elles sont communiquées à tout acheteur professionnel qui en fait la demande.</p>
            <h2>1. Prix</h2>
            <p>Les prix sont indiqués en euros ou dans la devise affichée, hors taxes (HT). La TVA applicable est ajoutée à la commande. L'autoliquidation de la TVA s'applique aux livraisons intracommunautaires lorsque le numéro de TVA du client est validé dans le registre VIES. Les prix négociés et les remises de quantité sont indiqués sur les devis et dans le panier.</p>
            <h2>2. Commande</h2>
            <p>La commande est ferme après confirmation sur le site ou acceptation d'un devis. Le vendeur peut refuser une commande en cas de litige en cours, de dossier KYB non validé ou de stock indisponible.</p>
            <h2>3. Conditions de règlement</h2>
            <ul>
              <li>Délai de paiement : <strong>{{ i()?.paymentTermsDays ?? 30 }} jours</strong> à compter de la date d'émission de la facture (plafond légal : 60 jours net, ou 45 jours fin de mois).</li>
              <li>Pénalités de retard : <strong>{{ i()?.latePaymentRate }}</strong>, exigibles sans rappel dès le lendemain de la date d'échéance.</li>
              <li>Indemnité forfaitaire pour frais de recouvrement : <strong>40 €</strong> par facture en retard (art. L441-10 et D441-5 du Code de commerce).</li>
              <li>Aucun escompte n'est accordé pour paiement anticipé.</li>
            </ul>
            <h2>4. Livraison</h2>
            <p>Les délais sont indicatifs. Les risques sont transférés au client à la remise du colis au transporteur ou au client. Le client vérifie le colis à la réception et émet ses réserves auprès du transporteur.</p>
            <h2>5. Retours et échanges</h2>
            <p>Le client professionnel ne bénéficie pas du droit de rétractation du consommateur. Le vendeur accepte les retours pour produit non conforme ou défectueux, sur demande depuis l'espace commande.</p>
            <h2>6. Réserve de propriété</h2>
            <p>Les marchandises restent la propriété du vendeur jusqu'au paiement complet du prix (loi n° 80-335 du 12 mai 1980).</p>
            <h2>7. Responsabilité</h2>
            <p>La responsabilité du vendeur est limitée au montant des sommes payées pour la commande concernée, sauf faute lourde ou dolosive.</p>
            <h2>8. Données personnelles</h2>
            <p>Le traitement des données est décrit dans la <a [routerLink]="['/legal', 'confidentialite']">politique de confidentialité</a>.</p>
            <h2>9. Droit applicable et juridiction</h2>
            <p>Le droit français s'applique. En cas de litige, et à défaut d'accord amiable, le litige est porté devant le <strong>{{ i()?.jurisdiction }}</strong>.</p>
          }
          @case ('confidentialite') {
            <h2>Responsable du traitement</h2>
            <p>{{ site.legalName() }}, {{ v(i()?.registeredAddress) }}. Contact : {{ v(i()?.dpoEmail || i()?.email) }}.</p>
            <h2>Données collectées et finalités</h2>
            <ul>
              <li>Création et gestion du compte professionnel (identité, e-mail, téléphone, société, SIRET, TVA) : exécution du contrat.</li>
              <li>Commandes, livraison, paiement, facturation : exécution du contrat et obligation légale.</li>
              <li>Contrôle KYB et validation du numéro de TVA (VIES) : intérêt légitime et obligation légale.</li>
              <li>Sécurité (historique de connexion, adresse IP, double authentification) : intérêt légitime.</li>
              <li>Support client et réponse aux demandes de contact : exécution du contrat ou intérêt légitime.</li>
              <li>Prospection par e-mail pour des produits en rapport avec votre activité : intérêt légitime. Chaque envoi contient un lien de désabonnement.</li>
            </ul>
            <h2>Durées de conservation</h2>
            <ul>
              <li>Compte client : pendant la relation commerciale, puis 3 ans après la dernière activité.</li>
              <li>Factures et pièces comptables : 10 ans (art. L123-22 du Code de commerce).</li>
              <li>Historique de connexion : 12 mois.</li>
              <li>Demandes de contact et tickets : 3 ans après la clôture.</li>
            </ul>
            <h2>Destinataires</h2>
            <p>Les données sont transmises, pour la stricte exécution du service, à l'hébergeur, au prestataire de paiement (Stripe), au transporteur (Boxtal et ses transporteurs), au service de validation de TVA de la Commission européenne (VIES) et au prestataire d'envoi d'e-mails. Aucune donnée n'est vendue.</p>
            <h2>Vos droits</h2>
            <p>Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité. Depuis <a routerLink="/account/profile">votre profil</a>, vous pouvez exporter vos données et supprimer votre compte. Vous pouvez aussi écrire à {{ v(i()?.dpoEmail || i()?.email) }}. Les factures restent conservées pour la durée légale. En cas de désaccord, vous pouvez saisir la CNIL (www.cnil.fr).</p>
          }
          @case ('cookies') {
            <p>Le site n'utilise <strong>aucun cookie publicitaire ni traceur de mesure d'audience tiers</strong>. Seuls des stockages strictement nécessaires au service sont utilisés. Ils sont exemptés de consentement, c'est pourquoi aucun bandeau de choix n'est affiché.</p>
            <ul>
              <li>Session et authentification : jetons de connexion (stockage local du navigateur).</li>
              <li>Préférences : langue, devise, univers du catalogue.</li>
              <li>Panier visiteur : identifiant de session anonyme.</li>
              <li>Paiement : le module Stripe peut déposer des éléments techniques nécessaires à la sécurité du paiement et à la prévention de la fraude.</li>
            </ul>
            <p>Si un traceur non essentiel est ajouté plus tard, un bandeau de consentement sera affiché avant son dépôt.</p>
          }
          @case ('accessibilite') {
            <p>{{ site.legalName() }} s'engage à rendre ce site accessible, conformément à la directive (UE) 2019/882 et au référentiel RGAA.</p>
            <h2>État de conformité</h2>
            <p>Le site est en cours d'amélioration. Une navigation au clavier, des contrastes suffisants et des étiquettes pour les lecteurs d'écran sont prévus sur les parcours principaux (catalogue, panier, commande, compte). Un audit de conformité complet reste à réaliser.</p>
            <h2>Signaler un défaut</h2>
            <p>Si vous ne pouvez pas accéder à un contenu, écrivez à {{ v(i()?.email) }}. Nous répondons sous 15 jours ouvrés.</p>
            <h2>Voies de recours</h2>
            <p>Sans réponse satisfaisante, vous pouvez saisir le Défenseur des droits (www.defenseurdesdroits.fr).</p>
          }
        }
        <p class="text-xs text-ink-400">Dernière mise à jour : {{ updated() }}</p>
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
    return at ? new Date(at).toLocaleDateString('fr-FR') : '—';
  });

  constructor() {
    this.legal.load();
  }

  /** Shows a dash for a missing value. */
  v(value: string | null | undefined): string {
    return value && value.trim() ? value : '—';
  }
}

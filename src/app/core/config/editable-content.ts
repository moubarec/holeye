/**
 * Editorial copy that is served from site settings (`content_overrides`) instead of being
 * frozen in the Angular bundle. Keys are also used by `tr()` so every entry can be edited
 * from Administration > Paramètres du site without touching translations or code.
 * The default values below mirror the seed in backend migration V139.
 */

export type EditableContentSection =
  | 'identity'
  | 'catalog'
  | 'universes'
  | 'login'
  | 'cart'
  | 'checkout'
  | 'compliance'
  | 'legal';

export type EditableContentLocale = 'fr' | 'en' | 'de' | 'es' | 'it' | 'nl';

export interface EditableContentLocaleInfo {
  code: EditableContentLocale;
  label: string;
}

export const EDITABLE_CONTENT_LOCALES: EditableContentLocaleInfo[] = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'it', label: 'Italiano' },
  { code: 'nl', label: 'Nederlands' }
];

export interface EditableContentField {
  key: string;
  label: string;
  default: string;
  section: EditableContentSection;
  multiline?: boolean;
  /** Non-editorial setting shared by all languages (e.g. default VAT rate). */
  shared?: boolean;
}

export interface EditableContentSectionInfo {
  id: EditableContentSection;
  label: string;
  description: string;
}

export const EDITABLE_CONTENT_SECTIONS: EditableContentSectionInfo[] = [
  { id: 'identity', label: 'Identité & contact', description: 'En-tête, pied de page, e-mail support et TVA par défaut.' },
  { id: 'catalog', label: 'Catalogue & accueil', description: 'Accroche, chiffres clés et promesses affichés sur le catalogue.' },
  { id: 'universes', label: 'Univers catalogue', description: 'Libellés et descriptions des univers 316L et beauté.' },
  { id: 'login', label: 'Portail de connexion', description: 'Panneau de marque, arguments et libellés du formulaire de connexion.' },
  { id: 'cart', label: 'Panier & devis', description: 'Messages panier, carte demande de devis et confirmation.' },
  { id: 'checkout', label: 'Commande & paiement', description: 'Étapes, moyens de paiement et mentions Stripe / SEPA.' },
  { id: 'compliance', label: 'Conformité & produit', description: 'Badges de conformité, taux de TVA de secours et exemple de commande rapide.' },
  { id: 'legal', label: 'Pages légales', description: 'Textes éditoriaux des mentions légales, CGV, confidentialité, cookies et accessibilité.' }
];

export const EDITABLE_CONTENT: EditableContentField[] = [
  // Identité & contact
  { section: 'identity', key: 'site.header_subline', label: "Sous-titre de l'en-tête", default: 'B2B · 316L & beauty' },
  { section: 'identity', key: 'site.footer_description', label: 'Description du pied de page', multiline: true, default: 'Apprêts et fournitures en acier inoxydable 316L pour la bijouterie, consommables et outillage pour les instituts de beauté. Prix HT professionnels, TVA intracommunautaire et conformité documentaire.' },
  { section: 'identity', key: 'site.footer_vat_note', label: 'Mention TVA du pied de page', default: 'Prix HT · TVA 20 % · Autoliquidation UE sur justificatif VIES' },
  { section: 'identity', key: 'site.default_vat_rate', label: 'Taux de TVA par défaut (%)', default: '20', shared: true },
  { section: 'identity', key: 'shell.support_mail', label: 'E-mail du support', default: 'pro@holyeye.fr' },
  { section: 'identity', key: 'site.brand_login', label: 'Nom affiché sur la page de connexion', default: 'Holyeye Pro' },
  { section: 'identity', key: 'site.portal_b2b', label: 'Sous-titre du portail', default: 'Portail B2B' },
  { section: 'identity', key: 'shell.b2b_portal', label: 'Bandeau professionnel', default: 'Portail professionnel — prix HT & conditions dédiées' },

  // Catalogue & accueil
  { section: 'catalog', key: 'catalog.hero_tagline', label: 'Accroche du catalogue', multiline: true, default: 'Sélection technique, MOQ lisibles, prix effectifs recalculés selon vos conditions négociées.' },
  { section: 'catalog', key: 'catalog.shipping_48h', label: 'Délai affiché dans les chiffres clés', default: '48 h' },
  { section: 'catalog', key: 'catalog.reach', label: 'Conformité affichée dans les chiffres clés', default: 'REACH' },
  { section: 'catalog', key: 'catalog.shipping', label: 'Libellé du chiffre clé livraison', default: 'Expédition' },
  { section: 'catalog', key: 'catalog.compliance', label: 'Libellé du chiffre clé conformité', default: 'Conformité' },
  { section: 'catalog', key: 'catalog.references', label: 'Libellé du chiffre clé références', default: 'Références' },
  { section: 'catalog', key: 'catalog.certificates_desc', label: 'Note sur les certificats', multiline: true, default: 'Certificats 316L, FDS et fiches techniques téléchargeables sur chaque fiche produit.' },
  { section: 'catalog', key: 'catalog.compliance_desc', label: 'Note de conformité catalogue', multiline: true, default: 'Les certificats REACH et FDS sont joints aux fiches produits. Les prix affichés tiennent compte de votre profil.' },
  { section: 'catalog', key: 'catalog.professional_prices', label: 'Badge prix professionnels', default: 'Prix HT professionnels' },

  // Univers
  { section: 'universes', key: 'universe.jewelry.label', label: 'Univers bijouterie — titre', default: 'Apprêts & Bijouterie 316L' },
  { section: 'universes', key: 'universe.jewelry.short_label', label: 'Univers bijouterie — libellé court', default: 'Apprêts 316L' },
  { section: 'universes', key: 'universe.jewelry.description', label: 'Univers bijouterie — description', multiline: true, default: 'Chaînes, fermoirs, apprêts et fournitures en acier inoxydable 316L.' },
  { section: 'universes', key: 'universe.beauty.label', label: 'Univers beauté — titre', default: 'Fournitures & Beauté' },
  { section: 'universes', key: 'universe.beauty.short_label', label: 'Univers beauté — libellé court', default: 'Beauté pro' },
  { section: 'universes', key: 'universe.beauty.description', label: 'Univers beauté — description', multiline: true, default: 'Consommables secs, outillage inox et kits pré-assemblés pour instituts.' },

  // Connexion
  { section: 'login', key: 'login.eyebrow', label: 'Sur-titre du panneau marque', default: 'Espace professionnel' },
  { section: 'login', key: 'login.headline', label: 'Titre du panneau marque', multiline: true, default: 'Vos apprêts 316L et fournitures pro, à vos conditions.' },
  { section: 'login', key: 'login.description', label: 'Description du panneau marque', multiline: true, default: 'Prix négociés, TVA intracommunautaire, autoliquidation et conformité documentaire — dans un espace unique pour vos équipes achats et vos ateliers.' },
  { section: 'login', key: 'login.stat.steel_value', label: 'Chiffre clé 1 — valeur', default: '316L' },
  { section: 'login', key: 'login.stat.steel_label', label: 'Chiffre clé 1 — libellé', default: 'Acier certifié' },
  { section: 'login', key: 'login.stat.reach_value', label: 'Chiffre clé 2 — valeur', default: 'REACH' },
  { section: 'login', key: 'login.stat.reach_label', label: 'Chiffre clé 2 — libellé', default: 'Docs fournis' },
  { section: 'login', key: 'login.stat.vies_value', label: 'Chiffre clé 3 — valeur', default: 'VIES' },
  { section: 'login', key: 'login.stat.vies_label', label: 'Chiffre clé 3 — libellé', default: 'TVA vérifiée' },
  { section: 'login', key: 'login.trust.eu', label: 'Engagement hébergement', default: 'Données hébergées en UE' },
  { section: 'login', key: 'login.email_placeholder', label: 'Exemple d’adresse e-mail', default: 'prenom@entreprise.fr' },
  { section: 'login', key: 'login.submit', label: 'Bouton de connexion', default: 'Se connecter' },
  { section: 'login', key: 'login.submitting', label: 'Connexion en cours', default: 'Connexion…' },
  { section: 'login', key: 'login.mfa_submit', label: 'Bouton validation 2FA', default: 'Valider le code' },
  { section: 'login', key: 'login.mfa_submitting', label: 'Validation 2FA en cours', default: 'Vérification…' },

  // Panier & devis
  { section: 'cart', key: 'cart.guest_notice', label: 'Notice panier invité', multiline: true, default: 'Panier invité : connectez-vous pour passer commande — vos articles seront conservés après connexion.' },
  { section: 'cart', key: 'cart.quote_title', label: 'Titre carte devis', default: 'Besoin d’un chiffrage sur mesure ?' },
  { section: 'cart', key: 'cart.quote_description', label: 'Description carte devis', multiline: true, default: 'Transformez votre panier en demande de devis. Notre équipe commerciale ajuste les prix, les délais et les conditions de règlement.' },
  { section: 'cart', key: 'cart.quote_notes_placeholder', label: 'Exemple de précisions devis', default: 'Volumes annuels, délais souhaités, conditions de paiement…' },
  { section: 'cart', key: 'cart.quote_submit', label: 'Bouton envoi de la demande', default: 'Envoyer la demande' },
  { section: 'cart', key: 'cart.confirmation_notice', label: 'Notice de confirmation', multiline: true, default: 'Vous recevrez la confirmation par e-mail. La facture PDF et les documents de conformité sont disponibles dans votre espace commandes.' },
  { section: 'cart', key: 'shipping.express', label: 'Promesse d’expédition', default: 'Expédition 24/48 h' },

  // Commande & paiement
  { section: 'checkout', key: 'checkout.step1.label', label: 'Étape 1 — titre', default: 'Livraison' },
  { section: 'checkout', key: 'checkout.step1.hint', label: 'Étape 1 — sous-titre', default: 'Adresses & transporteur' },
  { section: 'checkout', key: 'checkout.step2.label', label: 'Étape 2 — titre', default: 'Paiement' },
  { section: 'checkout', key: 'checkout.step2.hint', label: 'Étape 2 — sous-titre', default: 'Conditions B2B' },
  { section: 'checkout', key: 'checkout.step3.label', label: 'Étape 3 — titre', default: 'Revue' },
  { section: 'checkout', key: 'checkout.step3.hint', label: 'Étape 3 — sous-titre', default: 'Contrôle HT / TVA' },
  { section: 'checkout', key: 'checkout.step4.label', label: 'Étape 4 — titre', default: 'Confirmation' },
  { section: 'checkout', key: 'checkout.step4.hint', label: 'Étape 4 — sous-titre', default: 'Commande créée' },
  { section: 'checkout', key: 'checkout.payment.credit_card.label', label: 'Carte bancaire — titre', default: 'Carte bancaire' },
  { section: 'checkout', key: 'checkout.payment.credit_card.description', label: 'Carte bancaire — description', default: 'Paiement immédiat sécurisé 3-D Secure.' },
  { section: 'checkout', key: 'checkout.payment.manual.label', label: 'Paiement différé — titre', default: 'Paiement différé' },
  { section: 'checkout', key: 'checkout.payment.manual.description', label: 'Paiement différé — description', default: 'Virement, facture ou conditions NET 30/60 selon votre compte.' },
  { section: 'checkout', key: 'checkout.payment.sepa.label', label: 'Prélèvement SEPA — titre', default: 'Prélèvement SEPA' },
  { section: 'checkout', key: 'checkout.payment.sepa.description', label: 'Prélèvement SEPA — description', default: 'Mandat SEPA sur compte professionnel, validé par notre équipe.' },
  { section: 'checkout', key: 'checkout.manual.wire_transfer.label', label: 'Virement bancaire — titre', default: 'Virement bancaire' },
  { section: 'checkout', key: 'checkout.manual.wire_transfer.description', label: 'Virement bancaire — description', default: 'Coordonnées bancaires envoyées par e-mail et affichées dans votre commande, expédition à réception du paiement.' },
  { section: 'checkout', key: 'checkout.bank_transfer.title', label: 'Virement bancaire — titre du bloc', default: 'Virement bancaire' },
  { section: 'checkout', key: 'checkout.bank_transfer.intro', label: 'Virement bancaire — instructions', multiline: true, default: 'Effectuez le virement du montant total en indiquant la référence ci-dessous. La commande sera expédiée dès réception du paiement.' },
  { section: 'checkout', key: 'checkout.bank_transfer.beneficiary', label: 'Virement bancaire — libellé bénéficiaire', default: 'Bénéficiaire' },
  { section: 'checkout', key: 'checkout.bank_transfer.bank', label: 'Virement bancaire — libellé banque', default: 'Banque' },
  { section: 'checkout', key: 'checkout.bank_transfer.iban', label: 'Virement bancaire — libellé IBAN', default: 'IBAN' },
  { section: 'checkout', key: 'checkout.bank_transfer.bic', label: 'Virement bancaire — libellé BIC', default: 'BIC' },
  { section: 'checkout', key: 'checkout.bank_transfer.reference', label: 'Virement bancaire — libellé référence', default: 'Référence à indiquer' },
  { section: 'checkout', key: 'checkout.bank_transfer.amount', label: 'Virement bancaire — libellé montant', default: 'Montant à virer' },
  { section: 'checkout', key: 'checkout.bank_transfer.copy_iban', label: 'Virement bancaire — bouton copier l’IBAN', default: 'Copier l’IBAN' },
  { section: 'checkout', key: 'checkout.bank_transfer.copied', label: 'Virement bancaire — confirmation de copie', default: 'IBAN copié' },
  { section: 'checkout', key: 'checkout.bank_transfer.email_sent', label: 'Virement bancaire — mention e-mail', default: 'Ces informations vous ont également été envoyées par e-mail.' },
  { section: 'checkout', key: 'checkout.bank_transfer.invoice_note', label: 'Virement bancaire — mention facture', default: 'La facture PDF sera disponible dans votre espace commandes dès réception du paiement.' },
  { section: 'checkout', key: 'checkout.manual.invoice.label', label: 'Facture à réception — titre', default: 'Facture à réception' },
  { section: 'checkout', key: 'checkout.manual.invoice.description', label: 'Facture à réception — description', default: 'Réservé aux comptes validés par le service financier.' },
  { section: 'checkout', key: 'checkout.manual.net_30.label', label: 'NET 30 — titre', default: 'NET 30' },
  { section: 'checkout', key: 'checkout.manual.net_30.description', label: 'NET 30 — description', default: 'Paiement à 30 jours date de facture.' },
  { section: 'checkout', key: 'checkout.manual.net_60.label', label: 'NET 60 — titre', default: 'NET 60' },
  { section: 'checkout', key: 'checkout.manual.net_60.description', label: 'NET 60 — description', default: 'Paiement à 60 jours, selon encours autorisé.' },
  { section: 'checkout', key: 'checkout.stripe.security_note', label: 'Mention sécurité Stripe', multiline: true, default: 'Paiement chiffré et traité par Stripe. Vos coordonnées bancaires ne transitent jamais par nos serveurs.' },
  { section: 'checkout', key: 'checkout.sepa.mandate_note', label: 'Mention mandat SEPA', multiline: true, default: 'En validant, vous autorisez le prélèvement SEPA du montant de cette commande sur ce compte.' },
  { section: 'checkout', key: 'checkout.sepa.processing_notice', label: 'Notice de traitement SEPA', multiline: true, default: 'Votre prélèvement SEPA est en cours de traitement. La confirmation peut prendre quelques jours ; le statut se mettra à jour automatiquement.' },
  { section: 'checkout', key: 'checkout.stripe.unconfigured_notice', label: 'Notice Stripe non configuré', multiline: true, default: 'Clé publique Stripe non configurée : saisissez les coordonnées bancaires directement chez le prestataire ou utilisez le paiement différé.' },
  { section: 'checkout', key: 'checkout.po_placeholder', label: 'Exemple de référence commande (PO)', default: 'PO-2026-001' },

  // Conformité & produit
  { section: 'compliance', key: 'compliance.reach_ce', label: 'Badge de conformité produit', default: 'REACH / CE' },
  { section: 'compliance', key: 'compliance.desc', label: 'Description du dossier de conformité', multiline: true, default: 'Certificats et fiches techniques téléchargeables au format fichier pour vos dossiers qualité.' },
  { section: 'compliance', key: 'quick_order.sample', label: 'Exemple CSV commande rapide', multiline: true, default: 'SKU;Quantité\nFER-MAG-316L-OR;50\nCHA-FOR-20-AG;10' },

  // Pages légales
  { section: 'legal', key: 'legal.title.mentions', label: 'Titre — mentions légales', default: 'Mentions légales' },
  { section: 'legal', key: 'legal.title.cgv', label: 'Titre — CGV', default: 'Conditions générales de vente' },
  { section: 'legal', key: 'legal.title.privacy', label: 'Titre — confidentialité', default: 'Politique de confidentialité' },
  { section: 'legal', key: 'legal.title.cookies', label: 'Titre — cookies', default: 'Cookies et traceurs' },
  { section: 'legal', key: 'legal.title.accessibility', label: 'Titre — accessibilité', default: 'Accessibilité' },
  { section: 'legal', key: 'legal.mentions.ip', label: 'Mentions légales — propriété intellectuelle', multiline: true, default: 'Les textes, photographies, logos et marques présents sur le site sont protégés. Toute reproduction sans autorisation écrite est interdite.' },
  { section: 'legal', key: 'legal.cgv.intro_before', label: 'CGV — introduction (avant raison sociale)', default: 'Ces conditions s\'appliquent aux ventes conclues entre' },
  { section: 'legal', key: 'legal.cgv.intro_after', label: 'CGV — introduction (après raison sociale)', multiline: true, default: 'et ses clients professionnels (B2B). Elles sont communiquées à tout acheteur professionnel qui en fait la demande.' },
  { section: 'legal', key: 'legal.cgv.prices', label: 'CGV — 1. Prix', multiline: true, default: 'Les prix sont indiqués en euros ou dans la devise affichée, hors taxes (HT). La TVA applicable est ajoutée à la commande. L\'autoliquidation de la TVA s\'applique aux livraisons intracommunautaires lorsque le numéro de TVA du client est validé dans le registre VIES. Les prix négociés et les remises de quantité sont indiqués sur les devis et dans le panier.' },
  { section: 'legal', key: 'legal.cgv.order', label: 'CGV — 2. Commande', multiline: true, default: 'La commande est ferme après confirmation sur le site ou acceptation d\'un devis. Le vendeur peut refuser une commande en cas de litige en cours, de dossier KYB non validé ou de stock indisponible.' },
  { section: 'legal', key: 'legal.cgv.payment_delay_before', label: 'CGV — 3. Délai de paiement (avant valeur)', default: 'Délai de paiement :' },
  { section: 'legal', key: 'legal.cgv.payment_delay_after', label: 'CGV — 3. Délai de paiement (après valeur)', default: 'jours à compter de la date d\'émission de la facture (plafond légal : 60 jours net, ou 45 jours fin de mois).' },
  { section: 'legal', key: 'legal.cgv.penalty_before', label: 'CGV — 3. Pénalités (avant valeur)', default: 'Pénalités de retard :' },
  { section: 'legal', key: 'legal.cgv.penalty_after', label: 'CGV — 3. Pénalités (après valeur)', default: ', exigibles sans rappel dès le lendemain de la date d\'échéance.' },
  { section: 'legal', key: 'legal.cgv.compensation', label: 'CGV — 3. Indemnité forfaitaire', default: 'Indemnité forfaitaire pour frais de recouvrement : 40 € par facture en retard (art. L441-10 et D441-5 du Code de commerce).' },
  { section: 'legal', key: 'legal.cgv.no_discount', label: 'CGV — 3. Escompte', default: 'Aucun escompte n\'est accordé pour paiement anticipé.' },
  { section: 'legal', key: 'legal.cgv.delivery', label: 'CGV — 4. Livraison', multiline: true, default: 'Les délais sont indicatifs. Les risques sont transférés au client à la remise du colis au transporteur ou au client. Le client vérifie le colis à la réception et émet ses réserves auprès du transporteur.' },
  { section: 'legal', key: 'legal.cgv.returns', label: 'CGV — 5. Retours et échanges', multiline: true, default: 'Le client professionnel ne bénéficie pas du droit de rétractation du consommateur. Le vendeur accepte les retours pour produit non conforme ou défectueux, sur demande depuis l\'espace commande.' },
  { section: 'legal', key: 'legal.cgv.ownership', label: 'CGV — 6. Réserve de propriété', multiline: true, default: 'Les marchandises restent la propriété du vendeur jusqu\'au paiement complet du prix (loi n° 80-335 du 12 mai 1980).' },
  { section: 'legal', key: 'legal.cgv.liability', label: 'CGV — 7. Responsabilité', multiline: true, default: 'La responsabilité du vendeur est limitée au montant des sommes payées pour la commande concernée, sauf faute lourde ou dolosive.' },
  { section: 'legal', key: 'legal.cgv.data_before_link', label: 'CGV — 8. Données (avant lien)', default: 'Le traitement des données est décrit dans la' },
  { section: 'legal', key: 'legal.cgv.data_after_link', label: 'CGV — 8. Données (après lien)', default: '.' },
  { section: 'legal', key: 'legal.cgv.law', label: 'CGV — 9. Droit applicable', default: 'Le droit français s\'applique. En cas de litige, et à défaut d\'accord amiable, le litige est porté devant le' },
  { section: 'legal', key: 'legal.privacy.collected_1', label: 'Confidentialité — compte', multiline: true, default: 'Création et gestion du compte professionnel (identité, e-mail, téléphone, société, SIRET, TVA) : exécution du contrat.' },
  { section: 'legal', key: 'legal.privacy.collected_2', label: 'Confidentialité — commandes', multiline: true, default: 'Commandes, livraison, paiement, facturation : exécution du contrat et obligation légale.' },
  { section: 'legal', key: 'legal.privacy.collected_3', label: 'Confidentialité — KYB / VIES', multiline: true, default: 'Contrôle KYB et validation du numéro de TVA (VIES) : intérêt légitime et obligation légale.' },
  { section: 'legal', key: 'legal.privacy.collected_4', label: 'Confidentialité — sécurité', multiline: true, default: 'Sécurité (historique de connexion, adresse IP, double authentification) : intérêt légitime.' },
  { section: 'legal', key: 'legal.privacy.collected_5', label: 'Confidentialité — support', multiline: true, default: 'Support client et réponse aux demandes de contact : exécution du contrat ou intérêt légitime.' },
  { section: 'legal', key: 'legal.privacy.collected_6', label: 'Confidentialité — prospection', multiline: true, default: 'Prospection par e-mail pour des produits en rapport avec votre activité : intérêt légitime. Chaque envoi contient un lien de désabonnement.' },
  { section: 'legal', key: 'legal.privacy.retention_1', label: 'Confidentialité — conservation compte', default: 'Compte client : pendant la relation commerciale, puis 3 ans après la dernière activité.' },
  { section: 'legal', key: 'legal.privacy.retention_2', label: 'Confidentialité — conservation factures', default: 'Factures et pièces comptables : 10 ans (art. L123-22 du Code de commerce).' },
  { section: 'legal', key: 'legal.privacy.retention_3', label: 'Confidentialité — conservation connexion', default: 'Historique de connexion : 12 mois.' },
  { section: 'legal', key: 'legal.privacy.retention_4', label: 'Confidentialité — conservation tickets', default: 'Demandes de contact et tickets : 3 ans après la clôture.' },
  { section: 'legal', key: 'legal.privacy.recipients', label: 'Confidentialité — destinataires', multiline: true, default: 'Les données sont transmises, pour la stricte exécution du service, à l\'hébergeur, au prestataire de paiement (Stripe), au transporteur (Boxtal et ses transporteurs), au service de validation de TVA de la Commission européenne (VIES) et au prestataire d\'envoi d\'e-mails. Aucune donnée n\'est vendue.' },
  { section: 'legal', key: 'legal.privacy.rights_before_link', label: 'Confidentialité — droits (avant lien)', default: 'Vous disposez des droits d\'accès, de rectification, d\'effacement, de limitation, d\'opposition et de portabilité. Depuis' },
  { section: 'legal', key: 'legal.privacy.rights_middle', label: 'Confidentialité — droits (après lien)', multiline: true, default: ', vous pouvez exporter vos données et supprimer votre compte. Vous pouvez aussi écrire à' },
  { section: 'legal', key: 'legal.privacy.rights_after_contact', label: 'Confidentialité — droits (fin)', multiline: true, default: '. Les factures restent conservées pour la durée légale. En cas de désaccord, vous pouvez saisir la CNIL (www.cnil.fr).' },
  { section: 'legal', key: 'legal.cookies.intro', label: 'Cookies — introduction', multiline: true, default: 'Le site n\'utilise aucun cookie publicitaire ni traceur de mesure d\'audience tiers. Seuls des stockages strictement nécessaires au service sont utilisés. Ils sont exemptés de consentement, c\'est pourquoi aucun bandeau de choix n\'est affiché.' },
  { section: 'legal', key: 'legal.cookies.item_1', label: 'Cookies — session', default: 'Session et authentification : jetons de connexion (stockage local du navigateur).' },
  { section: 'legal', key: 'legal.cookies.item_2', label: 'Cookies — préférences', default: 'Préférences : langue, devise, univers du catalogue.' },
  { section: 'legal', key: 'legal.cookies.item_3', label: 'Cookies — panier', default: 'Panier visiteur : identifiant de session anonyme.' },
  { section: 'legal', key: 'legal.cookies.item_4', label: 'Cookies — paiement', default: 'Paiement : le module Stripe peut déposer des éléments techniques nécessaires à la sécurité du paiement et à la prévention de la fraude.' },
  { section: 'legal', key: 'legal.cookies.future', label: 'Cookies — évolution', default: 'Si un traceur non essentiel est ajouté plus tard, un bandeau de consentement sera affiché avant son dépôt.' },
  { section: 'legal', key: 'legal.accessibility.commitment', label: 'Accessibilité — engagement', default: 's\'engage à rendre ce site accessible, conformément à la directive (UE) 2019/882 et au référentiel RGAA.' },
  { section: 'legal', key: 'legal.accessibility.state', label: 'Accessibilité — état de conformité', multiline: true, default: 'Le site est en cours d\'amélioration. Une navigation au clavier, des contrastes suffisants et des étiquettes pour les lecteurs d\'écran sont prévus sur les parcours principaux (catalogue, panier, commande, compte). Un audit de conformité complet reste à réaliser.' },
  { section: 'legal', key: 'legal.accessibility.report_before', label: 'Accessibilité — signalement (avant e-mail)', default: 'Si vous ne pouvez pas accéder à un contenu, écrivez à' },
  { section: 'legal', key: 'legal.accessibility.report_after', label: 'Accessibilité — signalement (après e-mail)', default: '. Nous répondons sous 15 jours ouvrés.' },
  { section: 'legal', key: 'legal.accessibility.appeal', label: 'Accessibilité — voies de recours', default: 'Sans réponse satisfaisante, vous pouvez saisir le Défenseur des droits (www.defenseurdesdroits.fr).' },
  { section: 'legal', key: 'legal.last_updated', label: 'Libellé dernière mise à jour', default: 'Dernière mise à jour :' }
];

export const EDITABLE_CONTENT_DEFAULTS: Record<string, string> = Object.fromEntries(
  EDITABLE_CONTENT.map((field) => [field.key, field.default])
);

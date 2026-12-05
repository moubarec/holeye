# Spécification Globale & Guide d'Implémentation Front-End B2B (Angular)

> **Destinataire :** Agent IA de développement Front-End  
> **Contrat API de référence :** `api-docs_6.json` (OpenAPI 3.x — Back-end Spring Boot verrouillé)  
> **Stack cible :** Angular (Standalone Components, Signals, `inject()`, RxJS, Control Flow `@if`/`@for`), Tailwind CSS, TypeScript strict, `ng-openapi-gen`

---

## 1. Contexte Métier & Positionnement Produit

Tu développes le portail e-commerce **B2B multi-métiers** destiné aux professionnels (créateurs/bijoutiers pour les apprêts en acier inoxydable 316L, ainsi que salons de beauté, instituts et esthéticiennes pour les fournitures, consommables secs, outillage inox et kits pré-assemblés).

### Principes métiers fondamentaux
1. **Tarification dynamique multi-niveaux (Produit & Variante) :**
   - Chaque produit peut avoir des variantes (`ProductVariantDto` : finition, taille, couleur, conditionnement).
   - Le prix affiché n'est jamais statique : il est résolu dynamiquement par l'API selon la priorité :
     `Prix négocié variante` > `Prix négocié produit` > `Prix groupe client variante` > `Prix groupe client produit` > `Prix catalogue`.
2. **Affichage HT / TTC & Fiscalité européenne :**
   - Mode principal : **HT (`TAX_EXCLUSIVE`)** avec mention claire de la TVA et du total TTC.
   - **Autoliquidation de la TVA (Intra-UE) :** Si le client pro dispose d'un numéro de TVA intracommunautaire validé via VIES hors pays d'expédition, le back-end renvoie `reverseChargeApplied: true` et `reverseChargeNotice`. L'UI doit impérativement afficher cette mention légale sur le panier, le tunnel de commande et le récapitulatif.
3. **Conditionnement professionnel (MOQ & Pas de quantité) :**
   - Respecter strictement `minOrderQuantity` (quantité minimale de commande), `quantityStep` (pas d'incrément), `unitsPerPackaging` et `packagingLabel` (ex. *Lot de 50*, *Boîte de 100*, *Kit complet*).
4. **Fluidité d'achat B2B :**
   - **Commande rapide par SKU (`Quick Order`)** : saisie en masse ou import CSV/copier-coller.
   - **Demande et conversion de devis (`Quotes`)** : transformation directe d'un devis validé en panier ou en commande.
   - **Réassort en 1 clic (`Reorder`)** depuis l'historique des commandes, avec alertes basées sur `avgReorderIntervalDays` / `nextExpectedReorderAt`.
   - **Conditions de règlement pros** : `WIRE_TRANSFER`, `INVOICE`, `NET_30`, `NET_60`, `SEPA_DEBIT`, `CREDIT_CARD` + saisie obligatoire/optionnelle du numéro de bon de commande client (`customerPoNumber`).

---

## 2. Génération de la Couche API (`ng-openapi-gen`)

Ne réécris **jamais** manuellement les DTOs ou URLs d'endpoints déjà décrits dans `api-docs_6.json`. Utilise `ng-openapi-gen` pour générer la couche client dans `src/app/api/`.

### Configuration `ng-openapi-gen.json`
```json
{
  "$schema": "./node_modules/ng-openapi-gen/ng-openapi-gen-schema.json",
  "input": "./api-docs_6.json",
  "output": "src/app/api",
  "module": false,
  "services": false,
  "apiService": "Api",
  "promises": false,
  "enumStyle": "alias",
  "enumArray": true,
  "ignoreUnusedModels": true
}
```

### Règles d'utilisation de `src/app/api/`
- Ne modifie **jamais** les fichiers générés dans `src/app/api/` à la main.
- Encapsule les appels API générés dans des **Services Facades métier** (`src/app/core/services/`) exposant des **Angular Signals** (`signal`, `computed`) pour l'état réactif (panier courant, profil société, session de checkout).
- **Attention particulière aux téléchargements binaires :** Vérifie que l'appel `GET /api/v1/invoices/order/{orderId}/pdf` utilise `responseType: 'blob'` afin de déclencher un téléchargement PDF propre côté navigateur.

---

## 3. Architecture Technique Imposée

```text
src/app/
├── api/                                 # Code généré par ng-openapi-gen (ne pas éditer)
├── core/
│   ├── auth/
│   │   ├── auth.interceptor.ts          # Bearer JWT + file d'attente sur refresh 401
│   │   ├── auth.guard.ts                # Redirection /auth/login si non connecté
│   │   └── role.guard.ts                # Vérification ROLE_BUSINESS / ROLE_ADMIN / ROLE_SUPER_ADMIN
│   ├── models/
│   │   └── ui.models.ts                 # Types UI purs (filtres locaux, état stepper, lignes CSV)
│   └── services/
│       ├── auth.service.ts              # Login, MFA (/login/mfa), refresh, persistance tokens
│       ├── company-profile.service.ts   # Profil société, SIRET, validation VIES
│       ├── catalog.service.ts           # Recherche facettée, variantes, effective-price
│       ├── cart.service.ts              # Panier réactif, quick-order SKU, pricing-preview
│       ├── quote.service.ts             # Devis B2B (création, liste, ajout panier, conversion)
│       ├── checkout.service.ts          # Tunnel 4 étapes (/checkout/session/**)
│       ├── order.service.ts             # Commandes, reorder, factures PDF, docs conformité
│       └── admin-b2b.service.ts         # Tarifs négociés/groupe (avec variantId), KYB, devis admin
├── shared/
│   └── components/
│       ├── price-display.component.ts   # Prix HT/TTC + badge source (Négocié, Groupe, Catalogue)
│       ├── quantity-stepper.component.ts# Input respectant minOrderQuantity et quantityStep
│       ├── vat-notice.component.ts      # Bandeau légal reverseChargeNotice
│       └── status-badge.component.ts    # Badges uniformes (OrderStatus, kybStatus, QuoteStatus)
├── layout/
│   ├── b2b-shell.component.ts           # Header pro, barre statut KYB/TVA, accès Quick-Order & Panier
│   └── admin-shell.component.ts         # Navigation latérale back-office
└── features/
    ├── auth/                            # Login + formulaire code MFA TOTP
    ├── storefront/
    │   ├── catalog/                     # Catalogue facetté (catégories bijouterie & beauté, marques, prix)
    │   ├── product-detail/              # Fiche produit, grille variantes, calcul prix effectif, docs REACH/CE
    │   ├── quick-order/                 # Formulaire multi-lignes SKU + import copier-coller CSV
    │   ├── cart/                        # Panier HT/TTC, MOQ, demande de devis depuis le panier
    │   └── checkout/                    # Tunnel 4 étapes (Livraison -> Paiement B2B -> Revue -> Confirmation)
    ├── account/
    │   ├── company-profile/             # Édition SIRET/TVA + bouton validation VIES en direct
    │   ├── quotes/                      # Liste & détail devis, bouton "Convertir en commande"
    │   └── orders/                      # Historique, bouton "Recommander", PDF facture & certificats
    └── admin/
        ├── b2b-pricing/                 # CRUD NegotiatedPrice & CustomerGroupPrice (produit ou variante)
        ├── b2b-customers/               # Liste comptes pros & validation kybStatus
        └── b2b-quotes/                  # Chiffrage unitaire des lignes de devis & envoi client
```

---

## 4. Cartographie des Endpoints Clés (`api-docs_6.json`)

### A. Authentification & Sécurité
- `POST /api/v1/auth/login` : Connexion email/mot de passe. Si MFA requis, basculer sur l'écran TOTP.
- `POST /api/v1/auth/login/mfa` : Validation du code TOTP (`mfaToken` + `code`).
- `POST /api/v1/auth/refresh` : Renouvellement silencieux via `refreshToken`.
- **Sécurité :** Toutes les routes `/api/v1/admin/**` exigent un JWT porteur d'un rôle admin (`ROLE_ADMIN`, `ROLE_SUPER_ADMIN`).

### B. Profil Société, KYB & TVA Intracommunautaire
- `GET /api/v1/profile/company` : Récupère `B2bCompanyProfileDto` (`companyName`, `siret`, `vatNumber`, `vatValidated`, `vatValidationConsultationNumber`, `kybStatus`, `avgReorderIntervalDays`, `nextExpectedReorderAt`).
- `POST` / `PUT /api/v1/profile/company` : Création ou mise à jour des informations légales.
- `POST /api/v1/profile/company/vat/validate` : Déclenche la vérification VIES auprès de la Commission Européenne et met à jour `vatValidated` + `vatValidatedAt`.

### C. Catalogue, Variantes, Tarification & Conformité
- `GET /api/v1/products/search` : Recherche plein texte + filtres (`categoryId`, `brandId`, `tag`, `minPrice`, `maxPrice`, `currency`, pagination Spring).
- `GET /api/v1/products/{id}` & `GET /api/v1/products/{productId}/variants/active` : Détail produit et variantes actives.
- `GET /api/v1/products/{productId}/effective-price` :
  - Paramètres : `quantity` (défaut `1`), `variantId` (UUID optionnel), `currency` (défaut `EUR`).
  - Retourne `EffectivePriceResponse` (`price`, `currency`, `priceSource`).
  - **Règle UI :** Appeler cet endpoint dès que l'utilisateur change de variante ou modifie la quantité sur la fiche produit.
- `GET /api/v1/products/{productId}/documents` & `GET /api/v1/product-variants/{variantId}/documents` : Fiches techniques, certificats REACH/acier 316L, FDS (`COMPLIANCE_CERTIFICATE`, `SAFETY_DATA_SHEET`, `TECHNICAL_SHEET`, `MANUAL`).

### D. Panier, Commande Rapide & Devis
- `GET /api/v1/cart` : Panier courant avec totaux HT/TTC et champs d'autoliquidation (`reverseChargeApplied`, `reverseChargeNotice`).
- `POST /api/v1/cart/add` (`productId`, `quantity`, `productVariantId` optionnel) & `POST /api/v1/cart/remove-product`.
- `POST /api/v1/cart/quick-order` : Body `[{ "sku": "...", "quantity": 10 }]`. Retourne `QuickOrderResponse` avec le panier mis à jour et le statut ligne par ligne (`results` : succès, SKU introuvable, quantité ajustée au MOQ/step).
- `POST /api/v1/cart/pricing-preview` : Simulation complète avant validation (frais de port, remises code promo, ventilation TVA, autoliquidation).
- `GET /api/v1/quotes`, `POST /api/v1/quotes`, `POST /api/v1/quotes/{id}/add-to-cart`, `POST /api/v1/quotes/{id}/convert-to-order`.

### E. Checkout, Commandes & Facturation
- Tunnel checkout session (`/api/v1/checkout/session/**`) :
  - Gestion de `deliveryMode` (`HOME_DELIVERY` | `RELAY_PICKUP`), `paymentMethod` (`CREDIT_CARD` | `MANUAL` | `SEPA_DEBIT`), `manualPaymentMethod` (`WIRE_TRANSFER` | `INVOICE` | `NET_30` | `NET_60` | `OTHER`), et `customerPoNumber`.
- `GET /api/v1/orders/my` : Historique des commandes avec statut logistique (`OrderStatus`).
- `POST /api/v1/orders/{orderId}/reorder` : Réinjecte les articles d'une commande passée dans le panier et affiche d'éventuels `warnings` (rupture ou changement de prix).
- `GET /api/v1/invoices/order/{orderId}/pdf` : Téléchargement direct de la facture PDF conforme (mentionnant SIRET, TVA, autoliquidation et numéro de PO).
- `GET /api/v1/orders/{orderId}/compliance-documents` : Dossier de conformité consolidé pour l'ensemble des produits de la commande.

### F. Administration B2B (`/api/v1/admin/**`)
- `GET` / `POST` / `PUT` / `DELETE /api/v1/admin/pricing/negotiated` : Gestion des `NegotiatedPriceDto` (incluant `variantId` optionnel, `userId`, `price`, `minQuantity`, `validUntil`).
- `GET` / `POST` / `PUT` / `DELETE /api/v1/admin/pricing/group` : Gestion des `CustomerGroupPriceDto` (incluant `variantId` optionnel, `customerGroup`: `B2B` | `WHOLESALE`, `price`, `minQuantity`, `validUntil`).
- Endpoints d'administration des profils sociétés (validation KYB), des devis clients (tarification sur-mesure) et du catalogue/entrepôts.

---

## 5. Conventions de Code & Standards Qualité

1. **Angular Moderne Strict :**
   - 100 % **Standalone Components** (aucun `NgModule`).
   - Injection de dépendances via `inject(...)`.
   - Syntaxe de template moderne (`@if`, `@for` avec `track`, `@switch`).
   - Utilisation des **Signals** (`signal()`, `computed()`, `effect()`) pour l'état local et partagé ; réserver RxJS aux flux HTTP et événements asynchrones complexes (`debounceTime`, `switchMap`).
   - `ChangeDetectionStrategy.OnPush` activé sur tous les composants.
2. **Typage & Robustesse :**
   - `strict: true` dans `tsconfig.json`. Aucun `any` implicite ou explicite hors typage de bibliothèques tierces.
   - Gestion systématique des états UI : **chargement (skeletons)**, **vide (empty state avec action)**, **erreur API (messages explicites extraits du payload d'erreur Spring)**, et **avertissements métier** (ex. ajustement automatique au `minOrderQuantity` lors d'un `quick-order`).
3. **UX / UI B2B :**
   - Design dense, lisible et orienté productivité (tableaux structurés, alignement tabulaire des chiffres `tabular-nums`, raccourcis clavier sur la commande rapide).
   - Distinction visuelle immédiate entre les montants **HT** (mis en avant) et **TTC** (secondaire).
   - Navigation claire permettant de basculer sans friction entre les univers métiers (ex. *Apprêts & Bijouterie 316L* vs *Fournitures & Kits Beauté*).

---

## 6. Ordre d'Implémentation Recommandé pour l'Agent

1. **Socle & Auth :** Générer `src/app/api` via `ng-openapi-gen`, implémenter `AuthService` (avec MFA), `authInterceptor` (avec gestion concurrence 401/refresh), `authGuard`, `roleGuard` et le shell `B2bShellComponent`.
2. **Compte Entreprise & Conformité :** Implémenter `CompanyProfileComponent` (formulaire SIRET/TVA + bouton de validation VIES en direct + affichage statut KYB et prévision de réassort).
3. **Catalogue & Fiche Produit :** Implémenter `CatalogComponent` (filtres facettés par catégorie/marque/prix) et `ProductDetailComponent` (sélecteur de variantes, `QuantityStepperComponent` basé sur MOQ/step, appel temps réel à `effective-price`, téléchargement des certificats REACH/CE).
4. **Commande Rapide & Panier :** Implémenter `QuickOrderComponent` (tableau dynamique + import CSV/copier-coller avec rapport ligne à ligne) et `CartComponent` (récapitulatif HT/TVA, bandeau `VatNoticeComponent`, bouton de conversion en demande de devis).
5. **Tunnel Checkout & Commandes :** Implémenter `CheckoutComponent` (4 étapes avec `pricing-preview`, saisie `customerPoNumber`, choix `NET_30` / `WIRE_TRANSFER` / `SEPA_DEBIT` / `CREDIT_CARD`) et `OrdersComponent` (suivi statut, `reorder`, téléchargement facture PDF et dossier de conformité).
6. **Back-Office B2B :** Implémenter `AdminShellComponent` et les écrans d'administration (`B2bPricingComponent` avec sélecteur produit/variante, `B2bCustomersComponent` pour le KYB, `B2bQuotesComponent` pour le chiffrage des devis).

---

## 7. Checklist de Validation avant Livraison (Definition of Done)

- [ ] `npm run api:generate` s'exécute sans erreur à partir de `api-docs_6.json`.
- [ ] `ng build --configuration production` compile sans erreur ni warning TypeScript strict.
- [ ] Le changement de variante ou de quantité sur une fiche produit met bien à jour le tarif via `GET /api/v1/products/{productId}/effective-price?variantId=...&quantity=...`.
- [ ] Les champs `minOrderQuantity` et `quantityStep` empêchent toute saisie de quantité invalide avant même l'appel serveur.
- [ ] L'autoliquidation de TVA (`reverseChargeApplied` + `reverseChargeNotice`) s'affiche correctement lorsque la TVA intracommunautaire est validée VIES pour un client UE hors France.
- [ ] La facture PDF et les documents de conformité se téléchargent correctement sous forme de fichiers (`Blob`).
- [ ] Les écrans d'administration B2B permettent bien de créer/modifier un prix négocié ou un prix groupe **au niveau du produit global ET au niveau d'une variante spécifique (`variantId`)**.
# Portail B2B Holyeye — Angular

Application front-end B2B multi-métiers (apprêts 316L & fournitures professionnelles) construite avec
Angular 19 en composants standalone, Signals, `inject()`, control flow `@if` / `@for`, RxJS et Tailwind CSS.

## Démarrage rapide

Prérequis : Node.js 20+ et npm.

```bash
npm install
npm run api:generate   # régénère src/app/api depuis openapi/api-docs.json
npm start              # http://localhost:4200
```

Dans cet environnement, Node n'est pas installé globalement. Préfixer chaque commande avec :

```bash
export PATH=/home/aek/holeye/.tools/node-v22.14.0-linux-x64/bin:$PATH
```

## Mode démonstration

Le serveur de développement démarre en **mode démo** (`src/environments/environment.ts`,
`demoMode: true`). Un backend en mémoire intercepte les appels `/api/v1/**`, ce qui permet de tester
tout le parcours sans serveur :

| Compte | Email | Mot de passe |
| --- | --- | --- |
| Client B2B | `contact@atelier-lumiere.fr` | `Demo1234!` |
| Administrateur | `admin@holyeye.fr` | `Admin1234!` |

Le bouton de pré-remplissage est disponible sur l'écran de connexion. Le mode démo couvre :
authentification, profil société / TVA / KYB, adresses, catalogue et facettes, prix effectifs,
panier, commande rapide, devis, checkout, commandes, factures PDF (Blob), documents de conformité,
tarifs négociés / groupes et administration.

Pour utiliser un vrai backend en développement, passer `demoMode` à `false` et conserver
`apiUrl: ''` : le proxy Angular (`proxy.conf.json`) relaie `/api` vers
`https://tooraan.ddns.net:8888`.

## Build de production

```bash
npm run build:prod
```

Le build strict (`strict: true`) est validé sans erreur ni warning. La sortie est générée dans
`dist/holyeye-b2b-portal`.

Le build de production livré conserve `demoMode: true` (`src/environments/environment.production.ts`)
car le backend `https://tooraan.ddns.net:8888` n'est pas joignable depuis l'environnement de
livraison : l'application reste ainsi entièrement démontrable. Pour brancher l'API réelle, passer
`demoMode` à `false` et vérifier `apiUrl` (actuellement `https://tooraan.ddns.net:8888`).
Adapter cette valeur si l'API est exposée derrière un reverse proxy ou sur un autre domaine.

## Génération de la couche API

```bash
npm run api:generate
```

`ng-openapi-gen.json` pointe directement vers `openapi/api-docs.json`, le contrat OpenAPI exposé
par le backend. Aucun script de normalisation n'est nécessaire : les réponses binaires sont
déclarées avec le bon type dans le contrat et `ng-openapi-gen` génère les téléchargements en
`blob`, les autres réponses en `json`.

Pour rafraîchir le contrat depuis un backend local :

```bash
curl http://localhost:8888/v3/api-docs -o openapi/api-docs.json
npm run api:generate
```

`src/app/api/` est généré automatiquement : **ne jamais modifier ces fichiers à la main**.
Les services métier de `src/app/core/services/` encapsulent les fonctions générées et exposent
l'état sous forme de Signals.

## Architecture

```text
src/app/
├── api/                          # code généré (DTOs, fonctions, Api)
├── core/
│   ├── auth/                     # interceptor Bearer + refresh 401, guards
│   ├── models/ui.models.ts       # types UI (filtres, brouillons, lignes)
│   ├── demo/                     # backend en mémoire + fixtures
│   ├── services/                 # 8 facades Signal
│   └── utils/                    # formatage monétaire, statuts, Blob
├── shared/components/            # price-display, quantity-stepper, vat-notice,
│                                 # status-badge, icônes, états vides, toasts
├── layout/                       # b2b-shell, admin-shell
└── features/
    ├── auth/                     # login + MFA TOTP
    ├── storefront/               # catalogue, fiche produit, quick order, panier, checkout
    ├── account/                  # profil société, devis, commandes
    └── admin/                    # tarification, comptes pros, devis, commandes
```

## Fonctionnalités livrées

### Authentification et sécurité
- Login email / mot de passe, étape MFA TOTP, refresh token silencieux.
- Intercepteur Bearer avec file d'attente et redirection sur session expirée.
- Guards `authGuard`, `guestGuard`, `adminGuard` (`ROLE_ADMIN` / `ROLE_SUPER_ADMIN`).
- Désinscription en un clic : le lien email ouvre la page Angular `/unsubscribe`, qui confirme
  puis appelle `POST /emails/unsubscribe` (RFC 8058). Le GET n'est plus utilisé par l'interface.

### Compte entreprise et conformité
- SIRET, TVA intracommunautaire, validation VIES, statut KYB.
- Adresses de facturation / livraison (CRUD).
- Bandeau d'autoliquidation et notice légale réutilisés dans le panier, le checkout et les commandes.

### Catalogue et fiche produit
- Recherche facettée : catégories, marques, prix, tri, pagination.
- Sélection de variante et appel de `GET /products/{id}/effective-price` à chaque changement de
  variante ou de quantité.
- Affichage HT / TTC avec badge de source de prix (négocié, groupe, catalogue).
- Respect strict de `minOrderQuantity` et `quantityStep` dans le stepper, avec blocage avant appel.
- Téléchargement des documents produit et variante (fiches techniques, REACH, FDS).

### Panier, commande rapide et devis
- Panier réactif HT / TVA / TTC, quantités bornées, suppression et vidage.
- Commande rapide multi-lignes par SKU, import CSV / copier-coller, rapport ligne à ligne
  (SKU inconnu, quantité ajustée au MOQ / pas).
- Demande de devis depuis le panier ou la fiche produit.
- Devis client : liste, détail, ajout au panier, conversion en commande.

### Checkout et commandes
- Tunnel en 4 étapes : livraison → paiement B2B → revue → confirmation.
- Adresses enregistrées ou nouvelles, mode domicile / point relais, `customerPoNumber`.
- Paiement carte, SEPA, virement, facture, NET 30 / NET 60.
- Récapitulatif HT / TVA / livraison / TTC et mention d'autoliquidation.
- Historique, réassort en un clic, annulation, suivi transporteur.
- Facture PDF et dossier de conformité téléchargés en `Blob`.

### Administration B2B
- Prix négociés et prix de groupe, au niveau **produit** ou **variante** (`variantId`).
- MOQ, date de validité, activation, ciblage utilisateur ou groupe (`B2B` / `WHOLESALE`).
- Comptes professionnels : recherche, filtre, dossier KYB, validation / refus, suspension.
- Devis : recherche, filtre, détail des lignes, transitions de statut, export CSV du chiffrage.
- Commandes : recherche, filtres, détail, TVA / autoliquidation, facture PDF.

## Alignement avec le contrat backend

Les anciens manques du contrat OpenAPI sont couverts par le backend actuel :

- **Tarifs administrateur** : `PUT` et `DELETE` existent sur
  `/api/v1/admin/pricing/negotiated-prices/{id}` et
  `/api/v1/admin/pricing/customer-group-prices/{id}`.
- **Chiffrage des devis** : `PUT /api/v1/admin/quotes/{id}/items` accepte les lignes et les prix
  cibles ; le recalcul est effectué côté serveur.
- **Groupes clients** : `PATCH /api/v1/admin/users/{userId}/customer-group` met à jour le groupe
  tarifaire d'un utilisateur.
- **Statut KYB dans la liste** : `UserDto.kybStatus` est exposé, en plus de
  `PATCH /profile/company/admin/users/{userId}/kyb-status`.

Les écrans d'administration utilisent désormais ces endpoints ; les anciennes simulations locales
et l'export CSV de secours ne sont plus nécessaires.

Les variantes non paginées de plusieurs listes restent appelables mais sont marquées
`deprecated: true` dans le contrat, avec une date de retrait au **30 juin 2027**. Les clients
doivent utiliser les routes `/page` correspondantes. Les anciennes routes de panier
(`/cart/add`, `/cart/remove-product`, `/cart/empty-cart` et leurs équivalents invité) sont
également dépréciées au profit de `POST /cart/items`, `DELETE /cart/items/{productId}` et
`DELETE /cart/items` ; le panier invité accepte l'en-tête `X-Guest-Session-Id`.

Le reste à faire et les critères d'acceptation détaillés sont documentés dans
[`api-holeye-todo_V3.md`](api-holeye-todo_V3.md).

## Validation effectuée

- `npm run api:generate` : OK (221 modèles, 61 services) depuis `openapi/api-docs.json`
  (contrat `1.0.0`, 335 chemins, 221 schémas).
- Contrat V3/V4 : `maxLength` limité aux chaînes sans `format`, bornes réelles par champ
  (128 propriétés, 22 limites distinctes, 3 `4000` restants), `required` aligné sur les réponses
  réelles (`AuthResponse`, `ErrorResponse`, `UserDto`, `OrderDto`, `CartDto`, `ProductDto`),
  663 propriétés nullables et 70 schémas sans liste `required` (wrappers paginés et métriques).
  `PartialRefundRequest` exige désormais `reason`/`reference` et documente l'alternative
  `items`/`amountMinor`.
- `ng build` et `ng build --configuration production` : OK, TypeScript strict, sans erreur ni warning.
- `npm test` : OK (3 fichiers, 10 tests).
- `npm start` : serveur de développement accessible sur `http://localhost:4200`.
- Parcours démo disponible sans backend externe.
- Backend local : `mvn test` OK (262 tests, 0 échec, 1 ignoré), webhooks non signés rejetés en `401`,
  `/actuator/health` public et minimal (`status` uniquement), `/api/v1/health` réservé aux
  administrateurs, panier invité via `X-Guest-Session-Id`.

Le backend de production `https://tooraan.ddns.net:8888` n'était pas joignable depuis la machine de
développement ; les flux ont donc été validés contre le contrat OpenAPI régénéré depuis le backend
local et le backend de démonstration.

# Portail B2B Holyeye — Angular

Application front-end B2B multi-métiers (apprêts 316L & fournitures professionnelles) construite avec
Angular 19 en composants standalone, Signals, `inject()`, control flow `@if` / `@for`, RxJS et Tailwind CSS.

## Démarrage rapide

Prérequis : Node.js 20+ et npm.

```bash
npm install
npm run api:generate   # normalise le contrat puis régénère src/app/api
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

`scripts/normalize-openapi.mjs` produit `openapi/api-docs.normalized.json` : le contrat source
décrit certaines réponses JSON avec des `content` ambigus, ce qui faisait générer tous les
endpoints en `blob`. La normalisation conserve les téléchargements binaires en `blob` et les
réponses métier en `json`. `ng-openapi-gen.json` pointe vers ce fichier normalisé.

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

## Écarts connus par rapport au guide fonctionnel

Le contrat réellement fourni (`api-docs.json`) ne contient pas certains endpoints décrits dans le
guide. Les écrans concernés restent fonctionnels mais affichent explicitement la limite :

1. **Tarifs administrateur** : le contrat expose uniquement
   `GET/POST /api/v1/admin/pricing/negotiated-prices` et
   `GET/POST /api/v1/admin/pricing/customer-group-prices`.
   Les routes `PUT` / `DELETE` et les URLs `/negotiated` et `/group` du guide n'existent pas.
   La création est donc disponible, mais pas l'édition ni la suppression.
2. **Chiffrage des devis** : aucun endpoint ne permet de modifier les lignes ou les prix d'un devis.
   L'administration peut seulement changer le statut via
   `PUT /api/v1/admin/quotes/{id}/status?status=...`.
   L'écran de devis propose donc une simulation de prix locale et un export CSV, sans prétendre
   persister ces prix.
3. **Groupes clients** : `UserDto.customerGroup` est en lecture seule ; il n'existe pas d'endpoint
   de mutation du groupe tarifaire.
4. **Statut KYB dans la liste utilisateurs** : `UserDto` ne contient pas `kybStatus`. La validation
   est persistée via `PATCH /profile/company/admin/users/{userId}/kyb-status`, mais la liste ne
   permet pas de connaître le statut initial. Après une action, le statut réellement enregistré est
   relu depuis la réponse `B2bCompanyProfileDto` et mis en cache pour la session.

### Ces limites sont-elles corrigeables ?

| Limite | Côté front uniquement | Correctif backend nécessaire |
| --- | --- | --- |
| Édition / suppression des tarifs | **Non** : seuls `GET` et `POST` existent. Un `POST` supplémentaire ne garantit ni le remplacement ni la suppression de l'ancienne règle. | `PUT` et `DELETE` sur `/api/v1/admin/pricing/negotiated-prices/{id}` et `/api/v1/admin/pricing/customer-group-prices/{id}` (ou des URLs équivalentes documentées). |
| Chiffrage des lignes de devis | **Non** : aucun endpoint ne modifie `QuoteItemDto` ou `QuoteDto.items`. Le calcul local et l'export CSV sont les seules options honnêtes. | `PUT /api/v1/admin/quotes/{id}/items` (ou `PATCH /api/v1/admin/quotes/{id}`) acceptant les prix cibles, avec recalcul serveur. |
| Changement du groupe client | **Non de façon fiable** : `UserDto.customerGroup` existe, mais aucun endpoint administrateur ne cible un utilisateur. `PUT /api/v1/users` n'est pas documenté comme une mutation administrateur par `userId` ; l'utiliser serait une supposition. | `PATCH /api/v1/admin/users/{userId}/customer-group` ou `PUT /api/v1/admin/users/{userId}` avec `customerGroup`. |
| Statut KYB dans la liste | **Partiellement** : le statut est rafraîchi après `PATCH` et conservé en cache de session, mais la liste initiale reste à « en attente ». | Ajouter `kybStatus` à `UserDto`, ou exposer `GET /api/v1/admin/users/{userId}/company` / un endpoint de liste des profils sociétés. |

En résumé : les limites 1 à 3 sont des manques du contrat OpenAPI, pas des bugs de l'interface.
Elles ne peuvent pas être corrigées durablement sans évolution du backend. La limite 4 est
partiellement atténuée côté front, mais son état initial dépend aussi du backend.

Le détail du reste à faire côté backend — endpoints proposés, schémas, règles de validation,
codes d'erreur et critères d'acceptation — est documenté dans
[`BACKEND_TODO.md`](BACKEND_TODO.md).

## Validation effectuée

- `npm run api:generate` : OK (195 modèles, 60 services).
- `ng build --configuration production` : OK, TypeScript strict, sans erreur ni warning.
- `npm start` : serveur de développement accessible sur `http://localhost:4200`.
- Parcours démo disponible sans backend externe.

Le backend de production `https://tooraan.ddns.net:8888` n'était pas joignable depuis la machine de
développement ; les flux ont donc été validés contre le contrat OpenAPI et le backend de démonstration.

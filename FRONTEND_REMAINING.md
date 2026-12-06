# Frontend Angular — reste à faire

Cette liste couvre les écarts qui restent après l’implémentation des écrans B2B et les corrections récentes. Ne pas modifier manuellement les fichiers générés dans `src/app/api/`.

## P1 — Fonctionnalités à terminer

- [x] **Documents de conformité** : l’interface télécharge les fichiers via `mediaId` et affiche une erreur si celui-ci manque. Dès que le backend fournit des médias associés, valider le téléchargement des vrais fichiers pour les documents produit, variante et commande (nom de fichier et type MIME inclus).
- [x] **Quantités du panier** : le DTO panier ne permet pas toujours d’appliquer les MOQ/pas spécifiques à une variante. Afficher les contraintes retournées par le backend ou compléter le contrat et les modèles générés; présenter explicitement tout ajustement ou refus métier.
- [x] **Livraison** : remplacer les choix transporteur codés en dur dans le checkout par des offres calculées côté serveur. Les relais disponibles sont déjà récupérables; connecter aussi les tarifs et traiter les états chargement, erreur et absence d’offre.
- [x] **Configuration de production** : le mode démo doit rester désactivé en production. Confirmer l’URL API HTTPS, CORS navigateur et comportement d’authentification avec le backend réel avant le basculement.
- [x] **Prix groupe actif/inactif** : le formulaire Angular ne peut exposer `active` que lorsque le contrat OpenAPI à jour le décrit. Régénérer la couche API après publication du DTO backend, puis ajouter le contrôle au formulaire d’édition/création.

## P2 — Validation et qualité

- [ ] Tester les parcours principaux sur le backend réel : prix effectif par variante/quantité, création et modification d’un tarif, KYB, devis admin, checkout relais/PO, et téléchargements facture/documents. (Backend distant temporairement inaccessible depuis cet environnement.)
- [x] Ajouter des tests Angular pour le calcul MOQ/pas, l’annulation des appels de prix obsolètes, les téléchargements Blob et les formulaires admin. Il n’y avait pas de tests frontend dédiés au moment des dernières corrections.
- [x] Vérifier les erreurs API (dont 401/403/409/422) et confirmer que les écrans conservent une erreur visible plutôt que d’afficher un résultat de démonstration ou un état de succès.
- [x] Après régénération OpenAPI, exécuter `npm run api:generate` puis `npm run build:prod`; ne pas retoucher les fichiers générés à la main.
- [ ] Régénérer la couche API après publication du contrat backend corrigé pour actualiser les types MIME des exports. Cette étape n’a pas pu être lancée dans l’environnement courant : Node.js et npm ne sont pas installés.
- [ ] Régénérer les DTO et migrer les écrans de prix/panier/commande vers les propriétés `*Minor` et la devise ISO. Le backend conserve les champs décimaux dépréciés pendant la transition; la génération est bloquée tant que Node.js/npm ne sont pas disponibles.
- [ ] Régénérer le client OpenAPI après la pagination backend des tickets/messages, devis, commandes support/admin/modération, règles de tarification, inventaire, plannings de rapports et recherche utilisateur afin d’actualiser les nouvelles routes `.../page` et paramètres `page`/`size`/`sort`. Ne pas modifier manuellement les fichiers générés; Node.js/npm ne sont pas disponibles ici.
- [x] Envoyer automatiquement `Idempotency-Key` sur les mutations de commande/paiement/checkout/remboursement/stock, avec une clé UUID par requête logique.
- [x] Faire confirmer explicitement la vérification d’adresse et le désabonnement e-mail; le GET des liens n’effectue aucune mutation.
- [ ] Ajouter et exécuter un test/build Angular pour l’intercepteur d’idempotence dès que Node.js/npm sont disponibles.
- [ ] Tester les nouvelles pages de confirmation e-mail et de désabonnement (`npm test`, `npm run build:prod`) lorsque Node.js/npm seront installés.
- [ ] Régénérer les fonctions webhook après la mise à jour du contrat (header `X-Webhook-Secret` requis, query `secret` supprimé). Aucun appel à ces endpoints n’est utilisé par les composants Angular.

## Déjà corrigé dans les changements récents

- OperationIds générés de façon unique côté OpenAPI et accès aux fonctions génériques encapsulé dans des services métier.
- Pagination `page`, `size` et `sort` sérialisée séparément dans les appels HTTP.
- Téléchargements PDF/médias/exports conservés en `Blob`; validation TVA enregistrée avant l’appel VIES.
- Sécurité frontend alignée sur les règles backend et jetons Bearer envoyés correctement.
- Prix effectif rechargé pour les changements de variante et de quantité, avec annulation de la requête précédente.
- Téléchargements de factures et documents en Blob; plus de création de faux fichiers de conformité.
- Affichage de l’autoliquidation dans le checkout, du numéro PO, et transmission des données de relais/PO par la façade checkout.
- Interfaces admin pour modifier les prix, saisir les informations KYB, créer des devis et éditer quantités/prix de ligne.
- Erreur TypeScript `TS2322` du démonstrateur corrigée; l’agent a confirmé que le build de production passait. Aucun test Angular dédié n’était présent.

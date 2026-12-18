# Audit BlockTask — état de la plateforme et améliorations pour la production

*17 décembre 2026 — web (Angular), backend (Django) et mobile (Expo SDK 58).*

> **Mise à jour du 17/12, après corrections.** Les points qui relèvent du code sont traités :
> - **P0-2** : URL de l'API dans `eas.json` ;
> - **P0-1** : commande `upload_media_to_r2` prête (la création du bucket reste à faire) ;
> - **P1-1** à **P1-7**, **P1-9** et **P1-10**.
>
> Côté backend, 158 tests passent. Restent à faire de ton côté :
> - créer le bucket R2 et lancer l'envoi des médias ;
> - renseigner la clé Resend ;
> - passer Render sur une offre payante ;
> - faire tourner les secrets ;
> - brancher les vrais contrats Mobile Money ;
> - mettre en place Sentry et des tests de bout en bout (P1-8).
>
> L'audit détaillé des champs et de la logique par catégorie est dans `AUDIT_CATEGORIES_MISSIONS_2026-12-17.md`.

## 1. Synthèse

Fonctionnellement, la plateforme est riche :
- **4 rôles** : client, prestataire, entreprise, admin ;
- **88 écrans web** et une soixantaine d'écrans mobiles ;
- **le parcours complet** d'une mission : publication, financement en escrow, candidature ou sollicitation, caution, suivi GPS, preuves, validation, paiement et notation ;
- **un espace entreprise** avec équipes, affectations et paie ;
- **une administration** avec l'équivalent du CRUD de l'admin Django.

**Ce qui bloque une vraie mise en production :**
- l'infrastructure : images absentes, offre gratuite Render, e-mails non envoyés ;
- l'URL de l'API dans la configuration du build mobile ;
- quelques incohérences d'affichage (blockchain, devises, statuts).

| Couche | État | Note |
|---|---|---|
| Backend Django | API en ligne. Santé, base et Redis OK, escrow blockchain non configuré. 145 tests OK, 6 en échec (calcul `float × Decimal` dans l'escrow). | Correct, à fiabiliser |
| Web Angular | Build de production OK. Interface cohérente sur la landing, l'authentification et les missions des 3 rôles. Aucun test front. | Bon |
| Mobile Expo | Démarre, le bundle Android compile, TypeScript sans erreur. La configuration des builds EAS vise une mauvaise URL d'API. | Correct, à corriger avant tout APK |
| Hébergement | Offre gratuite Render : mise en veille et réveil d'environ 85 s, disque effacé à chaque déploiement, base gratuite limitée dans le temps. | Bloquant pour la prod |

## 2. Problèmes critiques (à traiter avant d'ouvrir au public)

### P0-1 — Aucune image ne s'affiche en production
- **Constat :** toutes les URL de médias (photos de profil, carrousel de la landing, logos, preuves, KYC) renvoient **404** sur `blocktask-backend-8v8r.onrender.com`. Testé sur 10 URL issues de `/api/config/landing/` : 10 en 404.
- **Cause :** la base a été importée depuis la machine locale, mais pas le dossier `backend/media/` (12 Mo). Il est exclu de Git et du build Docker, et le disque de Render est effacé à chaque déploiement. Le stockage Cloudflare R2 (variables `AWS_*`) n'est pas configuré, donc `USE_S3_STORAGE` vaut False.
- **Impact :** avatars vides, carrousel vide, preuves de mission et pièces KYC perdues à chaque redéploiement, alors que ce sont des preuves pour l'escrow.
- **À faire :**
  - créer un bucket R2 public (ou un domaine personnalisé) ;
  - renseigner `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_ENDPOINT_URL` et `AWS_S3_CUSTOM_DOMAIN` sur le backend **et** les workers ;
  - envoyer le contenu de `backend/media/` dans le bucket, en gardant les mêmes chemins.

### P0-2 — L'APK mobile appellerait un backend qui n'existe pas
- **Constat :** `mobile/eas.json` (profils `preview` et `production`) fixe `EXPO_PUBLIC_API_URL=https://blocktask-backend.onrender.com/api`. Le vrai backend est `https://blocktask-backend-8v8r.onrender.com/api`. `mobile/.env` contient aussi en commentaire une ancienne URL (`bloctaskmali.onrender.com`).
- **Impact :** tout APK ou build de store produit aujourd'hui ne pourrait ni se connecter ni s'inscrire.
- **Corrigé le 17/12/2026 :** les deux profils EAS pointent maintenant vers `blocktask-backend-8v8r.onrender.com`. À terme, utiliser un domaine personnalisé stable, par exemple `api.blocktask.ml`, pour ne plus dépendre du suffixe Render.

### P0-3 — Les e-mails ne partent pas en production
- **Constat :** `render.yaml` force `EMAIL_BACKEND=console`. Les e-mails sont seulement écrits dans les logs.
- **Impact :**
  - « Mot de passe oublié » affiche « un lien vient d'être envoyé », mais rien n'arrive : un utilisateur qui a oublié son mot de passe est bloqué ;
  - les notifications par e-mail (sollicitations, paiements) ne partent pas non plus.
- **À faire :** configurer `RESEND_API_KEY` (le service `email_service.py` sait déjà l'utiliser) avec un domaine expéditeur vérifié, puis retirer le backend console.

### P0-4 — Hébergement gratuit Render
- **Mise en veille :** le backend s'endort après 15 min ; le premier appel prend environ 85 s (mesuré). Sur mobile, l'utilisateur voit un chargement interminable ou une erreur réseau au premier lancement.
- **Base de données :** la base PostgreSQL gratuite **expire 30 jours après sa création**. Risque de perte totale des données (missions, paiements, réputation).
- **Workers Celery :** les services `blocktask-celery-worker` et `blocktask-celery-beat` du blueprint ne tournent pas sur l'offre gratuite. Les tâches planifiées (expiration des missions et des offres, remboursements automatiques) ne s'exécutent donc pas. **À vérifier dans le tableau de bord Render.**
- **À faire :**
  - passer au minimum le backend et la base en offre payante (Starter) ;
  - ou garder le backend éveillé et sauvegarder la base chaque jour ;
  - activer un worker Celery ou un cron.

### P0-5 — Secrets exposés à faire tourner
- Le token Expo (`EXPO_TOKEN`) et l'URL de la base Render, avec son mot de passe, ont été partagés en clair dans la conversation.
- **À faire :** révoquer le token sur expo.dev (Account settings → Access tokens) et changer le mot de passe de la base dans Render (le service le réinjecte via `DATABASE_URL`).

## 3. Problèmes importants (P1)

| # | Problème | Où | Recommandation |
|---|---|---|---|
| 1 | **6 tests backend en échec** sur l'escrow et le flux entreprise (`float * Decimal`) | `backend/apps/escrow/services` | Corriger le type (Decimal partout) : c'est le calcul de l'argent. <br>**✅ Corrigé : calcul en Decimal ; le blocage reprend la caution annoncée à l'acceptation ; profils de test complétés ; route `request-revision` ajoutée.** |
| 2 | **Blockchain affichée comme active alors qu'elle n'est pas configurée** : « Ancrage blockchain : fonds ancrés », « Voir la transaction », statut `funded` sur une mission terminée | Détail mission client et prestataire | Masquer ces éléments quand `/api/config/ready/` renvoie `blockchain_escrow: not_configured`, ou afficher « Escrow BlockTask (hors chaîne) ». Afficher des informations fausses sur l'argent détruit la confiance. <br>**✅ Corrigé : `blockchain_status` vidé et carte « Voir la transaction » masquée si aucun contrat escrow n'est configuré ; `blockchain_enabled` exposé par l'API.** |
| 3 | **Paiements Mobile Money en mode sandbox** (`MOBILE_MONEY_SANDBOX=true`) | Backend | Contrats et clés Orange Money / Moov / Wave, webhooks signés, réconciliation. Afficher clairement un bandeau « mode test » tant que c'est le cas. <br>**🟡 Bandeau « Mode test : paiements simulés » ajouté sur les écrans de paiement (flag `payments_sandbox`). Les vrais contrats restent à signer.** |
| 4 | **Connexion Google absente du web en prod** (`googleClientId: ''`) alors qu'elle existe sur mobile | `environment.prod.ts` | Renseigner le client ID web ou retirer le bouton partout pour rester cohérent. <br>**🟡 Le build Render injecte `GOOGLE_CLIENT_ID` s'il est défini sur le service frontend ; sans cette variable, le bouton reste masqué.** |
| 5 | **Dialogues natifs `confirm()` / `alert()`** (27 occurrences), par exemple « Annuler cette mission ? » | Web | Remplacer par une boîte de dialogue Material dans le style du site, avec texte explicite et bouton rouge. <br>**✅ Corrigé : 30 appels remplacés par `UiDialogService` (boîte aux couleurs du site, bouton rouge pour les actions risquées).** |
| 6 | **Jeton lu directement dans `localStorage`** dans 30 fichiers, en contournant l'intercepteur | Web | Centraliser dans l'intercepteur HTTP (rafraîchissement du jeton, déconnexion propre). Une page restée ouverte plus d'une heure fait aujourd'hui des erreurs 401 silencieuses. <br>**✅ Vérifié : l'intercepteur remplace déjà ces en-têtes par le jeton courant et rafraîchit sur 401. Seul « Bearer null » posait problème : il est maintenant supprimé.** |
| 7 | **Devise affichée de façon incohérente** : « FCFA » et « XOF » selon les pages | Web et mobile | Un seul format, par exemple « 15 000 FCFA », via un pipe ou une fonction partagée. <br>**✅ Corrigé : pipe `cur` et libellés « FCFA » partout (web, mobile, messages du serveur).** |
| 8 | **Aucun test front et aucune supervision** (pas de Sentry ou équivalent) | Web, mobile et backend | Sentry sur les trois couches, plus quelques tests de bout en bout (inscription → mission → paiement). |
| 9 | **Permissions Android en double et micro (`RECORD_AUDIO`) non justifié** | `mobile/app.json` | Dédupliquer et retirer le micro s'il ne sert pas : le Play Store le demande. <br>**✅ Corrigé : permissions dédupliquées et micro bloqué.** |
| 10 | **Expo pas à jour** : 58.0.19 → 58.1.4 et 18 paquets | Mobile | `npx expo install --check` avant le premier build de store. <br>**✅ Corrigé : Expo 58.1.4 et RN 0.88.2. Ajout de `expo-document-picker`, utilisé mais absent de `package.json` (le build EAS aurait échoué).** |

## 4. Audit par rôle

### Client (particulier qui commande)

| | Web | Mobile | Backend |
|---|---|---|---|
| Fonctions | Accueil, catalogue, publication en plusieurs étapes, mes missions, détail avec suivi de l'escrow, offres et candidatures, négociations, suivi GPS, sollicitations envoyées, paiements, litiges, profil | Accueil, explorer, créer une mission, missions, détail, offres, prestataires, suivi, paiements, litiges, notation | Missions, offres, escrow, preuves, réputation, litiges, notifications |
| Mise en forme | Liste refaite (bande de statut, KPI à icônes, bouton pilule). Détail riche : chronologie, « Où est votre argent » | Onglets cohérents | — |

**Améliorations UX :**
- **Le premier lancement doit fonctionner** : il dépend du P0-4. Ajouter un écran « Le serveur se réveille… » plutôt qu'une erreur.
- **Formulaire de création** (3 800 lignes) : sauvegarder le brouillon automatiquement, montrer une estimation du prix et des frais avant paiement, et pré-remplir l'adresse avec la position GPS.
- **Validation du travail** : notifier au moment où les preuves sont soumises, et expliquer simplement le délai de validation automatique.
- **Messages vides** : pour un nouveau client, guider en 3 étapes (publier, payer, valider).

### Prestataire

| | Web | Mobile | Backend |
|---|---|---|---|
| Fonctions | Accueil, catalogue, missions disponibles avec filtres (distance, budget, catégorie), mes missions, sollicitations, négociations, suivi GPS, revenus, caution, réputation, litiges, entreprises, appels à candidature, invitations, profil professionnel | Onglet « Disponibles », missions, caution, revenus, réputation, appels, invitations, KYC, suivi | Candidatures, cautions, preuves géolocalisées, réputation calculée |
| Mise en forme | « Mes missions » refaite : cartes par statut, minuteur, retard en rouge, progression, caution requise, actions en pilule, historique en lignes | — | — |

**Améliorations UX :**
- **Missions disponibles vides en local**, faute de mission financée : en prod, ajouter des alertes (notification push) quand une mission correspond à ses catégories et à sa zone.
- **Revenus** : un graphique mensuel et le détail des frais de plateforme par mission.
- **Preuves** : file d'envoi hors ligne sur mobile (photos envoyées quand le réseau revient). C'est essentiel sur le terrain.
- **Caution** : expliquer avant l'acceptation combien sera bloqué et quand ce sera rendu.

### Entreprise

| | Web | Mobile | Backend |
|---|---|---|---|
| Fonctions | Vue d'ensemble, rapports, missions commandées et reçues, marché, catalogue collectif, attribution, sollicitations, interventions en direct, collaborateurs, équipes, recrutement, invitations, trésorerie, paiements, rémunérations, caution, litiges, profil | Employés, équipes, affectations, paie, appels, invitations, profil entreprise | Entreprises, employés, affectations, paie |
| Mise en forme | Page Missions refaite (statistiques qui filtrent, cartes par statut, timeline du trajet, budget) | — | — |

**Améliorations UX :**
- **Menu très long** (22 entrées) : regrouper par tâches (Missions / Équipe / Finance) avec des sous-onglets, et masquer ce qui n'est pas encore utilisé.
- **Exports** : CSV ou PDF des missions, de la paie et des factures, utiles pour la comptabilité.
- **Rôles internes** : un gestionnaire peut affecter des missions, un comptable voit la finance.

### Administrateur

| | Web | Backend |
|---|---|---|
| Fonctions | Vue d'ensemble, statistiques, utilisateurs, KYC, entreprises, missions, litiges, cautions et ledger, escrow et transactions, catégories, paramètres, **base de données** (CRUD complet de l'admin Django, ajouté aujourd'hui) | API `/api/admin-data/` réservée au staff, historique des modifications |

**Améliorations UX :**
- **Tableau de bord** des alertes : litiges ouverts, KYC en attente, paiements bloqués depuis plus de X jours.
- **Journal d'audit** visible : qui a validé, remboursé ou banni.
- **Double validation** pour les remboursements et les libérations manuelles de fonds.

## 5. Mobile — points spécifiques

- **Démarrage :** `npm run start:lan` avec l'API Render. Le bundle Android est généré sans erreur (8,3 Mo) et TypeScript ne signale aucune erreur.
- **Réseau :** les scripts `start` utilisent `--offline` par défaut. Pour tester avec le compte Expo, utiliser `start:lan` (même Wi-Fi) ou `start:tunnel`.
- **Avant le Play Store :**
  - corriger `eas.json` (P0-2) ;
  - mettre à jour Expo ;
  - nettoyer les permissions ;
  - écrire une politique de confidentialité accessible par URL (l'écran `privacy` existe déjà) ;
  - préparer les captures et l'icône adaptative.
- **UX terrain :**
  - mode hors ligne pour les preuves et le GPS ;
  - bannière réseau (`NetworkBanner` existe déjà) ;
  - taille des boutons d'au moins 44 px ;
  - économie de batterie pour le suivi GPS (fréquence adaptative).

## 6. Web — ce qui a été amélioré aujourd'hui

- **Landing :** cartes services, missions, prestataires et entreprises refaites ; fenêtres « Voir tous » ; rechargement automatique si un fichier de l'application manque après un déploiement.
- **Authentification :** carte avec badge, icônes dans les champs, choix du rôle, jauge de mot de passe, garanties ; texte de vérification d'e-mail corrigé.
- **Missions entreprise, prestataire et client :** même langage visuel (bandes de statut, statistiques qui filtrent, boutons pilule).
- **Détails de mission :** le statut de la fiche contact n'est plus figé sur « mission en cours », la photo passe par l'URL média, et la fiche contact comme les exigences sont plus lisibles.
- **Admin :** explorateur « Base de données » avec le CRUD complet.

## 7. Plan d'action proposé

| Ordre | Action | Effort |
|---|---|---|
| 1 | Révoquer le token Expo, changer le mot de passe de la base | 10 min |
| 2 | Configurer R2 et y envoyer `backend/media/` | 1 h |
| 3 | ~~Corriger l'URL d'API dans `eas.json`~~ (fait) | — |
| 4 | Configurer Resend (e-mails) | 30 min |
| 5 | Passer le backend et la base en offre payante, activer Celery, sauvegardes quotidiennes | 30 min (+ coût) |
| 6 | Corriger les 6 tests escrow (`Decimal`) | 1 à 2 h |
| 7 | Masquer les éléments blockchain non configurés | 1 h |
| 8 | Dialogues de confirmation, devise unique, intercepteur de jeton | ½ journée |
| 9 | Sentry, plus 3 tests de bout en bout | ½ journée |
| 10 | Mode hors ligne des preuves sur mobile, notifications push des nouvelles missions | 2 à 3 jours |

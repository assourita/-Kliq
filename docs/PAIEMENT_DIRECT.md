# Mode paiement direct (`PAYMENT_MODE=direct`)

BlockTask peut fonctionner de deux façons, choisies par une variable d'environnement du serveur :

| `PAYMENT_MODE` | Fonctionnement |
| --- | --- |
| `escrow` (défaut) | Comportement historique : le client paie à la création, l'argent est bloqué en séquestre, le prestataire ou l'entreprise dépose une caution, la plateforme prélève sa commission. |
| `direct` | Mise en relation seule : la mission est publiée sans paiement, aucune caution n'est demandée, et le client paie le prestataire directement (espèces, Orange Money, Moov Money) à la fin. |

Sans la variable, rien ne change : le serveur reste en `escrow`.

## Activer le mode direct

Sur un service de test séparé (recommandé, avec sa propre base de données) :

```
PAYMENT_MODE=direct
```

Le site web et l'application mobile lisent le mode via `GET /api/config/market-config/` (champ `payment_mode`) et s'adaptent seuls.

## Ce qui change en mode direct

- Création de mission : pas d'étape « Paiement ». La mission est publiée immédiatement (statut interne `funded`, affiché « Publiée ») et l'attribution directe à un prestataire fonctionne comme avant.
- Acceptation : aucune caution. La mission peut démarrer tout de suite (bouton « Démarrer la mission » pour le prestataire, affectation d'un employé pour l'entreprise).
- Validation : aucun versement ni séquestre n'est créé.
- Paiement : le client déclare « J'ai payé » (`POST /api/missions/{id}/declare-payment/` avec `method` = `cash`, `orange_money`, `moov_money` ou `other`), puis le prestataire confirme « Paiement reçu » (`POST /api/missions/{id}/confirm-payment-received/`). Le champ `direct_payment_status` vaut `none`, `declared` ou `confirmed`.
- Menus : les entrées Paiements, Caution, Cautions & registre et Escrow & transactions sont masquées.
- Blockchain et bandeau « mode test des paiements » : désactivés.

Le code du séquestre, des cautions et de la blockchain reste en place et sert toujours en mode `escrow`.

## Confiance (semaine 2)

En mode direct, la confiance remplace l'argent bloqué :

- **Identité** : un prestataire ou une entreprise doit avoir son KYC validé par un administrateur pour accéder aux missions, quel que soit le réglage « KYC requis » des paramètres. Un client n'a besoin que d'un numéro de téléphone vérifié ; la pièce d'identité reste facultative.
- **Avis** : client et prestataire (ou entreprise) se notent après une mission terminée. Un avis n'est publié qu'une fois les deux parties notées, ou au bout de 7 jours (double aveugle). Le prestataire voit la note moyenne du client sur la fiche de la mission.
- **Badge « Vérifié »** : attribué automatiquement quand l'identité et le téléphone sont vérifiés, qu'au moins 3 missions sont terminées, que la note moyenne est d'au moins 4/5 et qu'aucune sanction n'a été reçue depuis 90 jours. Il est retiré dès qu'une condition n'est plus remplie. Il s'affiche sur le profil, les candidatures et les suggestions, et donne un bonus dans le classement. Le prestataire voit son avancement sur la page Réputation.

Après le déploiement, puis chaque jour :

```
python manage.py refresh_verified_badges
```

## Signalements et sanctions (semaine 3)

Disponibles dans les deux modes. Depuis la page d'une mission, chaque partie peut signaler l'autre (`POST /api/reports/`, multipart : `reported_user_id`, `reason`, `description` de 20 caractères minimum, `mission_id`, `evidence` facultative de 10 Mo maximum). Motifs : travail non fait, client qui ne paie pas, absence, comportement, fraude, faux profil, autre.

- Un impayé ne peut être signalé que par le prestataire, sur une mission terminée depuis au moins 72 h et dont le paiement n'a pas été confirmé.
- La personne signalée voit le signalement mais pas son auteur.
- L'administrateur traite les signalements sur la page Signalements (`POST /api/reports/{id}/review/`, puis `POST /api/reports/{id}/decide/` avec `founded` et `note`).
- Sanction graduée selon le nombre de signalements fondés : 1er avertissement, 2e suspension de 7 jours (accès bloqué, statut `suspended`), 3e fermeture du compte. Chaque sanction crée une pénalité de réputation, qui retire aussi le badge « Vérifié ».

## Abonnements, mises en avant et quota (semaine 3)

Seulement en mode direct. BlockTask encaisse ces montants via Jɛmɛnipay (ou le simulateur) pour son propre compte ; aucun argent de mission ne transite.

| Offre | Prix par défaut | Durée | Variable |
|---|---|---|---|
| Prestataire Pro | 3 000 FCFA | 30 jours | `PRICE_PROVIDER_PRO` |
| Entreprise | 15 000 FCFA | 30 jours | `PRICE_ENTERPRISE_PRO` |
| Mise en avant d'une mission | 1 000 FCFA | 3 jours | `PRICE_MISSION_BOOST` |
| Mise en avant du profil | 1 500 FCFA | 7 jours | `PRICE_PROFILE_BOOST` |

- Sans abonnement, un prestataire ou une entreprise a 5 candidatures gratuites par mois (`FREE_APPLICATIONS_PER_MONTH`), offres commerciales comprises. Au-delà, la candidature est refusée avec le code `quota_reached`.
- Une mission mise en avant apparaît en tête des missions disponibles. Un profil mis en avant gagne 10 points dans les suggestions.
- Un renouvellement commence à la fin de la période en cours.
- API : `GET /api/subscriptions/offers/`, `GET|POST /api/subscriptions/purchases/` (`kind`, `mission_id`, `phone_number`, `operator`), `POST /api/subscriptions/purchases/{id}/sync/`. Le webhook Jɛmɛnipay existant active l'achat à la confirmation.

## Commandes catalogue

En mode direct, une commande catalogue ne crée ni caution ni commission prévisionnelle. Le client paie le prestataire à la fin, comme pour une mission classique.

## Finitions (semaine 4)

- Textes et écrans : accueil, connexion, inscription, tableaux de bord (client, prestataire, entreprise, admin), missions disponibles, sollicitations, offres, litiges, profil et aide n'évoquent plus l'escrow ni la caution en mode direct. Le tableau de bord admin affiche les revenus (abonnements et mises en avant) et les signalements à traiter (`GET /api/subscriptions/admin-summary/`).
- Finances : en mode direct, l'aperçu financier ne calcule ni commission ni caution (offres, négociations, catalogue).
- Litiges : en mode direct, la décision admin fixe seulement l'issue de la mission (« client gagne » = annulée, sinon terminée), sans mouvement d'argent.
- CGU, FAQ et conseils de sécurité propres au paiement direct (web et mobile). Les CGU restent une version provisoire à faire relire par un juriste.
- Tests : `tests/test_direct_e2e.py` rejoue tout le parcours par l'API ; `e2e/paiement-direct/` le rejoue dans un navigateur.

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

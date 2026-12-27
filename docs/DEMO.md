# Données de démonstration Kliq

Pour remplir une base vide avec des comptes et des missions réalistes (Bamako) :

```bash
cd backend
python manage.py seed_kliq_demo          # crée ou met à jour les données
python manage.py seed_kliq_demo --reset  # efface puis recrée les missions de démo
```

La commande peut être relancée sans créer de doublons. Elle charge aussi les catégories si la base n'en a pas.

## Mot de passe

Tous les comptes de démo partagent le même mot de passe. Il vient, dans cet ordre :

1. de l'option `--password` ;
2. de la variable d'environnement `KLIQ_DEMO_PASSWORD` ;
3. sinon de la constante `DEFAULT_PASSWORD` dans
   `backend/apps/common/management/commands/seed_kliq_demo.py`.

**Ne lancez jamais cette commande en production sans `--password` ou `KLIQ_DEMO_PASSWORD`.**

## Comptes

| Rôle | E-mail | Quartier |
|---|---|---|
| Administrateur | admin@kliq.app | — |
| Client | awa.toure@demo.kliq.app | Hamdallaye ACI 2000 |
| Client | ibrahim.keita@demo.kliq.app | Badalabougou |
| Client | mariam.diallo@demo.kliq.app | Kalaban Coura |
| Prestataire (plomberie) | moussa.diarra@demo.kliq.app | Lafiabougou |
| Prestataire (ménage) | fatoumata.kone@demo.kliq.app | Magnambougou |
| Prestataire (électricité) | adama.traore@demo.kliq.app | Sogoniko |
| Prestataire | aminata.sangare@demo.kliq.app | Niarela |
| Prestataire | seydou.coulibaly@demo.kliq.app | Missira |

Les prestataires sont vérifiés et ont un moyen de paiement Mobile Money enregistré.

## Missions

22 missions couvrent tous les états : 12 terminées et payées (avec avis), une terminée non payée,
une avec paiement déclaré en attente de confirmation, puis des missions en cours, acceptées,
soumises et publiées. Elles alimentent les **tarifs indicatifs** et permettent d'ouvrir des **reçus**.

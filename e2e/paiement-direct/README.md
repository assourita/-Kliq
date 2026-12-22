# Parcours navigateur — paiement direct

Vérifie, dans un vrai navigateur, le site en mode `PAYMENT_MODE=direct` : accueil, CGU,
tableaux de bord, fiche mission (« J'ai payé », « Signaler »), signalement d'un impayé,
abonnement Pro (simulateur), tableau de bord admin et décision sur le signalement.

Prérequis : PostgreSQL, l'environnement Python du backend, `npm ci` dans `frontend/`,
et Playwright avec Chromium.

```bash
# 1. Base dédiée + données de démo (comptes awa@demo.ml, moussa@demo.ml, admin@demo.ml, mot de passe Demo12345!)
createdb blocktask_e2e
cd backend
export DB_NAME=blocktask_e2e PAYMENT_MODE=direct PAYMENT_GATEWAY=simulated
python manage.py migrate
python manage.py shell < ../e2e/paiement-direct/seed.py   # affiche « ok <id de la mission> »
python manage.py runserver 127.0.0.1:8000 &

# 2. Site (build de développement, qui appelle http://localhost:8000/api)
cd ../frontend
npx ng build --configuration development
node ../e2e/paiement-direct/serve-spa.js dist/blocktask &

# 3. Parcours (captures dans ./captures)
node ../e2e/paiement-direct/parcours.js <id de la mission>
```

Le script est fait pour une base neuve : les sanctions s'accumulent d'un passage à l'autre
(au 3e passage, la cliente de démo est suspendue puis bannie, ce qui est le comportement attendu).

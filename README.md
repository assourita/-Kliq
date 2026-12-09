# BlockTask

Plateforme hybride de délégation de tâches physiques entre particuliers et entreprises — paiements Mobile Money, escrow blockchain, KYC et suivi GPS en temps réel.

**Marché cible (phase 1)** : Mali — FCFA, NINA, Orange Money / Moov Money, Bamako. Extension UEMOA prévue.

| Web (Angular) | Mobile (Expo) | API (Django) | Blockchain (Solidity) |
|:---:|:---:|:---:|:---:|
| Client · Prestataire · Entreprise · Admin | iOS & Android | REST + WebSockets | Escrow · Réputation · Litiges |

---

## Sommaire

- [Architecture](#architecture)
- [Fonctionnalités](#fonctionnalités)
- [Démarrage rapide](#démarrage-rapide)
- [Configuration](#configuration)
- [Tests](#tests)
- [Déploiement](#déploiement)
- [Technologies](#technologies)
- [Roadmap](#roadmap)

---

## Architecture

```
blocktask/
├── backend/                 # Django REST API + WebSockets
│   ├── apps/
│   │   ├── users/           # Auth JWT, KYC, rôles doubles, entreprises
│   │   ├── missions/        # Missions, candidatures, sollicitations, catégories
│   │   ├── escrow/          # Cautions, blockchain, sync événements
│   │   ├── payments/        # Mobile Money (Orange / Moov)
│   │   ├── reputation/      # Score algorithmique 0–100
│   │   ├── disputes/        # Litiges et arbitrage
│   │   ├── tracking/        # GPS temps réel (Channels)
│   │   ├── proofs/          # Photos, QR, signatures
│   │   ├── enterprises/     # Employés, affectations B2B
│   │   ├── notifications/   # Push, email, in-app
│   │   ├── analytics/       # Statistiques
│   │   └── common/          # Config marché Afrique, paramètres plateforme
│   ├── tests/               # Pytest (flux MVP, KYC, entreprise…)
│   └── manage.py
│
├── frontend/                # Angular 17 — application web
│   └── src/app/features/
│       ├── client/          # Création missions, paiements, litiges
│       ├── provider/        # Missions, caution, preuves, revenus
│       ├── enterprise/      # Employés, finances, sollicitations
│       ├── admin/           # KYC, utilisateurs, blockchain
│       └── landing/         # Page publique, annuaire prestataires
│
├── mobile/                  # React Native / Expo SDK 52
│   ├── app/                 # Écrans Expo Router (tabs + stacks)
│   └── src/api/             # Client HTTP, auth, missions, sollicitations
│
└── smart-contracts/         # Solidity ^0.8.20 (Sepolia)
    ├── EscrowContract.sol
    ├── ReputationContract.sol
    └── LitigationContract.sol
```

### Flux métier principal

```mermaid
flowchart LR
    A[Création mission] --> B[Financement escrow / MM]
    B --> C[Candidature ou sollicitation]
    C --> D[Dépôt caution prestataire]
    D --> E[Exécution + GPS + preuves]
    E --> F[Validation client]
    F --> G[Paiement + réputation]
```

---

## Fonctionnalités

### Authentification & profils

- Inscription / connexion JWT avec refresh token rotatif
- Connexion Google, réinitialisation mot de passe, vérification email
- Rôles doubles : un compte peut être **client** et **prestataire**
- KYC (NINA, pièce d'identité, selfie) avec revue admin
- Complétion de profil guidée avant accès plateforme
- Profils publics prestataires et entreprises (landing)

### Missions

- 40+ catégories avec **règles métier** (caution, exigences, valeur marchandise)
- Workflow complet : création → financement → candidature → caution → exécution → validation
- **Sollicitations** : client ou entreprise invite un prestataire spécifique
- Candidatures, assignation employé (entreprise), expiration automatique
- Aperçu caution dynamique selon catégorie et budget
- Géolocalisation et missions disponibles à proximité

### Paiements & cautions

- **Mobile Money** (Orange Money, Moov Money) — sandbox et production
- Alimentation caution via débit MM (pas de crédit manuel)
- Escrow hybride : base de données + smart contracts Ethereum
- Historique paiements, finances entreprise, revenus prestataire

### Preuves, suivi & confiance

- Upload photos / vidéos, signatures, validation QR
- Tracking GPS temps réel (WebSocket)
- Système de réputation (score, niveaux Bronze → Platine)
- Litiges avec preuves et arbitrage admin
- Évaluations post-mission

### Espaces utilisateurs

| Espace | Principales actions |
|--------|---------------------|
| **Client** | Créer missions, solliciter, payer, suivre GPS, valider, noter |
| **Prestataire** | Postuler, déposer caution, exécuter, soumettre preuves, revenus |
| **Entreprise** | Gérer employés, missions reçues, finances, sollicitations B2B |
| **Admin** | KYC, utilisateurs, litiges, blockchain, analytics, paramètres |

### Applications

| Plateforme | Stack | État |
|------------|-------|------|
| **Web** | Angular 17 + Material | MVP fonctionnel |
| **Mobile** | Expo 52 + TypeScript | MVP fonctionnel (client, prestataire, entreprise) ; APK en cours de génération |
| **API** | Django 4.2 + DRF + Channels | MVP fonctionnel |
| **Contrats** | Solidity + Sepolia | Déployés (testnet) |

---

## Démarrage rapide

### Prérequis

- Python 3.11+
- Node.js 18+
- Redis (WebSockets, optionnel en dev)
- PostgreSQL (optionnel — SQLite par défaut)
- Expo Go (pour tester le mobile)

### 1. Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# Linux / macOS
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env          # puis éditez les variables
python manage.py migrate
python manage.py createsuperuser
# ASGI requis pour le GPS temps réel (WebSocket). Alternative HTTP seule :
# python manage.py runserver 0.0.0.0:8000
daphne -b 0.0.0.0 -p 8000 config.asgi:application
# Windows : .\run_asgi.ps1
```

> Utilisez `0.0.0.0:8000` pour que le mobile (émulateur ou téléphone) puisse joindre l'API.
> Sans Daphne/ASGI, le suivi GPS bascule automatiquement sur le polling REST (toutes les 10 s).

**Utilisateurs de test** (optionnel) :

```bash
python create_test_users.py
```

### 2. Frontend web

```bash
cd frontend
npm install
ng serve
```

Application disponible sur `http://localhost:4200`.

### 3. Application mobile

```bash
cd mobile
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://VOTRE_IP:8000/api
npm start
```

| Environnement | URL API par défaut |
|---------------|-------------------|
| Android émulateur | `http://10.0.2.2:8000/api` |
| iOS simulateur | `http://localhost:8000/api` |
| Téléphone physique | `http://192.168.x.x:8000/api` (IP locale du PC) |

Scannez le QR code avec **Expo Go** (SDK 52) ou lancez `npm run android` / `npm run ios`.

### 4. Docker (optionnel)

```bash
docker compose up --build
```

Services : backend `8000`, frontend `4200`, PostgreSQL `5432`, Redis `6379`.

---

## Configuration

Copiez `backend/.env.example` vers `backend/.env`. Variables principales :

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | Clé secrète Django |
| `REDIS_URL` | Redis pour WebSockets |
| `ETHEREUM_RPC_URL` | RPC Sepolia (Alchemy / Infura) |
| `ESCROW_CONTRACT_ADDRESS` | Adresse contrat escrow déployé |
| `MOBILE_MONEY_SANDBOX` | `true` pour les tests sans vrai débit |
| `ORANGE_MONEY_*` / `MOOV_MONEY_*` | Identifiants opérateurs |
| `RESEND_API_KEY` / `SENDGRID_API_KEY` | Envoi d'emails |
| `FRONTEND_URL` | URL du frontend (liens email) |

Voir aussi `mobile/.env.example` pour l'URL de l'API mobile.

### Google Maps (suivi GPS & cartes)

Activez **Maps JavaScript API**, **Directions API**, **Places API** et **Geocoding API** dans [Google Cloud Console](https://console.cloud.google.com/), puis utilisez **la même clé** :

| Fichier | Variable |
|---------|----------|
| `frontend/src/environments/environment.ts` | `googleMapsApiKey` |
| `mobile/.env` | `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` |
| `backend/.env` | `GOOGLE_MAPS_API_KEY` (autocomplete mobile + géocodage à la création mission) |

Restreignez la clé (référents HTTP `http://localhost:4200`, apps Android/iOS si besoin). Sans clé, le web et le mobile basculent sur OpenStreetMap / Leaflet en secours.

---

## Tests

```bash
cd backend
pytest
```

Suites disponibles :

- `test_mvp_flow.py` — parcours bout-en-bout MVP
- `test_dual_roles.py` — rôles client / prestataire
- `test_enterprise_flow.py` — flux entreprise
- `test_mission_expiry.py` — expiration missions
- `test_profile_completion.py` — complétion profil / KYC

---

## Déploiement

### Render (recommandé pour démo / MVP)

Un blueprint `render.yaml` est fourni pour déployer automatiquement :

- **Backend Django** (Web Service Docker)
- **Frontend Angular** (Static Site)
- **PostgreSQL** (managed)
- **Redis** (WebSocket + Celery)

**Étapes :**

1. Push ce repo sur GitHub (déjà fait : `https://github.com/assourita/BloctaskMali`).
2. Sur [render.com](https://render.com), clique **New Blueprint** → connecte le repo.
3. Renseigne les variables d'environnement manquantes dans le dashboard :
   - `DJANGO_SECRET_KEY` (clé longue et aléatoire)
   - `API_URL` / `WS_URL` : URLs du backend Render (`https://blocktask-backend.onrender.com/api` et `wss://blocktask-backend.onrender.com/ws`)
   - `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` : URL du frontend Render (`https://blocktask-frontend.onrender.com`, `https://blocktask-backend.onrender.com`)
   - `ETHEREUM_RPC_URL` + adresses des contrats Sepolia
   - `GOOGLE_CLIENT_ID` (optionnel)
   - `MOBILE_MONEY_SANDBOX=true` pour la démo sans vrai débit
   - **Email** pour la vérification à l’inscription (choisir **une** option) :

     **Option A — Resend (recommandé sur Render, gratuit)**  
     Gmail SMTP est souvent **bloqué ou très lent** depuis les serveurs Render (timeout Gunicorn).  
     1. Compte gratuit : https://resend.com → API Keys  
     2. Sur Render :
        - `RESEND_API_KEY` = `re_...`
        - `DEFAULT_FROM_EMAIL` = `BlockTask <onboarding@resend.dev>` (ou ton domaine vérifié)
        - laisser `SENDGRID_API_KEY` vide
        - `EMAIL_BACKEND` peut rester SMTP (ignoré si Resend est défini)

     **Option B — Gmail SMTP (local / si Resend indisponible)**  
     1. 2FA : https://myaccount.google.com/signinoptions/two-step-verification  
     2. App password : https://myaccount.google.com/apppasswords  
     3. Sur Render : `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` = même Gmail, `EMAIL_TIMEOUT=8`

     **Option C — Brevo SMTP** : `EMAIL_HOST=smtp-relay.brevo.com` + identifiants SMTP Brevo.
4. Clique **Apply** — Render provisionne la base, Redis, backend puis frontend.
5. Crée un super-utilisateur depuis le shell du service backend :

```bash
python manage.py createsuperuser
```

Test local SMTP :

```bash
cd backend
# renseigner EMAIL_HOST_USER / EMAIL_HOST_PASSWORD / DEFAULT_FROM_EMAIL dans .env
# ou RESEND_API_KEY pour Resend
python manage.py send_test_email vous@gmail.com
```

### Railway

Le projet est également configuré pour **Railway** (`railway.json`) avec collectstatic au runtime.

### Smart contracts

Voir `smart-contracts/DEPLOY_SEPOLIA.md` et `smart-contracts/README_MALI.md`.

Après déploiement des contrats :

```bash
python update_contracts.py
```

---

## Technologies

| Couche | Technologies |
|--------|-------------|
| **Backend** | Django 4.2, DRF, SimpleJWT, Channels, Web3.py, Celery, Redis |
| **Frontend** | Angular 17, Angular Material, RxJS, Leaflet, Chart.js |
| **Mobile** | Expo 52, React Native, Expo Router, TypeScript |
| **Blockchain** | Solidity ^0.8.20, OpenZeppelin, Sepolia testnet |
| **Paiements** | Orange Money, Moov Money (API REST) |
| **Base de données** | PostgreSQL + PostGIS (prod), SQLite (dev) |

---

## Roadmap

### En cours / à renforcer

- [ ] Notifications push Firebase (config `FIREBASE_CREDENTIALS_PATH` en prod)
- [ ] Tests E2E Cypress (web)
- [ ] Audit sécurité smart contracts
- [ ] Extension marchés UEMOA (Sénégal, Côte d'Ivoire…) — config préparée dans `africa_config.py`
- [ ] Génération APK mobile installable (Android Studio / Gradle) — en cours

### BlockTask 2.0 — Phase 7 (industrialisation)

- [x] Health + readiness (`/api/config/health/`, `/api/config/ready/`)
- [x] Hardening prod (HSTS, cookies Secure, rate limiting)
- [x] Expiration auto offres / négociations (Celery Beat)
- [x] Analytics marketplace admin
- [x] Guide ops : [`docs/PHASE7_OPS.md`](docs/PHASE7_OPS.md)

### Réalisé (MVP)

- [x] Auth JWT, Google, reset password, vérification email, **2FA TOTP**
- [x] KYC avec revue admin et blocage plateforme
- [x] Missions, candidatures, sollicitations, catégories avec règles
- [x] Cautions via Mobile Money (sandbox sans frais)
- [x] GPS temps réel (WebSocket)
- [x] Preuves (photo, QR, signature) + **analyse automatique**
- [x] Litiges et réputation
- [x] **Chat mission** (client ↔ prestataire, web + mobile)
- [x] Espaces client, prestataire, entreprise, admin (web)
- [x] Application mobile Expo (client, prestataire, **entreprise**)
- [x] Intégration blockchain Sepolia + **sync Celery**
- [x] **CI GitHub Actions** (pytest + build Angular)
- [x] Tests pytest flux métier

---

## Licence

MIT License — voir le fichier [LICENSE](LICENSE) pour plus de détails.

---

> **Note** : Projet à visée éducative et prototype. Un audit de sécurité complet est requis avant toute mise en production.

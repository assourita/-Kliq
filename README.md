# Kliq

Kliq met en relation des clients et des prestataires de services près de chez eux (ménage, plomberie, électricité, livraison…). **Pas de séquestre, pas de caution, pas de blockchain** : la mission est publiée gratuitement et le client paie le prestataire directement à la fin, en espèces ou par Mobile Money.

**Marché (phase 1)** : Mali — FCFA, Orange Money / Moov Money, Bamako.

| Web (Angular) | Mobile (Expo) | API (Django) |
|:---:|:---:|:---:|
| Client · Prestataire · Entreprise · Admin | iOS & Android | REST + WebSockets |

---

## Comment Kliq gagne de l'argent

Le paiement des missions se fait hors de la plateforme. Kliq vit de :

- **Abonnement Prestataire Pro** et **Entreprise Pro** (candidatures illimitées, badge Pro) ;
- **Mises en avant** d'une mission ou d'un profil ;
- un quota gratuit de candidatures par mois pour les prestataires.

La confiance repose sur le badge vérifié (KYC), les avis en double aveugle, la note des clients et les signalements avec sanctions graduées. Le détail est dans [docs/PAIEMENT_DIRECT.md](docs/PAIEMENT_DIRECT.md).

---

## Démarrage rapide

### Prérequis

- Python 3.11+, Node.js 18+, PostgreSQL
- Redis (WebSockets, optionnel en dev)
- Expo Go sur le téléphone

### 1. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows  (Linux/macOS : source venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env             # puis éditez les variables (DB_NAME=kliq)
python manage.py migrate
python apps/missions/create_categories.py
python manage.py createsuperuser
python manage.py runserver 0.0.0.0:8000
```

### 2. Web

```bash
cd frontend
npm install
ng serve
```

### 3. Mobile

```bash
cd mobile
npm install
cp .env.example .env             # EXPO_PUBLIC_API_URL=http://IP_DU_PC:8000/api
npm start
```

Scannez le QR code avec **Expo Go**. Le téléphone doit être sur le même Wi-Fi que le PC.

---

## Données de démonstration

`python manage.py seed_kliq_demo` (dans `backend/`) crée un administrateur, 3 clients, 5 prestataires
vérifiés et 22 missions. Liste des comptes et origine du mot de passe : [docs/DEMO.md](docs/DEMO.md).

## Configuration utile

| Variable | Rôle | Défaut |
|---|---|---|
| `PAYMENT_MODE` | `direct` (Kliq) ou `escrow` (ancien fonctionnement, encore présent dans le code) | `direct` |
| `PRICE_PROVIDER_PRO` | Abonnement prestataire, FCFA / 30 jours | `3000` |
| `PRICE_ENTERPRISE_PRO` | Abonnement entreprise, FCFA / 30 jours | `15000` |
| `PRICE_MISSION_BOOST` | Mise en avant d'une mission, FCFA / 3 jours | `1000` |
| `PRICE_PROFILE_BOOST` | Mise en avant d'un profil, FCFA / 7 jours | `1500` |

---

## Tests

```bash
cd backend
pytest -q tests
```

Parcours navigateur de bout en bout : voir [e2e/paiement-direct/README.md](e2e/paiement-direct/README.md).

---

## Origine

Kliq est issu du projet BlockTask (version avec séquestre), dont il a été séparé en décembre 2026. Le code du séquestre est encore présent mais désactivé par défaut ; il pourra être retiré progressivement.

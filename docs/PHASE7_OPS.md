# BlockTask 2.0 — Phase 7 Industrialisation

Guide ops pour durcir et opérer la plateforme après les phases métier 1–6.

## Santé

| Endpoint | Usage |
|----------|--------|
| `GET /api/config/health/` | Liveness (DB) — health check Render |
| `GET /api/config/ready/` | Readiness (DB + Redis si Channels Redis) |

Exemple Render : `healthCheckPath: /api/config/health/`

## Sécurité (prod, `DEBUG=false`)

Activé automatiquement :

- Cookies `Secure`, HSTS, `X-Frame-Options: DENY`, `nosniff`
- HTTPS redirect optionnel (`SECURE_SSL_REDIRECT=true` si besoin)
- Rate limiting DRF : `THROTTLE_ANON` (défaut `120/min`), `THROTTLE_USER` (`600/min`)

Variables utiles :

```bash
DJANGO_SECRET_KEY=...
DEBUG=false
ALLOWED_HOSTS=bloctaskmali.onrender.com
SECURE_SSL_REDIRECT=true
SECURE_HSTS_SECONDS=31536000
THROTTLE_ANON=120/min
THROTTLE_USER=600/min
LOG_LEVEL=INFO
```

## Automatisation Celery Beat

| Tâche | Fréquence | Rôle |
|-------|-----------|------|
| `missions.expire_missions` | horaire :00 | Missions expirées |
| `missions.auto_validate_missions` | :15 | Auto-validation 48h |
| `missions.purge_completed_missions` | 03:30 | Purge anciennes |
| `escrow.sync_blockchain_events` | */5 min | Sync Sepolia |
| `offers.expire_commercials` | :20 | Offres / négociations / propositions expirées |

Commande manuelle :

```bash
python manage.py expire_commercials
python manage.py expire_commercials --dry-run
```

## Analytics marketplace

- Admin dashboard Angular : bloc **Marketplace 2.0**
- API : `GET /api/analytics/marketplace/` (admin)
- Inclus aussi dans `GET /api/analytics/dashboard/` → clé `marketplace`

KPIs : catalogue actif, offres ouvertes/acceptées, négociations, accords, cautions, commissions ledger.

## Auth JWT (blacklist)

- App `rest_framework_simplejwt.token_blacklist` activée.
- Logout : `POST /api/auth/logout/` avec `{ "refresh": "..." }` (Bearer access).
- Après deploy : `python manage.py migrate` (tables blacklist).

## Celery sur Render

Le blueprint `render.yaml` (repo `blocktask3.0`) inclut :

- `blocktask-celery-worker` → `celery -A config worker`
- `blocktask-celery-beat` → `celery -A config beat`

Copier le **même** `DJANGO_SECRET_KEY` que le web service. Plan free = sleep possible ; prod réelle = always-on.

## Déploiement checklist

1. `DEBUG=false` + `DJANGO_SECRET_KEY` fort (identique web + workers)
2. PostgreSQL + Redis (Channels / Celery / CACHES)
3. `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL`
4. Mobile Money : `MOBILE_MONEY_SANDBOX=false` seulement avec clés réelles
5. Contrats Sepolia + relayer si escrow on-chain
6. Email (Resend recommandé sur Render)
7. R2/S3 (`AWS_*`) pour KYC/preuves
8. Vérifier `/api/config/health/` et `/api/config/ready/`
9. Workers Celery démarrés + logs OK
10. Android release sans cleartext (HTTPS API)

## Tests

```bash
cd backend
pytest tests/test_phase7_industrialisation.py -q
```

## Hors scope volontaire (Phase 7)

- Réécriture Spring / microservices
- Migration Polygon mainnet
- Audit smart contracts formalisé

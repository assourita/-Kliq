# Kliq — Bloquants avant production (P0)

Document pour l’équipe. Ces points **bloquent** un usage réel (clients qui paient, stores, confiance).  
Hors P0 = amélioration ; sans P0 = démo seulement.

Repo de référence : https://github.com/assourita/blocktask3.0

---

## 1. Hébergement durable (pas free Render qui dort / expire)

**Problème**  
Sur l’offre gratuite Render :
- le backend **s’endort** après ~15 min sans trafic → premier appel lent (~1 min) ou timeouts mobile ;
- la base **PostgreSQL free expire ~30 jours** après création → perte de données possible.

**Impact**  
App inutilisable en conditions réelles (lenteurs, coupures, base morte).

**À faire**
- Passer backend + Postgres (et Redis) en **plan payant** toujours allumé, **ou** autre hébergeur (VPS, Railway payant, Fly.io, etc.).
- Prévoir sauvegardes DB automatiques.
- Mettre à jour les URLs prod (web, mobile, CORS) une fois le host définitif choisi.

**Critère de done**  
API répond en &lt; 2–3 s à froid, 24/7 ; DB sans date d’expiration « free ».

---

## 2. Celery worker + beat (expiration / auto-validation)

**Problème**  
Le code prévoit des tâches périodiques (expiration missions / offres, auto-validation).  
**Statut code (Phase 1)** : `render.yaml` déclare maintenant `blocktask-celery-worker` + `blocktask-celery-beat` (repo `blocktask3.0`).  
Reste ops : appliquer le blueprint / synchroniser Render, et préférer un plan always-on (free workers dorment aussi).

**Impact**  
Sans worker déployé : missions qui devraient expirer restent ouvertes, validations auto ne partent pas.

**À faire**
- Sync Blueprint Render pour créer worker + beat.
- Vérifier logs Celery + une tâche planifiée (expiration).

**Critère de done**  
Logs Celery actifs en prod ; au moins une tâche planifiée exécutée avec succès.

---

## 3. Email réel (Resend) — pas console

**Problème**  
En prod blueprint, `EMAIL_BACKEND=console` : les mails d’inscription / reset / vérif **s’affichent dans les logs**, ils ne partent pas aux utilisateurs.  
`REQUIRE_EMAIL_VERIFICATION=true` → comptes bloqués sans mail reçu.

**Impact**  
Impossible de s’inscrire / récupérer un mot de passe correctement.

**À faire**
- Créer un compte [Resend](https://resend.com) (ou SMTP pro).
- Renseigner `RESEND_API_KEY`.
- Domaine expéditeur vérifié (ou utiliser le domaine de test Resend en staging seulement).
- `DEFAULT_FROM_EMAIL` cohérent (ex. `Kliq <noreply@votredomaine.ml>`).
- Retirer le backend console en prod.

**Critère de done**  
Inscription → mail reçu en boîte réelle en &lt; 2 min.

---

## 4. Secrets prod (DEBUG=false, CORS, hosts…)

**Problème**  
Sans configuration stricte : fuites d’infos, cookies non sécurisés, frontend mobile/web refusés par CORS, host invalide.

**À configurer au minimum**
| Variable | Rôle |
|----------|------|
| `DEBUG=false` | Désactive pages d’erreur détaillées / mode dev |
| `DJANGO_SECRET_KEY` | Clé forte unique (jamais celle du repo) |
| `ALLOWED_HOSTS` | Domaines API autorisés |
| `FRONTEND_URL` | Liens dans les e-mails + redirections |
| `CORS_ALLOWED_ORIGINS` | URLs exactes du web (et éventuellement preview) |
| `CSRF_TRUSTED_ORIGINS` | Origines HTTPS du front |
| Clés Google / Maps / MM / AWS | Voir autres points P0 |

**Critère de done**  
Checklist secrets remplie sur le dashboard d’hébergement ; smoke test login web + mobile OK.

---

## 5. R2/S3 pour KYC et preuves

**Problème**  
Sans Cloudflare R2 / S3, les fichiers (pièces KYC, photos de preuve) sont sur le **disque du conteneur**. À chaque redéploiement Render → **fichiers perdus**.

**Impact**  
KYC et preuves d’exécution disparaissant = litiges impossibles, confiance cassée.

**À faire**
- Bucket R2 (ou S3) + clés :
  - `AWS_ACCESS_KEY_ID`
  - `AWS_SECRET_ACCESS_KEY`
  - `AWS_STORAGE_BUCKET_NAME`
  - `AWS_S3_ENDPOINT_URL`
  - bucket **privé** (les fichiers passent par l’API avec un lien signé)
- `DEBUG=false` (le code n’active S3 que hors debug + vars complètes).
- Tester upload KYC puis redéploiement → fichier toujours accessible.

**Critère de done**  
Photo KYC encore visible après un redeploy.

---

## 6. Mobile Money réel (sandbox off + credentials Orange/Moov)

**Problème**  
`MOBILE_MONEY_SANDBOX=true` : paiements **simulés** (OTP démo type 1234). Pas de vrai débit FCFA.

**Impact**  
Impossible d’encaisser / payer de vrais clients.

**À faire**
- Obtenir accès marchand **Orange Money** et **Moov Money** (Mali).
- Renseigner clés / callbacks / URLs de retour **HTTPS** (pas localhost).
- `MOBILE_MONEY_SANDBOX=false` **uniquement** avec credentials valides.
- Tester bout en bout : paiement mission → escrow → validation → retrait.
- Documenter procédures de remboursement / échec OTP.

**Critère de done**  
Au moins un paiement réel (petit montant) réussi en staging/prod contrôlée.

---

## 7. CGU / privacy (obligatoire stores)

**Problème**  
Des pages **provisoires** existent (`/privacy`, `/terms`, mobile équivalent), mais ce ne sont **pas** des textes juridiques finalisés.  
Apple App Store et Google Play **exigent** une politique de confidentialité (URL publique).

**Impact**  
Refus de publication stores ; risque légal.

**À faire**
- Faire rédiger / valider CGU + politique de confidentialité (avocat / modèle adapté Mali–UEMOA).
- Publier les URLs stables (ex. `https://votredomaine/privacy`).
- Les lier dans l’app, le site, et les fiches Play / App Store.
- Remplacer la mention « version provisoire ».

**Critère de done**  
URLs privacy/CGU publiques + textes validés + renseignés dans les consoles stores.

---

## 8. KYC téléphone / NINA réel (aujourd’hui simulé)

**Problème**  
Vérif téléphone / NINA en **simulation** (OTP de démo, pas de registre officiel). Suffisant pour MVP démo, pas pour la confiance marchande.

**Impact**  
Comptes « vérifiés » sans vraie identité → fraude, litiges, rejet partenaires.

**À faire**
- SMS OTP réel (Twilio ou agrégateur local).
- Processus KYC clair : upload pièces → revue admin (déjà prévu) avec SLA.
- Décider si NINA est auto-vérifié (API/partenaire) ou contrôle manuel documenté.
- Désactiver les OTP de simulation en prod.

**Critère de done**  
Un vrai SMS reçu ; un dossier KYC validé selon procédure écrite.

---

## 9. Fix JWT blacklist

**Statut code (Phase 1)** : `token_blacklist` activé, endpoint `POST /api/auth/logout/`, clients web/mobile appellent le logout, test pytest ajouté.  
**Reste ops** : lancer `migrate` sur chaque environnement déployé.

**Critère de done**  
Après logout, le refresh token est rejeté (OK en local via test).

---

## 10. Clés Maps / OAuth + URLs API alignées

**Problème**
- Clés Google Maps souvent **vides** → Places / carte Google en secours OSM.
- Google Sign-In : `GOOGLE_CLIENT_ID` / clients web & mobile à aligner.
- URLs API hardcodées ou anciennes (Render, EAS) → app qui pointe vers le **mauvais backend**.

**Impact**  
Localisation dégradée, login Google cassé, mobile/web qui parlent à un serveur mort ou de démo.

**À faire**
- Clés Google Cloud : Maps JavaScript, Places, Geocoding, Directions ; restriction par domaine / bundle ID.
- OAuth Google : IDs web + iOS + Android + backend `GOOGLE_CLIENT_ID`.
- Une seule source de vérité pour `API_URL` / `apiUrl` / `EXPO_PUBLIC_API_URL`.
- Rebuild web + builds EAS après changement.

**Critère de done**  
Autocomplete / carte + Google login OK sur web et mobile contre l’API prod.

---

## 11. Android HTTPS only (couper cleartext)

**Statut code (Phase 1)** : `app.config.js` n’autorise le cleartext que si `EAS_BUILD_PROFILE=development` (ou `EXPO_PUBLIC_ALLOW_CLEARTEXT=1`). Preview/production = HTTPS only.

**Reste ops** : rebuilds EAS preview/production après merge ; API prod en HTTPS.

**Critère de done**  
Build release Android sans cleartext ; API joignable uniquement en HTTPS.

---

## Ordre de travail recommandé pour le groupe

1. **Infra** : hébergement durable + secrets + email + R2  
2. **Celery** worker/beat  
3. **Auth/session** : JWT blacklist + OAuth/Maps/URLs  
4. **Conformité** : privacy/CGU + Android HTTPS  
5. **Identité & argent** : KYC/SMS réel puis Mobile Money réel (dernier, car dépend du reste)

---

## Message court (à coller dans le groupe)

> **P0 Kliq (bloquants prod)**  
> 1) Hébergement always-on (pas free Render sleep/DB 30j)  
> 2) Celery worker+beat  
> 3) Email Resend (plus console)  
> 4) Secrets : DEBUG=false, CORS, hosts, SECRET_KEY  
> 5) R2/S3 pour KYC & preuves (sinon fichiers perdus au redeploy)  
> 6) Mobile Money réel (sandbox off + credentials)  
> 7) CGU + privacy validées (stores)  
> 8) KYC / SMS réel (plus simulation)  
> 9) Fix JWT blacklist  
> 10) Clés Maps + Google OAuth + URLs API alignées  
> 11) Android HTTPS only (cleartext off)  
> Détail : `docs/P0_BLOQUANTS_PROD.md` sur le repo blocktask3.0

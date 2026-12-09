# Catalogue pages → composants (base de travail BlockTask 2.0)

Chemins relatifs au repo. Utile pour porter / étendre une fonctionnalité sans chercher à tâtons.

---

## A. Composants partagés web (`frontend/src/app/shared/components/`)

| Composant | Fichier | Rôle |
|-----------|---------|------|
| Sidebar | `sidebar/sidebar.component.ts` | Nav par rôle |
| Header | `header/header.component.ts` | Top bar + notifs |
| Chat mission | `chat/chat.component.ts` | Messagerie embarquée |
| GPS | `gps-tracking/gps-tracking.component.ts` | Suivi carte |
| Escrow flow | `escrow-flow/escrow-flow.component.ts` | Étapes financement |
| Caution funding | `deposit-funding-panel/deposit-funding-panel.component.ts` | Top-up MM |
| KYC | `kyc-verification/kyc-verification.component.ts` | Upload identité |
| 2FA | `two-factor-settings/two-factor-settings.component.ts` | TOTP |
| Rating | `rating/rating-dialog.component.ts` | Note post-mission |
| Mission media | `mission-media/mission-media.component.ts` | Galerie preuves |
| Google Sign-In | `google-sign-in/google-sign-in.component.ts` | OAuth |
| Payment method dialog | `payment-method-setup-dialog/...` | Méthodes MM |
| Command palette | `command-palette/command-palette.component.ts` | Recherche nav |
| Premium widgets | `premium/premium.components.ts` | Donut, KPI, etc. |
| Auth aside | `auth-aside/auth-aside.component.ts` | Layout auth |
| Brand | `brand/brand-mark.component.ts` | Logo |
| Onboarding bar | `profile-onboarding-bar/...` | Complétion profil |

Services utiles (`frontend/src/app/core/services/`) : `auth`, `mission`, `catalog`, `offers`/`negotiations` si présents, `enterprise`, `admin`, `payment`, `escrow`, `notification`, `chat`.

---

## B. Pages web — route → page + enfants

Chemins sous `frontend/src/app/`. Shell (`app-header`, `app-sidebar`, `app-command-palette`) depuis `app.component.ts`.

### Public / auth

| Route | Page (selector) | Enfants / dialogs |
|-------|-----------------|-------------------|
| `/` | `landing` (`app-landing`) | `bt-brand-mark` ; dialogs catégories, logos, profils provider/enterprise, listes, assign mission |
| `/login` | `auth/login` (`app-login`) | `bt-brand-mark`, `app-google-sign-in`, `bt-auth-aside` |
| `/register` | `auth/register` | idem Google + aside |
| `/forgot-password` | `auth/forgot-password` | brand + aside |
| `/reset-password` | `auth/reset-password` | brand + aside |
| `/verify-email` | `auth/verify-email` | brand + aside |
| `/wallet-connect` | `auth/wallet-connect` | Material only (WC stub) |
| `/help` | `help` | — |
| `/providers/:id` | `providers/provider-public-profile` | — |

### Client

| Route | Page | Enfants / dialogs |
|-------|------|-------------------|
| `/client/dashboard` | `client/dashboard` (`app-client-dashboard`) | `bt-mission-thumb`, `bt-donut`, `bt-ring`, `app-mission-applications` |
| `/client/explore` **2.0** | `client/explore` (`app-client-explore`) | — (page autonome) |
| `/client/negotiations` **2.0** | `shared-negotiations/negotiations` (`app-negotiations`) | — (aussi provider) |
| `/client/missions/:id/offers` **2.0** | `client/offers/mission-offers` | — |
| `/client/missions` | `client/missions` | `bt-mission-thumb` |
| `/client/missions/create` | `client/missions/create-mission` | `app-enterprise-missions-nav` (si enterprise), Places autocomplete |
| `/client/missions/:id` | `client/missions/mission-detail` | `bt-escrow-flow`, `bt-mission-media`, `app-mission-applications`, `app-gps-tracking`, `app-chat`, `RatingDialog` |
| `/client/providers` | `client/providers/assign-provider` | dialogs profil provider/enterprise, assign mission |
| `/client/solicitations` | `client/solicitations/sent-solicitations` | — |
| `/client/tracking` | `client/tracking` | `bt-mission-thumb`, `app-gps-tracking` |
| `/client/payments` | `client/payments` | — |
| `/client/disputes` | `client/disputes` | — (réutilisé provider) |
| `/client/profile` | `client/profile` | `app-kyc-verification`, `app-two-factor-settings`, `app-profile-onboarding-bar` |

Non-route client : `mission-applications`, `solicit-mission-dialog` (défini, peu/pas d’open() actuel).

### Provider

| Route | Page | Enfants / dialogs |
|-------|------|-------------------|
| `/provider/dashboard` | `provider/dashboard` | `bt-mission-thumb`, `bt-donut` ; `PaymentMethodSetupDialog` via flow |
| `/provider/catalog` **2.0** | `provider/catalog` | — (aussi enterprise catalog) |
| `/provider/negotiations` **2.0** | `shared-negotiations/negotiations` | — |
| `/provider/missions/:id/offer` **2.0** | `provider/offers/submit-offer` | — |
| `/provider/missions/available` | `provider/missions/available-missions` | `bt-mission-thumb` ; payment dialog |
| `/provider/missions` | `provider/missions` | `bt-mission-thumb` |
| `/provider/missions/:id` | `provider/missions/mission-detail` | escrow, media, GPS, chat ; payment dialog |
| `/provider/missions/solicitations` | `provider/missions/solicitations` | — |
| `/provider/missions/solicitations/:id` | `solicitations/solicitation-detail` | `scope: provider` |
| `/provider/enterprises*` | `provider/enterprises/*` | list / detail / salaires |
| `/provider/invitations` / `appels` | `provider/invitations`, `appels` | — |
| `/provider/earnings` / `reputation` | pages dédiées | — |
| `/provider/deposit` | `provider/deposit` | `app-deposit-funding-panel` |
| `/provider/tracking` | `provider/tracking` | `app-gps-tracking` |
| `/provider/profile` | `provider/profile` | KYC, 2FA, onboarding ; payment dialog |
| `/provider/disputes` | **réutilise** `client/disputes` | — |

### Enterprise (réutilisations marquées)

| Route | Page | Notes enfants |
|-------|------|---------------|
| `/enterprise/dashboard` | `enterprise/dashboard` | `bt-mission-thumb` |
| `/enterprise/employees` | `enterprise/employees` | dialog `EmployeeDetailPanel` |
| `/enterprise/teams` / `invitations` / `appels` | pages dédiées | — |
| `/enterprise/missions` | `enterprise/missions` | `app-enterprise-missions-nav` |
| `/enterprise/missions/available` | **réutilise** available-missions | `enterpriseContext` |
| `/enterprise/missions/available/:id` | **réutilise** provider mission-detail | + chat/GPS/escrow |
| `/enterprise/missions/received/:id` | **réutilise** provider mission-detail | `enterpriseScope: received` |
| `/enterprise/missions/received/:id/deposit` | `enterprise/.../mission-deposit` | form MM inline |
| `/enterprise/missions/create` | **réutilise** create-mission | + enterprise nav |
| `/enterprise/missions/:id` | **réutilise** client mission-detail | chat, GPS, rating… |
| `/enterprise/solicitations` | `enterprise/solicitations` | — |
| `/enterprise/solicitations/sent` | **réutilise** sent-solicitations | |
| `/enterprise/solicitations/:id` | solicitation-detail | `scope: enterprise` |
| `/enterprise/providers` | **réutilise** assign-provider | |
| `/enterprise/payments` | **réutilise** client payments | |
| `/enterprise/catalog` **2.0** | **réutilise** provider catalog | `enterpriseContext` |
| `/enterprise/deposit` | `enterprise/deposit` | `app-deposit-funding-panel` |
| `/enterprise/tracking` | `enterprise/tracking` | carte propre (pas `app-gps-tracking`) |
| `/enterprise/analytics` | `enterprise/analytics` | Chart.js + perf |
| `/enterprise/finances` | `enterprise/finances` | `app-deposit-funding-panel` |
| `/enterprise/payroll*` | `enterprise/payroll/*` | — |
| `/enterprise/disputes` / `profile` | pages dédiées | profile : KYC + 2FA |

### Admin

| Route | Page | Enfants |
|-------|------|---------|
| `/admin/dashboard` | `admin/dashboard` | `bt-donut` ; marketplace KPIs |
| `/admin/users` / `missions` / `enterprises*` / `categories` | pages dédiées | — |
| `/admin/disputes` / `:id` | `admin/disputes/*` | — |
| `/admin/kyc` | `admin/kyc` | dialog `KycReviewDialog` |
| `/admin/analytics` / `finance` **2.0** / `blockchain` / `settings` / `profile` | pages dédiées | — |

### Non-route web utiles

| Feature | Fichier | Selectors |
|---------|---------|-----------|
| Mission applications | `client/missions/mission-applications/...` | `app-mission-applications` |
| Enterprise missions nav | `enterprise/enterprise-missions-nav.component.ts` | `app-enterprise-missions-nav` |
| Employee detail panel | `enterprise/employees/employee-detail-panel...` | `app-employee-detail-panel` |
| Payment method flow | `core/services/payment-method-flow.service.ts` → setup dialog | |
| Places directive | `shared/directives/places-autocomplete.directive.ts` | |
| Primitives peu utilisées | `shared/components/{button,card,input,badge,avatar,modal}` | `bt-*` |
| `dashboard-header` | présent mais **unused** par les routes actuelles | |

---

## C. Fonctionnalités 2.0 → fichiers à toucher

| Fonctionnalité | Backend | Web pages | Mobile (à créer / porter) |
|----------------|---------|-----------|---------------------------|
| Catalogue services | `backend/apps/catalog/` | `client/explore`, `provider/catalog`, `enterprise/catalog` | `explore`, `catalog` (+ `src/api/catalog`) |
| Offres commerciales | `backend/apps/offers/` (Offer) | `mission-offers`, `submit-offer` | `mission-offers` (+ offre à la candidature mission) |
| Négociation | `backend/apps/offers/` (Negotiation, PriceProposal) | `shared-negotiations/negotiations` | `negotiations` (+ `src/api/offers`) |
| Accord / avenant | `offers` Agreement* | détail mission + APIs | Partiel via mission |
| Finance / caution / ledger | `backend/apps/finance/` | explore preview, admin/finance, deposits | deposit / payments existants |
| Rôles entreprise | `enterprises/permissions.py`, Employee | `enterprise/employees` | `employees`, `employee/[id]` |
| Perf entreprise | `enterprises` performance API | `enterprise/analytics` | `analytics` (léger) |
| Industrialisation | `common` health/ready, celery expiry | admin KPIs | N/A |

---

## D. Mobile — écrans → composants → APIs

Inventaire exhaustif : **55** fichiers sous `mobile/app/` · **49** écrans UI · **27** modules `src/components` · **23** modules `src/api`.

### Layout & chrome partagé

| Pièce | Path | Monté par |
|-------|------|-----------|
| Root stack | `app/_layout.tsx` | Entry — `Sidebar` + `AppFooter` globaux |
| Tabs layout | `app/(tabs)/_layout.tsx` | Tabs masqués |
| `Sidebar` | `src/components/layout/Sidebar.tsx` | Root |
| `AppFooter` | `src/components/layout/AppFooter.tsx` | Root |
| `AppLayout` → `AppHeader` | `layout/AppLayout.tsx`, `AppHeader.tsx` | Écrans authés (`api/notifications` unread) |
| `AuthLayout` | `layout/AuthLayout.tsx` | Login/register/… (+ `BrandMark`) |
| `MissionChat` | `MissionChat.tsx` | `mission/[id]` → `api/chat` |
| `BlockTaskMap` + `MapUserSheet` | `BlockTaskMap.tsx`, `MapUserSheet.tsx` | `map`, `tracking*` → `api/map` |
| `ProofSection` | `ProofSection.tsx` | `mission/[id]` → `api/proofs` |
| `AssignEmployeeModal` | `AssignEmployeeModal.tsx` | `mission/[id]` → `api/enterprise` |
| `AddressAutocomplete` | `AddressAutocomplete.tsx` | `create-mission` → `api/places` |
| `MissionMediaGallery` | `MissionMediaGallery.tsx` | `mission/[id]` → `api/missions` |
| `EnterpriseMissionsNav` | `EnterpriseMissionsNav.tsx` | Listes / create / available |
| Cards / UI kit | `MissionCard`, `ClientMissionCard`, `AvailableMissionCard`, `ui`, `buttons`, `widgets`, `premium`, `NetworkBanner`, `OnboardingCarousel`, `DynamicFormField`, `datetime` | Divers |

### Auth

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/` | `app/index.tsx` | `OnboardingCarousel` | AuthContext |
| `/login` | `app/login.tsx` | `AuthLayout`, `buttons`, `ui` | `auth`, `client` |
| `/register` | `app/register.tsx` | idem | `auth`, `client` |
| `/forgot-password` | `app/forgot-password.tsx` | idem | `profile`, `client` |
| `/verify-email` | `app/verify-email.tsx` | idem | `notifications`, `client` |
| `/verify-phone`, `/home`, `/profile-completion` | redirects | — | — |

### Tabs

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/(tabs)` | `(tabs)/index.tsx` | `AppLayout`, `MissionCard`, `premium` | `missions`, `enterprise`, `deposits`, `reputation`, `applications`, `profile` |
| `/(tabs)/missions` | `(tabs)/missions.tsx` | `EnterpriseMissionsNav`, `MissionCard`, `ClientMissionCard`, `NetworkBanner` | `missions`, `applications`, `cache` |
| `/(tabs)/available` | `(tabs)/available.tsx` | `AvailableMissionCard`, `EnterpriseMissionsNav` | `missions` |
| `/(tabs)/notifications` | `(tabs)/notifications.tsx` | `AppLayout`, `premium` | `notifications` |
| `/(tabs)/profile` | `(tabs)/profile.tsx` | `buttons`, `ui`, `widgets`, `premium` | `profile`, `deposits`, `payments`, `missions`, `categories` |

### Client

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/create-mission` | `create-mission.tsx` | `DynamicFormField`, `AddressAutocomplete`, `datetime`, `EnterpriseMissionsNav` | `missions`, `payments`, `categories` (+ `places`, `categorySchema`) |
| `/providers` | `providers.tsx` | `AppLayout`, `premium` | `landing`, `missions` |
| `/client/[id]` | `client/[id].tsx` | `premium` | `profile` |
| `/applications` | `applications.tsx` | `widgets`, `premium` | `applications`, `reputation` |
| `/rate` | `rate.tsx` | `StarRating` (`ui`), `buttons` | `ratings` |

### Provider

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/earnings` | `earnings.tsx` | `premium` | `missions`, `payments`, `wallet` |
| `/deposit` | `deposit.tsx` | `buttons`, `premium` | `deposits`, `enterprise`, `payments` |
| `/mission/deposit/[id]` | `mission/deposit/[id].tsx` | `buttons`, `widgets` | `deposits`, `missions`, `payments`, `tracking` |
| `/reputation` | `reputation.tsx` | `premium` | `reputation` |
| `/appels` / `/invitations` | `appels.tsx` / `invitations.tsx` | `widgets`, `buttons` | `enterprise` |
| `/my-enterprises*` | `my-enterprises.tsx`, `my-enterprise/[id]/*` | `AppLayout`, `premium` | `enterprise` |
| `/provider/[id]` | `provider/[id].tsx` | `premium` | `profile`, `reputation` |

### Enterprise

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/employees` / `/employee/[id]` | `employees.tsx`, `employee/[id].tsx` | `buttons`, `widgets` | `enterprise` |
| `/teams` / `/assignments` | `teams.tsx`, `assignments.tsx` | `buttons`, `widgets` | `enterprise`, `missions` |
| `/enterprise-profile` | `enterprise-profile.tsx` | `buttons`, `widgets` | `enterprise`, `profile` |
| `/enterprise-appels` / `enterprise-invitations` | `enterprise-*.tsx` | `buttons`, `widgets` | `enterprise` |
| `/finances` | `finances.tsx` | `buttons`, `widgets` | `enterprise`, `payments` |
| `/payroll` / `/payroll/[employeeId]` | `payroll/*` | `buttons`, `widgets` | `enterprise` |
| `/analytics` | `analytics.tsx` | `widgets` | `enterprise` |

### Shared multi-rôle

| Route | Écran | Composants clés | APIs |
|-------|-------|-----------------|------|
| `/mission/[id]` | `mission/[id].tsx` | **Hub** : `MissionChat`, `ProofSection`, `MissionMediaGallery`, `AssignEmployeeModal` | `missions`, `enterprise`, `payments`, `tracking` (+ chat, proofs) |
| `/map` | `map.tsx` | `BlockTaskMap`, `MapUserSheet`, `NetworkBanner` | `map` |
| `/tracking` / `/tracking/[id]` | `tracking*.tsx` | `BlockTaskMap` | `missions`, `enterprise`, `tracking`, `map` |
| `/solicitations*` | `solicitations/*` | `widgets`, `buttons` | `solicitations`, `enterprise`, `missions` |
| `/disputes*` | `disputes/*` | `widgets`, `buttons`, `premium` | `disputes` |
| `/payments` | `payments.tsx` | `buttons`, `widgets` | `payments` |
| `/kyc` / `/profile-edit` / `/help` | `kyc.tsx`, `profile-edit.tsx`, `help.tsx` | `widgets`, `buttons` | `profile` (sauf help) |

### Modules API (`mobile/src/api/`)

`auth`, `client`, `missions`, `payments`, `categories`, `categorySchema`, `places`, `profile`, `deposits`, `enterprise`, `applications`, `solicitations`, `disputes`, `notifications`, `reputation`, `ratings`, `wallet`, `landing`, `map`, `tracking`, `chat`, `proofs`, `cache`.

---

## E. Priorité de travail mise à jour 2.0 (mobile)

Pour chaque feature, **cloner le modèle web** puis brancher les mêmes APIs :

1. **Catalogue client** — modèle : `frontend/.../client/explore` → nouvel écran Expo + `catalog` API  
2. **Catalogue prestataire** — modèle : `provider/catalog`  
3. **Offres** — modèles : `mission-offers` + `submit-offer`  
4. **Négociations** — modèle : `shared-negotiations/negotiations`  
5. **Enterprise catalog** — réutiliser composant catalogue avec flag contexte (comme web)

Sur le web, pour étendre : partir des fichiers marqués **← 2.0** ci-dessus + `backend/apps/{catalog,offers,finance}/`.

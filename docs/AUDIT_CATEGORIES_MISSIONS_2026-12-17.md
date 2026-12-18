# Audit des champs et de la logique par catégorie de mission — 17/12/2026

Ce document décrit, pour chacune des **44 catégories** de mission, les champs que le client renseigne, ce qui est obligatoire, la caution demandée au prestataire et les contrôles appliqués. Il liste ensuite les incohérences trouvées, celles déjà corrigées et celles qui demandent une décision produit.

Source de vérité : `backend/apps/missions/category_rules.py`. Le web (`create-mission.component.ts`) et le mobile (`mobile/app/create-mission.tsx`) lisent ces règles via `/api/categories/<id>/schema/`. Les 48 catégories en base correspondent toutes à une règle ; les 5 anciennes (`menage`, `reparation`, `livraison`, `courses`, `transport`) sont redirigées vers la règle actuelle.

## 1. Champs communs à toutes les missions

| Champ | Obligatoire | Remarque |
|---|---|---|
| Titre, description | Oui | |
| Catégorie | Oui | Détermine tout le reste |
| Budget (FCFA) | Oui, > 0 | Commission plateforme : 5 % (`PlatformSettings.service_fee_percent`), **calculée par le serveur** |
| Échéance (`deadline`) | Oui, dans le futur | Libellé adapté : « Date du déménagement », « Horaire de garde »… |
| Plage horaire (début, fin) | Non | Proposée quand la catégorie a `show_time_range` |
| Adresse(s) + point sur la carte | Selon le type (voir ci-dessous) | Coordonnées GPS exigées, sauf mission à distance |
| Contacts départ / arrivée | Missions avec trajet | Contact au départ seul pour le transport de personnes |
| Valeur de la marchandise | Catégories avec marchandise | Minimum 1 000 FCFA |
| Instructions particulières | Non | |
| Photos et documents de la catégorie | Selon la catégorie | Envoyés après création (`MissionMedia`) |

### Les 4 formes de mission

| Forme | Catégories | Adresses | GPS du prestataire |
|---|---|---|---|
| **Trajet** (départ → arrivée) | livraisons, courses, transport, déménagement, import-export | Départ + arrivée + contacts | Oui |
| **Sur place** (un lieu) | services à domicile, travaux, beauté, prestations pro, sécurité | Lieu d'intervention | Oui |
| **À distance** | traduction, rédaction, comptabilité | Aucune | Non |
| **Variable** (choix du client) | cours (présentiel / en ligne), technologie, conseil juridique (présentiel / à distance), autre (sur place / trajet / à distance) | Selon le choix | Non si « à distance » (**corrigé**) |

### Cycle de vie (identique pour toutes)

Brouillon → **payée** (fonds en escrow) → candidatures → **acceptée** (caution du prestataire bloquée) → **en cours** → **preuves soumises** → validation par le client, ou **demande de correction** (3 maximum, **route ajoutée**), ou litige → **terminée** : paiement du prestataire et restitution de la caution. Sans réponse du client, la mission est validée automatiquement après 48 h.

### Calcul de la caution

| Mode | Calcul | Catégories |
|---|---|---|
| `merchandise_or_budget` | Valeur de la marchandise, ou un % du budget si c'est plus élevé | Livraisons colis, urgente, e-commerce, alimentaire |
| `merchandise_value` | Valeur de la marchandise | Livraison médicale, import-export |
| `percent_budget` | % du budget | La plupart des services |
| `fixed` | Montant fixe | Courses (1 000 FCFA) |
| aucune | — | Coiffure, esthétique, massage |

Un minimum (`deposit_floor`) et parfois un plafond (`deposit_cap`) s'appliquent. Exemples pour un budget de 10 000 FCFA : 2 000 FCFA (20 %) pour la plupart des services, 15 000 pour un déménagement, 20 000 pour la sécurité, 25 000 pour le transport lourd.

## 2. Référence par catégorie

Légende : *Obligatoires* = le formulaire refuse la publication sans ce champ.

### Livraison et courses

**Livraison de colis** (`livraison-colis`) — lieu : départ + arrivée, contacts · date : « Échéance » · caution : valeur de la marchandise ou 100 % du budget (le plus élevé), minimum 5 000 · exigences : valeur de la marchandise, véhicule, photo preuve, signature

- Obligatoires : Type de colis (liste: Carton / Sac / Palette / Enveloppe), Poids (kg) (nombre), Nombre de colis (nombre)
- Facultatifs : Dimensions (LxlxH), Fragile ?, Scellé ?

**Livraison urgente** (`livraison-urgente`) — lieu : départ + arrivée, contacts · date : « Livraison express » · caution : valeur de la marchandise ou 100 % du budget (le plus élevé), minimum 5 000, plafond 500 000 · exigences : valeur de la marchandise, véhicule, photo preuve, signature, réputation ≥ 60

- Obligatoires : Type de colis (liste: Carton / Sac / Palette), Poids (kg) (nombre), Nombre de colis (nombre)
- Facultatifs : Fragile ?

**Livraison e-commerce** (`livraison-ecommerce`) — lieu : départ + arrivée, contacts · date : « Échéance » · caution : valeur de la marchandise ou 100 % du budget (le plus élevé), minimum 5 000 · exigences : valeur de la marchandise, véhicule, photo preuve, signature

- Obligatoires : Numéro de commande (texte), Nom du magasin (texte), Nombre de colis (nombre)
- Facultatifs : —

**Livraison alimentaire** (`livraison-alimentaire`) — lieu : départ + arrivée, contacts · date : « Heure de livraison » · caution : valeur de la marchandise ou 50 % du budget (le plus élevé), minimum 3 000 · exigences : valeur de la marchandise, véhicule, photo preuve

- Obligatoires : Restaurant (texte), Nom de la commande (texte)
- Facultatifs : Numéro de commande

**Livraison médicale** (`livraison-medicale`) — lieu : départ + arrivée, contacts · date : « Échéance » · caution : valeur de la marchandise, minimum 10 000 · exigences : valeur de la marchandise, véhicule, photo preuve, signature, identité vérifiée (KYC), QR code à la remise, réputation ≥ 70

- Obligatoires : Pharmacie (texte), Photo ordonnance (fichier)
- Facultatifs : Patient

**Courses & Achats** (`courses-achats`) — lieu : départ + arrivée, contacts · date : « Échéance » · caution : fixe 1 000 FCFA, minimum 1 000 · exigences : client bloque le montant des achats, véhicule, photo preuve

- Obligatoires : Liste des articles (texte long), Magasin (texte), Montant des courses à bloquer (XOF) (nombre)
- Facultatifs : Ticket de caisse exigé ?

**Import/Export** (`import-export`) — lieu : départ + arrivée, contacts · date : « Échéance » · caution : valeur de la marchandise, minimum 50 000, plafond 2 000 000 · exigences : valeur de la marchandise, véhicule, photo preuve, signature, identité vérifiée (KYC), réservée aux entreprises

- Obligatoires : Facture commerciale (fichier), Liste de colisage (fichier), Documents douaniers (fichier)
- Facultatifs : —

### Transport et déménagement

**Transport personne** (`transport-personne`) — lieu : départ + arrivée, contact au départ seulement · date : « Départ prévu » + plage horaire · caution : 15 % du budget, minimum 3 000 · exigences : véhicule, identité vérifiée (KYC)

- Obligatoires : Nombre de passagers (nombre)
- Facultatifs : Bagages ?, Type de véhicule

**Covoiturage** (`covoiturage`) — lieu : départ + arrivée, contact au départ seulement · date : « Trajet » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : véhicule, identité vérifiée (KYC)

- Obligatoires : Nombre de passagers (nombre)
- Facultatifs : Bagages ?

**Déménagement** (`demenagement`) — lieu : départ + arrivée, contacts · date : « Date du déménagement » + plage horaire · caution : 25 % du budget, minimum 15 000, plafond 500 000 · exigences : véhicule, photo preuve, signature

- Obligatoires : —
- Facultatifs : Étage départ, Étage arrivée, Ascenseur départ ?, Ascenseur arrivée ?, Nombre de cartons, Nombre de meubles, Électroménager, Objets fragiles ?, Main d'œuvre incluse ?, Camion inclus ?, Emballage inclus ?, Inventaire des biens

**Transport lourd** (`transport-lourd`) — lieu : départ + arrivée, contacts · date : « Date transport » + plage horaire · caution : 30 % du budget, minimum 25 000 · exigences : véhicule, photo preuve, signature, réservée aux entreprises

- Obligatoires : Type de marchandise (texte), Poids (kg) (nombre), Photos du chargement (fichier)
- Facultatifs : Volume (m³), Manutention requise ?

### Services à domicile

**Nettoyage & Ménage** (`nettoyage-menage`) — lieu : un lieu : « Lieu d'intervention » · date : « Date de travail » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de bien (liste: Maison / Appartement / Bureau / Autre), Photos des pièces à nettoyer (fichier)
- Facultatifs : Surface (m²), Nombre de pièces, Produits fournis ?, Nettoyage profond ?, Vitres incluses ?

**Aide à domicile** (`aide-domicile`) — lieu : un lieu : « Lieu d'intervention » · date : « Date d'assistance » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve, identité vérifiée (KYC), réputation ≥ 50

- Obligatoires : Personne assistée (texte), Contact urgence (texte)
- Facultatifs : Âge, Mobilité, Besoins particuliers

**Garde d'enfants** (`garde-enfants`) — lieu : un lieu : « Lieu d'intervention » · date : « Horaire de garde » + plage horaire · caution : 25 % du budget, minimum 5 000 · exigences : photo preuve, identité vérifiée (KYC), réputation ≥ 70

- Obligatoires : Âge des enfants (nombre), Nombre d'enfants (nombre), Horaires (texte)
- Facultatifs : Allergies, Besoins spécifiques, Autorisation parentale

**Gardiennage** (`gardiennage`) — lieu : un lieu : « Lieu d'intervention » · date : « Période de garde » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve, signature, identité vérifiée (KYC)

- Obligatoires : Type de bien (liste: Maison / Appartement / Bureau / Entrepôt), Période de garde (texte), Photos du site à surveiller (fichier)
- Facultatifs : —

**Jardinage** (`jardinage`) — lieu : un lieu : « Lieu d'intervention » · date : « Date intervention » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Photos du jardin / espace (fichier)
- Facultatifs : Surface (m²), Type de jardin, Tonte, Taille, Désherbage, Plantation

**Cuisine** (`cuisine`) — lieu : un lieu : « Lieu d'intervention » · date : « Date service » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Nombre de personnes (nombre), Menu (texte long)
- Facultatifs : Allergies, Cuisine disponible sur place ?

### Travaux et dépannage

**Bricolage** (`bricolage`) — lieu : un lieu : « Lieu d'intervention » · date : « Date intervention » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de travaux (texte), Photos de l’objet / zone à bricoler (fichier)
- Facultatifs : Matériel disponible ?

**Maintenance & Réparation** (`maintenance-reparation`) — lieu : un lieu : « Lieu d'intervention » · date : « Intervention » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type d'appareil (texte), Description du problème (texte long), Photos de l’appareil / panne (fichier)
- Facultatifs : Marque, Modèle, Ancienneté (années), Symptôme de la panne, Date d'apparition, Pièces à remplacer ?, Devis estimé (XOF)

**Plomberie** (`plomberie`) — lieu : un lieu : « Lieu d'intervention » · date : « Intervention » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de fuite (liste: Fuite robinet / Fuite tuyau / Fuite réservoir / Autre), Localisation (texte), Urgence (liste: Faible / Moyenne / Haute / Urgente), Photos de la fuite / installation (fichier)
- Facultatifs : —

**Électricité** (`electricite`) — lieu : un lieu : « Lieu d'intervention » · date : « Intervention » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de panne (texte), Photos du tableau / panne (fichier)
- Facultatifs : Coupure générale ?

**Climatisation** (`climatisation`) — lieu : un lieu : « Lieu d'intervention » · date : « Intervention » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Photos de l’appareil (fichier)
- Facultatifs : Type d'appareil, Marque, Modèle

**Menuiserie** (`menuiserie`) — lieu : un lieu : « Lieu d'intervention » · date : « Date travaux » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de meuble (texte), Photos du meuble / zone (fichier)
- Facultatifs : Dimensions

**Métallerie** (`metallerie`) — lieu : un lieu : « Lieu d'intervention » · date : « Date travaux » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de travail (texte), Photos de la zone (fichier)
- Facultatifs : —

**Peinture** (`peinture`) — lieu : un lieu : « Lieu d'intervention » · date : « Date travaux » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Surface (m²) (nombre), Photos des surfaces à peindre (fichier)
- Facultatifs : Couleur souhaitée, Type de peinture

**Maçonnerie** (`maconnerie`) — lieu : un lieu : « Lieu d'intervention » · date : « Date travaux » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type de travaux (texte), Photos du chantier (fichier)
- Facultatifs : —

**Carrelage** (`carrelage`) — lieu : un lieu : « Lieu d'intervention » · date : « Date travaux » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Surface (m²) (nombre), Photos du sol / mur à carreler (fichier)
- Facultatifs : —

### Beauté et bien-être

**Coiffure** (`coiffure`) — lieu : un lieu : « Lieu d'intervention » · date : « RDV » + plage horaire · caution : aucune

- Obligatoires : Type de coiffure (texte)
- Facultatifs : Longueur cheveux, À domicile ?, Photo inspiration, Photo actuelle

**Esthétique** (`esthetique`) — lieu : un lieu : « Lieu d'intervention » · date : « RDV » + plage horaire · caution : aucune

- Obligatoires : Type de soin (texte)
- Facultatifs : Modèle souhaité

**Massage** (`massage`) — lieu : un lieu : « Lieu d'intervention » · date : « RDV » + plage horaire · caution : aucune

- Obligatoires : Type de massage (liste: Relaxant / Sportif / Thérapeutique / Autre)
- Facultatifs : —

### Prestations professionnelles

**Cours particuliers** (`cours-particuliers`) — lieu : un lieu : « Lieu de prestation » · date : « Horaire cours » + plage horaire · caution : 5 % du budget, minimum 1 000 · exigences : identité vérifiée (KYC)

- Obligatoires : Matière (texte), Modalité (liste: Présentiel / En ligne)
- Facultatifs : Niveau

**Technologie** (`technologie`) — lieu : un lieu : « Lieu de prestation » · date : « Intervention » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type d'appareil (texte), Modalité (liste: Présentiel / À distance), Description du problème (texte long)
- Facultatifs : Système d'exploitation, Marque, Modèle, Message d'erreur, Date d'apparition, Captures d'écran, Fichiers journaux

**Couture** (`couture`) — lieu : un lieu : « Lieu de prestation » · date : « RDV » + plage horaire · caution : 10 % du budget, minimum 2 000

- Obligatoires : Type de vêtement (texte), Taille (texte)
- Facultatifs : Tissu fourni ?, Patron, Modèle souhaité

**Photographie** (`photographie`) — lieu : un lieu : « Lieu de prestation » · date : « Événement » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type d'événement (texte)
- Facultatifs : Nombre de personnes, Durée (heures), Photos attendues, Format

**Services administratifs** (`services-administratifs`) — lieu : un lieu : « Lieu de prestation » · date : « Échéance dossier » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : photo preuve, identité vérifiée (KYC)

- Obligatoires : Organisme concerné (texte), Type de démarche (texte), Date limite de la démarche (date), Pièce d'identité (fichier)
- Facultatifs : Procuration, Documents administratifs

**Conseil juridique** (`conseil-juridique`) — lieu : un lieu : « Lieu de prestation » · date : « RDV » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : identité vérifiée (KYC)

- Obligatoires : Sujet juridique (texte), Modalité (liste: Présentiel / À distance)
- Facultatifs : Contrats, Courriers, Pièces justificatives

**Divertissement** (`divertissement`) — lieu : un lieu : « Lieu de prestation » · date : « Événement » + plage horaire · caution : 15 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type d'événement (texte), Durée (heures) (nombre)
- Facultatifs : Nombre de personnes

**Décor événementiel** (`decor-evenementiel`) — lieu : un lieu : « Lieu de prestation » · date : « Événement » + plage horaire · caution : 20 % du budget, minimum 2 000 · exigences : photo preuve

- Obligatoires : Type d'événement (texte), Nombre d'invités (nombre)
- Facultatifs : Style souhaité

**Immobilier** (`immobilier`) — lieu : un lieu : « Lieu de prestation » · date : « Visite » + plage horaire · caution : 10 % du budget, minimum 2 000 · exigences : photo preuve, identité vérifiée (KYC)

- Obligatoires : Type de bien (liste: Appartement / Maison / Bureau / Terrain / Commerce), Type de mission (liste: Visite / État des lieux / Photos)
- Facultatifs : Rapport PDF

### À distance

**Traduction** (`traduction`) — lieu : à distance (aucune adresse) · date : « Deadline » · caution : 5 % du budget, minimum 2 000 · exigences : pas de GPS

- Obligatoires : Langue source (texte), Langue cible (texte), Fichier à traduire (fichier)
- Facultatifs : Nombre de pages

**Rédaction** (`redaction`) — lieu : à distance (aucune adresse) · date : « Deadline » · caution : 5 % du budget, minimum 2 000 · exigences : pas de GPS

- Obligatoires : Type de document (texte), Langue (texte)
- Facultatifs : Nombre de mots, Fichier source, Consignes détaillées

**Comptabilité** (`comptabilite`) — lieu : à distance (aucune adresse) · date : « Deadline » · caution : 10 % du budget, minimum 2 000 · exigences : identité vérifiée (KYC), pas de GPS

- Obligatoires : Besoin comptable (liste: Tenue de livres / Déclaration fiscale / Bilan / Paie / Autre), Période concernée (texte)
- Facultatifs : Factures, Relevés bancaires, États financiers

### Sécurité et autre

**Sécurité** (`securite`) — lieu : un lieu : « Lieu de mission » · date : « Mission sécurité » + plage horaire · caution : 30 % du budget, minimum 20 000 · exigences : photo preuve, signature, identité vérifiée (KYC), réservée aux entreprises

- Obligatoires : Nombre d'agents (nombre), Photos du site à sécuriser (fichier)
- Facultatifs : Plan du site, Consignes de sécurité

**Autre** (`autre`) — lieu : un lieu : « Lieu d'intervention » · date : « Échéance » + plage horaire · caution : 10 % du budget, minimum 2 000

- Obligatoires : Type de besoin (liste: Sur place / Trajet / livraison / À distance)
- Facultatifs : —

## 3. Problèmes trouvés et corrigés

| # | Problème | Effet pour l'utilisateur | Correction |
|---|---|---|---|
| 1 | **Le client pouvait fixer lui-même la commission et la caution** : `platform_fee` et `escrow_amount` envoyés par l'application étaient enregistrés tels quels | Une requête modifiée avec `platform_fee: 0` supprimait la commission BlockTask ; `escrow_amount` fixait la caution du prestataire | Montants recalculés par le serveur (commission tirée des paramètres plateforme, caution tirée de la règle de catégorie), devise forcée à XOF. Test ajouté |
| 2 | **Score de réputation minimum jamais vérifié** (garde d'enfants ≥ 70, livraison médicale ≥ 70, urgente ≥ 60, aide à domicile ≥ 50) | N'importe quel prestataire pouvait postuler à une garde d'enfants | Vérification à la candidature, motif « réputation insuffisante » affiché sur web et mobile |
| 3 | **Caution bloquée différente de la caution annoncée** : l'acceptation annonçait la caution de la catégorie, le blocage en recalculait une autre (2 000–5 000 selon la réputation) | Écart entre l'écran et le montant réellement prélevé ; plantage `float × Decimal` pour les entreprises | Le blocage reprend le montant annoncé |
| 4 | **Case à cocher obligatoire** : « Ticket obligatoire ? » (courses) refusait la publication si elle n'était pas cochée | Impossible de publier des courses sans exiger de ticket | Une case non cochée vaut sa valeur par défaut ; aucune case n'est « manquante » (serveur, web, mobile) |
| 5 | **Déménagement** : « Inventaire » obligatoire alors que la règle accepte aussi « au moins un carton ou meuble » | Le choix « nombre de cartons » ne servait à rien | Inventaire facultatif ; le serveur exige l'inventaire **ou** un nombre de cartons ou de meubles |
| 6 | **Transport de personnes** : contact « à l'arrivée » exigé | Le client devait inventer un destinataire pour un trajet en taxi | Seul le contact au départ (le passager) est exigé pour le transport et le covoiturage |
| 7 | **Suivi GPS exigé pour les missions à distance** (cours en ligne, dépannage informatique à distance, conseil à distance) | Le prestataire devait partager sa position pour un cours en visio | GPS désactivé dès que la modalité est « En ligne » ou « À distance » |
| 8 | **Maintenance et réparation** : deux champs texte long obligatoires qui demandent la même chose (« Symptôme » et « Description du problème ») | Saisie en double | « Symptôme » devient facultatif |
| 9 | **Garde d'enfants** : « Autorisation parentale » obligatoire alors que c'est le parent qui publie | Document inutile exigé | Facultatif, avec une aide qui précise quand il est utile |
| 10 | **Sécurité** : nombre d'agents facultatif | Mission de gardiennage publiée sans effectif | Obligatoire (minimum 1) |
| 11 | **Correction des preuves** : la logique existait mais aucune route ne l'exposait | Le client ne pouvait que valider ou ouvrir un litige | `POST /api/missions/<id>/request-revision/` (3 demandes maximum) |
| 12 | Libellés en « XOF » dans les règles et les erreurs | Incohérent avec « FCFA » ailleurs | Tout passe en « FCFA » |

## 4. Décisions produit à prendre

1. **Seuils de réputation au lancement.** Le score de départ est 50 ; seuls 7 prestataires sur 94 en local atteignent 70. Avec la vérification désormais active, **les gardes d'enfants et livraisons médicales seront difficiles à pourvoir au lancement**. Options : abaisser à 60, ou accepter aussi un prestataire « KYC vérifié + 3 missions terminées ».
2. **Caution égale à 100 % de la marchandise sans plafond** (livraison de colis, e-commerce, alimentaire, médicale). Livrer un téléphone de 300 000 FCFA demande 300 000 FCFA de caution au livreur, ce qui exclut presque tous les livreurs indépendants. Recommandation : plafond (par exemple 100 000 FCFA) et assurance ou réservation aux entreprises au-delà.
3. **Minimums élevés sur les petits budgets.** Déménagement : 15 000 FCFA minimum même pour un budget de 10 000 ; transport lourd : 25 000 ; sécurité : 20 000. Cohérent avec le risque, mais à afficher clairement au prestataire avant qu'il postule.
4. **Massage et esthétique à domicile sans vérification d'identité ni caution.** Pour des prestations à domicile, imposer au moins le KYC vérifié.
5. **« Autre » sans photos.** Le bloc médias n'est pas activé : le client ne peut pas joindre de photo pour décrire un besoin non catégorisé.
6. **Devise.** Le bloc « financier » propose EUR et USD alors que tout le paiement est en Mobile Money FCFA. Le serveur force désormais XOF ; retirer ces options si elles réapparaissent dans l'interface.
7. **Commission affichée côté client.** Le web et le mobile calculent 5 % pour l'aperçu. Si l'administrateur change ce taux, l'aperçu sera faux (le montant débité reste juste). À terme, l'exposer dans `/api/config/market-config/`.
8. **Blocs de champs déclaratifs.** `enabled_blocks` (localisation, planification, sécurité, financier, validation…) est décrit dans `field_blocks.py` mais le formulaire ne l'utilise pas. Certaines valeurs ne correspondent pas à la réalité (validation automatique « 24 h » dans le bloc contre 48 h appliquées). Soit les brancher, soit les supprimer pour éviter la confusion.

## 5. Tests ajoutés

`backend/tests/test_category_logic.py` couvre :
- la réputation minimale ;
- les cases à cocher par défaut ;
- le transport sans contact à l'arrivée ;
- la livraison qui exige toujours ce contact ;
- le cours en ligne sans GPS ;
- le déménagement accepté avec un simple nombre de cartons ;
- les montants financiers imposés par le serveur.

Suite complète : **158 tests passent**.

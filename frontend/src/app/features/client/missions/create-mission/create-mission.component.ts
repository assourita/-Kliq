import { Component, OnInit } from '@angular/core';
import { SandboxNoticeComponent } from '../../../../shared/components/sandbox-notice/sandbox-notice.component';
import { lastValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatStepperModule, MatStepper } from '@angular/material/stepper';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Overlay, ScrollStrategy } from '@angular/cdk/overlay';
import { environment } from '../../../../../environments/environment';
import { MarketService } from '../../../../core/services/market.service';
import { PaymentService, PaymentMethod, MobileMoneyOperator } from '../../../../core/services/payment.service';
import { Web3Service } from '../../../../core/services/web3.service';
import { BlockchainService } from '../../../../core/services/blockchain.service';
import { MALI_COUNTRY, DEFAULT_PHONE_PREFIX } from '../../../../core/constants/africa.constants';
import { AuthService } from '../../../../core/services/auth.service';
import { EnterpriseMissionsNavComponent } from '../../../enterprise/enterprise-missions-nav.component';
import { CategorySchemaService, CategorySchema, FieldDefinition } from '../../../../core/services/category-schema.service';
import { MissionService } from '../../../../core/services/mission.service';
import { LandingService, LandingProvider } from '../../../../core/services/landing.service';
import { categoryVisual } from '../../../../core/utils/category-visual';
import {
  PlacesAutocompleteDirective,
  PlaceSelectedEvent,
} from '../../../../shared/directives/places-autocomplete.directive';
import {
  MapLocationPickerComponent,
  MapLocationPicked,
} from '../../../../shared/components/map-location-picker/map-location-picker.component';

interface CategoryRules {
  slug: string;
  label: string;
  mission_type: string;
  requires_deposit: boolean;
  deposit_mode: string;
  deposit_percent: number;
  deposit_fixed?: number;
  deposit_reason: string;
  requires_merchandise_value: boolean;
  client_funds_purchase?: boolean;
  requires_vehicle: boolean;
  requires_photo: boolean;
  requires_signature: boolean;
  requires_id_verification: boolean;
  requires_gps_tracking: boolean;
  enterprise_only: boolean;
  min_reputation_score: number;
  requires_pickup: boolean;
  requires_delivery: boolean;
  show_contacts?: boolean;
  requirement_labels: string[];
  location_label: string;
  date_label: string;
  show_time_range: boolean;
}

interface Category { id: string; name: string; icon: string; slug: string; rules?: CategoryRules; }

// Category types for dynamic form behavior
type CategoryType = 'delivery' | 'home_service' | 'professional' | 'security' | 'transport' | 'location_based' | 'remote' | 'other';

interface CategoryConfig {
  type: CategoryType;
  requiresPickup: boolean;
  requiresDelivery: boolean;
  showContacts: boolean;
  locationLabel: string;
  requirements: string[];
  dateType: 'deadline' | 'work_date' | 'schedule' | 'recurring';
  dateLabel: string;
  showTimeRange: boolean; // Show start/end time inputs
}

@Component({
  selector: 'app-create-mission',
  standalone: true,
  imports: [SandboxNoticeComponent, 
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatStepperModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    EnterpriseMissionsNavComponent,
    PlacesAutocompleteDirective,
    MapLocationPickerComponent,
  ],
  template: `
    <app-enterprise-missions-nav *ngIf="isEnterprise" />
    <div class="create-mission-container">
      <header class="cm-head">
        <a class="cm-back" [routerLink]="backLink"><mat-icon>arrow_back</mat-icon> Mes missions</a>
        <div class="cm-head__copy">
          <span class="cm-head__eyebrow">Nouvelle mission</span>
          <h1>Publier une mission</h1>
          <p>Choisissez d’abord le type de service, puis complétez le parcours. Le paiement reste bloqué en escrow jusqu’à validation.</p>
        </div>
      </header>

      <div class="cm-layout" [class.cm-layout--full]="stepper?.selectedIndex === 3">
      <mat-card class="form-card">
        <mat-card-content>
          <div class="listing-mode-box" *ngIf="isEnterprise">
            <label class="listing-option">
              <input type="radio" name="listingMode" [(ngModel)]="listingMode" [ngModelOptions]="{standalone: true}" value="open" />
              <span>
                <strong>Mission ouverte</strong>
                Visible dans les opportunités — les prestataires peuvent postuler à la mission
              </span>
            </label>
            <label class="listing-option">
              <input type="radio" name="listingMode" [(ngModel)]="listingMode" [ngModelOptions]="{standalone: true}" value="invite_only" />
              <span>
                <strong>Sur sollicitation uniquement</strong>
                Visible seulement après une sollicitation ciblée
              </span>
            </label>
          </div>

          <mat-stepper linear #stepper class="mission-stepper">
            <!-- Step 1: Mission Details -->
            <mat-step [stepControl]="missionDetailsForm">
              <ng-template matStepLabel>Détails</ng-template>
              <form [formGroup]="missionDetailsForm" class="step-form">
                <div class="step-panel">
                  <div class="step-panel__head">
                    <h2>Quel service vous faut-il ?</h2>
                    <p>Sélectionnez d’abord la catégorie — le formulaire s’adapte ensuite.</p>
                  </div>

                <div class="cat-picker" role="radiogroup" aria-label="Catégorie de la mission">
                  <div class="cat-picker__head">
                    <label class="field-label">Type de service *</label>
                    <div class="cat-search" *ngIf="categories.length > 8">
                      <mat-icon>search</mat-icon>
                      <input type="text" [(ngModel)]="categoryQuery" [ngModelOptions]="{standalone: true}"
                             placeholder="Rechercher un service" aria-label="Rechercher une catégorie" />
                    </div>
                  </div>
                  <div class="cat-grid" *ngIf="!loadingCategories; else catLoading">
                    <button
                      type="button"
                      *ngFor="let cat of filteredCategories"
                      class="cat-tile"
                      role="radio"
                      [attr.aria-checked]="missionDetailsForm.value.category === cat.id"
                      [class.is-selected]="missionDetailsForm.value.category === cat.id"
                      (click)="selectCategory(cat)"
                    >
                      <span class="cat-tile__visual" [style.background]="catVisual(cat).bg">
                        <img *ngIf="catVisual(cat).image as cimg" [src]="cimg" [alt]="" />
                        <mat-icon *ngIf="!catVisual(cat).image" [style.color]="catVisual(cat).tint">{{ catVisual(cat).icon }}</mat-icon>
                      </span>
                      <span class="cat-tile__name">{{ cat.name }}</span>
                      <mat-icon class="cat-tile__check" *ngIf="missionDetailsForm.value.category === cat.id">check_circle</mat-icon>
                    </button>
                    <p class="cat-empty" *ngIf="!filteredCategories.length">Aucun service ne correspond à « {{ categoryQuery }} ».</p>
                  </div>
                  <ng-template #catLoading>
                    <div class="cat-grid">
                      <div class="bt-skeleton" *ngFor="let i of [1, 2, 3, 4, 5, 6]" style="height: 88px; border-radius: 14px"></div>
                    </div>
                  </ng-template>
                  <div class="error-msg" *ngIf="missionDetailsForm.get('category')?.hasError('required') && missionDetailsForm.get('category')?.touched">
                    Sélectionnez un type de service
                  </div>
                  <div class="cat-rules" *ngIf="apiRules as rules">
                    <span *ngIf="rules.requires_deposit"><mat-icon>shield</mat-icon> Caution prestataire</span>
                    <span *ngIf="rules.requires_gps_tracking"><mat-icon>near_me</mat-icon> Suivi GPS</span>
                    <span *ngIf="rules.requires_photo"><mat-icon>photo_camera</mat-icon> Preuve photo</span>
                    <span *ngIf="rules.requires_vehicle"><mat-icon>local_shipping</mat-icon> Véhicule</span>
                    <span *ngIf="rules.requires_id_verification"><mat-icon>badge</mat-icon> Identité vérifiée</span>
                  </div>
                </div>

                <div class="cm-reveal" *ngIf="selectedCategory">
                <div class="cm-reveal__banner">
                  <mat-icon>{{ catVisual(selectedCategory).icon }}</mat-icon>
                  <div>
                    <strong>{{ selectedCategory.name }}</strong>
                    <span>Complétez maintenant les détails de votre mission</span>
                  </div>
                </div>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Titre de la mission</mat-label>
                  <input matInput formControlName="title" placeholder="Prérempli avec la catégorie — vous pouvez préciser">
                  <mat-hint>Modifiez-le pour préciser le besoin (lieu, urgence…)</mat-hint>
                  <mat-error *ngIf="missionDetailsForm.get('title')?.hasError('required')">
                    Le titre est requis
                  </mat-error>
                  <mat-error *ngIf="missionDetailsForm.get('title')?.hasError('minlength')">
                    Au moins 5 caractères
                  </mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width desc-field">
                  <mat-label>Description</mat-label>
                  <textarea
                    matInput
                    formControlName="description"
                    rows="4"
                    placeholder="Décrivez en détail ce que vous attendez…"
                  ></textarea>
                  <mat-error *ngIf="missionDetailsForm.get('description')?.hasError('required')">
                    La description est requise
                  </mat-error>
                </mat-form-field>

                <div class="form-row">
                  <mat-form-field appearance="outline">
                    <mat-label>Budget (FCFA)</mat-label>
                    <input matInput type="number" formControlName="budget" placeholder="50000">
                    <span matSuffix>FCFA</span>
                    <mat-error *ngIf="missionDetailsForm.get('budget')?.hasError('required')">
                      Le budget est requis
                    </mat-error>
                    <mat-error *ngIf="missionDetailsForm.get('budget')?.hasError('min')">
                      Min 2 500 FCFA
                    </mat-error>
                  </mat-form-field>
                </div>

                <!-- Date + heure (calendrier + horloge) -->
                <div class="date-field-container">
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>{{ dateLabel }}</mat-label>
                    <input matInput [matDatepicker]="missionDatePicker" formControlName="deadline" [min]="minDate">
                    <mat-datepicker-toggle matIconSuffix [for]="missionDatePicker"></mat-datepicker-toggle>
                    <mat-datepicker #missionDatePicker></mat-datepicker>
                    <mat-error *ngIf="missionDetailsForm.get('deadline')?.hasError('required')">
                      La date est requise
                    </mat-error>
                  </mat-form-field>

                  <!-- Une seule heure (deadline / livraison ponctuelle) -->
                  <mat-form-field appearance="outline" class="time-field full-width" *ngIf="!showTimeRange">
                    <mat-label>Heure</mat-label>
                    <input matInput type="time" formControlName="start_time">
                    <mat-icon matSuffix>schedule</mat-icon>
                    <mat-error *ngIf="missionDetailsForm.get('start_time')?.hasError('required')">
                      L'heure est requise
                    </mat-error>
                  </mat-form-field>

                  <!-- Plage horaire (RDV, intervention, déménagement…) -->
                  <div class="time-range-row" *ngIf="showTimeRange">
                    <mat-form-field appearance="outline" class="time-field">
                      <mat-label>Heure de début</mat-label>
                      <input matInput type="time" formControlName="start_time">
                      <mat-icon matSuffix>schedule</mat-icon>
                      <mat-error *ngIf="missionDetailsForm.get('start_time')?.hasError('required')">
                        Requis
                      </mat-error>
                    </mat-form-field>
                    <mat-form-field appearance="outline" class="time-field">
                      <mat-label>Heure de fin (optionnel)</mat-label>
                      <input matInput type="time" formControlName="end_time">
                      <mat-icon matSuffix>schedule</mat-icon>
                    </mat-form-field>
                  </div>

                  <p class="duration-hint" *ngIf="showTimeRange && computedDurationMinutes">
                    <mat-icon>timelapse</mat-icon>
                    Durée estimée : {{ computedDurationMinutes }} minutes (calculée depuis les heures)
                  </p>
                </div>
                </div><!-- /.cm-reveal -->
                </div>
              </form>

              <div class="step-actions">
                <button mat-flat-button color="primary" type="button"
                        [disabled]="missionDetailsForm.invalid"
                        (click)="goNextFromDetails(stepper)">
                  Suivant
                  <mat-icon>arrow_forward</mat-icon>
                </button>
              </div>
            </mat-step>

            <!-- Step 2: Locations - Dynamic based on category -->
            <mat-step [stepControl]="locationsForm">
              <ng-template matStepLabel>{{ isRemoteMission ? 'Lieu' : locationStepLabel }}</ng-template>
              <form [formGroup]="locationsForm" class="step-form">
                <div class="step-panel">
                  <div class="step-panel__head">
                    <h2>{{ isRemoteMission ? 'Mission à distance' : locationStepLabel }}</h2>
                    <p>{{ isRemoteMission ? 'Aucun déplacement terrain requis pour cette catégorie.' : 'Indiquez où la mission doit être réalisée' }}</p>
                  </div>

                <div class="shape-choice" *ngIf="selectedCategory?.slug === 'cours-particuliers'">
                  <p class="field-label">Modalité du cours *</p>
                  <label class="listing-option">
                    <input type="radio" name="courseMode" [checked]="customData['course_mode'] !== 'En ligne'"
                           (change)="setCourseMode('Présentiel')" />
                    <span><strong>Présentiel</strong> Le prestataire se déplace au lieu indiqué</span>
                  </label>
                  <label class="listing-option">
                    <input type="radio" name="courseMode" [checked]="customData['course_mode'] === 'En ligne'"
                           (change)="setCourseMode('En ligne')" />
                    <span><strong>En ligne</strong> Aucun déplacement, pas d’adresse à renseigner</span>
                  </label>
                </div>

                <div class="shape-choice" *ngIf="selectedCategory?.slug === 'autre'">
                  <p class="field-label">Type de besoin *</p>
                  <label class="listing-option">
                    <input type="radio" name="serviceShape" [checked]="customData['service_shape'] === 'Sur place' || !customData['service_shape']"
                           (change)="setServiceShape('Sur place')" />
                    <span><strong>Sur place</strong> Un seul lieu d’intervention</span>
                  </label>
                  <label class="listing-option">
                    <input type="radio" name="serviceShape" [checked]="customData['service_shape'] === 'Trajet / livraison'"
                           (change)="setServiceShape('Trajet / livraison')" />
                    <span><strong>Trajet / livraison</strong> Un départ et une arrivée</span>
                  </label>
                  <label class="listing-option">
                    <input type="radio" name="serviceShape" [checked]="customData['service_shape'] === 'À distance'"
                           (change)="setServiceShape('À distance')" />
                    <span><strong>À distance</strong> Aucun lieu physique</span>
                  </label>
                </div>

                <div class="shape-choice" *ngIf="selectedCategory?.slug === 'conseil-juridique'">
                  <p class="field-label">Modalité de consultation *</p>
                  <label class="listing-option">
                    <input type="radio" name="consultMode" [checked]="customData['consultation_mode'] !== 'À distance'"
                           (change)="setConsultationMode('Présentiel')" />
                    <span><strong>Présentiel</strong> Rendez-vous au lieu indiqué</span>
                  </label>
                  <label class="listing-option">
                    <input type="radio" name="consultMode" [checked]="customData['consultation_mode'] === 'À distance'"
                           (change)="setConsultationMode('À distance')" />
                    <span><strong>À distance</strong> Aucun déplacement, pas d’adresse à renseigner</span>
                  </label>
                </div>

                <div class="shape-choice" *ngIf="selectedCategory?.slug === 'technologie'">
                  <p class="field-label">Modalité d’intervention *</p>
                  <label class="listing-option">
                    <input type="radio" name="techMode" [checked]="customData['intervention_mode'] !== 'À distance'"
                           (change)="setInterventionMode('Présentiel')" />
                    <span><strong>Présentiel</strong> Le prestataire se déplace au lieu indiqué</span>
                  </label>
                  <label class="listing-option">
                    <input type="radio" name="techMode" [checked]="customData['intervention_mode'] === 'À distance'"
                           (change)="setInterventionMode('À distance')" />
                    <span><strong>À distance</strong> Dépannage logiciel, pas d’adresse à renseigner</span>
                  </label>
                </div>

                <div class="remote-banner" *ngIf="isRemoteMission">
                  <mat-icon>laptop_mac</mat-icon>
                  <div>
                    <strong>Pas d’adresse physique</strong>
                    <span>Cette mission se déroule à distance. Vous pouvez passer à l’étape suivante.</span>
                  </div>
                </div>

                <!-- DELIVERY / TRANSPORT: Pickup + Delivery -->
                <ng-container *ngIf="showsRouteLocations">
                  <div class="location-section">
                    <h3>
                      <mat-icon>location_on</mat-icon>
                      {{ pickupSectionTitle }}
                    </h3>
                    <div class="geo-row">
                      <button type="button" class="geo-btn" (click)="useMyLocation('pickup')" [disabled]="geoLoading === 'pickup'">
                        <mat-spinner diameter="16" *ngIf="geoLoading === 'pickup'"></mat-spinner>
                        <mat-icon *ngIf="geoLoading !== 'pickup'">my_location</mat-icon>
                        Ma position
                      </button>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>{{ pickupAddressLabel }}</mat-label>
                      <input matInput formControlName="pickup_address" [placeholder]="pickupAddressPlaceholder"
                             appPlacesAutocomplete (placeSelected)="onAddressPlaceSelected('pickup', $event)">
                      <mat-error *ngIf="locationsForm.get('pickup_address')?.hasError('required')">
                        L'adresse est requise
                      </mat-error>
                    </mat-form-field>
                    <app-map-location-picker
                      [latitude]="locationsForm.value.pickup_latitude"
                      [longitude]="locationsForm.value.pickup_longitude"
                      (locationPicked)="onMapLocationPicked('pickup', $event)"
                      (locationCleared)="onMapLocationCleared('pickup')">
                    </app-map-location-picker>

                    <p class="hint-text" *ngIf="!locationsForm.value.pickup_latitude">
                      <mat-icon>info</mat-icon>
                      Placez le point de départ sur la carte pour enregistrer les coordonnées GPS.
                    </p>
                    <div class="form-row" *ngIf="categoryConfig.showContacts || showsRouteLocations">
                      <mat-form-field appearance="outline">
                        <mat-label>Nom du contact *</mat-label>
                        <input matInput formControlName="pickup_contact_name">
                        <mat-error>Le nom du contact est requis</mat-error>
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Téléphone *</mat-label>
                        <input matInput formControlName="pickup_contact_phone">
                        <mat-error>Le téléphone du contact est requis</mat-error>
                      </mat-form-field>
                    </div>
                  </div>

                  <div class="location-section" *ngIf="showsRouteLocations">
                    <h3>
                      <mat-icon>flag</mat-icon>
                      {{ deliverySectionTitle }}
                    </h3>
                    <div class="geo-row">
                      <button type="button" class="geo-btn" (click)="useMyLocation('delivery')" [disabled]="geoLoading === 'delivery'">
                        <mat-spinner diameter="16" *ngIf="geoLoading === 'delivery'"></mat-spinner>
                        <mat-icon *ngIf="geoLoading !== 'delivery'">my_location</mat-icon>
                        Ma position
                      </button>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>{{ deliveryAddressLabel }}</mat-label>
                      <input matInput formControlName="delivery_address" [placeholder]="deliveryAddressPlaceholder"
                             appPlacesAutocomplete (placeSelected)="onAddressPlaceSelected('delivery', $event)">
                      <mat-error *ngIf="locationsForm.get('delivery_address')?.hasError('required')">
                        L'adresse est requise
                      </mat-error>
                    </mat-form-field>
                    <app-map-location-picker
                      [latitude]="locationsForm.value.delivery_latitude"
                      [longitude]="locationsForm.value.delivery_longitude"
                      (locationPicked)="onMapLocationPicked('delivery', $event)"
                      (locationCleared)="onMapLocationCleared('delivery')">
                    </app-map-location-picker>

                    <p class="hint-text" *ngIf="!locationsForm.value.delivery_latitude">
                      <mat-icon>info</mat-icon>
                      Placez le point d’arrivée sur la carte pour enregistrer les coordonnées GPS.
                    </p>
                    <div class="form-row" *ngIf="categoryConfig.showContacts || showsRouteLocations">
                      <mat-form-field appearance="outline">
                        <mat-label>Nom du contact *</mat-label>
                        <input matInput formControlName="delivery_contact_name">
                        <mat-error>Le nom du contact est requis</mat-error>
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Téléphone *</mat-label>
                        <input matInput formControlName="delivery_contact_phone">
                        <mat-error>Le téléphone du contact est requis</mat-error>
                      </mat-form-field>
                    </div>
                  </div>
                </ng-container>

                <!-- HOME / PRO / SECURITY: single intervention location -->
                <ng-container *ngIf="showsServiceLocation">
                  <div class="location-section">
                    <h3>
                      <mat-icon>home</mat-icon>
                      {{ locationStepLabel }}
                    </h3>
                    <div class="geo-row">
                      <button type="button" class="geo-btn" (click)="useMyLocation('service')" [disabled]="geoLoading === 'service'">
                        <mat-spinner diameter="16" *ngIf="geoLoading === 'service'"></mat-spinner>
                        <mat-icon *ngIf="geoLoading !== 'service'">my_location</mat-icon>
                        Ma position
                      </button>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Adresse complète</mat-label>
                      <input matInput formControlName="service_location" placeholder="Ex: Bamako, quartier, rue, immeuble, apt"
                             appPlacesAutocomplete (placeSelected)="onAddressPlaceSelected('service', $event)">
                      <mat-error *ngIf="locationsForm.get('service_location')?.hasError('required')">
                        L'adresse est requise
                      </mat-error>
                    </mat-form-field>
                    <app-map-location-picker
                      [latitude]="locationsForm.value.delivery_latitude"
                      [longitude]="locationsForm.value.delivery_longitude"
                      (locationPicked)="onMapLocationPicked('service', $event)"
                      (locationCleared)="onMapLocationCleared('service')">
                    </app-map-location-picker>
                    <p class="hint-text" *ngIf="!locationsForm.value.delivery_latitude">
                      <mat-icon>info</mat-icon>
                      Placez le lieu sur la carte pour enregistrer les coordonnées GPS.
                    </p>
                    <p class="hint-text">
                      <mat-icon>info</mat-icon>
                      Le prestataire ne verra votre adresse qu'après acceptation de la mission.
                    </p>
                  </div>
                </ng-container>

                <div class="match-box" *ngIf="suggestedProviders.length">
                  <h3><mat-icon>person_search</mat-icon> Prestataires suggérés près de vous</h3>
                  <p class="hint-text">
                    Classement automatique : catégorie, distance, note, disponibilité.
                    Choisissez un prestataire pour lui proposer la mission dès qu'elle sera payée, ou laissez la mission ouverte à tous.
                  </p>
                  <div class="match-row" *ngFor="let p of suggestedProviders" [class.selected]="selectedProvider?.id === p.id">
                    <strong>{{ p.first_name }} {{ p.last_name }}</strong>
                    <span>{{ p.match_score }}/100</span>
                    <span *ngIf="p.distance_km != null">{{ p.distance_km }} km</span>
                    <span class="muted">{{ (p.match_reasons || []).slice(0, 2).join(' · ') }}</span>
                    <button mat-stroked-button type="button" class="match-pick" (click)="toggleSelectedProvider(p)">
                      <mat-icon>{{ selectedProvider?.id === p.id ? 'check_circle' : 'person_add' }}</mat-icon>
                      {{ selectedProvider?.id === p.id ? 'Choisi' : 'Choisir' }}
                    </button>
                  </div>
                  <p class="hint-text" *ngIf="selectedProvider">
                    <mat-icon>send</mat-icon>
                    La mission sera proposée directement à {{ selectedProvider.first_name }} dès que le paiement sera confirmé.
                  </p>
                  <a class="match-link" [routerLink]="assignProvidersLink" target="_blank">Voir tous les prestataires</a>
                </div>

                </div>
              </form>

              <div class="step-actions">
                <button mat-button matStepperPrevious>Retour</button>
                <button mat-flat-button color="primary" (click)="goNextFromLocations(stepper)" [disabled]="!locationsStepReady">
                  Suivant
                  <mat-icon>arrow_forward</mat-icon>
                </button>
              </div>
            </mat-step>

            <!-- Step 3: Requirements -->
            <mat-step [completed]="optionsStepValid">
              <ng-template matStepLabel>Options</ng-template>
              <div class="step-form">
                <div class="step-panel">
                  <div class="step-panel__head">
                    <h2>Options & exigences</h2>
                    <p>{{ selectedCategory?.name || 'Selon la catégorie choisie' }}</p>
                  </div>
                <h3 class="sr-only">Exigences — {{ selectedCategory?.name || 'catégorie' }}</h3>

                <div class="category-rules-info" *ngIf="apiRules">
                  <mat-icon>policy</mat-icon>
                  <div>
                    <p *ngIf="apiRules.deposit_reason"><strong>Caution :</strong> {{ apiRules.deposit_reason }}</p>
                    <p *ngIf="apiRules.requirement_labels?.length">
                      <strong>Obligatoire :</strong> {{ apiRules.requirement_labels.join(' · ') }}
                    </p>
                  </div>
                </div>

                <div class="schema-loading" *ngIf="schemaLoading">
                  <mat-spinner diameter="28"></mat-spinner>
                  <span>Chargement des champs spécifiques…</span>
                </div>

                <mat-form-field appearance="outline" class="full-width" *ngIf="requiresMerchandiseValue">
                  <mat-label>Valeur de la marchandise (FCFA)</mat-label>
                  <input matInput type="number" min="1000" [(ngModel)]="merchandiseValue"
                    [ngModelOptions]="{standalone: true}" (ngModelChange)="refreshDepositPreview()" />
                  <mat-hint>Caution prestataire basée sur cette valeur (colis, médicaments…)</mat-hint>
                </mat-form-field>
                <div class="error-msg" *ngIf="optionsAttempted && requiresMerchandiseValue && (!merchandiseValue || merchandiseValue < 1000)">
                  Indiquez une valeur d’au moins 1 000 FCFA
                </div>

                <div class="deposit-preview" *ngIf="showDepositPreview()">
                  <mat-icon>security</mat-icon>
                  Caution prestataire estimée : <strong>{{ estimatedDepositPreview | number:'1.0-0' }} FCFA</strong>
                  <span *ngIf="apiRules?.deposit_mode === 'fixed'"> (fixe, restituée en fin de mission)</span>
                </div>
                <p class="deposit-hint" *ngIf="requiresMerchandiseValue && !merchandiseValue">
                  Saisissez la valeur de la marchandise pour calculer la caution (équivalent au prix confié).
                </p>
                <p class="deposit-hint" *ngIf="clientFundsPurchase">
                  Le montant des courses (champ ci-dessous) est bloqué par vous à la création ;
                  le prestataire avance les achats et est remboursé à la livraison, en plus du budget mission.
                </p>

                <!-- Render custom fields from category schema -->
                <div *ngIf="hasCustomFields()" class="custom-fields-section">
                  <h4>Champs spécifiques — {{ selectedCategory?.name }}</h4>
                  <div *ngFor="let field of getVisibleCustomFields()" class="custom-field">
                    <mat-form-field appearance="outline" class="full-width" *ngIf="field.type === 'text' || field.type === 'textarea'">
                      <mat-label>{{ field.label }}{{ field.required ? ' *' : '' }}</mat-label>
                      <input *ngIf="field.type === 'text'" matInput [placeholder]="field.placeholder || ''"
                        [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}">
                      <textarea *ngIf="field.type === 'textarea'" matInput rows="3"
                        [placeholder]="field.placeholder || ''"
                        [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}"></textarea>
                      <mat-hint *ngIf="field.help_text">{{ field.help_text }}</mat-hint>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="full-width" *ngIf="field.type === 'number'">
                      <mat-label>{{ field.label }}{{ field.required ? ' *' : '' }}</mat-label>
                      <input matInput type="number" [placeholder]="field.placeholder || ''"
                        [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}">
                      <mat-hint *ngIf="field.help_text">{{ field.help_text }}</mat-hint>
                    </mat-form-field>

                    <div class="custom-select" *ngIf="field.type === 'select' && field.options">
                      <label>{{ field.label }}{{ field.required ? ' *' : '' }}</label>
                      <select [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}">
                        <option value="" disabled selected>Choisir...</option>
                        <option *ngFor="let opt of field.options" [ngValue]="opt">{{ opt }}</option>
                      </select>
                      <p class="hint" *ngIf="field.help_text">{{ field.help_text }}</p>
                    </div>

                    <div class="custom-checkbox" *ngIf="field.type === 'boolean'">
                      <mat-checkbox [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}">
                        {{ field.label }}{{ field.required ? ' *' : '' }}
                      </mat-checkbox>
                      <p class="hint" *ngIf="field.help_text">{{ field.help_text }}</p>
                    </div>

                    <mat-form-field appearance="outline" class="full-width" *ngIf="field.type === 'date'">
                      <mat-label>{{ field.label }}{{ field.required ? ' *' : '' }}</mat-label>
                      <input matInput [matDatepicker]="datePicker" [(ngModel)]="customData[field.name]" [ngModelOptions]="{standalone: true}">
                      <mat-datepicker-toggle matIconSuffix [for]="datePicker"></mat-datepicker-toggle>
                      <mat-datepicker #datePicker></mat-datepicker>
                      <mat-hint *ngIf="field.help_text">{{ field.help_text }}</mat-hint>
                    </mat-form-field>

                    <div class="custom-file" *ngIf="field.type === 'file'">
                      <label>{{ field.label }}{{ field.required ? ' *' : '' }}</label>
                      <p class="hint" *ngIf="field.help_text">{{ field.help_text }}</p>
                      <p class="hint">{{ fileAcceptHint(field) }} · 8 Mo max par fichier</p>
                      <input
                        type="file"
                        [attr.accept]="fileAccept(field)"
                        [attr.multiple]="(field.validation?.max_files || 1) > 1 ? true : null"
                        (change)="onCustomFilesSelected(field, $event)"
                      >
                      <div class="file-list" *ngIf="getCustomFiles(field.name).length">
                        <span class="file-chip" *ngFor="let f of getCustomFiles(field.name); let i = index">
                          <img *ngIf="isImageFile(f)" class="file-preview" [src]="filePreviewUrl(f)" [alt]="f.name" />
                          <span class="file-chip__meta">{{ f.name }} · {{ formatFileSize(f.size) }}</span>
                          <button type="button" mat-icon-button (click)="removeCustomFile(field.name, i)" aria-label="Retirer le fichier">
                            <mat-icon>close</mat-icon>
                          </button>
                        </span>
                      </div>
                      <div class="error-msg" *ngIf="optionsAttempted && field.required && !getCustomFiles(field.name).length">
                        Fichier obligatoire
                      </div>
                    </div>
                  </div>
                </div>
                <div class="error-msg" *ngIf="optionsAttempted && optionsError">{{ optionsError }}</div>

                <div class="checkbox-group">
                  <mat-checkbox [(ngModel)]="requirements.requires_vehicle" [ngModelOptions]="{standalone: true}"
                    [disabled]="!!apiRules?.requires_vehicle"
                    [matTooltip]="apiRules?.requires_vehicle ? 'Imposé par ce type de service' : ''">
                    <mat-icon>local_shipping</mat-icon>
                    Véhicule requis
                  </mat-checkbox>

                  <mat-checkbox [(ngModel)]="requirements.requires_photo" [ngModelOptions]="{standalone: true}"
                    [disabled]="!!apiRules?.requires_photo"
                    [matTooltip]="apiRules?.requires_photo ? 'Imposé par ce type de service' : ''">
                    <mat-icon>photo_camera</mat-icon>
                    Photo obligatoire
                  </mat-checkbox>

                  <mat-checkbox [(ngModel)]="requirements.requires_signature" [ngModelOptions]="{standalone: true}"
                    [disabled]="!!apiRules?.requires_signature"
                    [matTooltip]="apiRules?.requires_signature ? 'Imposé par ce type de service' : ''">
                    <mat-icon>draw</mat-icon>
                    Signature requise
                  </mat-checkbox>

                  <mat-checkbox [(ngModel)]="requires_id_verification" [ngModelOptions]="{standalone: true}"
                    [disabled]="!!apiRules?.requires_id_verification"
                    [matTooltip]="apiRules?.requires_id_verification ? 'Imposé par ce type de service' : ''">
                    <mat-icon>badge</mat-icon>
                    Vérification ID
                  </mat-checkbox>
                </div>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Instructions spéciales</mat-label>
                  <textarea 
                    matInput 
                    [(ngModel)]="special_instructions" 
                    [ngModelOptions]="{standalone: true}"
                    rows="3"
                    placeholder="Ex: Sonner à l'interphone, colis fragile..."
                  ></textarea>
                </mat-form-field>

                <div class="summary-card">
                  <h4>Récapitulatif</h4>
                  <div class="summary-item">
                    <span>Mission:</span>
                    <strong>{{ missionDetailsForm.value.title || '-' }}</strong>
                  </div>
                  <div class="summary-item">
                    <span>Catégorie:</span>
                    <strong>{{ selectedCategory?.name || '-' }}</strong>
                  </div>
                  <div class="summary-item">
                    <span>Budget:</span>
                    <strong>{{ missionDetailsForm.value.budget ? (missionDetailsForm.value.budget | number) + ' FCFA' : '-' }}</strong>
                  </div>
                  <div class="summary-item">
                    <span>{{ dateLabel }}:</span>
                    <strong>{{ scheduleSummary }}</strong>
                  </div>
                  <div class="summary-item" *ngIf="isDeliveryType">
                    <span>Itinéraire:</span>
                    <strong>{{ locationsForm.value.pickup_address || 'Départ' }} → {{ locationsForm.value.delivery_address || 'Arrivée' }}</strong>
                  </div>

                  <!-- Home service location -->
                  <div class="summary-item" *ngIf="isHomeServiceType">
                    <span>Lieu:</span>
                    <strong>{{ locationsForm.value.service_location || '-' }}</strong>
                  </div>

                  <!-- Escrow info -->
                  <div class="escrow-notice" *ngIf="directPayment">
                    <mat-icon>handshake</mat-icon>
                    <p>
                      <strong>Paiement direct au prestataire</strong><br>
                      Aucun paiement maintenant. Vous convenez du prix avec le prestataire et le payez directement (espèces, Orange Money, Moov Money) une fois le travail terminé.
                    </p>
                  </div>
                  <div class="escrow-notice" *ngIf="!directPayment">
                    <mat-icon>shield</mat-icon>
                    <p>
                      <strong>Paiement sécurisé via escrow</strong><br>
                      Les coordonnées du client et du prestataire seront échangées uniquement après acceptation mutuelle et dépôt des cautions.
                    </p>
                  </div>
                </div>
                </div>
              </div>

              <div class="step-actions">
                <button mat-button matStepperPrevious>Retour</button>
                <button *ngIf="!directPayment" mat-flat-button color="primary" type="button" (click)="goNextFromOptions(stepper)">
                  Suivant
                  <mat-icon>arrow_forward</mat-icon>
                </button>
                <button *ngIf="directPayment" mat-flat-button color="primary" type="button"
                        (click)="createMission()" [disabled]="isSubmitting">
                  <mat-spinner diameter="20" *ngIf="isSubmitting"></mat-spinner>
                  <ng-container *ngIf="!isSubmitting">
                    <mat-icon>send</mat-icon>
                    Publier la mission
                  </ng-container>
                </button>
              </div>
            </mat-step>

            <!-- Step 4: Payment -->
            <mat-step *ngIf="!directPayment" [stepControl]="paymentForm" label="Payer">
              <div class="step-content checkout-step" [formGroup]="paymentForm">
                <div class="step-panel checkout-panel">
                  <div class="step-panel__head">
                    <h2>Paiement sécurisé</h2>
                    <p>Vérifiez le récapitulatif puis payez par Mobile Money</p>
                  </div>
                  <app-sandbox-notice></app-sandbox-notice>
                <div class="checkout-layout">
                  <aside class="checkout-summary">
                    <div class="summary-header">
                      <mat-icon>receipt_long</mat-icon>
                      <div>
                        <h3>Récapitulatif</h3>
                        <p>Vérification avant débit Mobile Money</p>
                      </div>
                    </div>

                    <div class="mission-recap">
                      <span class="recap-label">Mission</span>
                      <strong class="recap-title">{{ missionDetailsForm.value.title || '—' }}</strong>
                      <span class="recap-meta" *ngIf="missionDetailsForm.value.budget">
                        Budget · {{ missionDetailsForm.value.budget | number:'1.0-0' }} FCFA
                      </span>
                    </div>

                    <div class="summary-lines">
                      <div class="summary-line" *ngIf="selectedProvider">
                        <span>Proposée directement à</span>
                        <strong>{{ selectedProvider.first_name }} {{ selectedProvider.last_name }}</strong>
                      </div>
                      <div class="summary-line">
                        <span>Budget mission (service)</span>
                        <strong>{{ paymentBudget | number:'1.0-0' }} FCFA</strong>
                      </div>
                      <div class="summary-line" *ngIf="clientFundsPurchase && paymentShoppingAdvance > 0">
                        <span>Courses bloquées (remboursement achats)</span>
                        <strong>{{ paymentShoppingAdvance | number:'1.0-0' }} FCFA</strong>
                      </div>
                      <div class="summary-line muted">
                        <span>Frais plateforme (5 % du service)</span>
                        <strong>{{ paymentPlatformFee | number:'1.0-0' }} FCFA</strong>
                      </div>
                      <div class="summary-line muted">
                        <span>Net service prestataire</span>
                        <strong>{{ paymentProviderNet | number:'1.0-0' }} FCFA</strong>
                      </div>
                      <div class="summary-line muted" *ngIf="clientFundsPurchase && paymentShoppingAdvance > 0">
                        <span>+ Remboursement courses</span>
                        <strong>{{ paymentShoppingAdvance | number:'1.0-0' }} FCFA</strong>
                      </div>
                      <div class="summary-line total">
                        <span>Total débité Mobile Money</span>
                        <strong>{{ paymentTotalDebited | number:'1.0-0' }} FCFA</strong>
                      </div>
                    </div>

                    <div class="escrow-pill">
                      <mat-icon>account_balance_wallet</mat-icon>
                      <span>Fonds bloqués en escrow jusqu'à validation de la mission</span>
                    </div>
                  </aside>

                  <main class="checkout-payment">
                    <div class="secure-banner">
                      <mat-icon>lock</mat-icon>
                      <div>
                        <strong>Paiement Mobile Money — Mali</strong>
                        <p>Débit sécurisé via Orange Money ou Moov Money</p>
                        <p class="sandbox-hint" *ngIf="!isProd && !phoneValidation">Sandbox : utilisez l’OTP <code>1234</code></p>
                      </div>
                    </div>

                    <h4 class="section-label">Choisissez votre opérateur</h4>
                    <div class="operator-grid">
                      <button
                        type="button"
                        class="operator-tile orange"
                        [class.selected]="paymentForm.value.operator === 'orange'"
                        (click)="selectOperator('orange')"
                      >
                        <span class="op-logo">OM</span>
                        <span class="op-name">Orange Money</span>
                      </button>
                      <button
                        type="button"
                        class="operator-tile moov"
                        [class.selected]="paymentForm.value.operator === 'moov'"
                        (click)="selectOperator('moov')"
                      >
                        <span class="op-logo">MV</span>
                        <span class="op-name">Moov Money</span>
                      </button>
                    </div>
                    <p class="field-error" *ngIf="paymentForm.get('operator')?.invalid && paymentForm.get('operator')?.touched">
                      Sélectionnez Orange Money ou Moov Money
                    </p>

                    <h4 class="section-label">Numéro à débiter</h4>
                    <div class="phone-checkout">
                      <div class="country-chip">
                        <span>{{ maliCountry.flag }}</span>
                        <strong>{{ maliCountry.phonePrefix }}</strong>
                      </div>
                      <mat-form-field appearance="outline" class="phone-field">
                        <mat-label>Numéro Mobile Money</mat-label>
                        <input matInput formControlName="phone_number" type="tel" inputmode="numeric" [placeholder]="maliCountry.phonePlaceholder">
                        <mat-icon matPrefix>smartphone</mat-icon>
                        <mat-error *ngIf="paymentForm.get('phone_number')?.hasError('required')">Numéro requis</mat-error>
                        <mat-error *ngIf="paymentForm.get('phone_number')?.hasError('pattern')">8 chiffres (ex. 70 XX XX XX)</mat-error>
                      </mat-form-field>
                    </div>

                    <p class="sandbox-hint" *ngIf="phoneValidation">
                      Après « Payer », la page sécurisée Jɛmɛnipay s'ouvre : choisissez Orange Money ou Moov Money et validez le paiement.
                      <ng-container *ngIf="paymentsSandbox"> En mode test, le paiement est simulé par Jɛmɛnipay.</ng-container>
                    </p>
                    <h4 class="section-label" *ngIf="!phoneValidation">Confirmation OTP</h4>
                    <div class="otp-box" *ngIf="!phoneValidation">
                      <mat-form-field appearance="outline" class="otp-field">
                        <mat-label>Code reçu sur votre téléphone</mat-label>
                        <input matInput formControlName="otp" type="text" maxlength="6" [placeholder]="isProd ? '••••' : '1234'" autocomplete="one-time-code">
                        <mat-icon matPrefix>pin</mat-icon>
                        <mat-hint>{{ isProd ? 'Saisissez le code reçu par SMS / notification' : 'Sandbox : le code est 1234' }}</mat-hint>
                      </mat-form-field>
                    </div>

                    <div class="trust-badges">
                      <span><mat-icon>verified_user</mat-icon> Chiffrement</span>
                      <span><mat-icon>shield</mat-icon> Escrow</span>
                      <span *ngIf="blockchainAvailable"><mat-icon>link</mat-icon> Sepolia</span>
                    </div>
                  </main>
                </div>
                </div>
              </div>

              <div class="step-actions checkout-actions">
                <button mat-button matStepperPrevious>Retour</button>
                <button
                  mat-flat-button
                  color="primary"
                  (click)="createMission()"
                  [disabled]="isSubmitting || paymentForm.invalid"
                  class="pay-submit-btn"
                >
                  <mat-spinner diameter="20" *ngIf="isSubmitting"></mat-spinner>
                  <span *ngIf="!isSubmitting">
                    <mat-icon>payments</mat-icon>
                    Payer {{ paymentTotalDebited | number:'1.0-0' }} FCFA et créer
                  </span>
                </button>
              </div>
            </mat-step>
          </mat-stepper>
        </mat-card-content>
      </mat-card>

      <aside class="cm-summary" *ngIf="stepper.selectedIndex < 3" aria-label="Récapitulatif de la mission">
        <div class="cm-summary__card">
          <div class="cm-summary__mission">
            <span class="cm-summary__icon" [style.background]="selectedCategory ? catVisual(selectedCategory).bg : '#F2F4F7'"
                  [style.color]="selectedCategory ? catVisual(selectedCategory).tint : '#8A93A5'">
              <mat-icon>{{ selectedCategory ? catVisual(selectedCategory).icon : 'add_task' }}</mat-icon>
            </span>
            <div>
              <span class="cm-summary__cat">{{ selectedCategory?.name || 'Type de service' }}</span>
              <strong>{{ missionDetailsForm.value.title || 'Titre de la mission' }}</strong>
            </div>
          </div>

          <ul class="cm-summary__facts">
            <li>
              <mat-icon>event</mat-icon>
              <span>{{ missionDetailsForm.value.deadline ? scheduleSummary : 'Date à définir' }}</span>
            </li>
            <li *ngIf="showsRouteLocations">
              <mat-icon>route</mat-icon>
              <span>{{ locationsForm.value.pickup_address || 'Départ' }} → {{ locationsForm.value.delivery_address || 'Arrivée' }}</span>
            </li>
            <li *ngIf="showsServiceLocation">
              <mat-icon>place</mat-icon>
              <span>{{ locationsForm.value.service_location || 'Adresse à définir' }}</span>
            </li>
            <li *ngIf="showDepositPreview()">
              <mat-icon>shield</mat-icon>
              <span>Caution prestataire {{ estimatedDepositPreview | number:'1.0-0' }} FCFA</span>
            </li>
          </ul>

          <dl class="cm-summary__money" *ngIf="directPayment">
            <dt>Budget indicatif</dt>
            <dd>{{ paymentBudget | number:'1.0-0' }} FCFA</dd>
          </dl>

          <dl class="cm-summary__money" *ngIf="!directPayment">
            <dt>Budget du service</dt>
            <dd>{{ paymentBudget | number:'1.0-0' }} FCFA</dd>
            <ng-container *ngIf="clientFundsPurchase && paymentShoppingAdvance > 0">
              <dt>Courses avancées</dt>
              <dd>{{ paymentShoppingAdvance | number:'1.0-0' }} FCFA</dd>
            </ng-container>
            <dt class="muted">dont frais BlockTask (5 %)</dt>
            <dd class="muted">{{ paymentPlatformFee | number:'1.0-0' }} FCFA</dd>
            <dt class="muted">Net pour le prestataire</dt>
            <dd class="muted">{{ paymentProviderNet | number:'1.0-0' }} FCFA</dd>
            <dt class="total">Total à payer</dt>
            <dd class="total">{{ paymentTotalDebited | number:'1.0-0' }} FCFA</dd>
          </dl>
        </div>

        <div class="cm-summary__escrow" *ngIf="directPayment">
          <mat-icon>handshake</mat-icon>
          <div>
            <strong>Paiement direct</strong>
            <span>Rien à payer maintenant : vous réglez le prestataire directement, une fois le travail terminé.</span>
          </div>
        </div>

        <div class="cm-summary__escrow" *ngIf="!directPayment">
          <mat-icon>lock</mat-icon>
          <div>
            <strong>Protégé par l'escrow BlockTask</strong>
            <span>Votre paiement est bloqué, puis versé au prestataire uniquement après votre validation des preuves.</span>
          </div>
        </div>
      </aside>
      </div>
    </div>
  `,
  styles: [`
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      border: 0;
    }

    .checkout-panel {
      padding-bottom: 20px;
    }

    .create-mission-container {
      padding: 28px 24px 48px;
      max-width: 760px;
      width: 100%;
      margin: 0 auto;
      box-sizing: border-box;
      overflow-x: clip;
    }

    .page-intro {
      margin-bottom: 20px;

      .page-eyebrow {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #2F6BFF;
      }

      h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 800;
        color: #0f172a;
        letter-spacing: -0.02em;
      }

      .page-lead {
        margin: 8px 0 0;
        font-size: 15px;
        line-height: 1.5;
        color: #64748b;
        max-width: 42rem;
      }
    }

    .form-card {
      border-radius: 18px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 12px 32px rgba(15, 23, 42, 0.06);
      background: #ffffff;
      overflow: visible;
      border: 1px solid #E6E8EE;
      max-width: 100%;
      box-sizing: border-box;

      mat-card-header {
        margin-bottom: 0;
        padding: 22px 28px;
        background: linear-gradient(180deg, #F7F5FF 0%, #ffffff 100%);
        border-bottom: 1px solid #dcfce7;
      }

      mat-card-content {
        padding: 24px 28px 28px;
        max-width: 100%;
        box-sizing: border-box;
        overflow-x: clip;
      }

      .header-content {
        display: flex;
        align-items: center;
        gap: 16px;
        width: 100%;
      }

      .header-icon-wrap {
        width: 48px;
        height: 48px;
        border-radius: 14px;
        background: #2F6BFF;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        box-shadow: 0 8px 18px rgba(47, 107, 255, 0.28);
      }

      .header-icon {
        font-size: 26px;
        width: 26px;
        height: 26px;
        color: #fff;
        filter: none;
      }

      .header-text {
        min-width: 0;
      }
    }

    ::ng-deep {
      .mat-mdc-card-title {
        font-size: 18px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 4px;
      }

      .mat-mdc-card-subtitle {
        font-size: 13px;
        color: #64748b;
        margin: 0;
        line-height: 1.45;
      }
    }

    .step-form {
      padding: 0;
      max-width: 100%;
    }

    .step-panel {
      border: 1px solid #E6E8EE;
      background: #F7F8FA;
      border-radius: 14px;
      padding: 20px 20px 8px;
      margin-bottom: 8px;
    }

    .step-panel__head {
      margin-bottom: 18px;
      padding-bottom: 14px;
      border-bottom: 1px solid #E6E8EE;

      h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #0f172a;
      }

      p {
        margin: 4px 0 0;
        font-size: 13px;
        color: #64748b;
      }
    }

    .full-width {
      width: 100%;
      display: block;
      margin-bottom: 16px;
    }

    .desc-field textarea {
      min-height: 110px;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 8px;
      align-items: start;

      mat-form-field {
        width: 100%;
        margin-bottom: 16px;
      }
    }

    /* Material Form Field — outline framed */
    mat-form-field {
      width: 100%;
      display: block;
      margin-bottom: 16px;

      ::ng-deep {
        .mat-mdc-text-field-wrapper {
          background-color: #fff !important;
        }

        .mat-datepicker-toggle {
          color: #64748b;
        }

        .mat-datepicker-toggle-active {
          color: #2F6BFF;
        }

        .mdc-text-field--outlined {
          --mdc-outlined-text-field-container-shape: 12px;
        }

        .mdc-text-field--outlined .mdc-notched-outline__leading,
        .mdc-text-field--outlined .mdc-notched-outline__notch,
        .mdc-text-field--outlined .mdc-notched-outline__trailing {
          border-color: #cbd5e1;
        }

        .mdc-text-field--outlined.mdc-text-field--focused .mdc-notched-outline__leading,
        .mdc-text-field--outlined.mdc-text-field--focused .mdc-notched-outline__notch,
        .mdc-text-field--outlined.mdc-text-field--focused .mdc-notched-outline__trailing {
          border-color: #2F6BFF;
          border-width: 2px;
        }

        .mat-mdc-form-field-focus-overlay {
          background: transparent;
        }

        .mat-mdc-form-field-infix {
          padding-top: 16px;
          padding-bottom: 16px;
          min-height: 52px;
        }

        .mat-mdc-floating-label {
          color: #64748b;
          font-size: 14px;
          font-weight: 500;
        }

        .mat-mdc-floating-label.mdc-floating-label--float-above {
          color: #2F6BFF;
        }

        .mat-mdc-input-element {
          color: #0f172a;
          font-size: 15px;
        }

        .mat-mdc-form-field-subscript-wrapper {
          height: auto;
          min-height: 0;
        }

        .mat-mdc-form-field-error {
          font-size: 12px;
          color: #ef4444;
          font-weight: 500;
        }
      }
    }

    /* Native select styling */
    .native-select-wrapper {
      flex: 1;
      display: flex;
      flex-direction: column;
      margin-bottom: 16px;

      .field-label {
        font-size: 12px;
        font-weight: 600;
        color: #163FB0;
        margin-bottom: 6px;
        margin-left: 4px;
      }

      .native-select {
        width: 100%;
        padding: 14px 40px 14px 14px;
        font-size: 15px;
        color: #0f172a;
        background: #fff;
        border: 1.5px solid #cbd5e1;
        border-radius: 18px;
        cursor: pointer;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='%2364748b'%3E%3Cpath d='M7 10l5 5 5-5z'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 12px center;
        background-size: 20px;
        min-height: 52px;

        &:focus {
          outline: none;
          border-color: #2F6BFF;
          box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.15);
        }

        &:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        option {
          color: #0f172a;
          background: white;
          padding: 12px;
          font-size: 15px;
        }

        option:first-child {
          color: #64748b;
        }
      }

      .error-msg {
        font-size: 12px;
        color: #ef4444;
        margin-top: 4px;
        margin-left: 4px;
      }
    }

    /* Fix datepicker popup positioning */
    ::ng-deep {
      .cdk-overlay-pane.mat-datepicker-popup {
        position: absolute !important;
        top: auto !important;
        bottom: auto !important;
        transform: none !important;
        min-width: 320px;
      }

      .mat-datepicker-content {
        border-radius: 18px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
        margin-top: 4px;
      }

      .mat-calendar {
        border-radius: 18px;
        width: 320px;
      }

      /* Fix calendar table header */
      .mat-calendar-table-header th {
        padding: 8px 0;
        font-size: 12px;
        font-weight: 500;
        color: #64748b;
        text-align: center;
        width: 40px;
      }

      /* Fix calendar body cells */
      .mat-calendar-body-cell {
        width: 40px;
        height: 40px;
      }

      .mat-calendar-body-cell-content {
        width: 36px;
        height: 36px;
        line-height: 36px;
        border-radius: 50%;
        font-size: 14px;
      }

      .mat-calendar-body-selected {
        background-color: #2F6BFF;
        color: white;
      }

      .mat-calendar-body-today:not(.mat-calendar-body-selected) {
        border-color: #2F6BFF;
      }

      .mat-calendar-table-header {
        color: #64748b;
      }

      .mat-calendar-body-cell-content:hover:not(.mat-calendar-body-selected) {
        background-color: rgba(47, 107, 255, 0.1);
      }

      /* Fix calendar period button (month/year) */
      .mat-calendar-period-button {
        font-size: 14px;
        font-weight: 600;
        color: #1e293b;
      }

      /* Force proper overlay positioning */
      .cdk-overlay-connected-position-bounding-box {
        z-index: 1000;
      }
    }

    textarea[matInput] {
      resize: vertical;
      min-height: 100px;
      line-height: 1.6;
    }

    /* Stepper Modern Styling */
    mat-stepper.mission-stepper,
    mat-stepper {
      background: transparent;

      ::ng-deep {
        .mat-horizontal-stepper-header-container {
          margin: 0 -24px 20px;
          padding: 6px 12px;
          background: #fff;
          border: none;
          border-bottom: 1px solid var(--bt-border);
          border-radius: 0;
        }

        .mat-step-header {
          padding: 12px 16px;
          border-radius: 14px;
          transition: all 0.2s ease;

          &:hover {
            background-color: rgba(47, 107, 255, 0.06);
          }

          .mat-step-icon {
            background: #cbd5e1;
            color: #fff;
            width: 32px;
            height: 32px;
            font-size: 13px;
            font-weight: 700;
            box-shadow: none;
          }

          .mat-step-icon-selected {
            background: #2F6BFF;
            box-shadow: 0 4px 12px rgba(47, 107, 255, 0.35);
            transform: none;
          }

          .mat-step-icon-state-edit {
            background: #2F6BFF;
          }

          .mat-step-label {
            font-size: 13px;
            font-weight: 600;
            color: #64748b;

            &.mat-step-label-active {
              color: #163FB0;
            }
          }
        }

        .mat-stepper-horizontal-line {
          border-top-color: #d1d5db;
          border-top-width: 2px;
          margin: 0 4px;
        }

        .mat-horizontal-content-container {
          overflow: visible !important;
          height: auto !important;
          padding: 0 !important;
        }

        .mat-step-content {
          overflow: visible !important;
        }
      }
    }

    .location-section {
      margin-bottom: 20px;
      padding: 20px;
      background: #fff;
      border-radius: 18px;
      border: 1px solid #E6E8EE;

      h3 {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 16px 0;
        color: #0f172a;
        font-size: 15px;
        font-weight: 700;

        mat-icon {
          color: #2F6BFF;
          font-size: 20px;
          width: 20px;
          height: 20px;
        }
      }
    }

    .category-rules-info {
      display: flex; gap: 12px; align-items: flex-start;
      background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 14px;
      padding: 12px 14px; margin-bottom: 16px; font-size: 13px; color: #0c4a6e;
      mat-icon { color: #0284c7; flex-shrink: 0; }
      p { margin: 0 0 6px; &:last-child { margin: 0; } }
    }
    .deposit-preview {
      display: flex; align-items: center; gap: 8px;
      background: #fef3c7; border-radius: 12px; padding: 10px 12px;
      margin-bottom: 16px; font-size: 14px; color: #92400e;
      mat-icon { color: #d97706; }
    }
    .deposit-hint {
      font-size: 13px; color: #92400e; margin: -8px 0 16px; line-height: 1.45;
    }

    .custom-fields-section {
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      border-radius: 18px;
      padding: 20px;
      margin-bottom: 24px;

      h4 {
        margin: 0 0 16px 0;
        color: #0c4a6e;
        font-size: 15px;
        font-weight: 600;
      }
    }

    .custom-field {
      margin-bottom: 16px;

      &:last-child {
        margin-bottom: 0;
      }
    }

    .custom-file {
      margin-bottom: 8px;
      label {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: #0c4a6e;
        margin-bottom: 6px;
      }
      input[type='file'] {
        display: block;
        width: 100%;
        font-size: 13px;
      }
      .file-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }
      .file-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: #e0f2fe;
        border-radius: 999px;
        padding: 4px 8px 4px 12px;
        font-size: 12px;
        color: #0c4a6e;
        button { width: 28px; height: 28px; }
        mat-icon { font-size: 16px; width: 16px; height: 16px; }
      }
    }

    .custom-select {
      margin-bottom: 16px;

      label {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: #2F6BFF;
        margin-bottom: 4px;
        margin-left: 12px;
      }

      select {
        width: 100%;
        padding: 20px 40px 6px 16px;
        font-size: 15px;
        color: #1e293b;
        background: #F7F8FA;
        border: none;
        border-bottom: 1px solid #cbd5e1;
        border-radius: 18px 12px 0 0;
        cursor: pointer;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='%2364748b'%3E%3Cpath d='M7 10l5 5 5-5z'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 12px center;
        background-size: 20px;
        min-height: 56px;

        &:focus {
          outline: none;
          border-bottom-color: #2F6BFF;
          border-bottom-width: 2px;
          background-color: #f1f5f9;
        }

        option {
          color: #1e293b;
          background: white;
          padding: 12px;
          font-size: 15px;
        }

        option:first-child {
          color: #64748b;
        }
      }

      .hint {
        font-size: 12px;
        color: #64748b;
        margin-top: 4px;
        margin-left: 12px;
      }
    }

    .custom-checkbox {
      margin-bottom: 16px;

      mat-checkbox {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px;
        border-radius: 12px;
        transition: background 0.2s ease;

        &:hover {
          background: #e2e8f0;
        }
      }

      .hint {
        font-size: 12px;
        color: #64748b;
        margin-top: 4px;
        margin-left: 4px;
      }
    }

    .checkbox-group {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      margin-bottom: 24px;
      padding: 20px;
      background: #F7F8FA;
      border-radius: 18px;
      border: 1px solid #E6E8EE;

      mat-checkbox {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px;
        border-radius: 12px;
        transition: background 0.2s ease;

        &:hover {
          background: #e2e8f0;
        }

        mat-icon {
          margin-right: 8px;
          color: #64748b;
          font-size: 18px;
        }
      }
    }

    .summary-card {
      background: #F7F8FA;
      padding: 24px;
      border-radius: 18px;
      margin-top: 24px;
      border: 1px solid #E6E8EE;

      h4 {
        margin: 0 0 20px 0;
        color: #1e293b;
        font-size: 16px;
        font-weight: 600;
      }

      .summary-item {
        display: flex;
        justify-content: space-between;
        padding: 12px 0;
        border-bottom: 1px solid #E6E8EE;
        font-size: 14px;

        &:last-child {
          border-bottom: none;
        }

        span {
          color: #64748b;
        }

        strong {
          color: #1e293b;
          font-weight: 600;
        }
      }

      .escrow-notice {
        display: flex;
        gap: 12px;
        margin-top: 20px;
        padding: 16px;
        background: linear-gradient(135deg, #F3F6FF 0%, #E8EFFF 100%);
        border-radius: 16px;
        border: 1px solid #D6E2FF;

        mat-icon {
          color: #2F6BFF;
          font-size: 24px;
          width: 24px;
          height: 24px;
          flex-shrink: 0;
        }

        p {
          margin: 0;
          font-size: 13px;
          color: #163FB0;
          line-height: 1.5;

          strong {
            color: #047857;
            font-weight: 600;
          }
        }
      }
    }

    .hint-text {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
      padding: 12px 16px;
      background: #eff6ff;
      border-radius: 12px;
      font-size: 13px;
      color: #1e40af;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: #3b82f6;
      }
    }

    // Date field styles
    .date-field-container {
      margin-top: 8px;

      .time-range-row {
        display: flex;
        gap: 16px;
        margin-top: 16px;

        .time-field {
        flex: 1;

        input[type="time"] {
          font-size: 15px;
          cursor: pointer;
        }

        &.full-width {
          width: 100%;
          margin-top: 8px;
        }
      }
      }

      .duration-hint {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 16px;
        padding: 12px 16px;
        background: #f0fdf4;
        border-radius: 12px;
        font-size: 13px;
        color: #163FB0;

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          color: #22c55e;
        }

        .duration-slider {
          display: none;
        }

        .duration-value {
          font-weight: 600;
          color: #1849D6;
          min-width: 60px;
        }
      }
    }

    .step-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 20px;
      padding-top: 18px;
      border-top: 1px solid #E6E8EE;

      button {
        border-radius: 14px;
        font-weight: 600;
        padding: 0 22px;
        height: 44px;
        letter-spacing: 0.01em;

        mat-icon {
          margin-left: 4px;
          font-size: 18px;
          width: 18px;
          height: 18px;
        }

        &[disabled] {
          opacity: 0.45;
        }
      }
    }

    .submit-btn {
      background: linear-gradient(135deg, #2F6BFF 0%, #1849D6 100%);
      color: white;
      padding: 0 32px;
      height: 48px;
      border-radius: 14px;
      font-weight: 600;
      box-shadow: 0 4px 14px rgba(47, 107, 255, 0.4);
      transition: all 0.2s ease;

      &:hover {
        box-shadow: 0 6px 20px rgba(47, 107, 255, 0.5);
        transform: translateY(-2px);
      }

      mat-icon {
        margin-right: 8px;
      }
    }

    /* Payment / Checkout */
    .checkout-step { padding: 0; max-width: 100%; min-width: 0; overflow: hidden; }
    .checkout-layout {
      display: grid;
      grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    .checkout-summary {
      background: var(--bt-surface-strong, #0B1B3F);
      color: #f8fafc;
      border-radius: 16px;
      padding: 22px;
      position: sticky;
      top: 80px;
      box-shadow: 0 12px 40px rgba(15, 23, 42, 0.25);
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      overflow-wrap: anywhere;
    }
    .summary-header {
      display: flex; gap: 12px; align-items: flex-start; margin-bottom: 20px;
      mat-icon { color: #34d399; }
      h3 { margin: 0; font-size: 18px; }
      p { margin: 4px 0 0; font-size: 12px; color: #94a3b8; }
    }
    .mission-recap {
      background: rgba(255,255,255,0.06);
      border-radius: 18px;
      padding: 14px;
      margin-bottom: 16px;
      .recap-label { display: block; font-size: 11px; text-transform: uppercase; color: #94a3b8; margin-bottom: 4px; }
      .recap-title { display: block; font-size: 16px; line-height: 1.3; margin-bottom: 6px; }
      .recap-meta { font-size: 12px; color: #cbd5e1; }
    }
    .summary-lines { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
    .summary-line {
      display: flex; justify-content: space-between; gap: 12px; font-size: 14px;
      span { color: #cbd5e1; }
      strong { color: #fff; }
      &.muted strong { color: #e2e8f0; font-weight: 500; }
      &.total {
        margin-top: 8px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.15);
        span, strong { font-size: 17px; font-weight: 700; color: #34d399; }
      }
    }
    .escrow-pill {
      display: flex; align-items: flex-start; gap: 8px; font-size: 12px; color: #a7f3d0;
      background: rgba(52, 211, 153, 0.12); border-radius: 14px; padding: 10px 12px;
      mat-icon { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; }
    }
    .checkout-payment {
      background: #fff;
      border: 1px solid #E6E8EE;
      border-radius: 16px;
      padding: 22px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.04);
      min-width: 0;
      max-width: 100%;
      width: 100%;
      box-sizing: border-box;
      overflow: hidden;
    }
    .secure-banner {
      display: flex; gap: 14px; align-items: flex-start;
      background: linear-gradient(135deg, #ecfdf5, #d1fae5);
      border: 1px solid #a7f3d0;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 20px;
      mat-icon { color: #059669; flex-shrink: 0; }
      strong { display: block; color: #065f46; margin-bottom: 4px; }
      p { margin: 0; font-size: 13px; color: #047857; line-height: 1.4; }
      code { background: rgba(255,255,255,0.7); padding: 1px 6px; border-radius: 4px; }
    }
    .section-label { margin: 0 0 12px; font-size: 14px; font-weight: 600; color: #374151; }
    .operator-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 8px;
      width: 100%;
      min-width: 0;
    }
    .operator-tile {
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      width: 100%; min-width: 0; box-sizing: border-box;
      padding: 16px 10px; border-radius: 14px; border: 2px solid #E6E8EE;
      background: #fff; cursor: pointer; transition: border-color 0.2s, box-shadow 0.2s;
      .op-logo {
        width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center;
        font-weight: 800; font-size: 15px; color: #fff; flex-shrink: 0;
      }
      .op-name { font-size: 12.5px; font-weight: 600; color: #1f2937; text-align: center; }
      &.orange .op-logo { background: linear-gradient(135deg, #ff7900, #e65100); }
      &.moov .op-logo { background: linear-gradient(135deg, #0066cc, #004499); }
      &.selected { border-color: #059669; box-shadow: 0 0 0 3px rgba(5,150,105,0.15); }
      &.selected.orange { border-color: #ff7900; box-shadow: 0 0 0 3px rgba(255,121,0,0.15); }
      &.selected.moov { border-color: #0066cc; box-shadow: 0 0 0 3px rgba(0,102,204,0.15); }
    }
    .field-error { color: #dc2626; font-size: 12px; margin: 0 0 16px; }
    .phone-checkout {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px;
      align-items: start;
      margin-bottom: 20px;
      min-width: 0;
      max-width: 100%;
      width: 100%;
    }
    .country-chip {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      width: 72px; flex-shrink: 0; padding: 10px 8px; background: #f3f4f6; border-radius: 14px; border: 1px solid #E6E8EE;
      box-sizing: border-box;
      span { font-size: 18px; line-height: 1; }
      strong { font-size: 12.5px; color: #374151; margin-top: 4px; }
    }
    .phone-field {
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100%;
    }
    .phone-field ::ng-deep .mat-mdc-form-field-subscript-wrapper { width: 100%; }
    .phone-field ::ng-deep .mat-mdc-text-field-wrapper { width: 100%; }
    .otp-box { margin-bottom: 16px; }
    .otp-field { width: 100%; }
    .trust-badges {
      display: flex; flex-wrap: wrap; gap: 16px; padding-top: 8px; border-top: 1px solid #f3f4f6;
      span {
        display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #6b7280; font-weight: 500;
        mat-icon { font-size: 16px; width: 16px; height: 16px; color: #059669; }
      }
    }
    .checkout-actions { padding-top: 20px; border-top: 1px solid #f3f4f6; margin-top: 8px; }
    .pay-submit-btn {
      min-width: min(280px, 100%);
      max-width: 100%;
      width: auto;
      padding: 0 28px !important;
      height: 48px !important;
      font-size: 15px !important;
      mat-icon { margin-right: 8px; }
    }

    /* Legacy payment styles (kept for compatibility) */
    .payment-summary-card {
      background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
      border-radius: 18px;
      padding: 20px;
      margin-bottom: 24px;

      h4 {
        margin: 0 0 16px 0;
        color: #1e293b;
        font-size: 16px;
      }

      .payment-row {
        display: flex;
        justify-content: space-between;
        padding: 8px 0;
        border-bottom: 1px dashed #cbd5e1;

        &:last-child {
          border-bottom: none;
        }

        span {
          color: #64748b;
        }

        strong {
          color: #1e293b;
        }

        &.fee strong {
          color: #dc2626;
        }

        &.total {
          padding-top: 12px;
          margin-top: 8px;
          border-top: 2px solid #2F6BFF;

          span, strong {
            font-size: 18px;
            font-weight: 700;
            color: #2F6BFF;
          }
        }
      }
    }

    .payment-method-section {
      margin-bottom: 24px;

      h4 {
        margin: 0 0 16px 0;
        color: #1e293b;
        font-size: 16px;
      }
    }

    .payment-method-cards {
      display: flex;
      gap: 12px;
      margin-bottom: 20px;
    }

    .payment-method-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 24px;
      border: 2px solid #E6E8EE;
      border-radius: 18px;
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        border-color: #2F6BFF;
        background: rgba(47, 107, 255, 0.05);
      }

      &.selected {
        border-color: #2F6BFF;
        background: rgba(47, 107, 255, 0.1);
      }

      mat-icon {
        color: #2F6BFF;
      }

      span {
        font-weight: 500;
        color: #1e293b;
      }
    }

    .mobile-money-form {
      background: #F7F8FA;
      border-radius: 18px;
      padding: 20px;
      margin-top: 16px;
    }

    /* Fix stepper overflow to allow dropdown to show properly */
    ::ng-deep .mat-horizontal-stepper-content {
      overflow: visible !important;
      position: relative !important;
    }

    ::ng-deep .mat-stepper-horizontal-line {
      z-index: 1;
    }

    /* Le sous-texte (aide / erreur) reste sous le champ, jamais sur le libellé */
    ::ng-deep .mat-mdc-form-field-subscript-wrapper {
      position: relative !important;
    }

    .operator-option {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .operator-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }

    /* Native operator select styling */
    .operator-native-wrapper {
      position: relative;
      margin-bottom: 20px;
    }

    .operator-label {
      display: block;
      font-size: 12px;
      color: #64748b;
      margin-bottom: 4px;
      font-weight: 500;
    }

    .operator-native-select {
      width: 100%;
      padding: 14px 40px 14px 16px;
      font-size: 16px;
      border: 2px solid #E6E8EE;
      border-radius: 12px;
      background: white;
      color: #1e293b;
      appearance: none;
      -webkit-appearance: none;
      -moz-appearance: none;
      cursor: pointer;
      transition: border-color 0.2s, box-shadow 0.2s;

      &:hover {
        border-color: #2F6BFF;
      }

      &:focus {
        outline: none;
        border-color: #2F6BFF;
        box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.1);
      }

      option {
        padding: 12px;
        font-size: 16px;
      }

      option:first-child {
        color: #94a3b8;
      }
    }

    .operator-select-arrow {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      pointer-events: none;
      color: #64748b;

      mat-icon {
        font-size: 24px;
        width: 24px;
        height: 24px;
      }
    }

    .operator-error {
      font-size: 12px;
      color: #ef4444;
      margin-top: 4px;
    }

    /* Phone row with country selector */
    .phone-row {
      display: flex;
      gap: 12px;
      margin-bottom: 20px;
      align-items: flex-end;

      .mali-prefix-badge {
        flex: 0 0 auto;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 10px 14px;
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        border-radius: 14px;
        font-size: 13px;
        color: #163FB0;
        strong { font-size: 15px; }
      }

      .phone-input {
        flex: 1;
      }
    }

    .country-native-select {
      width: 100%;
      padding: 14px 12px;
      font-size: 14px;
      border: 2px solid #E6E8EE;
      border-radius: 12px;
      background: white;
      color: #1e293b;
      appearance: none;
      -webkit-appearance: none;
      -moz-appearance: none;
      cursor: pointer;
      transition: border-color 0.2s, box-shadow 0.2s;

      &:hover {
        border-color: #2F6BFF;
      }

      &:focus {
        outline: none;
        border-color: #2F6BFF;
        box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.1);
      }
    }

    .payment-info {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 16px;
      padding: 12px;
      background: #dbeafe;
      border-radius: 12px;
      color: #1e40af;
      font-size: 14px;

      mat-icon {
        flex-shrink: 0;
        color: #3b82f6;
      }
    }

    .security-notice {
      display: flex;
      gap: 16px;
      padding: 20px;
      background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
      border: 1px solid #BBF7D0;
      border-radius: 18px;
      margin-top: 24px;

      mat-icon {
        color: #2F6BFF;
        font-size: 32px;
        width: 32px;
        height: 32px;
      }

      div {
        strong {
          display: block;
          color: #163FB0;
          margin-bottom: 4px;
        }

        p {
          margin: 0;
          color: #1849D6;
          font-size: 14px;
          line-height: 1.5;
        }
      }
    }

    @media (max-width: 960px) {
      .create-mission-container {
        padding: 12px 12px 32px;
        max-width: 100%;
      }

      .page-intro h1 {
        font-size: 22px;
      }

      .checkout-layout {
        grid-template-columns: minmax(0, 1fr);
      }

      .checkout-summary {
        position: static;
      }

      .phone-checkout {
        grid-template-columns: auto minmax(0, 1fr);
      }

      .pay-submit-btn {
        min-width: 100%;
        width: 100%;
      }

      .form-card {
        mat-card-header {
          padding: 16px;
        }

        mat-card-content {
          padding: 16px;
        }
      }

      .form-row {
        grid-template-columns: 1fr;
        gap: 16px;
      }

      .checkbox-group {
        grid-template-columns: 1fr;
      }

      .location-section {
        padding: 16px;
      }

      ::ng-deep {
        .mat-horizontal-stepper-header-container {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          margin: 0 -14px 16px;
        }

        .mat-step-header {
          padding: 8px 10px;
        }

        .mat-step-label {
          display: inline;
        }

        .mat-step-text-label {
          font-size: 11px;
          max-width: 52px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .mat-step-header .mat-step-icon {
          margin-right: 4px;
        }
      }
    }

    @media (max-width: 640px) {
      .create-mission-container {
        padding: 10px 8px 28px;
      }
    }

    .listing-mode-box {
      display: grid;
      gap: 10px;
      margin-bottom: 20px;
      padding: 14px;
      border: 1px solid #bbf7d0;
      background: #f0fdf4;
      border-radius: 18px;
    }
    .listing-option {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      cursor: pointer;
      font-size: 13px;
      color: #475569;
      padding: 10px 12px;
      border-radius: 14px;
      background: #fff;
      border: 1px solid #E6E8EE;
      strong { display: block; color: #0f172a; margin-bottom: 2px; }
      input { margin-top: 3px; accent-color: #2F6BFF; }
      &:has(input:checked) {
        border-color: #D6E2FF;
        background: #f0fdf4;
      }
    }

    /* ================= Design system BlockTask ================= */
    .create-mission-container { padding: 0 0 48px; max-width: 1180px; }

    .cm-head {
      margin-bottom: 24px;
      padding: 22px 24px;
      border-radius: 18px;
      background:
        radial-gradient(520px 180px at 100% 0%, rgba(47, 107, 255, 0.14), transparent 55%),
        linear-gradient(135deg, #0B1B3F 0%, #1D3466 100%);
      color: #fff;
    }
    .cm-back {
      display: inline-flex; align-items: center; gap: 4px; margin-bottom: 12px;
      font-size: 13px; font-weight: 550; color: rgba(255,255,255,0.72); text-decoration: none;
      mat-icon { font-size: 16px; width: 16px; height: 16px; }
      &:hover { color: #fff; }
    }
    .cm-head__eyebrow {
      display: inline-block; margin-bottom: 6px;
      font-size: 11.5px; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; color: #8FB0FF;
    }
    .cm-head h1 {
      margin: 0; font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: clamp(1.45rem, 2.4vw, 1.85rem); font-weight: 750; letter-spacing: -0.03em; color: #fff;
    }
    .cm-head p { margin: 8px 0 0; font-size: 14.5px; line-height: 1.5; color: rgba(255,255,255,0.78); max-width: 54ch; }

    .cm-layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .cm-layout--full { grid-template-columns: minmax(0, 1fr); }

    .form-card {
      border-radius: 18px; border: 1px solid rgba(11, 27, 63, 0.08);
      box-shadow: 0 16px 36px -24px rgba(11, 27, 63, 0.35) !important;
      mat-card-content { padding: 8px 24px 24px; }
    }

    .cm-reveal {
      margin-top: 8px;
      animation: cmRise 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .cm-reveal__banner {
      display: flex; align-items: center; gap: 12px; margin-bottom: 16px;
      padding: 12px 14px; border-radius: 14px;
      background: linear-gradient(135deg, #EEF3FF 0%, #F7F8FA 100%);
      border: 1px solid rgba(47, 107, 255, 0.18);
      mat-icon { color: #2F6BFF; }
      strong { display: block; font-size: 14px; color: #0B1B3F; }
      span { font-size: 12.5px; color: #64748b; }
    }
    @keyframes cmRise {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .shape-choice { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
    .remote-banner, .schema-loading {
      display: flex; align-items: center; gap: 12px; margin-bottom: 16px;
      padding: 14px 16px; border-radius: 14px;
      background: #EEF3FF; border: 1px solid rgba(47, 107, 255, 0.18);
      mat-icon { color: #2F6BFF; }
      strong { display: block; color: #0B1B3F; }
      span { font-size: 13px; color: #64748b; }
    }
    .schema-loading span { font-size: 13.5px; color: #475569; }

    .match-box {
      margin-top: 16px; padding: 14px 16px; border-radius: 14px;
      border: 1px solid rgba(47, 107, 255, 0.2); background: #F8FAFF;
    }
    .match-box h3 {
      display: flex; align-items: center; gap: 8px; margin: 0 0 6px;
      font-size: 15px; color: #0B1B3F;
      mat-icon { color: #2F6BFF; font-size: 20px; width: 20px; height: 20px; }
    }
    .match-row {
      display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline;
      padding: 8px 0; border-top: 1px solid #E6E8EE; font-size: 13px;
    }
    .match-row strong { color: #0B1B3F; }
    .match-row.selected { background: #EEF4FF; border-radius: 8px; padding-left: 8px; padding-right: 8px; }
    .match-pick { margin-left: auto; }
    .match-row span { color: #2F6BFF; font-weight: 700; }
    .match-row .muted { color: #64748b; font-weight: 500; }
    .match-link { display: inline-block; margin-top: 8px; color: #2F6BFF; font-weight: 700; text-decoration: none; }

    .geo-row { margin-bottom: 8px; }
    .geo-btn {
      display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px;
      border-radius: 9px; border: 1px solid rgba(11, 27, 63, 0.12); background: #fff;
      font: inherit; font-size: 12.5px; font-weight: 600; color: #0B1B3F; cursor: pointer;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #2F6BFF; }
      &:hover:not(:disabled) { border-color: #2F6BFF; background: #EEF3FF; }
      &:disabled { opacity: 0.7; cursor: wait; }
    }
    .map-pin {
      display: inline-flex; align-items: center; gap: 6px; margin: 0 0 10px;
      font-size: 12.5px; color: #067647; background: #ECFDF3; border-radius: 8px; padding: 6px 10px;
      mat-icon { font-size: 15px; width: 15px; height: 15px; }
    }
    .file-preview {
      width: 36px; height: 36px; border-radius: 8px; object-fit: cover; flex-shrink: 0;
    }
    .file-chip {
      display: inline-flex; align-items: center; gap: 8px; max-width: 100%;
    }
    .file-chip__meta { font-size: 12.5px; color: #475569; overflow: hidden; text-overflow: ellipsis; }
    .sandbox-hint { margin: 4px 0 0; font-size: 12.5px; color: rgba(255,255,255,0.75); }
    .sandbox-hint code { background: rgba(255,255,255,0.15); padding: 1px 5px; border-radius: 4px; }

    .step-panel { background: #fff; border: none; padding: 4px 0 0; border-radius: 0; }
    .step-panel__head {
      border-bottom: none; margin-bottom: 16px; padding-bottom: 0;
      h2 { font-size: 17px; font-weight: 650; letter-spacing: -0.015em; color: var(--bt-ink); }
      p { color: var(--bt-muted); }
    }

    .step-actions {
      border-top: 1px solid var(--bt-border); margin-top: 8px; padding-top: 16px;
    }

    .location-section {
      border: 1px solid var(--bt-border); border-radius: 12px; background: #FAFBFC; box-shadow: none;
      h3 { color: var(--bt-ink); font-weight: 600; }
      h3 mat-icon { color: var(--bt-blue); }
    }

    .listing-mode-box { margin-bottom: 16px; }

    /* Sélecteur de catégorie en tuiles */
    .cat-picker { margin-bottom: 18px; }
    .cat-picker__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; }
    .cat-picker .field-label { font-size: 13px; font-weight: 600; color: var(--bt-ink); margin: 0; }

    .cat-search {
      position: relative; display: flex; align-items: center; flex: 0 1 240px;
      mat-icon { position: absolute; left: 9px; font-size: 17px; width: 17px; height: 17px; color: var(--bt-subtle); }
      input {
        width: 100%; height: 32px; padding: 0 10px 0 32px; border-radius: 8px; border: 1px solid var(--bt-border-strong);
        font: inherit; font-size: 13px; background: #fff;
        &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      }
    }

    .cat-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 10px;
      max-height: 340px; overflow-y: auto; padding: 2px;
    }

    .cat-tile {
      position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 8px;
      min-height: 0; padding: 0 0 10px; overflow: hidden;
      border-radius: 14px; border: 1px solid rgba(11, 27, 63, 0.1); background: #fff; cursor: pointer;
      font: inherit; text-align: left; color: var(--bt-ink);
      transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
      &:hover { border-color: rgba(47, 107, 255, 0.35); transform: translateY(-2px); box-shadow: 0 14px 28px -18px rgba(11,27,63,0.35); }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
      &.is-selected { border-color: #2F6BFF; box-shadow: 0 0 0 1px #2F6BFF, 0 14px 28px -18px rgba(47,107,255,0.45); }
    }
    .cat-tile__visual {
      width: 100%; height: 72px; flex-shrink: 0; overflow: hidden;
      display: inline-flex; align-items: center; justify-content: center;
      img { width: 100%; height: 100%; object-fit: cover; }
      mat-icon { font-size: 28px; width: 28px; height: 28px; }
    }
    .cat-tile__name {
      flex: 1; min-width: 0; padding: 0 10px;
      font-size: 13px; font-weight: 600; line-height: 1.25; color: #0B1B3F;
    }
    .cat-tile__check {
      position: absolute; top: 8px; right: 8px;
      font-size: 20px; width: 20px; height: 20px; color: #2F6BFF;
      background: #fff; border-radius: 50%;
    }
    .cat-empty { grid-column: 1 / -1; margin: 8px 0; font-size: 13px; color: var(--bt-muted); }

    .cat-rules {
      display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px;
      span {
        display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px;
        background: var(--bt-surface-sunken); border: 1px solid var(--bt-border); font-size: 12px; font-weight: 500; color: var(--bt-text);
      }
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: var(--bt-subtle); }
    }

    /* Récapitulatif fixe */
    .cm-summary {
      position: sticky; top: calc(var(--bt-topbar-h) + 16px);
      display: flex; flex-direction: column; gap: 12px;
    }
    .cm-summary__card {
      background: #fff; border: 1px solid var(--bt-border); border-radius: 14px; box-shadow: var(--bt-shadow-xs); overflow: hidden;
    }
    .cm-summary__mission {
      display: flex; align-items: center; gap: 12px; padding: 16px 18px; border-bottom: 1px solid var(--bt-border);
      > div { min-width: 0; }
      strong { display: block; font-size: 14.5px; font-weight: 600; color: var(--bt-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    }
    .cm-summary__icon {
      width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
    }
    .cm-summary__cat { display: block; font-size: 12px; color: var(--bt-muted); }

    .cm-summary__facts {
      list-style: none; margin: 0; padding: 12px 18px; display: grid; gap: 8px; border-bottom: 1px solid var(--bt-border);
      li { display: flex; gap: 8px; font-size: 13px; color: var(--bt-text); line-height: 1.4; min-width: 0; }
      li span { min-width: 0; overflow-wrap: anywhere; }
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--bt-subtle); flex-shrink: 0; margin-top: 1px; }
    }

    .cm-summary__money {
      display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; margin: 0; padding: 14px 18px; font-size: 13.5px;
      dt { color: var(--bt-text); }
      dd { margin: 0; text-align: right; font-weight: 500; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
      .muted { color: var(--bt-muted); font-size: 12.5px; font-weight: 400; }
      .total { padding-top: 10px; border-top: 1px solid var(--bt-border); font-weight: 650; font-size: 15px; color: var(--bt-ink); }
    }

    .cm-summary__escrow {
      display: flex; gap: 10px; padding: 14px 16px; border-radius: 14px;
      background: var(--bt-navy-900); color: #fff;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: #7FA6FF; flex-shrink: 0; margin-top: 1px; }
      strong { display: block; font-size: 13.5px; font-weight: 600; }
      span { display: block; margin-top: 2px; font-size: 12.5px; color: rgba(255, 255, 255, 0.72); line-height: 1.45; }
    }

    /* Le récapitulatif latéral remplace celui de l'étape 3 sur grand écran */
    @media (min-width: 1101px) {
      .summary-card .summary-item { display: none; }
      .summary-card h4 { display: none; }
    }

    @media (max-width: 1100px) {
      .cm-layout { grid-template-columns: minmax(0, 1fr); }
      .cm-summary { position: static; order: -1; }
      .cm-summary__escrow { display: none; }
      .cm-summary__facts li:not(:first-child) { display: none; }
      .cm-summary__money { grid-template-columns: 1fr auto; }
      .cm-summary__money dt.muted, .cm-summary__money dd.muted { display: none; }
      ::ng-deep .mission-stepper .mat-step-label { display: inline !important; }
      ::ng-deep .mission-stepper .mat-step-text-label {
        font-size: 11px !important; max-width: 56px; overflow: hidden; text-overflow: ellipsis;
      }
    }

    @media (max-width: 640px) {
      .cm-head { padding: 18px 16px; border-radius: 14px; }
      .form-card mat-card-content { padding: 4px 14px 16px; }
      .cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: 320px; }
      .cat-tile__visual { height: 64px; }
    }
  `]
})
export class CreateMissionComponent implements OnInit {
  private apiUrl = environment.apiUrl;

  missionDetailsForm: FormGroup;
  locationsForm: FormGroup;
  paymentForm: FormGroup;
  listingMode: 'open' | 'invite_only' = 'open';

  categories: Category[] = [];
  loadingCategories = false;
  selectedCategory: Category | null = null;
  suggestedProviders: LandingProvider[] = [];
  /** Attribution directe : sollicité automatiquement une fois la mission financée. */
  selectedProvider: LandingProvider | null = null;

  toggleSelectedProvider(p: LandingProvider): void {
    this.selectedProvider = this.selectedProvider?.id === p.id ? null : p;
  }
  categorySchema: CategorySchema | null = null;
  schemaLoading = false;
  customData: Record<string, any> = {};

  // Category configuration mapping - supports partial slug matching
  private categoryConfigs: { [key: string]: CategoryConfig } = {
    // Delivery keywords - use deadline (point in time)
    'livraison': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },
    'colis': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },
    'repas': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Heure de livraison', showTimeRange: false },
    'courses': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },
    'transport': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'schedule', dateLabel: 'Date et heure de départ', showTimeRange: true },
    'demenagement': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'work_date', dateLabel: 'Date du déménagement', showTimeRange: true },
    'demenage': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'work_date', dateLabel: 'Date du déménagement', showTimeRange: true },
    'deplacement': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'schedule', dateLabel: 'Date et heure de départ', showTimeRange: true },
    'course': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },
    'envoi': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },
    'expedition': { type: 'delivery', requiresPickup: true, requiresDelivery: true, showContacts: true, locationLabel: 'Adresses', requirements: ['requires_vehicle', 'requires_photo'], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false },

    // Home service keywords - use work_date or schedule (plage horaire)
    'menage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'repassage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'garde': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: ['requires_id_verification'], dateType: 'schedule', dateLabel: 'Date et horaire de garde', showTimeRange: true },
    'nounou': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: ['requires_id_verification'], dateType: 'schedule', dateLabel: 'Date et horaire de garde', showTimeRange: true },
    'babysitting': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: ['requires_id_verification'], dateType: 'schedule', dateLabel: 'Date et horaire de garde', showTimeRange: true },
    'cours': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu des cours', requirements: ['requires_id_verification'], dateType: 'schedule', dateLabel: 'Date et horaire du cours', showTimeRange: true },
    'coiffure': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu de prestation', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure du RDV', showTimeRange: true },
    'coiffeur': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu de prestation', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure du RDV', showTimeRange: true },
    'beaute': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu de prestation', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure du RDV', showTimeRange: true },
    'massage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu de prestation', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure du RDV', showTimeRange: true },
    'reparation': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure d\'intervention', showTimeRange: true },
    'depannage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure d\'intervention', showTimeRange: true },
    'plomberie': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure d\'intervention', showTimeRange: true },
    'electricite': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure d\'intervention', showTimeRange: true },
    'menuiserie': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'jardinage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'peinture': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'bricolage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'nettoyage': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date de travail', showTimeRange: true },
    'cuisine': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'schedule', dateLabel: 'Date et heure du service', showTimeRange: true },
    'aide': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date d\'aide', showTimeRange: true },
    'assistance': { type: 'home_service', requiresPickup: false, requiresDelivery: false, showContacts: false, locationLabel: 'Lieu d\'intervention', requirements: [], dateType: 'work_date', dateLabel: 'Date d\'assistance', showTimeRange: true },

    // Default for others
    'default': { type: 'other', requiresPickup: true, requiresDelivery: true, showContacts: false, locationLabel: 'Adresses', requirements: [], dateType: 'deadline', dateLabel: 'Deadline', showTimeRange: false }
  };
  
  merchandiseValue: number | null = null;
  estimatedDepositPreview = 0;

  requirements = {
    requires_vehicle: false,
    requires_photo: true,
    requires_signature: false
  };
  requires_id_verification = false;
  special_instructions = '';
  minDate = new Date();
  estimated_duration = 60;

  isSubmitting = false;

  // Payment properties
  paymentMethods: PaymentMethod[] = [];
  mobileMoneyOperators: MobileMoneyOperator[] = [];
  selectedPaymentMethod: string = 'mobile_money';
  scrollStrategy: ScrollStrategy;

  maliCountry = MALI_COUNTRY;
  blockchainAvailable = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private paymentService: PaymentService,
    private web3Service: Web3Service,
    private blockchainService: BlockchainService,
    private authService: AuthService,
    private snackBar: MatSnackBar,
    private categorySchemaService: CategorySchemaService,
    private missionService: MissionService,
    private overlay: Overlay,
    private landingService: LandingService,
    private market: MarketService,
  ) {
    this.scrollStrategy = this.overlay.scrollStrategies.reposition();
    this.missionDetailsForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(5)]],
      description: ['', Validators.required],
      category: ['', Validators.required],
      budget: ['', [Validators.required, Validators.min(2500)]],
      deadline: [null as Date | null, Validators.required],
      start_time: ['09:00', Validators.required],
      end_time: [''],
    });

    this.locationsForm = this.fb.group({
      pickup_address: ['', Validators.required],
      pickup_latitude: [null as number | null],
      pickup_longitude: [null as number | null],
      pickup_contact_name: [''],
      pickup_contact_phone: [''],
      delivery_address: ['', Validators.required],
      delivery_latitude: [null as number | null],
      delivery_longitude: [null as number | null],
      delivery_contact_name: [''],
      delivery_contact_phone: [''],
      service_location: [''],
    });

    this.paymentForm = this.fb.group({
      payment_method: ['mobile_money', Validators.required],
      country_code: [DEFAULT_PHONE_PREFIX, Validators.required],
      phone_number: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
      operator: ['orange', Validators.required],
      otp: ['', [Validators.required, Validators.minLength(4)]],
    });
  }

  readonly isProd = environment.production;
  /** Paiement Jɛmɛnipay : validation sur le téléphone, pas de code OTP dans l'app. */
  phoneValidation = false;
  paymentsSandbox = false;
  /** PAYMENT_MODE=direct : pas de paiement à la création, ni caution, ni escrow. */
  directPayment = false;
  categoryQuery = '';
  geoLoading: 'pickup' | 'delivery' | 'service' | null = null;
  optionsAttempted = false;
  optionsError: string | null = null;
  private filePreviewCache = new Map<File, string>();

  get assignProvidersLink(): string {
    return this.isEnterprise ? '/enterprise/providers' : '/client/providers';
  }

  refreshSuggestedProviders(): void {
    const lat = this.locationsForm.value.pickup_latitude
      ?? this.locationsForm.value.delivery_latitude
      ?? null;
    const lng = this.locationsForm.value.pickup_longitude
      ?? this.locationsForm.value.delivery_longitude
      ?? null;
    if (lat == null && !this.selectedCategory?.slug) {
      this.suggestedProviders = [];
      return;
    }
    this.landingService.suggestProviders({
      category: this.selectedCategory?.slug,
      lat,
      lng,
      limit: 5,
      available_only: true,
    }).subscribe({
      next: (list) => {
        this.suggestedProviders = list;
        if (this.selectedProvider && !list.some((p) => p.id === this.selectedProvider?.id)) {
          this.selectedProvider = null;
        }
      },
      error: () => { this.suggestedProviders = []; },
    });
  }

  get isEnterprise(): boolean {
    return this.authService.getActiveRole() === 'enterprise';
  }

  get backLink(): string {
    return this.missionsBasePath();
  }

  get filteredCategories(): Category[] {
    const q = this.categoryQuery.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!q) return this.categories;
    return this.categories.filter((c) =>
      c.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q),
    );
  }

  get optionsStepValid(): boolean {
    return !this.validateOptionsStep();
  }

  catVisual(cat: Category) {
    return categoryVisual(cat.name, cat.slug);
  }

  /** Dernier titre auto-généré depuis la catégorie (pour ne pas écraser une saisie utilisateur). */
  private lastAutoTitle = '';

  selectCategory(cat: Category): void {
    const control = this.missionDetailsForm.get('category');
    control?.setValue(cat.id);
    control?.markAsTouched();
  }

  private maybePrefillTitle(categoryName: string): void {
    const titleCtrl = this.missionDetailsForm.get('title');
    if (!titleCtrl || !categoryName) return;
    const current = (titleCtrl.value || '').trim();
    const canOverwrite = !current || current === this.lastAutoTitle;
    if (!canOverwrite) return;
    this.lastAutoTitle = categoryName;
    titleCtrl.setValue(categoryName);
    titleCtrl.markAsDirty();
  }

  get paymentBudget(): number {
    return parseFloat(this.missionDetailsForm.value.budget) || 0;
  }

  get clientFundsPurchase(): boolean {
    return !!this.apiRules?.client_funds_purchase;
  }

  get paymentShoppingAdvance(): number {
    if (!this.clientFundsPurchase) return 0;
    const raw = this.customData?.['estimated_amount'];
    const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  get paymentTotalDebited(): number {
    return this.paymentBudget + this.paymentShoppingAdvance;
  }

  get paymentPlatformFee(): number {
    return this.paymentService.calculateFees(this.paymentBudget).platformFee;
  }

  get paymentProviderNet(): number {
    return Math.max(0, this.paymentBudget - this.paymentPlatformFee);
  }

  get isCoursesCategory(): boolean {
    return this.selectedCategory?.slug === 'courses-achats';
  }

  get pickupSectionTitle(): string {
    return this.isCoursesCategory ? 'Magasin' : 'Point de départ';
  }

  get pickupAddressLabel(): string {
    return this.isCoursesCategory ? 'Adresse du magasin' : 'Adresse de retrait';
  }

  get pickupAddressPlaceholder(): string {
    return this.isCoursesCategory
      ? 'Ex: Super U ACI 2000, Bamako'
      : 'Ex: Hamdallaye ACI 2000, Bamako';
  }

  onAddressPlaceSelected(
    kind: 'pickup' | 'delivery' | 'service',
    place: PlaceSelectedEvent,
  ): void {
    if (kind === 'pickup') {
      this.locationsForm.patchValue({
        pickup_address: place.address,
        pickup_latitude: place.latitude,
        pickup_longitude: place.longitude,
      });
    } else if (kind === 'delivery') {
      this.locationsForm.patchValue({
        delivery_address: place.address,
        delivery_latitude: place.latitude,
        delivery_longitude: place.longitude,
      });
    } else {
      this.locationsForm.patchValue({
        service_location: place.address,
        delivery_latitude: place.latitude,
        delivery_longitude: place.longitude,
      });
    }
    this.refreshSuggestedProviders();
  }

  onMapLocationPicked(
    kind: 'pickup' | 'delivery' | 'service',
    place: MapLocationPicked,
  ): void {
    this.onAddressPlaceSelected(kind, place);
  }

  onMapLocationCleared(kind: 'pickup' | 'delivery' | 'service'): void {
    if (kind === 'pickup') {
      this.locationsForm.patchValue({ pickup_latitude: null, pickup_longitude: null });
    } else if (kind === 'delivery') {
      this.locationsForm.patchValue({ delivery_latitude: null, delivery_longitude: null });
    } else {
      this.locationsForm.patchValue({ delivery_latitude: null, delivery_longitude: null });
    }
    this.refreshSuggestedProviders();
  }

  get deliverySectionTitle(): string {
    return this.isCoursesCategory ? 'Livraison chez vous' : "Point d'arrivée";
  }

  get deliveryAddressLabel(): string {
    return this.isCoursesCategory ? 'Adresse de livraison' : 'Adresse de livraison';
  }

  get deliveryAddressPlaceholder(): string {
    return this.isCoursesCategory
      ? 'Ex: Badalabougou, Bamako'
      : 'Ex: Hippodrome, Bamako';
  }

  private missionsBasePath(): string {
    return this.isEnterprise ? '/enterprise/missions' : '/client/missions';
  }

  private missionDetailPath(id: string): string[] {
    if (this.isEnterprise) return ['/enterprise/missions', id];
    return [this.missionsBasePath(), id];
  }

  selectOperator(id: 'orange' | 'moov'): void {
    this.selectedPaymentMethod = 'mobile_money';
    this.paymentForm.patchValue({ payment_method: 'mobile_money', operator: id });
    this.paymentForm.get('operator')?.markAsTouched();
  }

  ngOnInit(): void {
    this.mobileMoneyOperators = this.paymentService.getMobileMoneyOperators('ML');
    this.market.loadConfig().subscribe((cfg) => {
      this.paymentsSandbox = !!cfg.payments_sandbox;
      this.directPayment = cfg.payment_mode === 'direct';
      this.phoneValidation = cfg.payment_gateway === 'jemenipay';
      if (this.phoneValidation) {
        const otp = this.paymentForm.get('otp');
        otp?.clearValidators();
        otp?.updateValueAndValidity();
      }
    });
    this.loadCategories();
    this.blockchainService.getStatus().subscribe({
      next: (s) => { this.blockchainAvailable = s.blockchain_enabled || !!s.escrow_address; },
    });

    this.missionDetailsForm.get('category')?.valueChanges.subscribe((categoryId) => {
      this.onCategoryChange(categoryId);
    });
    this.missionDetailsForm.get('budget')?.valueChanges.subscribe(() => {
      this.refreshDepositPreview();
    });
  }

  goNextFromDetails(stepper: MatStepper): void {
    this.missionDetailsForm.markAllAsTouched();
    if (this.missionDetailsForm.invalid) {
      this.snackBar.open(
        this.selectedCategory
          ? 'Complétez titre, description, budget et date.'
          : 'Choisissez d’abord un type de service.',
        'Fermer',
        { duration: 3500 },
      );
      return;
    }
    stepper.next();
  }

  goNextFromOptions(stepper: MatStepper): void {
    this.optionsAttempted = true;
    const err = this.validateOptionsStep();
    this.optionsError = err;
    if (err) {
      this.snackBar.open(err, 'Fermer', { duration: 4500 });
      return;
    }
    stepper.next();
  }

  /** Retourne un message d’erreur ou null si l’étape Options est OK. */
  private validateOptionsStep(): string | null {
    if (this.requiresMerchandiseValue && (!this.merchandiseValue || this.merchandiseValue < 1000)) {
      return 'Indiquez la valeur de la marchandise (min. 1 000 FCFA)';
    }
    return this.validateCustomFields();
  }

  onCategoryChange(categoryId: string): void {
    this.selectedCategory = this.categories.find(c => c.id === categoryId) || null;
    if (this.selectedCategory?.name) {
      this.maybePrefillTitle(this.selectedCategory.name);
    }
    this.applyApiRules();
    this.updateFormForCategory();
    this.refreshDepositPreview();
    this.refreshSuggestedProviders();
    // Load category schema for dynamic fields
    if (this.selectedCategory?.slug) {
      this.loadCategorySchema(this.selectedCategory.slug);
    }
  }

  get apiRules(): CategoryRules | null {
    return this.selectedCategory?.rules || null;
  }

  get requiresMerchandiseValue(): boolean {
    return !!this.apiRules?.requires_merchandise_value;
  }

  showDepositPreview(): boolean {
    if (this.directPayment) return false;
    if (this.requiresMerchandiseValue && (!this.merchandiseValue || this.merchandiseValue < 1000)) {
      return false;
    }
    return this.estimatedDepositPreview > 0;
  }

  hasCustomFields(): boolean {
    return !!(this.categorySchema?.custom_fields && this.categorySchema.custom_fields.length > 0);
  }

  getCustomFields(): FieldDefinition[] {
    return this.categorySchema?.custom_fields || [];
  }

  getVisibleCustomFields(): FieldDefinition[] {
    const hidden = new Set(['course_mode', 'service_shape', 'consultation_mode', 'intervention_mode']);
    return this.getCustomFields().filter((f) => !hidden.has(f.name));
  }

  fileAccept(field: FieldDefinition): string {
    const mimes = field.validation?.mime_types;
    if (mimes?.length) return mimes.join(',');
    return 'image/*,application/pdf,.doc,.docx,.txt';
  }

  fileAcceptHint(field: FieldDefinition): string {
    const mimes = field.validation?.mime_types || [];
    if (!mimes.length) return 'Images, PDF ou documents';
    const bits: string[] = [];
    if (mimes.some((m) => m.startsWith('image/'))) bits.push('images');
    if (mimes.some((m) => m.includes('pdf'))) bits.push('PDF');
    if (mimes.some((m) => m.includes('word') || m.includes('msword') || m.includes('text/'))) bits.push('documents');
    return bits.length ? bits.join(', ') : 'Fichiers autorisés';
  }

  setCourseMode(mode: 'Présentiel' | 'En ligne'): void {
    this.customData['course_mode'] = mode;
    this.updateFormForCategory();
  }

  setServiceShape(shape: 'Sur place' | 'Trajet / livraison' | 'À distance'): void {
    this.customData['service_shape'] = shape;
    this.updateFormForCategory();
  }

  setConsultationMode(mode: 'Présentiel' | 'À distance'): void {
    this.customData['consultation_mode'] = mode;
    this.updateFormForCategory();
  }

  setInterventionMode(mode: 'Présentiel' | 'À distance'): void {
    this.customData['intervention_mode'] = mode;
    this.updateFormForCategory();
  }

  getCustomFiles(fieldName: string): File[] {
    const value = this.customData[fieldName];
    return Array.isArray(value) ? value.filter((f): f is File => f instanceof File) : [];
  }

  onCustomFilesSelected(field: FieldDefinition, event: Event): void {
    const input = event.target as HTMLInputElement;
    const picked = Array.from(input.files || []);
    if (!picked.length) return;
    const maxBytes = 8 * 1024 * 1024;
    const accepted: File[] = [];
    for (const file of picked) {
      if (file.size > maxBytes) {
        this.snackBar.open(`« ${file.name} » dépasse 8 Mo`, 'Fermer', { duration: 4000 });
        continue;
      }
      accepted.push(file);
    }
    if (!accepted.length) {
      input.value = '';
      return;
    }
    const max = field.validation?.max_files || 8;
    const existing = this.getCustomFiles(field.name);
    this.customData[field.name] = [...existing, ...accepted].slice(0, max);
    input.value = '';
  }

  removeCustomFile(fieldName: string, index: number): void {
    const files = this.getCustomFiles(fieldName);
    const [removed] = files.splice(index, 1);
    if (removed && this.filePreviewCache.has(removed)) {
      URL.revokeObjectURL(this.filePreviewCache.get(removed)!);
      this.filePreviewCache.delete(removed);
    }
    this.customData[fieldName] = [...files];
  }

  isImageFile(file: File): boolean {
    return file.type.startsWith('image/');
  }

  filePreviewUrl(file: File): string {
    let url = this.filePreviewCache.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      this.filePreviewCache.set(file, url);
    }
    return url;
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }

  useMyLocation(kind: 'pickup' | 'delivery' | 'service'): void {
    if (!navigator.geolocation) {
      this.snackBar.open('La géolocalisation n’est pas disponible sur cet appareil.', 'Fermer', { duration: 4000 });
      return;
    }
    this.geoLoading = kind;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = `Ma position (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        if (kind === 'pickup') {
          this.locationsForm.patchValue({
            pickup_address: this.locationsForm.value.pickup_address || label,
            pickup_latitude: lat,
            pickup_longitude: lng,
          });
        } else if (kind === 'delivery') {
          this.locationsForm.patchValue({
            delivery_address: this.locationsForm.value.delivery_address || label,
            delivery_latitude: lat,
            delivery_longitude: lng,
          });
        } else {
          this.locationsForm.patchValue({
            service_location: this.locationsForm.value.service_location || label,
            delivery_latitude: lat,
            delivery_longitude: lng,
          });
        }
        this.geoLoading = null;
        this.refreshSuggestedProviders();
        this.snackBar.open('Position enregistrée', 'Fermer', { duration: 2500 });
      },
      () => {
        this.geoLoading = null;
        this.snackBar.open('Impossible d’obtenir votre position. Autorisez la localisation.', 'Fermer', { duration: 4500 });
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }

  private buildSerializableCustomData(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const field of this.getCustomFields()) {
      if (field.type === 'file') continue;
      const value = this.customData[field.name];
      if (value === undefined || value === null || value === '') continue;
      out[field.name] = value;
    }
    return out;
  }

  private validateCustomFields(): string | null {
    if (this.selectedCategory?.slug === 'cours-particuliers' && !this.customData['course_mode']) {
      return 'Choisissez la modalité du cours.';
    }
    if (this.selectedCategory?.slug === 'autre' && !this.customData['service_shape']) {
      return 'Indiquez si le besoin est sur place, en trajet ou à distance.';
    }
    if (this.selectedCategory?.slug === 'conseil-juridique' && !this.customData['consultation_mode']) {
      return 'Choisissez la modalité de consultation.';
    }
    if (this.selectedCategory?.slug === 'technologie' && !this.customData['intervention_mode']) {
      return 'Choisissez la modalité d’intervention.';
    }
    for (const field of this.getVisibleCustomFields()) {
      // Une case à cocher n'est jamais « manquante » : décochée = non.
      if (!field.required || field.type === 'boolean') continue;
      if (field.type === 'file') {
        if (!this.getCustomFiles(field.name).length) {
          return `Ajoutez au moins un fichier pour « ${field.label} ».`;
        }
        continue;
      }
      const value = this.customData[field.name];
      if (value === undefined || value === null || value === '') {
        return `Le champ « ${field.label} » est obligatoire.`;
      }
    }
    return null;
  }

  /** Envoie les fichiers un par un ; renvoie le nombre d'échecs sans bloquer le paiement. */
  private async uploadCustomMedia(missionId: string): Promise<number> {
    let failed = 0;
    for (const field of this.getCustomFields()) {
      if (field.type !== 'file') continue;
      const files = this.getCustomFiles(field.name);
      for (const file of files) {
        try {
          await lastValueFrom(
            this.missionService.uploadMissionMedia(missionId, file, field.name, field.label),
          );
        } catch (err) {
          failed += 1;
          console.error('Upload média mission échoué', file.name, err);
        }
      }
    }
    return failed;
  }

  private applyApiRules(): void {
    const r = this.apiRules;
    if (!r) return;
    this.requirements.requires_vehicle = r.requires_vehicle;
    this.requirements.requires_photo = r.requires_photo;
    this.requirements.requires_signature = r.requires_signature;
    this.requires_id_verification = r.requires_id_verification;
  }

  refreshDepositPreview(): void {
    const budget = parseFloat(this.missionDetailsForm?.value?.budget);
    if (!this.selectedCategory?.slug || !budget) {
      this.estimatedDepositPreview = 0;
      return;
    }
    const params = new URLSearchParams({ budget: String(budget) });
    if (this.merchandiseValue) params.set('merchandise_value', String(this.merchandiseValue));
    this.http.get<{ estimated_deposit: number }>(
      `${this.apiUrl}/categories/${this.selectedCategory.slug}/deposit_preview/?${params}`,
      { headers: this.h() },
    ).subscribe({
      next: (res) => { this.estimatedDepositPreview = res.estimated_deposit || 0; },
      error: () => { this.estimatedDepositPreview = 0; },
    });
  }

  /** Transport de personnes : le passager est le contact ; pas de destinataire à l'arrivée. */
  get requiresArrivalContact(): boolean {
    return (this.categoryConfig.type as string) !== 'transport';
  }

  get categoryConfig(): CategoryConfig {
    const api = this.apiRules;
    if (api) {
      const type = (api.mission_type as CategoryType) || 'other';
      return {
        type,
        requiresPickup: !!api.requires_pickup,
        requiresDelivery: !!api.requires_delivery,
        showContacts: type === 'delivery' || type === 'transport' || !!api.show_contacts,
        locationLabel: api.location_label || 'Adresses',
        requirements: api.requirement_labels || [],
        dateType: api.show_time_range ? 'schedule' : 'deadline',
        dateLabel: api.date_label || 'Échéance',
        showTimeRange: !!api.show_time_range,
      };
    }
    if (!this.selectedCategory) return this.categoryConfigs['default'];

    // Try exact match first
    if (this.categoryConfigs[this.selectedCategory.slug]) {
      return this.categoryConfigs[this.selectedCategory.slug];
    }

    // Try partial matching with keywords in the slug
    const slug = this.selectedCategory.slug.toLowerCase();
    for (const [keyword, config] of Object.entries(this.categoryConfigs)) {
      if (slug.includes(keyword) && keyword !== 'default') {
        return config;
      }
    }

    // Also check category name for keywords
    const name = this.selectedCategory.name.toLowerCase();
    for (const [keyword, config] of Object.entries(this.categoryConfigs)) {
      if (name.includes(keyword) && keyword !== 'default') {
        return config;
      }
    }

    return this.categoryConfigs['default'];
  }

  get isDeliveryType(): boolean {
    const t = this.categoryConfig.type as string;
    return t === 'delivery' || t === 'transport';
  }

  /** Mission 100 % à distance — pas d’adresse physique. */
  get isRemoteMission(): boolean {
    if ((this.categoryConfig.type as string) === 'remote') return true;
    if (this.customData?.['course_mode'] === 'En ligne') return true;
    if (this.customData?.['consultation_mode'] === 'À distance') return true;
    if (this.customData?.['intervention_mode'] === 'À distance') return true;
    return this.customData?.['service_shape'] === 'À distance';
  }

  get isAutreRoute(): boolean {
    return this.selectedCategory?.slug === 'autre'
      && this.customData?.['service_shape'] === 'Trajet / livraison';
  }

  /** Lieu unique (ménage, pro, sécurité…) — pas un trajet A→B. */
  get showsServiceLocation(): boolean {
    if (this.isRemoteMission || this.isAutreRoute) return false;
    const t = this.categoryConfig.type as string;
    if (t === 'home_service' || t === 'professional' || t === 'security' || t === 'other') return true;
    return !this.categoryConfig.requiresPickup && !this.categoryConfig.requiresDelivery;
  }

  get showsRouteLocations(): boolean {
    if (this.isRemoteMission) return false;
    if (this.isAutreRoute) return true;
    return !this.showsServiceLocation && (
      this.isDeliveryType
      || this.categoryConfig.requiresPickup
      || this.categoryConfig.requiresDelivery
    );
  }

  get locationsStepReady(): boolean {
    return !this.validateLocationsStep();
  }

  goNextFromLocations(stepper: MatStepper): void {
    this.locationsForm.markAllAsTouched();
    const err = this.validateLocationsStep();
    if (err) {
      this.snackBar.open(err, 'Fermer', { duration: 4000 });
      return;
    }
    stepper.next();
  }

  private hasCoords(lat: unknown, lng: unknown): boolean {
    return lat != null && lng != null && lat !== '' && lng !== '';
  }

  private validateLocationsStep(): string | null {
    if (this.isRemoteMission) return null;
    const v = this.locationsForm.value;
    if (this.showsServiceLocation) {
      if (!(v.service_location || '').trim()) return 'Indiquez le lieu d’intervention.';
      if (!this.hasCoords(v.delivery_latitude, v.delivery_longitude)) {
        return 'Placez le lieu d’intervention sur la carte.';
      }
      return null;
    }
    if (this.showsRouteLocations) {
      if (!(v.pickup_address || '').trim()) return 'Indiquez l’adresse de départ.';
      if (!this.hasCoords(v.pickup_latitude, v.pickup_longitude)) {
        return 'Placez le point de départ sur la carte.';
      }
      if (!(v.delivery_address || '').trim()) return 'Indiquez l’adresse d’arrivée.';
      if (!this.hasCoords(v.delivery_latitude, v.delivery_longitude)) {
        return 'Placez le point d’arrivée sur la carte.';
      }
      if (!(v.pickup_contact_name || '').trim() || !(v.pickup_contact_phone || '').trim()) {
        return 'Renseignez le contact au départ.';
      }
      if (this.requiresArrivalContact
        && (!(v.delivery_contact_name || '').trim() || !(v.delivery_contact_phone || '').trim())) {
        return 'Renseignez le contact à l’arrivée.';
      }
    }
    return null;
  }

  get isHomeServiceType(): boolean {
    return this.showsServiceLocation;
  }

  get requiresPickupLocation(): boolean {
    return this.categoryConfig.requiresPickup;
  }

  get requiresDeliveryLocation(): boolean {
    return this.categoryConfig.requiresDelivery;
  }

  get locationStepLabel(): string {
    return this.categoryConfig.locationLabel;
  }

  get dateLabel(): string {
    return this.categoryConfig.dateLabel;
  }

  get showTimeRange(): boolean {
    return this.categoryConfig.showTimeRange;
  }

  get computedDurationMinutes(): number {
    const start = this.missionDetailsForm?.value?.start_time as string;
    const end = this.missionDetailsForm?.value?.end_time as string;
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const diff = (eh * 60 + em) - (sh * 60 + sm);
    return diff > 0 ? diff : 0;
  }

  get scheduleSummary(): string {
    const dateVal = this.missionDetailsForm?.value?.deadline as Date | null;
    if (!dateVal) return '-';
    const dateStr = dateVal.toLocaleDateString('fr-FR');
    const start = this.missionDetailsForm.value.start_time;
    const end = this.missionDetailsForm.value.end_time;
    if (this.showTimeRange && start) {
      return end ? `${dateStr}, ${start} → ${end}` : `${dateStr}, à partir de ${start}`;
    }
    return start ? `${dateStr} à ${start}` : dateStr;
  }

  private formatPickerDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private resolveEstimatedDuration(): number {
    if (this.showTimeRange) {
      const computed = this.computedDurationMinutes;
      return computed > 0 ? computed : 60;
    }
    return 60;
  }

  private getInvalidFields(form: FormGroup): string[] {
    const invalidFields: string[] = [];
    Object.keys(form.controls).forEach(key => {
      const control = form.get(key);
      if (control && control.invalid) {
        invalidFields.push(key);
      }
    });
    return invalidFields;
  }

  private updateFormForCategory(): void {
    const config = this.categoryConfig;

    // Update validators based on category type
    const pickupControl = this.locationsForm.get('pickup_address');
    const deliveryControl = this.locationsForm.get('delivery_address');
    const serviceLocationControl = this.locationsForm.get('service_location');

    if (config.requiresPickup) {
      pickupControl?.setValidators(Validators.required);
    } else {
      pickupControl?.clearValidators();
      pickupControl?.setValue('');
    }
    pickupControl?.updateValueAndValidity();

    if (config.requiresDelivery) {
      deliveryControl?.setValidators(Validators.required);
    } else {
      deliveryControl?.clearValidators();
      deliveryControl?.setValue('');
    }
    deliveryControl?.updateValueAndValidity();

    if (this.isAutreRoute) {
      pickupControl?.setValidators(Validators.required);
      deliveryControl?.setValidators(Validators.required);
      pickupControl?.updateValueAndValidity();
      deliveryControl?.updateValueAndValidity();
    }

    const contactNames = ['pickup_contact_name', 'pickup_contact_phone', 'delivery_contact_name', 'delivery_contact_phone'];
    for (const name of contactNames) {
      const ctrl = this.locationsForm.get(name);
      const arrival = name.startsWith('delivery_');
      if (this.showsRouteLocations && (!arrival || this.requiresArrivalContact)) {
        ctrl?.setValidators(Validators.required);
      } else {
        ctrl?.clearValidators();
      }
      ctrl?.updateValueAndValidity();
    }

    // For single-location services, service location is required (sauf remote)
    if (this.showsServiceLocation) {
      serviceLocationControl?.setValidators(Validators.required);
    } else {
      serviceLocationControl?.clearValidators();
      serviceLocationControl?.setValue('');
    }
    serviceLocationControl?.updateValueAndValidity();

    if (this.isRemoteMission) {
      pickupControl?.clearValidators();
      pickupControl?.setValue('');
      pickupControl?.updateValueAndValidity();
      deliveryControl?.clearValidators();
      deliveryControl?.setValue('');
      deliveryControl?.updateValueAndValidity();
    }

    const startCtrl = this.missionDetailsForm.get('start_time');
    startCtrl?.setValidators(Validators.required);
    startCtrl?.updateValueAndValidity();
  }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  loadCategories(): void {
    this.loadingCategories = true;
    this.fetchAllCategories(`${this.apiUrl}/categories/`, []);
  }

  private fetchAllCategories(url: string, acc: Category[]): void {
    this.http.get<any>(url, { headers: this.h() }).subscribe({
      next: (response) => {
        if (Array.isArray(response)) {
          this.applyLoadedCategories(response);
          return;
        }
        const page: Category[] = response.results || [];
        const all = acc.concat(page);
        if (response.next) {
          this.fetchAllCategories(response.next, all);
          return;
        }
        this.applyLoadedCategories(all);
      },
      error: () => {
        this.snackBar.open('Erreur chargement catégories', 'Fermer', { duration: 3000 });
        this.loadingCategories = false;
      }
    });
  }

  private applyLoadedCategories(raw: Category[]): void {
    this.categories = this.isEnterprise
      ? raw
      : raw.filter((c) => !c.rules?.enterprise_only);
    this.loadingCategories = false;
  }

  loadCategorySchema(slug: string): void {
    if (!slug) return;
    this.schemaLoading = true;
    this.categorySchemaService.getCategorySchema(slug).subscribe({
      next: (schema) => {
        this.categorySchema = schema;
        this.customData = {}; // Reset custom data when category changes
        if (this.selectedCategory?.slug === 'cours-particuliers') {
          this.customData['course_mode'] = 'Présentiel';
        }
        if (this.selectedCategory?.slug === 'autre') {
          this.customData['service_shape'] = 'Sur place';
        }
        if (this.selectedCategory?.slug === 'conseil-juridique') {
          this.customData['consultation_mode'] = 'Présentiel';
        }
        if (this.selectedCategory?.slug === 'technologie') {
          this.customData['intervention_mode'] = 'Présentiel';
        }
        this.updateFormForCategory();
        this.schemaLoading = false;
      },
      error: (err) => {
        console.error('Error loading category schema:', err);
        this.categorySchema = null;
        this.customData = {};
        this.schemaLoading = false;
      },
    });
  }
  
  createMission(): void {
    this.missionDetailsForm.markAllAsTouched();
    this.locationsForm.markAllAsTouched();
    this.paymentForm.markAllAsTouched();

    if (this.missionDetailsForm.invalid) {
      this.snackBar.open('Veuillez remplir tous les champs requis', 'Fermer', { duration: 3000 });
      return;
    }
    const locationErr = this.validateLocationsStep();
    if (locationErr) {
      this.snackBar.open(locationErr, 'Fermer', { duration: 3500 });
      return;
    }

    const optionsErr = this.validateOptionsStep();
    if (optionsErr) {
      this.optionsAttempted = true;
      this.optionsError = optionsErr;
      this.snackBar.open(optionsErr, 'Fermer', { duration: 4500 });
      return;
    }

    if (!this.directPayment && this.paymentForm.invalid) {
      this.snackBar.open('Complétez opérateur, numéro et code OTP', 'Fermer', { duration: 3500 });
      return;
    }

    this.isSubmitting = true;

    // Date calendrier + heure horloge
    const deadlineValue = this.missionDetailsForm.value.deadline as Date;
    const startTime = (this.missionDetailsForm.value.start_time as string) || '09:00';
    const endTime = this.missionDetailsForm.value.end_time as string;
    const datePart = this.formatPickerDate(deadlineValue);
    const deadline = new Date(`${datePart}T${startTime}`);
    const estimatedDuration = this.resolveEstimatedDuration();

    // Build location data based on category type
    let locationData: any = {};

    if (this.isRemoteMission) {
      locationData = {
        pickup_address: '',
        pickup_contact_name: '',
        pickup_contact_phone: '',
        delivery_address: 'À distance',
        delivery_latitude: null,
        delivery_longitude: null,
        delivery_contact_name: '',
        delivery_contact_phone: '',
      };
    } else if (this.isHomeServiceType) {
      // Home service: use service_location as delivery_address (prestataire vient chez client)
      locationData = {
        pickup_address: '',
        pickup_contact_name: '',
        pickup_contact_phone: '',
        delivery_address: this.locationsForm.value.service_location,
        delivery_latitude: this.locationsForm.value.delivery_latitude,
        delivery_longitude: this.locationsForm.value.delivery_longitude,
        delivery_contact_name: '', // Hidden until mission accepted
        delivery_contact_phone: '' // Hidden until mission accepted
      };
    } else if (this.showsRouteLocations) {
      // Delivery: full pickup/delivery with contacts
      locationData = {
        pickup_address: this.locationsForm.value.pickup_address,
        pickup_latitude: this.locationsForm.value.pickup_latitude,
        pickup_longitude: this.locationsForm.value.pickup_longitude,
        pickup_contact_name: this.locationsForm.value.pickup_contact_name || '',
        pickup_contact_phone: this.locationsForm.value.pickup_contact_phone || '',
        delivery_address: this.locationsForm.value.delivery_address,
        delivery_latitude: this.locationsForm.value.delivery_latitude,
        delivery_longitude: this.locationsForm.value.delivery_longitude,
        delivery_contact_name: this.locationsForm.value.delivery_contact_name || '',
        delivery_contact_phone: this.locationsForm.value.delivery_contact_phone || ''
      };
    } else {
      // Other types
      locationData = {
        pickup_address: this.locationsForm.value.pickup_address || '',
        pickup_latitude: this.locationsForm.value.pickup_latitude,
        pickup_longitude: this.locationsForm.value.pickup_longitude,
        pickup_contact_name: '',
        pickup_contact_phone: '',
        delivery_address: this.locationsForm.value.delivery_address || '',
        delivery_latitude: this.locationsForm.value.delivery_latitude,
        delivery_longitude: this.locationsForm.value.delivery_longitude,
        delivery_contact_name: '',
        delivery_contact_phone: ''
      };
    }

    // Calculate fees (sur le budget service uniquement ; courses = avance client)
    const fees = this.paymentService.calculateFees(parseFloat(this.missionDetailsForm.value.budget) || 0);
    const shoppingAdvance = this.paymentShoppingAdvance;
    const totalDebited = (parseFloat(this.missionDetailsForm.value.budget) || 0) + shoppingAdvance;

    const missionData = {
      title: this.missionDetailsForm.value.title,
      description: this.missionDetailsForm.value.description,
      category: this.missionDetailsForm.value.category,
      budget: parseFloat(this.missionDetailsForm.value.budget),
      currency: 'XOF',
      deadline: deadline.toISOString(),
      ...locationData,
      requires_vehicle: this.requirements.requires_vehicle,
      requires_photo: this.requirements.requires_photo,
      requires_signature: this.requirements.requires_signature,
      requires_id_verification: this.requires_id_verification,
      merchandise_value: this.requiresMerchandiseValue ? (this.merchandiseValue || undefined) : undefined,
      special_instructions: this.special_instructions,
      estimated_duration: estimatedDuration,
      start_time: startTime || null,
      end_time: endTime || null,
      // Payment data
      payment_method: this.paymentForm.value.payment_method,
      country_code: this.paymentForm.value.country_code,
      phone_number: `${DEFAULT_PHONE_PREFIX}${this.paymentForm.value.phone_number}`,
      operator: this.paymentForm.value.operator,
      // Escrow fields
      escrow_enabled: true,
      escrow_amount: totalDebited,
      platform_fee: fees.platformFee,
      // Custom data from category schema (texte uniquement ; fichiers uploadés après création)
      custom_data: this.buildSerializableCustomData(),
      listing_mode: this.selectedProvider ? 'invite_only' : (this.isEnterprise ? this.listingMode : 'open'),
      preferred_provider_id: this.selectedProvider?.id || null,
    };

    if (this.directPayment) {
      for (const key of ['payment_method', 'country_code', 'phone_number', 'operator', 'escrow_enabled', 'escrow_amount', 'platform_fee']) {
        delete (missionData as any)[key];
      }
    }


    this.http.post<any>(`${this.apiUrl}/missions/`, missionData, { headers: this.h() }).subscribe({
      next: async (mission) => {
        const failedUploads = await this.uploadCustomMedia(mission.id);
        if (failedUploads > 0) {
          this.isSubmitting = false;
          this.snackBar.open(
            `${failedUploads} fichier(s) n'ont pas pu être envoyés. Réessayez depuis la mission${this.directPayment ? '' : ' avant de payer'}.`,
            'Fermer',
            { duration: 8000 },
          );
          this.router.navigate(this.missionDetailPath(mission.id));
          return;
        }

        if (this.directPayment) {
          this.isSubmitting = false;
          this.snackBar.open('Mission publiée. Les prestataires peuvent maintenant postuler.', 'Fermer', { duration: 4000 });
          this.router.navigate(this.missionDetailPath(mission.id));
          return;
        }

        const paymentId = mission.payment_id;
        if (!paymentId) {
          this.isSubmitting = false;
          this.snackBar.open('Mission créée mais paiement introuvable', 'Fermer', { duration: 4000 });
          this.router.navigate([this.missionsBasePath()]);
          return;
        }
        this.paymentService.confirmAndWait(paymentId, this.paymentForm.value.otp, (detail, url, blocked) => {
          const ref = this.snackBar.open(
            blocked ? 'Ouvrez la page de paiement pour finaliser.' : detail,
            url ? 'Ouvrir la page' : undefined,
            { duration: 600000 },
          );
          if (url) ref.onAction().subscribe(() => window.open(url, '_blank'));
        }).subscribe({
          next: () => {
            this.anchorMissionOnChain(mission, deadline).finally(() => {
              this.isSubmitting = false;
              this.router.navigate(this.missionDetailPath(mission.id));
            });
          },
          error: (payErr) => {
            this.isSubmitting = false;
            const msg = payErr.error?.detail || payErr.error?.error || 'Erreur paiement Mobile Money';
            this.snackBar.open(msg, 'Fermer', { duration: 5000 });
            this.router.navigate(this.missionDetailPath(mission.id));
          }
        });
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err.error?.detail || err.error?.error || err.error?.non_field_errors?.[0]
          || (typeof err.error?.custom_data === 'object'
            ? Object.values(err.error.custom_data).flat().join(' ')
            : null)
          || 'Erreur création mission';
        this.snackBar.open(msg, 'Fermer', { duration: 5000 });
      }
    });
  }

  private async anchorMissionOnChain(mission: any, deadline: Date): Promise<void> {
    this.snackBar.open('Mission créée et paiement Mobile Money confirmé !', 'Fermer', { duration: 3500 });

    if (!this.blockchainAvailable && !environment.contracts.escrow) {
      return;
    }

    try {
      if (!this.web3Service.getAddress()) {
        await this.web3Service.connectWallet();
      }

      const missionHash = this.blockchainService.buildMissionHash(mission.id, mission.title || '');
      const deadlineUnix = Math.floor(deadline.getTime() / 1000);
      const ethAmount = this.blockchainService.xofToTestEth(
        mission.budget || parseFloat(this.missionDetailsForm.value.budget),
      );

      const tx = await this.web3Service.createMissionOnChain(missionHash, deadlineUnix, ethAmount);
      const result = await tx.wait();
      const missionContractId = result?.missionId;

      await lastValueFrom(this.blockchainService.recordMission({
        mission_id: mission.id,
        tx_hash: tx.hash,
        mission_contract_id: missionContractId,
        block_number: result?.receipt?.blockNumber,
        gas_used: result?.receipt?.gasUsed ? Number(result.receipt.gasUsed) : undefined,
      }));

      this.snackBar.open('Mission ancrée sur la blockchain Sepolia', 'Voir', { duration: 6000 });
    } catch (err: any) {
      console.warn('Ancrage blockchain optionnel non effectué:', err);
      const msg = err?.message?.includes('MetaMask')
        ? 'Mission créée. Connectez MetaMask (Sepolia) pour l\'ancrage blockchain.'
        : 'Mission créée. Ancrage blockchain non effectué (vérifiez Sepolia et le contrat escrow).';
      this.snackBar.open(msg, 'Fermer', { duration: 5000 });
    }
  }
}

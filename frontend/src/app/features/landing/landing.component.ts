import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import type { User } from '../../core/services/auth.service';
import {
  LandingService,
  LandingCategory,
  LandingEnterprise,
  LandingMission,
  LandingProvider,
  LandingStats,
} from '../../core/services/landing.service';
import {
  ProviderProfileDialogComponent,
} from './provider-profile-dialog/provider-profile-dialog.component';
import {
  ProvidersListDialogComponent,
} from './providers-list-dialog/providers-list-dialog.component';
import {
  EnterpriseProfileDialogComponent,
} from './enterprise-profile-dialog/enterprise-profile-dialog.component';
import {
  EnterprisesListDialogComponent,
} from './enterprises-list-dialog/enterprises-list-dialog.component';
import { AssignMissionDialogComponent } from './assign-mission-dialog/assign-mission-dialog.component';
import { ServiceCategoryDialogComponent } from './service-category-dialog/service-category-dialog.component';
import { LogoPreviewDialogComponent } from './logo-preview-dialog/logo-preview-dialog.component';
import { mediaUrl } from '../../core/utils/media-url';
import { categoryVisual } from '../../core/utils/category-visual';
import { BrandMarkComponent } from '../../shared/components/brand/brand-mark.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    BrandMarkComponent,
  ],
  template: `
    <div class="lp">
      <!-- Navigation (en-tête flottant) -->
      <nav class="gg-navbar" [class.scrolled]="isScrolled">
        <div class="nav-container">
          <div class="logo">
            <a class="logo-mark" routerLink="/" aria-label="BlockTask — accueil">
              <bt-brand-mark [size]="40"></bt-brand-mark>
            </a>
            <a class="logo-text" routerLink="/" aria-label="BlockTask — accueil">BlockTask</a>
          </div>

          <div class="nav-right">
            <div class="nav-dd" [class.open]="menuOpen">
              <button type="button" class="nav-menu-btn" (click)="toggleMenu($event)">
                <mat-icon>menu</mat-icon>
                <span>Menu</span>
                <mat-icon class="chevron">expand_more</mat-icon>
              </button>
              <div class="nav-dd-panel" *ngIf="menuOpen" (click)="$event.stopPropagation()">
                <a href="/#services" (click)="scrollToSection('services', $event)">Services</a>
                <a href="/#missions" (click)="scrollToSection('missions', $event)">Missions</a>
                <a href="/#taskers" (click)="scrollToSection('taskers', $event)">Prestataires</a>
                <a href="/#enterprises" (click)="scrollToSection('enterprises', $event)">Entreprises</a>
                <a href="/#how-it-works" (click)="scrollToSection('how-it-works', $event)">Comment ça marche</a>
              </div>
            </div>

            <ng-container *ngIf="currentUser$ | async as user; else guestAuth">
              <div class="nav-dd profile-dd" [class.open]="profileOpen">
                <button type="button" class="avatar-btn" (click)="toggleProfile($event)" [attr.aria-label]="'Profil ' + user.first_name">
                  <img *ngIf="avatarUrl(user.profile_picture); else landingInitials"
                       [src]="avatarUrl(user.profile_picture)"
                       class="avatar-img"
                       [alt]="user.first_name"
                       (error)="onAvatarImageError(user)" />
                  <ng-template #landingInitials>
                    <span class="avatar-initials">
                      {{ ((user.first_name[0] || '') + (user.last_name[0] || '')) | uppercase }}
                    </span>
                  </ng-template>
                </button>
                <div class="nav-dd-panel profile-panel" *ngIf="profileOpen" (click)="$event.stopPropagation()">
                  <div class="dp-user-info">
                    <div class="dp-avatar">
                      {{ ((user.first_name[0] || '') + (user.last_name[0] || '')) | uppercase }}
                    </div>
                    <div class="dp-user-text">
                      <div class="dp-name">{{ user.first_name }} {{ user.last_name }}</div>
                      <div class="dp-role">Espace {{ roleLabel(user) }}</div>
                      <div class="dp-email">{{ user.email }}</div>
                    </div>
                  </div>
                  <div class="dp-divider"></div>
                  <button type="button" class="dp-item" (click)="goToMySpace(); closeNavDropdowns()">
                    <mat-icon>dashboard</mat-icon>
                    <span>Mon espace</span>
                  </button>
                  <a class="dp-item" [routerLink]="['/', spaceOf(user), 'profile']" (click)="closeNavDropdowns()">
                    <mat-icon>manage_accounts</mat-icon>
                    <span>Mon profil</span>
                  </a>
                  <div class="dp-divider"></div>
                  <button type="button" class="dp-item dp-logout" (click)="logout(); closeNavDropdowns()">
                    <mat-icon>logout</mat-icon>
                    <span>Déconnexion</span>
                  </button>
                </div>
              </div>
            </ng-container>
            <ng-template #guestAuth>
              <button mat-raised-button routerLink="/login" class="nav-btn-primary">Connexion</button>
            </ng-template>
          </div>
        </div>
      </nav>

      <!-- Hero plein écran -->
      <section class="lp-hero">
        <div class="lp-hero__media" aria-hidden="true">
          <img
            class="lp-hero__photo"
            src="assets/images/landing/hero-mission.jpg"
            alt=""
            width="1920"
            height="1080"
            fetchpriority="high"
          />
          <div class="lp-hero__veil"></div>
        </div>
        <div class="lp-wrap lp-hero__inner">
          <div class="lp-hero__copy">
            <h1>Des missions terrain. Des pros vérifiés. Un paiement protégé.</h1>
            <p class="lp-lead">
              Publiez votre besoin au Mali — un prestataire intervient, vous suivez en direct,
              l’argent ne sort qu’après validation.
            </p>
            <div class="lp-hero__cta">
              <a class="lp-btn lp-btn--primary lp-btn--lg" routerLink="/register" [queryParams]="{ type: 'client' }">Publier une mission</a>
              <a class="lp-btn lp-btn--ghost-light lp-btn--lg" routerLink="/register" [queryParams]="{ type: 'provider' }">Devenir prestataire</a>
            </div>
            <form class="lp-search" (submit)="$event.preventDefault(); onSearch()" role="search">
              <mat-icon>search</mat-icon>
              <input type="text" name="q" [(ngModel)]="searchQuery" placeholder="Livraison, réparation, ménage…" aria-label="Rechercher un service" />
              <button type="submit" class="lp-btn lp-btn--primary">Rechercher</button>
            </form>
          </div>
        </div>
        <a class="lp-hero__scroll" href="/#services" (click)="scrollToSection('services', $event)" aria-label="Découvrir les services">
          <span></span>
        </a>
      </section>

      <!-- Pont hero → contenu : garanties + activité -->
      <section class="lp-bridge">
        <div class="lp-wrap">
          <ul class="lp-bridge__trust">
            <li><mat-icon>lock</mat-icon><span>Escrow sur chaque mission</span></li>
            <li><mat-icon>verified_user</mat-icon><span>Prestataires vérifiés</span></li>
            <li><mat-icon>near_me</mat-icon><span>Suivi GPS en direct</span></li>
            <li><mat-icon>gavel</mat-icon><span>Litiges encadrés</span></li>
            <li><mat-icon>smartphone</mat-icon><span>Orange Money · Moov</span></li>
          </ul>
          <div class="lp-bridge__stats" *ngIf="stats">
            <div>
              <strong>{{ stats.total_providers | number }}</strong>
              <span>Prestataires actifs</span>
            </div>
            <div>
              <strong>{{ stats.completed_missions | number }}</strong>
              <span>Missions réalisées</span>
            </div>
            <div>
              <strong>{{ stats.total_enterprises | number }}</strong>
              <span>Entreprises</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Galerie missions -->
      <section class="lp-scenes" aria-label="Illustrations de missions">
        <div class="lp-wrap lp-scenes__intro">
          <span class="lp-eyebrow lp-eyebrow--light">Sur le terrain</span>
          <h2>Des missions du quotidien, partout au Mali</h2>
        </div>
        <div class="lp-scenes__track">
          <figure class="lp-scene" *ngFor="let scene of missionScenes" (click)="searchByCategory(scene.query)" tabindex="0" (keydown.enter)="searchByCategory(scene.query)">
            <img [src]="scene.src" [alt]="scene.title" loading="lazy" width="480" height="360" />
            <figcaption>{{ scene.title }}</figcaption>
          </figure>
        </div>
      </section>

      <!-- Services -->
      <section id="services" class="lp-section">
        <div class="lp-wrap">
          <div class="lp-head">
            <div>
              <span class="lp-eyebrow">Services</span>
              <h2>Un prestataire pour chaque besoin</h2>
            </div>
            <p>Des catégories encadrées par des règles claires : caution, preuves et suivi adaptés au type de mission.</p>
          </div>
          <div class="lp-services" *ngIf="!loading; else loadingServices">
            <button type="button" class="lp-service" *ngFor="let service of categories; let i = index" (click)="openServiceDetails(service, i)">
              <span class="lp-service__visual" [style.--svc-bg]="catBg(service)">
                <img *ngIf="catImage(service) as img" [src]="img" [alt]="" loading="lazy" />
                <mat-icon *ngIf="!catImage(service)">{{ catIcon(service) }}</mat-icon>
              </span>
              <span class="lp-service__body">
                <strong>{{ service.name }}</strong>
                <small>
                  {{ service.open_mission_count }} mission{{ service.open_mission_count > 1 ? 's' : '' }}
                  <ng-container *ngIf="service.provider_count"> · {{ service.provider_count }} prestataire{{ service.provider_count > 1 ? 's' : '' }}</ng-container>
                </small>
              </span>
              <mat-icon class="lp-service__chev">chevron_right</mat-icon>
            </button>
            <p class="lp-empty" *ngIf="!categories.length">Aucune catégorie active pour le moment.</p>
          </div>
          <ng-template #loadingServices>
            <div class="lp-services">
              <div class="bt-skeleton" *ngFor="let i of [1, 2, 3, 4, 5, 6, 7, 8]" style="height: 88px; border-radius: 14px"></div>
            </div>
          </ng-template>
        </div>
      </section>

      <!-- Missions -->
      <section id="missions" class="lp-section lp-section--muted">
        <div class="lp-wrap">
          <div class="lp-head">
            <div>
              <span class="lp-eyebrow">Missions</span>
              <h2>{{ searchQuery ? 'Résultats pour « ' + searchQuery + ' »' : 'Missions ouvertes' }}</h2>
          </div>
            <p>Chaque mission affichée est déjà financée : le paiement du client est bloqué en escrow.</p>
          </div>
          <div class="lp-missions" *ngIf="!loading && missions.length">
            <article class="lp-mission" *ngFor="let mission of missions">
              <div class="lp-mission__cover" [style.--svc-bg]="missionBg(mission)">
                <img *ngIf="missionImage(mission) as mimg" [src]="mimg" [alt]="" loading="lazy" />
                <mat-icon *ngIf="!missionImage(mission)">{{ missionIcon(mission) }}</mat-icon>
              </div>
              <div class="lp-mission__top">
                <span class="lp-tag">{{ mission.category_name || 'Mission' }}</span>
                <span class="lp-mission__lock"><mat-icon>lock</mat-icon> Financée</span>
              </div>
              <h3>{{ mission.title }}</h3>
              <ul>
                <li><mat-icon>place</mat-icon>{{ mission.pickup_address || 'Lieu communiqué après acceptation' }}</li>
                <li *ngIf="mission.deadline"><mat-icon>schedule</mat-icon>{{ mission.deadline | date:'d MMM y' }}</li>
                <li><mat-icon>group</mat-icon>{{ mission.application_count }} candidature{{ mission.application_count > 1 ? 's' : '' }}</li>
              </ul>
              <div class="lp-mission__foot">
                <strong>{{ mission.budget | number:'1.0-0' }} <small>{{ mission.currency }}</small></strong>
                <button type="button" class="lp-btn lp-btn--outline lp-btn--sm" (click)="viewMission(mission)">Voir la mission</button>
              </div>
            </article>
              </div>
          <p class="lp-empty" *ngIf="!loading && !missions.length">
            Aucune mission ouverte pour le moment. <a routerLink="/register">Créez un compte</a> pour publier la première.
          </p>
        </div>
      </section>

      <!-- Prestataires -->
      <section id="taskers" class="lp-section">
        <div class="lp-wrap">
          <div class="lp-head">
            <div>
              <span class="lp-eyebrow">Prestataires</span>
              <h2>Des professionnels évalués sur leurs missions</h2>
          </div>
            <p>Notes, missions réalisées et vérification d'identité : la réputation est calculée, pas déclarée.</p>
              </div>
          <div class="lp-people" *ngIf="!loading && providers.length">
            <article class="lp-person" *ngFor="let tasker of providers; let i = index">
              <div class="lp-person__head">
                <span class="lp-person__avatar">
                  <img *ngIf="avatarUrl(tasker.profile_picture); else taskerInitial" [src]="avatarUrl(tasker.profile_picture)"
                       [alt]="getProviderName(tasker)" (error)="onAvatarImageError(tasker)" />
                  <ng-template #taskerInitial>{{ getProviderInitial(tasker) }}</ng-template>
                </span>
                <div>
                  <strong>
                  {{ getProviderName(tasker) }}
                    <mat-icon class="lp-verified" *ngIf="tasker.identity_verified" title="Identité vérifiée">verified</mat-icon>
                  </strong>
                  <small>{{ tasker.city || 'Mali' }}</small>
                </div>
                </div>
              <p class="lp-person__skills">{{ getProviderSkills(tasker) }}</p>
              <div class="lp-person__stats">
                <span><mat-icon>star</mat-icon> {{ getProviderRating(tasker) }}<em *ngIf="tasker.review_count"> ({{ tasker.review_count }})</em></span>
                <span>{{ tasker.completed_missions }} mission{{ tasker.completed_missions > 1 ? 's' : '' }}</span>
              </div>
              <button type="button" class="lp-btn lp-btn--outline lp-btn--sm lp-btn--block" (click)="viewProviderProfile(tasker, i)">Voir le profil</button>
            </article>
            </div>
          <p class="lp-empty" *ngIf="!loading && !providers.length">
            Les premiers prestataires arrivent bientôt. <a routerLink="/register">Inscrivez-vous</a> pour rejoindre la plateforme.
          </p>
          <div class="lp-more" *ngIf="!loading && totalProviders > providers.length">
            <button type="button" class="lp-btn lp-btn--outline" (click)="openAllProviders()">Voir les {{ totalProviders }} prestataires</button>
          </div>
        </div>
      </section>

      <!-- Entreprises -->
      <section id="enterprises" class="lp-section lp-section--muted">
        <div class="lp-wrap">
          <div class="lp-head">
            <div>
              <span class="lp-eyebrow">Entreprises</span>
              <h2>Pilotez vos interventions terrain</h2>
            </div>
            <p>
              Équipes, missions, suivi GPS et paiements au même endroit
              <ng-container *ngIf="stats?.total_enterprises as entCount"> · {{ entCount }} entreprise{{ entCount > 1 ? 's' : '' }} inscrite{{ entCount > 1 ? 's' : '' }}</ng-container>.
            </p>
          </div>

          <div class="lp-b2b">
            <div class="lp-b2b__pitch">
              <ul>
                <li><mat-icon>groups</mat-icon><div><strong>Équipes et collaborateurs</strong><span>Assignez vos agents, suivez leur disponibilité.</span></div></li>
                <li><mat-icon>insights</mat-icon><div><strong>Rapports d'activité</strong><span>Missions, délais et performances par agent.</span></div></li>
                <li><mat-icon>receipt_long</mat-icon><div><strong>Dépenses centralisées</strong><span>Toutes les missions financées en escrow, un seul historique.</span></div></li>
              </ul>
              <a class="lp-btn lp-btn--primary" routerLink="/register" [queryParams]="{ type: 'enterprise' }">Créer un compte entreprise</a>
              </div>

            <div class="lp-companies" *ngIf="!loading && enterprises.length">
              <article class="lp-company" *ngFor="let ent of enterprises | slice:0:6" (click)="viewEnterpriseProfile(ent)" tabindex="0" (keydown.enter)="viewEnterpriseProfile(ent)">
                <span class="lp-company__logo">
                  <img *ngIf="ent.logo" [src]="ent.logo" [alt]="getEnterpriseName(ent)" />
                  <ng-container *ngIf="!ent.logo">{{ getEnterpriseName(ent).slice(0, 1) }}</ng-container>
                  </span>
                <div class="lp-company__body">
                  <strong>
                    {{ getEnterpriseName(ent) }}
                    <mat-icon class="lp-verified" *ngIf="ent.is_verified" title="Entreprise vérifiée">verified</mat-icon>
                  </strong>
                  <small>{{ getEnterpriseCity(ent) }}<ng-container *ngIf="ent.total_employees > 0"> · {{ ent.total_employees }} employé{{ ent.total_employees > 1 ? 's' : '' }}</ng-container></small>
                </div>
                <button type="button" class="lp-link" (click)="$event.stopPropagation(); assignToEnterprise(ent)">Solliciter</button>
              </article>
              <button type="button" class="lp-link lp-link--center" *ngIf="totalEnterprises > 6 || enterprises.length > 6" (click)="openAllEnterprises()">
                Voir les {{ totalEnterprises }} entreprises
                  </button>
                </div>
          </div>
        </div>
      </section>

      <!-- Fonctionnalités -->
      <section id="features" class="lp-section lp-section--ink">
        <div class="lp-wrap">
          <div class="lp-head lp-head--on-ink">
            <div>
              <span class="lp-eyebrow lp-eyebrow--light">Plateforme</span>
              <h2>La confiance intégrée à chaque étape</h2>
            </div>
            <p>BlockTask encadre la mission du paiement jusqu’à la validation, pour le client comme pour le prestataire.</p>
          </div>
          <div class="lp-features">
            <article *ngFor="let feat of platformFeatures; let i = index" [style.--i]="i">
              <span class="lp-features__icon"><mat-icon>{{ feat.icon }}</mat-icon></span>
              <h3>{{ feat.title }}</h3>
              <p>{{ feat.text }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Fonctionnement -->
      <section id="how-it-works" class="lp-section lp-section--muted">
        <div class="lp-wrap">
          <div class="lp-head lp-head--center">
            <div>
              <span class="lp-eyebrow">Fonctionnement</span>
              <h2>Simple pour chaque profil</h2>
          </div>
              </div>
          <div class="lp-tabs" role="tablist" aria-label="Profil">
            <button type="button" role="tab" [class.is-active]="howItWorksTab === 'client'" (click)="howItWorksTab = 'client'">Client</button>
            <button type="button" role="tab" [class.is-active]="howItWorksTab === 'provider'" (click)="howItWorksTab = 'provider'">Prestataire</button>
            <button type="button" role="tab" [class.is-active]="howItWorksTab === 'enterprise'" (click)="howItWorksTab = 'enterprise'">Entreprise</button>
            </div>
          <ol class="lp-steps">
            <li *ngFor="let step of (howItWorksTab === 'client' ? clientSteps : howItWorksTab === 'provider' ? providerSteps : enterpriseSteps); let i = index">
              <span class="lp-steps__num">{{ i + 1 }}</span>
              <h3>{{ step.title }}</h3>
              <p>{{ step.description }}</p>
            </li>
          </ol>
          <div class="lp-center">
            <a class="lp-btn lp-btn--primary" routerLink="/register" [queryParams]="{ type: howItWorksTab }">
              {{ howItWorksTab === 'client' ? 'Publier ma première mission' : howItWorksTab === 'provider' ? 'Devenir prestataire' : 'Inscrire mon entreprise' }}
            </a>
            </div>
          </div>
      </section>

      <!-- Appel à l'action -->
      <section class="lp-cta">
        <div class="lp-cta__media" aria-hidden="true">
          <img src="assets/images/landing/scene-repair.jpg" alt="" loading="lazy" width="1600" height="1200" />
          <div class="lp-cta__veil"></div>
        </div>
        <div class="lp-wrap lp-cta__inner">
          <div>
            <h2>Commencez en quelques minutes.</h2>
            <p>Création de compte gratuite. Vous ne payez qu'à la publication d'une mission, et l'argent reste protégé.</p>
          </div>
          <div class="lp-cta__actions">
            <a class="lp-btn lp-btn--white" routerLink="/register">Créer un compte</a>
            <a class="lp-btn lp-btn--ghost-dark" routerLink="/login">Se connecter</a>
          </div>
        </div>
      </section>

      <!-- Pied de page -->
      <footer class="lp-footer">
        <div class="lp-wrap">
          <div class="lp-footer__grid">
            <div class="lp-footer__brand">
              <a class="lp-brand" routerLink="/"><bt-brand-mark [size]="26"></bt-brand-mark><span>BlockTask</span></a>
              <p>La plateforme de délégation de missions avec paiement protégé, au Mali.</p>
        </div>
            <div>
              <h4>Produit</h4>
              <a href="/#features" (click)="scrollToSection('features', $event)">Plateforme</a>
              <a href="/#how-it-works" (click)="scrollToSection('how-it-works', $event)">Fonctionnement</a>
              <a href="/#enterprises" (click)="scrollToSection('enterprises', $event)">Entreprises</a>
            </div>
            <div>
              <h4>Ressources</h4>
              <a routerLink="/help">Centre d'aide</a>
              <a routerLink="/security">Sécurité & confidentialité</a>
              <a routerLink="/privacy">Confidentialité</a>
              <a routerLink="/terms">Conditions d'utilisation</a>
              <a href="/#missions" (click)="scrollToSection('missions', $event)">Missions ouvertes</a>
              <a href="/#taskers" (click)="scrollToSection('taskers', $event)">Prestataires</a>
            </div>
            <div>
              <h4>Compte</h4>
              <a routerLink="/login">Connexion</a>
              <a routerLink="/register">Inscription</a>
              <a routerLink="/register" [queryParams]="{ type: 'provider' }">Devenir prestataire</a>
            </div>
          </div>
          <div class="lp-footer__bottom">
            <span>&copy; 2026 BlockTask. Tous droits réservés.</span>
            <span>Créé par Assourita</span>
          </div>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .lp {
      --lp-max: 1180px;
      --lp-display: 'Syne', 'Segoe UI', sans-serif;
      --lp-body: 'DM Sans', 'Segoe UI', sans-serif;
      --lp-ink: #0B1B3F;
      --lp-ink-soft: #13254D;
      --lp-canvas: #EDEFF3;
      --lp-paper: #F7F8FA;
      --lp-accent: #2F6BFF;
      font-family: var(--lp-body);
      color: var(--bt-text);
      background: var(--lp-canvas);
      overflow-x: hidden;
    }

    .lp-wrap { width: 100%; max-width: var(--lp-max); margin: 0 auto; padding: 0 24px; box-sizing: border-box; }

    /* Boutons */
    .lp-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid transparent;
      font: inherit; font-size: 14px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
      transition: background var(--bt-fast) var(--bt-ease), border-color var(--bt-fast) var(--bt-ease), color var(--bt-fast) var(--bt-ease);
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
    }
    .lp-btn--primary { background: var(--bt-blue); color: #fff !important; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.1);
      &:hover { background: var(--bt-blue-hover); } }
    .lp-btn--ghost { color: var(--bt-text) !important; &:hover { background: var(--bt-surface-sunken); } }
    .lp-btn--outline { background: #fff; border-color: var(--bt-border-strong); color: var(--bt-ink) !important; box-shadow: var(--bt-shadow-xs);
      &:hover { background: var(--bt-surface-sunken); } }
    .lp-btn--white { background: #fff; color: var(--bt-navy-900) !important; &:hover { background: #E8EFFF; } }
    .lp-btn--ghost-dark { border-color: rgba(255, 255, 255, 0.24); color: #fff !important; &:hover { background: rgba(255, 255, 255, 0.08); } }
    .lp-btn--ghost-light {
      background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.35); color: #fff !important; backdrop-filter: blur(8px);
      &:hover { background: rgba(255, 255, 255, 0.2); }
    }
    .lp-btn--sm { height: 32px; padding: 0 12px; font-size: 13px; border-radius: 8px; }
    .lp-btn--lg { height: 48px; padding: 0 22px; font-size: 15px; border-radius: 12px; }
    .lp-btn--block { width: 100%; }

    .lp-link { border: none; background: none; padding: 0; font: inherit; font-size: 13px; font-weight: 600; color: var(--bt-blue-strong); cursor: pointer;
      &:hover { text-decoration: underline; } }
    .lp-link--center { display: block; margin: 8px auto 0; }

    /* Navigation */
    .lp-nav {
      position: sticky; top: 0; z-index: 100;
      background: rgba(255, 255, 255, 0.82); backdrop-filter: saturate(180%) blur(12px); -webkit-backdrop-filter: saturate(180%) blur(12px);
      border-bottom: 1px solid transparent; transition: border-color var(--bt-base) var(--bt-ease);
      &.is-scrolled { border-bottom-color: var(--bt-border); }
    }
    .lp-nav__inner { height: 64px; display: flex; align-items: center; gap: 24px; }
    .lp-brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; font-weight: 700; font-size: 16px; letter-spacing: -0.02em; color: var(--bt-ink); }
    .lp-links { display: flex; gap: 4px; margin-left: 8px; }
    .lp-links a { padding: 6px 10px; border-radius: 8px; font-size: 14px; font-weight: 500; color: var(--bt-muted); text-decoration: none;
      &:hover { color: var(--bt-ink); background: var(--bt-surface-sunken); } }
    .lp-nav__actions { margin-left: auto; display: flex; align-items: center; gap: 8px; }
    .lp-menu-btn { display: none; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--bt-border); background: #fff; color: var(--bt-ink); cursor: pointer;
      align-items: center; justify-content: center; }
    .lp-mobile-menu { display: none; }

    .lp-dd { position: relative; }
    .lp-avatar {
      width: 36px; height: 36px; border-radius: 50%; border: none; padding: 0; cursor: pointer; overflow: hidden;
      background: var(--bt-navy-900); color: #fff; font-size: 12.5px; font-weight: 650;
      display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 0 0 1px var(--bt-border), 0 0 0 3px #fff;
      img { width: 100%; height: 100%; object-fit: cover; }
    }
    .lp-dd__panel {
      position: absolute; right: 0; top: calc(100% + 8px); width: 250px; padding: 6px; z-index: 10;
      background: #fff; border: 1px solid var(--bt-border); border-radius: 12px; box-shadow: var(--bt-shadow-pop);
    }
    .lp-dd__user { padding: 8px 10px 10px; border-bottom: 1px solid var(--bt-border); margin-bottom: 4px;
      strong { display: block; font-size: 13.5px; color: var(--bt-ink); }
      span { display: block; font-size: 12.5px; color: var(--bt-muted); overflow: hidden; text-overflow: ellipsis; }
      em { display: inline-block; margin-top: 6px; font-style: normal; font-size: 11.5px; font-weight: 600; color: var(--bt-blue-strong); background: var(--bt-blue-soft); padding: 1px 8px; border-radius: 6px; } }
    .lp-dd__item { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; border: none; background: none;
      font: inherit; font-size: 13.5px; color: var(--bt-text); text-decoration: none; cursor: pointer; text-align: left;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      &:hover { background: var(--bt-surface-sunken); }
      &.is-danger { color: var(--bt-danger-strong); mat-icon { color: var(--bt-danger); } } }

    /* Hero plein écran */
    .lp-hero {
      position: relative; min-height: min(100vh, 860px); display: flex; align-items: flex-end;
      padding: 0 0 72px; overflow: hidden; color: #fff; background: #0B1B3F;
    }
    .lp-hero__media { position: absolute; inset: 0; overflow: hidden; }
    .lp-hero__photo {
      width: 100%; height: 100%; object-fit: cover; object-position: 55% 40%;
      transform: scale(1.08); animation: lpKenBurns 22s ease-in-out infinite alternate;
    }
    .lp-hero__veil {
      position: absolute; inset: 0;
      background:
        linear-gradient(105deg, rgba(8, 16, 36, 0.88) 0%, rgba(8, 16, 36, 0.62) 42%, rgba(8, 16, 36, 0.28) 72%, rgba(8, 16, 36, 0.45) 100%),
        linear-gradient(180deg, rgba(8, 16, 36, 0.35) 0%, transparent 28%, rgba(8, 16, 36, 0.55) 100%);
    }
    .lp-hero__inner { position: relative; z-index: 1; width: 100%; padding-top: 120px; }
    .lp-hero__copy {
      max-width: 640px;
      animation: lpRise 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .lp-hero h1 {
      margin: 0; font-family: var(--lp-display);
      font-size: clamp(1.95rem, 4.4vw, 3.25rem); line-height: 1.08; font-weight: 700;
      letter-spacing: -0.035em; color: #fff; max-width: 16ch;
      text-wrap: balance;
    }
    .lp-lead {
      margin: 18px 0 0; font-size: 17px; line-height: 1.6; color: rgba(255, 255, 255, 0.78); max-width: 46ch;
    }
    .lp-hero__cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    .lp-search {
      display: flex; align-items: center; gap: 8px; margin-top: 22px; padding: 6px 6px 6px 14px; max-width: 520px;
      background: rgba(255, 255, 255, 0.96); border: 1px solid transparent; border-radius: 14px;
      box-shadow: 0 18px 40px -18px rgba(0, 0, 0, 0.45);
      mat-icon { color: #94a3b8; font-size: 20px; width: 20px; height: 20px; }
      input { flex: 1; min-width: 0; border: none; outline: none; font: inherit; font-size: 15px; color: var(--bt-ink); background: transparent; }
      input::placeholder { color: #94a3b8; }
      &:focus-within { box-shadow: var(--bt-ring), 0 18px 40px -18px rgba(0, 0, 0, 0.45); }
    }
    .lp-hero__scroll {
      position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 2;
      width: 26px; height: 42px; border: 1.5px solid rgba(255, 255, 255, 0.45); border-radius: 16px;
      display: flex; justify-content: center; padding-top: 8px; text-decoration: none;
      span {
        width: 4px; height: 8px; border-radius: 4px; background: #fff;
        animation: lpScrollDot 1.6s ease-in-out infinite;
      }
    }
    @keyframes lpKenBurns {
      from { transform: scale(1.08) translate3d(0, 0, 0); }
      to { transform: scale(1.16) translate3d(-2%, -1.5%, 0); }
    }
    @keyframes lpRise {
      from { opacity: 0; transform: translateY(28px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes lpScrollDot {
      0% { opacity: 0.3; transform: translateY(0); }
      40% { opacity: 1; transform: translateY(10px); }
      100% { opacity: 0.3; transform: translateY(18px); }
    }

    /* Pont après le hero (même encre que le hero) */
    .lp-bridge {
      position: relative; z-index: 1; margin-top: -1px;
      background:
        radial-gradient(700px 220px at 80% 0%, rgba(47, 107, 255, 0.22), transparent 55%),
        linear-gradient(180deg, #0B1B3F 0%, #13254D 100%);
      color: #fff; border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .lp-bridge__trust {
      list-style: none; margin: 0; padding: 22px 0 18px;
      display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 20px;
      li {
        display: inline-flex; align-items: center; gap: 8px;
        font-size: 13.5px; font-weight: 500; color: rgba(255, 255, 255, 0.78);
      }
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: #8FB0FF; }
    }
    .lp-bridge__stats {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
      padding: 18px 0 26px; border-top: 1px solid rgba(255, 255, 255, 0.1);
      div {
        text-align: center; padding: 10px 12px; border-radius: 14px;
        background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.08);
      }
      strong {
        display: block; font-family: var(--lp-display); font-size: clamp(1.5rem, 2.4vw, 1.9rem);
        font-weight: 700; letter-spacing: -0.03em; color: #fff; font-variant-numeric: tabular-nums;
      }
      span { font-size: 12.5px; color: rgba(255, 255, 255, 0.62); }
    }

    /* Galerie horizontale */
    .lp-scenes {
      padding: 48px 0 28px; overflow: hidden;
      background: linear-gradient(180deg, #13254D 0%, #1a2f5c 28%, var(--lp-canvas) 72%);
    }
    .lp-scenes__intro {
      margin-bottom: 22px;
      h2 {
        margin: 8px 0 0; font-family: var(--lp-display); color: #fff;
        font-size: clamp(1.45rem, 2.4vw, 2rem); font-weight: 700; letter-spacing: -0.03em;
        max-width: 22ch;
      }
    }
    .lp-scenes__track {
      display: flex; gap: 14px; width: max-content;
      padding: 0 24px 12px;
      animation: lpMarquee 42s linear infinite;
      &:hover { animation-play-state: paused; }
    }
    .lp-scene {
      position: relative; margin: 0; width: 260px; height: 180px; flex-shrink: 0;
      border-radius: 16px; overflow: hidden; cursor: pointer;
      box-shadow: 0 16px 36px -18px rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.08);
      img { width: 100%; height: 100%; object-fit: cover; transition: transform 500ms ease; }
      figcaption {
        position: absolute; left: 0; right: 0; bottom: 0; padding: 28px 14px 12px;
        background: linear-gradient(transparent, rgba(8, 16, 36, 0.88));
        color: #fff; font-size: 13.5px; font-weight: 600; letter-spacing: -0.01em;
      }
      &:hover img, &:focus-visible img { transform: scale(1.06); }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
    }
    @keyframes lpMarquee {
      from { transform: translateX(0); }
      to { transform: translateX(-50%); }
    }

    /* Sections */
    .lp-section { padding: 88px 0; background: var(--lp-paper); }
    .lp-section--muted {
      background: var(--lp-canvas);
      border-top: 1px solid rgba(11, 27, 63, 0.06);
      border-bottom: 1px solid rgba(11, 27, 63, 0.06);
    }
    .lp-section--ink {
      background:
        radial-gradient(900px 360px at 10% 0%, rgba(47, 107, 255, 0.18), transparent 55%),
        linear-gradient(165deg, #0B1B3F 0%, #13254D 55%, #0F1F46 100%);
      color: #fff; border: none;
    }

    .lp-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 32px; margin-bottom: 36px;
      h2 {
        margin: 6px 0 0; font-family: var(--lp-display);
        font-size: clamp(1.6rem, 2.6vw, 2.35rem); line-height: 1.12; font-weight: 700;
        letter-spacing: -0.035em; color: var(--lp-ink); max-width: 20ch;
      }
      > p { margin: 0; max-width: 46ch; font-size: 15px; line-height: 1.6; color: var(--bt-muted); } }
    .lp-head--center { justify-content: center; text-align: center; h2 { max-width: none; } }
    .lp-head--on-ink {
      h2 { color: #fff; }
      > p { color: rgba(255, 255, 255, 0.7); }
    }
    .lp-eyebrow { font-size: 12.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--lp-accent); }
    .lp-eyebrow--light { color: #8FB0FF; }
    .lp-empty { margin: 0; font-size: 14px; color: var(--bt-muted); a { color: var(--bt-blue-strong); } }
    .lp-more, .lp-center { display: flex; justify-content: center; margin-top: 32px; }

    /* Services illustrés */
    .lp-services { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .lp-service {
      display: flex; align-items: center; gap: 12px; padding: 10px 12px 10px 10px; border-radius: 16px; text-align: left; cursor: pointer;
      background: #fff; border: 1px solid rgba(11, 27, 63, 0.08); font: inherit; color: inherit;
      box-shadow: 0 10px 24px -20px rgba(11, 27, 63, 0.35);
      transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
      &:hover {
        border-color: rgba(47, 107, 255, 0.35); box-shadow: 0 18px 36px -20px rgba(11, 27, 63, 0.35);
        transform: translateY(-3px); .lp-service__chev { color: var(--lp-ink); }
        .lp-service__visual img { transform: scale(1.08); }
      }
    }
    .lp-service__visual {
      width: 68px; height: 68px; border-radius: 14px; flex-shrink: 0; overflow: hidden;
      background: var(--svc-bg, var(--bt-blue-soft)); color: var(--lp-ink);
      display: inline-flex; align-items: center; justify-content: center;
      img { width: 100%; height: 100%; object-fit: cover; transition: transform 420ms ease; }
      mat-icon { font-size: 22px; width: 22px; height: 22px; }
    }
    .lp-service__body { flex: 1; min-width: 0; strong { display: block; font-size: 14.5px; font-weight: 650; color: var(--lp-ink); }
      small { font-size: 12.5px; color: var(--bt-muted); } }
    .lp-service__chev { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }

    /* Missions */
    .lp-missions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .lp-mission {
      display: flex; flex-direction: column; padding: 0 0 18px; border-radius: 16px; overflow: hidden;
      background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
      transition: transform 180ms ease, box-shadow 180ms ease;
      &:hover { transform: translateY(-3px); box-shadow: 0 18px 36px -22px rgba(11, 27, 63, 0.3); }
      .lp-mission__top, h3, ul, .lp-mission__foot { padding-left: 18px; padding-right: 18px; }
      .lp-mission__top { padding-top: 14px; }
      h3 { margin: 12px 0 0; font-size: 16px; font-weight: 650; line-height: 1.35; letter-spacing: -0.015em; color: var(--bt-ink); }
      ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 6px; }
      li { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--bt-muted); min-width: 0; }
      li mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--bt-subtle); flex-shrink: 0; } }
    .lp-mission__cover {
      height: 132px; background: var(--svc-bg, #EEF3FF); color: var(--bt-navy-900);
      display: flex; align-items: center; justify-content: center; overflow: hidden;
      img { width: 100%; height: 100%; object-fit: cover; transition: transform 500ms ease; }
      mat-icon { font-size: 36px; width: 36px; height: 36px; opacity: 0.7; }
    }
    .lp-mission:hover .lp-mission__cover img { transform: scale(1.05); }
    .lp-mission__top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .lp-tag { padding: 2px 8px; border-radius: 6px; background: var(--bt-surface-sunken); border: 1px solid var(--bt-border); font-size: 12px; font-weight: 500; color: var(--bt-text); }
    .lp-mission__lock { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--bt-success-strong);
      mat-icon { font-size: 14px; width: 14px; height: 14px; } }
    .lp-mission__foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: auto; padding-top: 16px;
      strong { font-size: 19px; font-weight: 650; letter-spacing: -0.02em; color: var(--bt-navy-900); font-variant-numeric: tabular-nums; }
      small { font-size: 12px; font-weight: 500; color: var(--bt-subtle); } }

    /* Prestataires */
    .lp-people { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .lp-person {
      display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 18px;
      background: #fff; border: 1px solid rgba(11, 27, 63, 0.08);
      box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.3);
      transition: transform 180ms ease, box-shadow 180ms ease;
      &:hover { transform: translateY(-3px); box-shadow: 0 18px 36px -20px rgba(11, 27, 63, 0.32); }
    }
    .lp-person__head { display: flex; align-items: center; gap: 12px;
      > div { min-width: 0; }
      strong { display: flex; align-items: center; gap: 4px; font-size: 14.5px; font-weight: 600; color: var(--bt-ink); }
      small { font-size: 12.5px; color: var(--bt-muted); } }
    .lp-person__avatar { width: 44px; height: 44px; border-radius: 50%; overflow: hidden; flex-shrink: 0; background: var(--bt-navy-900); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; font-weight: 650;
      img { width: 100%; height: 100%; object-fit: cover; } }
    .lp-verified { font-size: 16px; width: 16px; height: 16px; color: var(--bt-blue); }
    .lp-person__skills { margin: 0; font-size: 13px; line-height: 1.5; color: var(--bt-muted); min-height: 39px;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .lp-person__stats { display: flex; justify-content: space-between; font-size: 13px; color: var(--bt-text); padding-top: 12px; border-top: 1px solid var(--bt-border);
      span { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
      em { font-style: normal; font-weight: 400; color: var(--bt-subtle); }
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--bt-warning); } }

    /* Entreprises */
    .lp-b2b { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 32px; align-items: start; }
    .lp-b2b__pitch {
      padding: 28px; border-radius: 20px; color: #fff;
      background:
        radial-gradient(480px 220px at 100% 0%, rgba(47, 107, 255, 0.35), transparent 60%),
        linear-gradient(160deg, #0B1B3F 0%, #1D3466 100%);
      ul { list-style: none; margin: 0 0 24px; padding: 0; display: grid; gap: 18px; }
      li { display: flex; gap: 12px; }
      mat-icon { font-size: 20px; width: 20px; height: 20px; color: #7FA6FF; flex-shrink: 0; margin-top: 2px; }
      strong { display: block; font-size: 15px; font-weight: 600; }
      span { display: block; margin-top: 2px; font-size: 13.5px; color: rgba(255, 255, 255, 0.7); }
    }
    .lp-companies { display: grid; gap: 8px; }
    .lp-company {
      display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; cursor: pointer;
      background: #fff; border: 1px solid var(--bt-border);
      transition: border-color var(--bt-fast) var(--bt-ease), box-shadow var(--bt-fast) var(--bt-ease);
      &:hover { border-color: var(--bt-border-strong); box-shadow: var(--bt-shadow-card); }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
    }
    .lp-company__logo { width: 36px; height: 36px; border-radius: 9px; overflow: hidden; flex-shrink: 0; background: var(--bt-surface-sunken); border: 1px solid var(--bt-border);
      display: inline-flex; align-items: center; justify-content: center; font-weight: 650; color: var(--bt-navy-900); text-transform: uppercase;
      img { width: 100%; height: 100%; object-fit: cover; } }
    .lp-company__body { flex: 1; min-width: 0;
      strong { display: flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; color: var(--bt-ink); }
      small { font-size: 12.5px; color: var(--bt-muted); } }

    /* Fonctionnalités */
    .lp-features {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px;
      article {
        padding: 24px; border-radius: 18px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(8px);
        transition: transform 200ms ease, background 200ms ease, border-color 200ms ease;
        animation: lpRise 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
        animation-delay: calc(var(--i, 0) * 60ms);
        &:hover { transform: translateY(-3px); background: rgba(255, 255, 255, 0.08); border-color: rgba(143, 176, 255, 0.35); }
      }
      h3 { margin: 14px 0 0; font-family: var(--lp-display); font-size: 17px; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
      p { margin: 8px 0 0; font-size: 14px; line-height: 1.6; color: rgba(255, 255, 255, 0.68); }
    }
    .lp-features__icon {
      width: 44px; height: 44px; border-radius: 12px;
      display: inline-flex; align-items: center; justify-content: center;
      background: rgba(47, 107, 255, 0.18); border: 1px solid rgba(143, 176, 255, 0.25);
      mat-icon { font-size: 22px; width: 22px; height: 22px; color: #8FB0FF; }
    }

    /* Fonctionnement */
    .lp-tabs {
      display: flex; justify-content: center; gap: 4px; width: max-content; margin: 0 auto 36px; padding: 4px;
      border-radius: 14px; background: rgba(11, 27, 63, 0.06); border: 1px solid rgba(11, 27, 63, 0.08);
      button {
        padding: 9px 18px; border-radius: 10px; border: none; background: none;
        font: inherit; font-size: 14px; font-weight: 600; color: var(--bt-muted); cursor: pointer;
        transition: background 160ms ease, color 160ms ease;
        &.is-active { background: var(--lp-ink); color: #fff; box-shadow: 0 8px 18px -10px rgba(11, 27, 63, 0.5); }
      }
    }
    .lp-steps {
      list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px;
      li {
        position: relative; padding: 24px; border-radius: 18px; background: #fff;
        border: 1px solid rgba(11, 27, 63, 0.08); box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.35);
      }
      h3 { margin: 14px 0 0; font-family: var(--lp-display); font-size: 16px; font-weight: 700; letter-spacing: -0.02em; color: var(--lp-ink); }
      p { margin: 8px 0 0; font-size: 13.5px; line-height: 1.55; color: var(--bt-muted); }
    }
    .lp-steps__num {
      width: 30px; height: 30px; border-radius: 10px; background: var(--lp-ink); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700;
    }

    /* CTA */
    .lp-cta {
      position: relative; padding: 88px 0; color: #fff; overflow: hidden; background: #0B1B3F;
    }
    .lp-cta__media { position: absolute; inset: 0; }
    .lp-cta__media img { width: 100%; height: 100%; object-fit: cover; opacity: 0.55; }
    .lp-cta__veil {
      position: absolute; inset: 0;
      background: linear-gradient(100deg, rgba(8, 16, 36, 0.92) 0%, rgba(8, 16, 36, 0.72) 55%, rgba(29, 52, 102, 0.65) 100%);
    }
    .lp-cta__inner {
      position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 32px; flex-wrap: wrap;
      h2 {
        margin: 0; font-family: var(--lp-display);
        font-size: clamp(1.7rem, 2.8vw, 2.4rem); font-weight: 700; letter-spacing: -0.035em; color: #fff;
      }
      p { margin: 8px 0 0; font-size: 15px; color: rgba(255, 255, 255, 0.78); max-width: 52ch; }
    }
    .lp-cta__actions { display: flex; gap: 10px; flex-wrap: wrap; }

    /* Footer */
    .lp-footer {
      padding: 64px 0 28px; color: rgba(255, 255, 255, 0.72);
      background: linear-gradient(180deg, #0F1F46 0%, #0B1B3F 100%);
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }
    .lp-footer__grid { display: grid; grid-template-columns: 1.6fr repeat(3, 1fr); gap: 32px;
      h4 { margin: 0 0 12px; font-size: 13px; font-weight: 650; color: #fff; }
      a:not(.lp-brand) { display: block; margin-bottom: 8px; font-size: 13.5px; color: rgba(255, 255, 255, 0.62); text-decoration: none; &:hover { color: #fff; } }
      .lp-brand { color: #fff; }
    }
    .lp-footer__brand p { margin: 12px 0 0; max-width: 34ch; font-size: 13.5px; line-height: 1.6; color: rgba(255, 255, 255, 0.62); }
    .lp-footer__bottom {
      display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 40px; padding-top: 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.08); font-size: 12.5px; color: rgba(255, 255, 255, 0.45);
    }

    /* ---------- En-tête flottant (mise en page d'origine) ---------- */
    .gg-navbar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
      padding: 1.15rem 5%;
      transition: background 0.3s ease, box-shadow 0.3s ease, padding 0.3s ease;
      background: transparent;

      .logo-text { color: #fff; }
      .nav-menu-btn {
        border-color: rgba(255, 255, 255, 0.28);
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        .chevron { color: rgba(255, 255, 255, 0.7); }
        &:hover { border-color: rgba(255, 255, 255, 0.5); background: rgba(255, 255, 255, 0.2); color: #fff; }
      }
      .avatar-btn { border-color: rgba(255, 255, 255, 0.45); }

      &.scrolled {
        background: rgba(255, 255, 255, 0.9);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        box-shadow: 0 1px 0 rgba(15, 23, 42, 0.06);
        padding: 0.85rem 5%;

        .logo-text { color: var(--bt-navy-900); }
        .nav-menu-btn {
          border-color: rgba(15, 23, 42, 0.1);
          background: rgba(255, 255, 255, 0.75);
          color: #334155;
          .chevron { color: #94a3b8; }
          &:hover { border-color: var(--bt-blue-border); color: var(--bt-blue-strong); background: #fff; }
        }
        .avatar-btn { border-color: var(--bt-border); }
      }
    }

    .nav-container {
      max-width: 1180px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      line-height: 1;
    }

    .logo-mark {
      display: inline-flex;
      line-height: 0;
      border-radius: 11px;
      transition: transform 0.15s ease;

      &:hover { transform: scale(1.04); }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
    }

    .logo-text {
      font-family: var(--lp-display);
      font-size: 1.4rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      color: var(--bt-navy-900);
      text-decoration: none;
      transition: color 0.2s ease;
    }

    .gg-navbar.scrolled .logo-text:hover { color: var(--bt-blue-strong); }

    .nav-right {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }

    .nav-dd { position: relative; }

    .nav-menu-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      height: 2.4rem;
      padding: 0 0.85rem;
      border: 1px solid rgba(15, 23, 42, 0.1);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.75);
      color: #334155;
      font-family: inherit;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s, color 0.2s;
    }

    .nav-menu-btn mat-icon { font-size: 20px; width: 20px; height: 20px; }

    .nav-menu-btn .chevron {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #94a3b8;
      transition: transform 0.2s;
    }

    .nav-dd.open .nav-menu-btn .chevron { transform: rotate(180deg); }

    .nav-menu-btn:hover {
      border-color: var(--bt-blue-border);
      color: var(--bt-blue-strong);
      background: #fff;
    }

    .nav-dd-panel {
      position: absolute;
      top: calc(100% + 10px);
      right: 0;
      min-width: 220px;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 28px rgba(16, 24, 40, 0.14);
      border: 1px solid var(--bt-border);
      padding: 0.4rem 0;
      z-index: 1100;
      animation: navFadeIn 0.15s ease;
    }

    @keyframes navFadeIn {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .nav-dd-panel > a:not(.dp-item) {
      display: block;
      padding: 0.7rem 1.1rem;
      color: #374151;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 500;
      transition: background 0.15s, color 0.15s;
    }

    .nav-dd-panel > a:not(.dp-item):hover {
      background: var(--bt-blue-soft);
      color: var(--bt-blue-strong);
    }

    .avatar-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 2px solid var(--bt-border);
      padding: 0;
      cursor: pointer;
      overflow: hidden;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: border-color 0.2s;
    }

    .avatar-btn:hover { border-color: var(--bt-blue); }

    .avatar-img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; }

    .avatar-initials {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--bt-navy-900);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 13px;
    }

    .profile-panel { min-width: 270px; padding: 0; overflow: hidden; }

    .dp-user-info {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
      background: var(--bt-surface-muted);
    }

    .dp-avatar {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: var(--bt-navy-900);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 15px;
      flex-shrink: 0;
    }

    .dp-name { font-weight: 700; font-size: 14px; color: var(--bt-ink); }
    .dp-role { font-size: 11px; color: var(--bt-blue-strong); font-weight: 600; text-transform: uppercase; margin-top: 2px; }
    .dp-email { font-size: 12px; color: var(--bt-subtle); margin-top: 2px; word-break: break-all; }
    .dp-divider { height: 1px; background: var(--bt-border); margin: 4px 0; }

    .dp-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 16px;
      margin: 0;
      box-sizing: border-box;
      font-size: 14px;
      font-weight: 500;
      font-family: inherit;
      color: var(--bt-text);
      text-decoration: none;
      background: transparent;
      border: none;
      border-radius: 0;
      cursor: pointer;
      width: 100%;
      text-align: left;
      transition: background 0.15s;
    }

    .dp-item mat-icon { font-size: 20px; width: 20px; height: 20px; flex-shrink: 0; color: var(--bt-subtle); }
    .dp-item:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); }
    .dp-item:hover mat-icon { color: var(--bt-blue); }

    .dp-logout { color: var(--bt-danger-strong); }
    .dp-logout mat-icon { color: var(--bt-danger); }
    .dp-logout:hover { background: var(--bt-danger-soft); color: var(--bt-danger-strong); }

    .nav-btn-primary {
      --mdc-protected-button-container-color: var(--bt-blue);
      --mdc-protected-button-label-text-color: #ffffff;
      height: 2.5rem;
      padding: 0 1.5rem;
      font-size: 0.875rem;
      font-weight: 600;
      border-radius: 0.5rem !important;
      background-color: var(--bt-blue) !important;
      color: #ffffff !important;
      box-shadow: 0 4px 10px -2px rgba(47, 107, 255, 0.3) !important;

      &:hover { background-color: var(--bt-blue-hover) !important; }
    }

    @media (max-width: 640px) {
      .gg-navbar { padding: 0.85rem 4%; }
      .logo-text { font-size: 1.2rem; }
      .nav-menu-btn span { display: none; }
    }

    /* Responsive */
    @media (max-width: 1100px) {
      .lp-links { display: none; }
      .lp-menu-btn { display: inline-flex; }
      .lp-mobile-menu {
        display: flex; flex-direction: column; padding: 8px 24px 16px; background: #fff; border-bottom: 1px solid var(--bt-border);
        a { padding: 10px 0; font-size: 15px; font-weight: 500; color: var(--bt-ink); text-decoration: none; border-bottom: 1px solid var(--bt-border); }
        a:last-child { border-bottom: none; }
      }
      .lp-hero { min-height: min(100svh, 760px); padding-bottom: 64px; }
      .lp-hero h1 { max-width: 18ch; }
      .lp-services { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-missions { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-people { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-b2b { grid-template-columns: minmax(0, 1fr); }
      .lp-features { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-head { flex-direction: column; align-items: flex-start; gap: 12px; }
      .lp-head--center { align-items: center; }
      .lp-scene { width: 220px; height: 150px; }
    }

    @media (max-width: 640px) {
      .lp-wrap { padding: 0 16px; }
      .lp-hide-sm { display: none !important; }
      .lp-hero { min-height: 100svh; padding-bottom: 56px; align-items: center; }
      .lp-hero__inner { padding-top: 96px; }
      .lp-lead { font-size: 15.5px; }
      .lp-hero__cta { flex-direction: column; align-items: stretch; }
      .lp-hero__cta .lp-btn { width: 100%; }
      .lp-search { flex-wrap: wrap; padding: 8px; mat-icon { display: none; } input { flex: 1 1 100%; padding: 6px 4px; } .lp-btn { width: 100%; } }
      .lp-hero__scroll { display: none; }
      .lp-bridge__trust { justify-content: flex-start; }
      .lp-bridge__stats { grid-template-columns: 1fr; }
      .lp-scenes { padding-top: 36px; }
      .lp-scenes__track { padding-left: 16px; animation-duration: 36s; }
      .lp-section { padding: 56px 0; }
      .lp-services, .lp-missions, .lp-people, .lp-steps, .lp-features { grid-template-columns: minmax(0, 1fr); }
      .lp-tabs { width: 100%; button { flex: 1; padding: 7px 8px; } }
      .lp-footer__grid { grid-template-columns: 1fr 1fr; }
      .lp-footer__brand { grid-column: 1 / -1; }
      .lp-cta { padding: 64px 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      .lp-hero__photo, .lp-scenes__track, .lp-hero__copy, .lp-hero__scroll span { animation: none !important; }
      .lp-hero__photo { transform: none; }
    }
  `]
})
export class LandingComponent implements OnInit, OnDestroy {
  currentUser$: Observable<User | null>;
  loading = true;
  stats: LandingStats | null = null;
  categories: LandingCategory[] = [];
  missions: LandingMission[] = [];
  providers: LandingProvider[] = [];
  enterprises: LandingEnterprise[] = [];
  popularCategories: string[] = [];
  searchQuery = '';
  totalProviders = 0;
  totalEnterprises = 0;

  readonly defaultHeroSlides = [
    { src: '/assets/images/carousel/aidemeanagere.webp', title: 'Aide ménagère', query: 'Aide ménagère' },
    { src: '/assets/images/carousel/coursesetachats.webp', title: 'Courses et achats', query: 'Courses' },
    { src: '/assets/images/carousel/demenagement.webp', title: 'Déménagement', query: 'Déménagement' },
    { src: '/assets/images/carousel/gardiennage.webp', title: 'Gardiennage', query: 'Gardiennage' },
    { src: '/assets/images/carousel/jardinage.webp', title: 'Jardinage', query: 'Jardinage' },
    { src: '/assets/images/carousel/livraisondecolis.webp', title: 'Livraison de colis', query: 'Livraison' },
    { src: '/assets/images/carousel/livraisonmedicale.webp', title: 'Livraison médicale', query: 'Livraison médicale' },
    { src: '/assets/images/carousel/reparation.webp', title: 'Réparation', query: 'Réparation' },
  ];

  /** Bandeau illustré (doublé pour le défilement continu). */
  readonly missionScenes = [
    { src: 'assets/images/landing/hero-mission.jpg', title: 'Livraison express', query: 'Livraison' },
    { src: 'assets/images/landing/scene-repair.jpg', title: 'Réparation & maintenance', query: 'Réparation' },
    { src: 'assets/images/landing/scene-home.jpg', title: 'Aide à domicile', query: 'Aide ménagère' },
    { src: 'assets/images/carousel/demenagement.webp', title: 'Déménagement', query: 'Déménagement' },
    { src: 'assets/images/carousel/coursesetachats.webp', title: 'Courses & achats', query: 'Courses' },
    { src: 'assets/images/carousel/jardinage.webp', title: 'Jardinage', query: 'Jardinage' },
    { src: 'assets/images/carousel/gardiennage.webp', title: 'Gardiennage', query: 'Gardiennage' },
    { src: 'assets/images/carousel/livraisonmedicale.webp', title: 'Livraison médicale', query: 'Livraison médicale' },
    // doublon pour boucle fluide
    { src: 'assets/images/landing/hero-mission.jpg', title: 'Livraison express', query: 'Livraison' },
    { src: 'assets/images/landing/scene-repair.jpg', title: 'Réparation & maintenance', query: 'Réparation' },
    { src: 'assets/images/landing/scene-home.jpg', title: 'Aide à domicile', query: 'Aide ménagère' },
    { src: 'assets/images/carousel/demenagement.webp', title: 'Déménagement', query: 'Déménagement' },
    { src: 'assets/images/carousel/coursesetachats.webp', title: 'Courses & achats', query: 'Courses' },
    { src: 'assets/images/carousel/jardinage.webp', title: 'Jardinage', query: 'Jardinage' },
    { src: 'assets/images/carousel/gardiennage.webp', title: 'Gardiennage', query: 'Gardiennage' },
    { src: 'assets/images/carousel/livraisonmedicale.webp', title: 'Livraison médicale', query: 'Livraison médicale' },
  ];

  heroSlides = [...this.defaultHeroSlides];

  carouselIndex = 0;
  private carouselTimer: ReturnType<typeof setInterval> | null = null;
  private carouselPaused = false;

  private readonly categoryColors = ['#0B1B3F', '#13254D', '#1849D6', '#2F6BFF'];

  private readonly providerGradients = [
    'linear-gradient(135deg, #13254D 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #1D3466 0%, #0B1B3F 100%)',
  ];

  isScrolled = false;
  menuOpen = false;
  profileOpen = false;
  howItWorksTab: 'client' | 'provider' | 'enterprise' = 'client';

  readonly platformFeatures = [
    { icon: 'lock', title: 'Escrow', text: 'Le paiement est bloqué à la publication et versé uniquement après validation des preuves.' },
    { icon: 'shield', title: 'Caution prestataire', text: 'Sur les missions sensibles, une caution est déposée puis restituée en fin d’intervention.' },
    { icon: 'near_me', title: 'Suivi en direct', text: 'Position, progression et notifications à chaque étape clé de la mission.' },
    { icon: 'workspace_premium', title: 'Réputation calculée', text: 'Score basé sur la qualité, la ponctualité et la fiabilité observées.' },
    { icon: 'gavel', title: 'Litiges encadrés', text: 'En cas de désaccord, les fonds restent gelés jusqu’à la décision.' },
    { icon: 'link', title: 'Traçabilité', text: 'Les étapes clés peuvent être ancrées sur la blockchain comme preuve horodatée.' },
  ];

  readonly clientSteps = [
    { icon: 'edit_note', title: 'Créez votre mission', description: 'Décrivez le besoin, le lieu, le budget et la date limite. Payez via Mobile Money (Orange, Moov).' },
    { icon: 'groups', title: 'Choisissez un prestataire', description: 'Comparez les profils, notes et candidatures. Les fonds restent bloqués en escrow.' },
    { icon: 'my_location', title: 'Suivez en direct', description: 'Carte GPS, chat et notifications à chaque étape de la mission.' },
    { icon: 'check_circle', title: 'Validez et payez', description: 'Le prestataire envoie ses preuves. Vous validez — le paiement est libéré automatiquement.' },
  ];

  readonly providerSteps = [
    { icon: 'person_add', title: 'Inscrivez-vous', description: 'Créez votre profil prestataire, complétez le KYC (NINA) et ajoutez Mobile Money.' },
    { icon: 'search', title: 'Trouvez des missions', description: 'Parcourez les missions financées près de chez vous et postulez en un clic.' },
    { icon: 'security', title: 'Déposez la caution', description: 'Une fois accepté, déposez la caution puis démarrez la mission avec suivi GPS.' },
    { icon: 'payments', title: 'Recevez vos gains', description: 'Soumettez vos preuves, le client valide — vous êtes payé en FCFA sur votre compte Mobile Money.' },
  ];

  readonly enterpriseSteps = [
    { icon: 'business_center', title: 'Compte entreprise', description: 'Inscrivez votre société avec RCCM/IFU et gérez vos équipes terrain.' },
    { icon: 'assignment', title: 'Missions groupées', description: 'Publiez des missions récurrentes pour livraisons, courses ou interventions.' },
    { icon: 'analytics', title: 'Pilotage centralisé', description: 'Tableau de bord, analytics et suivi GPS de tous vos agents en temps réel.' },
    { icon: 'receipt_long', title: 'Facturation unique', description: 'Consolidation des dépenses, rapports mensuels et paiements sécurisés en escrow.' },
  ];

  constructor(
    private authService: AuthService,
    private router: Router,
    private landingService: LandingService,
    private dialog: MatDialog,
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.loadLandingData();
  }

  catIcon(service: LandingCategory): string {
    return categoryVisual(service.name, service.slug).icon;
  }

  catImage(service: LandingCategory): string | undefined {
    return categoryVisual(service.name, service.slug).image;
  }

  catBg(service: LandingCategory): string {
    return categoryVisual(service.name, service.slug).bg;
  }

  missionImage(mission: LandingMission): string | undefined {
    return categoryVisual(mission.category_name, mission.title).image;
  }

  missionIcon(mission: LandingMission): string {
    return categoryVisual(mission.category_name, mission.title).icon;
  }

  missionBg(mission: LandingMission): string {
    return categoryVisual(mission.category_name, mission.title).bg;
  }

  ngOnDestroy(): void {
    this.stopCarousel();
  }

  startCarousel(): void {
    this.stopCarousel();
    this.carouselTimer = setInterval(() => {
      if (!this.carouselPaused) this.nextSlide();
    }, 4200);
  }

  stopCarousel(): void {
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer);
      this.carouselTimer = null;
    }
  }

  pauseCarousel(): void {
    this.carouselPaused = true;
  }

  resumeCarousel(): void {
    this.carouselPaused = false;
  }

  nextSlide(event?: Event): void {
    event?.stopPropagation();
    this.carouselIndex = (this.carouselIndex + 1) % this.heroSlides.length;
  }

  prevSlide(event?: Event): void {
    event?.stopPropagation();
    this.carouselIndex =
      (this.carouselIndex - 1 + this.heroSlides.length) % this.heroSlides.length;
  }

  goToSlide(index: number, event?: Event): void {
    event?.stopPropagation();
    this.carouselIndex = index;
  }

  onHeroSlideClick(slide: { title: string; query: string }): void {
    this.searchByCategory(slide.query);
  }

  loadLandingData(): void {
    this.loading = true;
    this.landingService.getLandingData(this.searchQuery).subscribe({
      next: (data) => {
        this.stats = data.stats;
        this.categories = data.categories;
        this.missions = data.featured_missions;
        this.providers = data.featured_providers;
        this.enterprises = (data.featured_enterprises || []).filter(e => this.getEnterpriseName(e));
        this.totalProviders = data.stats.total_providers;
        this.totalEnterprises = data.stats.total_enterprises;
        this.popularCategories = data.popular_categories;
        // Carousel : assets locaux (fiables). Les URLs R2 signées renvoient 403 sans domaine public.
        this.heroSlides = [...this.defaultHeroSlides];
        this.carouselIndex = 0;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  onSearch(): void {
    this.loadLandingData();
    document.getElementById('missions')?.scrollIntoView({ behavior: 'smooth' });
  }

  searchByCategory(name: string): void {
    this.searchQuery = name;
    this.onSearch();
  }

  openServiceDetails(service: LandingCategory, index: number): void {
    this.dialog.open(ServiceCategoryDialogComponent, {
      data: {
        category: service,
        accent: this.getCategoryColor(index),
      },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-service-dialog',
    });
  }

  openLogoPreview(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.dialog.open(LogoPreviewDialogComponent, {
      data: {
        src: '/assets/images/logo-blocktask-header-blue.png',
        title: 'BlockTask',
      },
      maxWidth: '95vw',
      autoFocus: false,
      panelClass: 'logo-preview-dialog',
    });
  }

  /** Scroll sections without turning #taskers into an Angular route (double header). */
  scrollToSection(id: string, event?: Event): void {
    event?.preventDefault();
    this.closeNavDropdowns();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (typeof history !== 'undefined' && history.replaceState) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      }
    }
  }

  avatarUrl(path: string | null | undefined): string | null {
    return mediaUrl(path);
  }

  /** Fallback initiales si la photo ne charge pas (évite d’assigner null sur User.profile_picture). */
  onAvatarImageError(holder: { profile_picture?: string | null }): void {
    holder.profile_picture = '';
  }

  getCategoryColor(index: number): string {
    return this.categoryColors[index % this.categoryColors.length];
  }

  getProviderGradient(index: number): string {
    return this.providerGradients[index % this.providerGradients.length];
  }

  getProviderName(provider: LandingProvider): string {
    const initial = provider.last_name ? ` ${provider.last_name.charAt(0)}.` : '';
    return `${provider.first_name}${initial}`.trim() || 'Prestataire';
  }

  getProviderInitial(provider: LandingProvider): string {
    return (provider.first_name?.charAt(0) || provider.last_name?.charAt(0) || 'P').toUpperCase();
  }

  getProviderRating(provider: LandingProvider): string {
    if (provider.avg_rating) {
      return provider.avg_rating.toFixed(1);
    }
    return (provider.reputation_score / 20).toFixed(1);
  }

  getProviderSkills(provider: LandingProvider): string {
    if (provider.skills?.length) {
      return provider.skills.slice(0, 3).join(', ');
    }
    return `Niveau ${provider.level}`;
  }

  getEnterpriseName(ent: LandingEnterprise): string {
    return (ent.company_name || '').trim();
  }

  getEnterpriseCity(ent: LandingEnterprise): string {
    return (ent.city || '').trim() || 'Mali';
  }

  viewMission(mission: LandingMission): void {
    const user = this.authService.getCurrentUser();
    if (!user) {
      this.router.navigate(['/register']);
      return;
    }
    if (user.user_type === 'provider' || user.secondary_role === 'provider') {
      this.router.navigate(['/provider/missions', mission.id]);
      return;
    }
    this.router.navigate(['/client/missions/create']);
  }

  viewProviderProfile(provider: LandingProvider, index: number): void {
    this.dialog.open(ProviderProfileDialogComponent, {
      data: {
        provider,
        gradient: this.getProviderGradient(index),
      },
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-provider-dialog',
    });
  }

  openAllProviders(): void {
    this.dialog.open(ProvidersListDialogComponent, {
      data: { totalCount: this.totalProviders },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-providers-list-dialog',
    });
  }

  viewEnterpriseProfile(ent: LandingEnterprise): void {
    this.dialog.open(EnterpriseProfileDialogComponent, {
      data: { enterprise: ent },
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-enterprise-dialog',
    });
  }

  assignToEnterprise(ent: LandingEnterprise): void {
    const user = this.authService.getCurrentUser();
    if (!user || (user.active_role || user.user_type) !== 'client') {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    this.dialog.open(AssignMissionDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      data: {
        enterprise: ent,
        enterpriseName: this.getEnterpriseName(ent),
      },
    });
  }

  openAllEnterprises(): void {
    this.dialog.open(EnterprisesListDialogComponent, {
      data: { totalCount: this.totalEnterprises },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-enterprises-list-dialog',
    });
  }

  goToMySpace(): void {
    this.authService.navigateAfterAuth();
  }

  logout(): void {
    this.authService.logout();
  }

  spaceOf(user: User): string {
    return user.active_role || user.user_type || 'client';
  }

  roleLabel(user: User): string {
    const role = this.spaceOf(user);
    const labels: Record<string, string> = {
      client: 'Client',
      provider: 'Prestataire',
      enterprise: 'Entreprise',
      admin: 'Admin',
    };
    return labels[role] || role;
  }

  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) this.profileOpen = false;
  }

  toggleProfile(event: Event): void {
    event.stopPropagation();
    this.profileOpen = !this.profileOpen;
    if (this.profileOpen) this.menuOpen = false;
  }

  closeNavDropdowns(): void {
    this.menuOpen = false;
    this.profileOpen = false;
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeNavDropdowns();
  }

  @HostListener('window:scroll', [])
  onWindowScroll() {
    this.isScrolled = window.scrollY > 20;
  }
}

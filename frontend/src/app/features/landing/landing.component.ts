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

      <!-- Hero -->
      <section class="lp-hero">
        <div class="lp-wrap lp-hero__inner">
          <div class="lp-hero__copy">
            <span class="lp-pill"><span class="lp-pill__dot"></span> Paiement protégé par escrow · Mali</span>
            <h1>Déléguez vos missions à des prestataires vérifiés.</h1>
            <p class="lp-lead">
              Livraison, réparation, ménage, déménagement : publiez votre besoin, suivez l'intervention en direct
              et ne payez qu'une fois le travail validé.
            </p>

            <form class="lp-search" (submit)="$event.preventDefault(); onSearch()" role="search">
              <mat-icon>search</mat-icon>
              <input type="text" name="q" [(ngModel)]="searchQuery" placeholder="De quel service avez-vous besoin ?" aria-label="Rechercher un service" />
              <button type="submit" class="lp-btn lp-btn--primary">Rechercher</button>
            </form>

            <div class="lp-suggest" *ngIf="popularCategories.length">
              <span>Populaire :</span>
              <button type="button" *ngFor="let cat of popularCategories | slice:0:4" (click)="searchByCategory(cat)">{{ cat }}</button>
              </div>

            <dl class="lp-stats" *ngIf="stats">
              <div><dt>Prestataires</dt><dd>{{ stats.total_providers | number }}</dd></div>
              <div><dt>Missions réalisées</dt><dd>{{ stats.completed_missions | number }}</dd></div>
              <div><dt>Entreprises</dt><dd>{{ stats.total_enterprises | number }}</dd></div>
            </dl>
              </div>

          <!-- Aperçu produit (illustration) -->
          <div class="lp-preview" aria-hidden="true">
            <div class="lp-window">
              <div class="lp-window__bar"><i></i><i></i><i></i><span>app.blocktask.ml</span></div>
              <div class="lp-window__body">
                <div class="pv-card">
                  <div class="pv-row">
                    <span class="pv-thumb"><mat-icon>local_shipping</mat-icon></span>
                    <div class="pv-title">
                      <strong>Livraison de colis · Hamdallaye</strong>
                      <small>ACI 2000 → Hamdallaye ACI</small>
              </div>
                    <span class="pv-badge pv-badge--info">En cours</span>
            </div>
                  <div class="pv-progress"><i class="done"></i><i class="done"></i><i class="done"></i><i class="cur"></i><i></i></div>
            </div>

                <div class="pv-escrow">
                  <div class="pv-escrow__head"><mat-icon>shield</mat-icon> Où est votre argent</div>
                  <div class="pv-flow">
                    <div class="pv-node done"><span>Vous</span><strong>25 000</strong></div>
                    <mat-icon>arrow_forward</mat-icon>
                    <div class="pv-node active"><span>Escrow</span><strong>25 000</strong></div>
                    <mat-icon>arrow_forward</mat-icon>
                    <div class="pv-node"><span>Prestataire</span><strong>—</strong></div>
            </div>
          </div>

                <div class="pv-live">
                  <span class="pv-avatar">MO</span>
                  <div><strong>Mariam O.</strong><small><span class="pv-dot"></span> En route · arrivée estimée 12 min</small></div>
                  <span class="pv-rating"><mat-icon>star</mat-icon> 4,9</span>
                </div>
              </div>
                </div>
            <div class="lp-float lp-float--a">
              <mat-icon>verified_user</mat-icon>
              <div><strong>Identité vérifiée</strong><small>KYC contrôlé</small></div>
                </div>
            <div class="lp-float lp-float--b">
              <mat-icon>lock</mat-icon>
              <div><strong>Paiement bloqué</strong><small>Libéré après validation</small></div>
              </div>
            </div>
          </div>
      </section>

      <!-- Garanties -->
      <section class="lp-trust">
        <div class="lp-wrap lp-trust__inner">
          <span><mat-icon>lock</mat-icon> Escrow sur chaque mission</span>
          <span><mat-icon>verified_user</mat-icon> Prestataires vérifiés (KYC)</span>
          <span><mat-icon>near_me</mat-icon> Suivi GPS en direct</span>
          <span><mat-icon>gavel</mat-icon> Litiges encadrés</span>
          <span><mat-icon>smartphone</mat-icon> Orange Money · Moov Money</span>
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
              <span class="lp-service__icon"><mat-icon>{{ catIcon(service) }}</mat-icon></span>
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
              <div class="bt-skeleton" *ngFor="let i of [1, 2, 3, 4, 5, 6, 7, 8]" style="height: 64px; border-radius: 12px"></div>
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
      <section id="features" class="lp-section">
        <div class="lp-wrap">
          <div class="lp-head">
            <div>
              <span class="lp-eyebrow">Plateforme</span>
              <h2>La confiance intégrée à chaque étape</h2>
              </div>
            <p>BlockTask encadre la mission du paiement jusqu'à la validation, pour le client comme pour le prestataire.</p>
              </div>
          <div class="lp-features">
            <article><mat-icon>lock</mat-icon><h3>Escrow</h3><p>Le paiement est bloqué à la publication et versé au prestataire uniquement après validation des preuves.</p></article>
            <article><mat-icon>shield</mat-icon><h3>Caution prestataire</h3><p>Pour les missions sensibles, le prestataire dépose une caution restituée en fin de mission.</p></article>
            <article><mat-icon>near_me</mat-icon><h3>Suivi en direct</h3><p>Position du prestataire, progression et notifications à chaque étape clé de l'intervention.</p></article>
            <article><mat-icon>workspace_premium</mat-icon><h3>Réputation calculée</h3><p>Score basé sur la qualité, la ponctualité et la fiabilité observées sur les missions réalisées.</p></article>
            <article><mat-icon>gavel</mat-icon><h3>Litiges encadrés</h3><p>En cas de désaccord, les fonds restent gelés : preuves, examen et décision avant tout versement.</p></article>
            <article><mat-icon>link</mat-icon><h3>Traçabilité</h3><p>Les étapes clés de la mission peuvent être ancrées sur la blockchain comme preuve horodatée.</p></article>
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
      font-family: var(--font-sans);
      color: var(--bt-text);
      background: #fff;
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
    .lp-btn--sm { height: 32px; padding: 0 12px; font-size: 13px; border-radius: 8px; }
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

    /* Hero */
    .lp-hero {
      position: relative; padding: 72px 0 88px; overflow: hidden;
      background:
        radial-gradient(900px 420px at 85% 0%, rgba(47, 107, 255, 0.10), transparent 60%),
        linear-gradient(180deg, #FFFFFF 0%, #F7F8FA 100%);
      border-bottom: 1px solid var(--bt-border);
    }
    .lp-hero::before {
      content: ''; position: absolute; inset: 0; pointer-events: none;
      background-image: linear-gradient(rgba(16, 24, 40, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 24, 40, 0.04) 1px, transparent 1px);
      background-size: 40px 40px;
      mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, #000 30%, transparent 75%);
    }
    .lp-hero__inner { position: relative; display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 56px; align-items: center; }

    .lp-pill {
      display: inline-flex; align-items: center; gap: 8px; padding: 4px 12px 4px 10px; border-radius: 999px;
      background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
      font-size: 12.5px; font-weight: 500; color: var(--bt-text);
    }
    .lp-pill__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--bt-success); box-shadow: 0 0 0 3px #D1FADF; }

    .lp-hero h1 {
      margin: 20px 0 0; font-size: clamp(2.25rem, 4.4vw, 3.5rem); line-height: 1.06; font-weight: 650;
      letter-spacing: -0.04em; color: var(--bt-navy-900); max-width: 14ch;
    }
    .lp-lead { margin: 18px 0 0; font-size: 17px; line-height: 1.6; color: var(--bt-muted); max-width: 52ch; }

    .lp-search {
      display: flex; align-items: center; gap: 8px; margin-top: 28px; padding: 6px 6px 6px 14px; max-width: 520px;
      background: #fff; border: 1px solid var(--bt-border-strong); border-radius: 12px; box-shadow: var(--bt-shadow-card);
      mat-icon { color: var(--bt-subtle); font-size: 20px; width: 20px; height: 20px; }
      input { flex: 1; min-width: 0; border: none; outline: none; font: inherit; font-size: 15px; color: var(--bt-ink); background: transparent; }
      input::placeholder { color: var(--bt-subtle); }
      &:focus-within { border-color: var(--bt-blue); box-shadow: var(--bt-ring), var(--bt-shadow-card); }
    }

    .lp-suggest { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 12px; font-size: 13px; color: var(--bt-subtle);
      button { border: 1px solid var(--bt-border); background: #fff; border-radius: 999px; padding: 3px 10px; font: inherit; font-size: 12.5px; color: var(--bt-text); cursor: pointer;
        &:hover { border-color: var(--bt-border-strong); color: var(--bt-ink); } } }

    .lp-stats { display: flex; gap: 32px; margin: 36px 0 0; padding-top: 24px; border-top: 1px solid var(--bt-border); max-width: 520px;
      div { min-width: 0; }
      dt { font-size: 12.5px; color: var(--bt-muted); }
      dd { margin: 2px 0 0; font-size: 26px; font-weight: 650; letter-spacing: -0.03em; color: var(--bt-navy-900); font-variant-numeric: tabular-nums; } }

    /* Aperçu produit */
    .lp-preview { position: relative; }
    .lp-window {
      background: #fff; border: 1px solid var(--bt-border); border-radius: 16px; overflow: hidden;
      box-shadow: 0 30px 60px -20px rgba(11, 27, 63, 0.25), 0 12px 24px -12px rgba(16, 24, 40, 0.12);
    }
    .lp-window__bar { display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-bottom: 1px solid var(--bt-border); background: #FAFBFC;
      i { width: 9px; height: 9px; border-radius: 50%; background: #E2E5EB; }
      span { margin-left: 10px; font-size: 11.5px; color: var(--bt-subtle); } }
    .lp-window__body { padding: 18px; display: grid; gap: 12px; background: var(--bt-bg); }

    .pv-card, .pv-escrow, .pv-live { background: #fff; border: 1px solid var(--bt-border); border-radius: 12px; padding: 14px; }
    .pv-row { display: flex; align-items: center; gap: 12px; }
    .pv-thumb { width: 38px; height: 38px; border-radius: 10px; background: #FFF7ED; color: #EA580C; display: inline-flex; align-items: center; justify-content: center;
      mat-icon { font-size: 20px; width: 20px; height: 20px; } }
    .pv-title { flex: 1; min-width: 0; strong { display: block; font-size: 13.5px; color: var(--bt-ink); } small { font-size: 12px; color: var(--bt-muted); } }
    .pv-badge { padding: 2px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 600; }
    .pv-badge--info { background: var(--bt-blue-soft); color: var(--bt-blue-strong); }
    .pv-progress { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-top: 12px;
      i { height: 4px; border-radius: 999px; background: #EEF0F3; }
      i.done { background: var(--bt-success); } i.cur { background: var(--bt-blue); } }

    .pv-escrow__head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--bt-ink); margin-bottom: 10px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--bt-navy-900); } }
    .pv-flow { display: grid; grid-template-columns: 1fr auto 1fr auto 1fr; align-items: center; gap: 6px;
      > mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--bt-subtle); } }
    .pv-node { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--bt-border); background: var(--bt-bg);
      span { display: block; font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--bt-subtle); }
      strong { display: block; font-size: 13.5px; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
      &.done { background: var(--bt-success-soft); border-color: var(--bt-success-border); strong { color: var(--bt-success-strong); } }
      &.active { background: var(--bt-navy-900); border-color: var(--bt-navy-900); span { color: rgba(255, 255, 255, 0.6); } strong { color: #fff; } } }

    .pv-live { display: flex; align-items: center; gap: 10px;
      > div { flex: 1; min-width: 0; strong { display: block; font-size: 13px; color: var(--bt-ink); } small { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--bt-muted); } } }
    .pv-avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; font-size: 11px; font-weight: 650; display: inline-flex; align-items: center; justify-content: center; }
    .pv-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--bt-success); }
    .pv-rating { display: inline-flex; align-items: center; gap: 2px; font-size: 12.5px; font-weight: 600; color: var(--bt-ink);
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: var(--bt-warning); } }

    .lp-float {
      position: absolute; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px;
      background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-pop);
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-success); }
      strong { display: block; font-size: 12.5px; color: var(--bt-ink); }
      small { font-size: 11.5px; color: var(--bt-muted); }
    }
    .lp-float--a { right: 28px; top: -22px; }
    .lp-float--b { right: -20px; bottom: -22px; mat-icon { color: var(--bt-navy-900); } }

    /* Bande de garanties */
    .lp-trust { border-bottom: 1px solid var(--bt-border); background: #fff; }
    .lp-trust__inner { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 24px; padding-top: 18px; padding-bottom: 18px;
      span { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 500; color: var(--bt-muted); }
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-navy-700); } }

    /* Sections */
    .lp-section { padding: 88px 0; }
    .lp-section--muted { background: var(--bt-bg); border-top: 1px solid var(--bt-border); border-bottom: 1px solid var(--bt-border); }

    .lp-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 32px; margin-bottom: 36px;
      h2 { margin: 6px 0 0; font-size: clamp(1.6rem, 2.6vw, 2.25rem); line-height: 1.15; font-weight: 650; letter-spacing: -0.03em; color: var(--bt-navy-900); max-width: 20ch; }
      > p { margin: 0; max-width: 46ch; font-size: 15px; line-height: 1.6; color: var(--bt-muted); } }
    .lp-head--center { justify-content: center; text-align: center; h2 { max-width: none; } }
    .lp-eyebrow { font-size: 12.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--bt-blue-strong); }
    .lp-empty { margin: 0; font-size: 14px; color: var(--bt-muted); a { color: var(--bt-blue-strong); } }
    .lp-more, .lp-center { display: flex; justify-content: center; margin-top: 32px; }

    /* Services */
    .lp-services { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .lp-service {
      display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px; text-align: left; cursor: pointer;
      background: #fff; border: 1px solid var(--bt-border); font: inherit; color: inherit;
      transition: border-color var(--bt-fast) var(--bt-ease), box-shadow var(--bt-fast) var(--bt-ease);
      &:hover { border-color: var(--bt-border-strong); box-shadow: var(--bt-shadow-card); .lp-service__chev { color: var(--bt-ink); } }
    }
    .lp-service__icon { width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0; background: var(--bt-blue-soft); color: var(--bt-navy-900);
      display: inline-flex; align-items: center; justify-content: center; mat-icon { font-size: 20px; width: 20px; height: 20px; } }
    .lp-service__body { flex: 1; min-width: 0; strong { display: block; font-size: 14px; font-weight: 600; color: var(--bt-ink); }
      small { font-size: 12.5px; color: var(--bt-muted); } }
    .lp-service__chev { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }

    /* Missions */
    .lp-missions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .lp-mission { display: flex; flex-direction: column; padding: 18px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
      h3 { margin: 12px 0 0; font-size: 16px; font-weight: 600; line-height: 1.35; letter-spacing: -0.015em; color: var(--bt-ink); }
      ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 6px; }
      li { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--bt-muted); min-width: 0; }
      li mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--bt-subtle); flex-shrink: 0; } }
    .lp-mission__top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .lp-tag { padding: 2px 8px; border-radius: 6px; background: var(--bt-surface-sunken); border: 1px solid var(--bt-border); font-size: 12px; font-weight: 500; color: var(--bt-text); }
    .lp-mission__lock { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--bt-success-strong);
      mat-icon { font-size: 14px; width: 14px; height: 14px; } }
    .lp-mission__foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: auto; padding-top: 16px;
      strong { font-size: 19px; font-weight: 650; letter-spacing: -0.02em; color: var(--bt-navy-900); font-variant-numeric: tabular-nums; }
      small { font-size: 12px; font-weight: 500; color: var(--bt-subtle); } }

    /* Prestataires */
    .lp-people { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .lp-person { display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs); }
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
      padding: 28px; border-radius: 16px; color: #fff;
      background: radial-gradient(480px 220px at 100% 0%, rgba(47, 107, 255, 0.35), transparent 60%), var(--bt-gradient);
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
    .lp-features { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--bt-border); border-radius: 16px; overflow: hidden; background: #fff;
      article { padding: 28px; border-right: 1px solid var(--bt-border); border-bottom: 1px solid var(--bt-border); }
      article:nth-child(3n) { border-right: none; }
      article:nth-last-child(-n + 3) { border-bottom: none; }
      mat-icon { font-size: 22px; width: 22px; height: 22px; color: var(--bt-blue); }
      h3 { margin: 14px 0 0; font-size: 16px; font-weight: 600; color: var(--bt-ink); }
      p { margin: 6px 0 0; font-size: 14px; line-height: 1.6; color: var(--bt-muted); } }

    /* Fonctionnement */
    .lp-tabs { display: flex; justify-content: center; gap: 2px; width: max-content; margin: 0 auto 36px; padding: 3px; border-radius: 10px;
      background: #fff; border: 1px solid var(--bt-border);
      button { padding: 7px 16px; border-radius: 7px; border: none; background: none; font: inherit; font-size: 14px; font-weight: 500; color: var(--bt-muted); cursor: pointer;
        &.is-active { background: var(--bt-navy-900); color: #fff; } } }
    .lp-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; counter-reset: none;
      li { position: relative; padding: 22px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); }
      h3 { margin: 14px 0 0; font-size: 15.5px; font-weight: 600; color: var(--bt-ink); }
      p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.55; color: var(--bt-muted); } }
    .lp-steps__num { width: 28px; height: 28px; border-radius: 8px; background: var(--bt-blue-soft); color: var(--bt-blue-strong);
      display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 650; }

    /* CTA */
    .lp-cta { padding: 64px 0; color: #fff; background: radial-gradient(700px 300px at 90% 0%, rgba(47, 107, 255, 0.35), transparent 60%), var(--bt-gradient); }
    .lp-cta__inner { display: flex; justify-content: space-between; align-items: center; gap: 32px; flex-wrap: wrap;
      h2 { margin: 0; font-size: clamp(1.6rem, 2.8vw, 2.25rem); font-weight: 650; letter-spacing: -0.03em; color: #fff; }
      p { margin: 8px 0 0; font-size: 15px; color: rgba(255, 255, 255, 0.72); max-width: 52ch; } }
    .lp-cta__actions { display: flex; gap: 10px; flex-wrap: wrap; }

    /* Footer */
    .lp-footer { padding: 56px 0 28px; background: #fff; border-top: 1px solid var(--bt-border); }
    .lp-footer__grid { display: grid; grid-template-columns: 1.6fr repeat(3, 1fr); gap: 32px;
      h4 { margin: 0 0 12px; font-size: 13px; font-weight: 600; color: var(--bt-ink); }
      a:not(.lp-brand) { display: block; margin-bottom: 8px; font-size: 13.5px; color: var(--bt-muted); text-decoration: none; &:hover { color: var(--bt-ink); } } }
    .lp-footer__brand p { margin: 12px 0 0; max-width: 34ch; font-size: 13.5px; line-height: 1.6; color: var(--bt-muted); }
    .lp-footer__bottom { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 40px; padding-top: 20px;
      border-top: 1px solid var(--bt-border); font-size: 12.5px; color: var(--bt-subtle); }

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

      &.scrolled {
        background: rgba(255, 255, 255, 0.88);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        box-shadow: 0 1px 0 rgba(15, 23, 42, 0.06);
        padding: 0.85rem 5%;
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
      font-size: 1.4rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      color: var(--bt-navy-900);
      text-decoration: none;
    }

    .logo-text:hover { color: var(--bt-blue-strong); }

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

    /* Le contenu démarre sous l'en-tête fixe */
    .lp-hero { padding-top: 132px; }

    @media (max-width: 640px) {
      .gg-navbar { padding: 0.85rem 4%; }
      .logo-text { font-size: 1.2rem; }
      .nav-menu-btn span { display: none; }
      .lp-hero { padding-top: 104px; }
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
      .lp-hero__inner { grid-template-columns: minmax(0, 1fr); gap: 48px; }
      .lp-hero h1 { max-width: 18ch; }
      .lp-preview { max-width: 560px; }
      .lp-services { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-missions { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-people { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-b2b { grid-template-columns: minmax(0, 1fr); }
      .lp-features { grid-template-columns: repeat(2, minmax(0, 1fr));
        article:nth-child(3n) { border-right: 1px solid var(--bt-border); }
        article:nth-child(2n) { border-right: none; }
        article:nth-last-child(-n + 3) { border-bottom: 1px solid var(--bt-border); }
        article:nth-last-child(-n + 2) { border-bottom: none; } }
      .lp-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lp-head { flex-direction: column; align-items: flex-start; gap: 12px; }
      .lp-head--center { align-items: center; }
    }

    @media (max-width: 640px) {
      .lp-wrap { padding: 0 16px; }
      .lp-hide-sm { display: none !important; }
      .lp-hero { padding: 104px 0 64px; }
      .lp-lead { font-size: 15.5px; }
      .lp-search { flex-wrap: wrap; padding: 8px; mat-icon { display: none; } input { flex: 1 1 100%; padding: 6px 4px; } .lp-btn { width: 100%; } }
      .lp-stats { gap: 20px; dd { font-size: 22px; } }
      .lp-float { display: none; }
      .pv-flow { grid-template-columns: 1fr; > mat-icon { transform: rotate(90deg); justify-self: center; } }
      .lp-section { padding: 56px 0; }
      .lp-services, .lp-missions, .lp-people, .lp-steps { grid-template-columns: minmax(0, 1fr); }
      .lp-features { grid-template-columns: minmax(0, 1fr);
        article { border-right: none !important; border-bottom: 1px solid var(--bt-border) !important; }
        article:last-child { border-bottom: none !important; } }
      .lp-tabs { width: 100%; button { flex: 1; padding: 7px 8px; } }
      .lp-footer__grid { grid-template-columns: 1fr 1fr; }
      .lp-footer__brand { grid-column: 1 / -1; }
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

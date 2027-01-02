import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  ProviderProfileService,
  PublicProviderProfile,
  PublicProviderReview,
} from '../../../core/services/provider-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { whatsappShareUrl } from '../../../core/utils/whatsapp-share';
import { VerifiedBadgeComponent } from '../../../shared/components/verified-badge/verified-badge.component';

const DAY_LABELS: Record<string, string> = {
  '1': 'Lun', '2': 'Mar', '3': 'Mer', '4': 'Jeu', '5': 'Ven', '6': 'Sam', '7': 'Dim',
  lundi: 'Lun', mardi: 'Mar', mercredi: 'Mer', jeudi: 'Jeu', vendredi: 'Ven', samedi: 'Sam', dimanche: 'Dim',
};

@Component({
  selector: 'app-provider-public-profile',
  standalone: true,
  imports: [VerifiedBadgeComponent, 
    CommonModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressSpinnerModule,
  ],
  template: `
    <div class="page" *ngIf="!loading && profile; else stateTpl">
      <button mat-button class="back-btn" (click)="goBack()">
        <mat-icon>arrow_back</mat-icon> Retour
      </button>

      <div class="hero" [style.background]="gradient">
        <div class="hero-content">
          <div class="avatar" *ngIf="!profile.profile_picture">{{ initials }}</div>
          <img *ngIf="profile.profile_picture" [src]="profile.profile_picture" class="avatar-img" [alt]="displayName" />
          <div>
            <h1>
              {{ displayName }}
              <mat-icon class="verified" *ngIf="profile.identity_verified" title="Identité vérifiée">verified</mat-icon>
              <bt-verified-badge [show]="profile.verified_badge"></bt-verified-badge>
            </h1>
            <p class="location" *ngIf="profile.city">
              <mat-icon>location_on</mat-icon> {{ profile.city }}<span *ngIf="profile.country">, {{ profile.country }}</span>
            </p>
            <div class="badges">
              <span class="level-badge">{{ levelLabel }}</span>
              <span class="avail-badge" [class.online]="profile.is_available">
                {{ profile.is_available ? 'Disponible' : 'Indisponible' }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <a mat-stroked-button class="share-btn" *ngIf="shareLink" [href]="shareLink" target="_blank" rel="noopener">
        <mat-icon>share</mat-icon> Partager sur WhatsApp
      </a>

      <div class="stats-row">
        <div class="stat">
          <span class="stat-value"><mat-icon class="inline-star">star</mat-icon> {{ rating }}</span>
          <span class="stat-label">{{ profile.review_count }} avis</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ profile.completed_missions }}</span>
          <span class="stat-label">Missions réalisées</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ profile.reputation_score | number:'1.0-0' }}</span>
          <span class="stat-label">Réputation du prestataire</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ memberSince }}</span>
          <span class="stat-label">Membre depuis</span>
        </div>
      </div>

      <div class="reputation-bar">
        <div class="reputation-bar__head">
          <strong>Réputation de {{ profile.first_name }}</strong>
          <span>{{ profile.reputation_score | number:'1.0-0' }}/100</span>
        </div>
        <div class="reputation-bar__track">
          <div class="reputation-bar__fill" [style.width.%]="reputationPercent"></div>
        </div>
        <p>Score calculé à partir des missions terminées et des évaluations clients.</p>
      </div>

      <div class="grid">
        <mat-card class="section-card">
          <mat-card-header>
            <mat-card-title><mat-icon>person</mat-icon> À propos</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p class="bio">{{ profile.bio || "Ce prestataire n'a pas encore rédigé sa présentation." }}</p>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card" *ngIf="profile.skills.length">
          <mat-card-header>
            <mat-card-title><mat-icon>build</mat-icon> Compétences</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-chip-set>
              <mat-chip *ngFor="let skill of profile.skills">{{ skill }}</mat-chip>
            </mat-chip-set>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card" *ngIf="profile.categories.length">
          <mat-card-header>
            <mat-card-title><mat-icon>category</mat-icon> Catégories</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-chip-set>
              <mat-chip *ngFor="let cat of profile.categories">{{ cat }}</mat-chip>
            </mat-chip-set>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card" *ngIf="availabilityLabel">
          <mat-card-header>
            <mat-card-title><mat-icon>schedule</mat-icon> Disponibilités</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p class="bio">{{ availabilityLabel }}</p>
            <div class="day-row" *ngIf="workingDayLabels.length">
              <span class="day-chip" *ngFor="let day of workingDayLabels">{{ day }}</span>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card" *ngIf="profile.vehicle_type">
          <mat-card-header>
            <mat-card-title><mat-icon>local_shipping</mat-icon> Véhicule</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>{{ profile.vehicle_type }}</p>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card" *ngIf="certificationLabels.length">
          <mat-card-header>
            <mat-card-title><mat-icon>workspace_premium</mat-icon> Certifications</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <mat-chip-set>
              <mat-chip *ngFor="let cert of certificationLabels">{{ cert }}</mat-chip>
            </mat-chip-set>
          </mat-card-content>
        </mat-card>

        <mat-card class="section-card">
          <mat-card-header>
            <mat-card-title><mat-icon>reviews</mat-icon> Avis clients</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p class="bio" *ngIf="!reviews.length">Aucun avis public pour le moment.</p>
            <article class="review" *ngFor="let review of reviews">
              <div class="review__head">
                <strong>{{ review.reviewer_first_name }}</strong>
                <span class="review__stars">
                  <mat-icon>star</mat-icon> {{ review.rating }}/5
                </span>
              </div>
              <p class="review__mission">{{ review.mission_title }}</p>
              <p class="bio" *ngIf="review.comment">{{ review.comment }}</p>
              <span class="review__date">{{ review.created_at | date:'dd MMM yyyy' }}</span>
            </article>
          </mat-card-content>
        </mat-card>
      </div>

      <div class="cta">
        <p>Vous souhaitez confier une mission à {{ profile.first_name }} ?</p>
        <button mat-raised-button color="primary" [routerLink]="missionCtaLink">
          <mat-icon>add_task</mat-icon> {{ missionCtaLabel }}
        </button>
        <button mat-stroked-button routerLink="/">
          <mat-icon>home</mat-icon> Retour à l'accueil
        </button>
      </div>
    </div>

    <ng-template #stateTpl>
      <div class="state" *ngIf="loading">
        <mat-spinner diameter="44"></mat-spinner>
        <p>Chargement du profil…</p>
      </div>
      <div class="state error" *ngIf="!loading && error">
        <mat-icon>error_outline</mat-icon>
        <h2>Profil introuvable</h2>
        <p>{{ error }}</p>
        <button mat-raised-button color="primary" routerLink="/">Retour à l'accueil</button>
      </div>
    </ng-template>
  `,
  styles: [`
    .page { max-width: 900px; margin: 0 auto; padding: 24px; }
    .back-btn { margin-bottom: 16px; color: #4b5563; }

    .hero {
      border-radius: 16px;
      padding: 32px;
      color: white;
      margin-bottom: 24px;
    }
    .hero-content { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }
    .avatar, .avatar-img {
      width: 96px; height: 96px; border-radius: 50%;
      border: 4px solid rgba(255,255,255,0.9);
      flex-shrink: 0;
    }
    .avatar {
      background: white; color: #2F6BFF;
      display: flex; align-items: center; justify-content: center;
      font-size: 32px; font-weight: 700;
    }
    .avatar-img { object-fit: cover; }
    .hero h1 { margin: 0 0 8px; font-size: 28px; display: flex; align-items: center; gap: 8px; color: #fff !important; }
    .verified { color: #bbf7d0; font-size: 22px; width: 22px; height: 22px; }
    .location { display: flex; align-items: center; gap: 4px; margin: 0 0 12px; opacity: 0.95; }
    .location mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .badges { display: flex; gap: 8px; flex-wrap: wrap; }
    .level-badge, .avail-badge {
      padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600;
      background: rgba(255,255,255,0.2);
    }
    .avail-badge.online { background: rgba(255,255,255,0.35); }

    .stats-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .stat {
      background: white;
      border: 1px solid #E6E8EE;
      border-radius: 18px;
      padding: 16px;
      text-align: center;
    }
    .stat-value { display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 22px; font-weight: 700; color: #111827; }
    .stat-label { font-size: 12px; color: #6b7280; }
    .inline-star { font-size: 18px; width: 18px; height: 18px; color: #f59e0b; }

    .reputation-bar {
      background: #fff;
      border: 1px solid #E6E8EE;
      border-radius: 18px;
      padding: 16px 18px;
      margin-bottom: 24px;
    }
    .reputation-bar__head {
      display: flex; justify-content: space-between; align-items: baseline; gap: 12px;
      margin-bottom: 10px;
    }
    .reputation-bar__head strong { font-size: 14px; color: #111827; }
    .reputation-bar__head span { font-weight: 700; color: #2F6BFF; }
    .reputation-bar__track {
      height: 8px; border-radius: 999px; background: #EEF2FF; overflow: hidden;
    }
    .reputation-bar__fill {
      height: 100%; border-radius: 999px; background: linear-gradient(90deg, #2F6BFF, #7C3AED);
    }
    .reputation-bar p { margin: 10px 0 0; font-size: 12px; color: #6b7280; }

    .grid { display: flex; flex-direction: column; gap: 16px; }
    .section-card { border-radius: 18px; }
    .section-card mat-card-title { display: flex; align-items: center; gap: 8px; font-size: 16px; }
    .section-card mat-card-title mat-icon { color: #2F6BFF; }
    .bio { color: #4b5563; line-height: 1.7; margin: 0; }

    .day-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .day-chip {
      background: #EEF2FF; color: #1D4ED8; border-radius: 999px;
      padding: 4px 10px; font-size: 12px; font-weight: 600;
    }

    .review { padding: 12px 0; border-top: 1px solid #F2F4F7; }
    .review:first-of-type { border-top: 0; padding-top: 0; }
    .review__head { display: flex; justify-content: space-between; gap: 12px; align-items: center; }
    .review__stars { display: inline-flex; align-items: center; gap: 4px; color: #b45309; font-weight: 600; font-size: 13px; }
    .review__stars mat-icon { font-size: 16px; width: 16px; height: 16px; color: #f59e0b; }
    .review__mission { margin: 4px 0; font-size: 13px; color: #374151; font-weight: 600; }
    .review__date { display: block; margin-top: 6px; font-size: 12px; color: #9ca3af; }

    .cta {
      margin-top: 32px;
      padding: 24px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 18px;
      text-align: center;
    }
    .cta p { margin: 0 0 16px; color: #374151; }
    .cta button { margin: 0 8px 8px; }

    .state {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; min-height: 400px; gap: 12px; color: #6b7280;
    }
    .state.error mat-icon { font-size: 48px; width: 48px; height: 48px; color: #ef4444; }
    .state.error h2 { margin: 0; color: #111827; }

    @media (max-width: 640px) {
      .stats-row { grid-template-columns: repeat(2, 1fr); }
    }
  `]
})
export class ProviderPublicProfileComponent implements OnInit {
  profile: PublicProviderProfile | null = null;
  loading = true;
  error = '';
  gradient = 'linear-gradient(135deg, #1C3366 0%, #0A1733 60%, #050E24 100%)';

  // Bandeaux bleu nuit (retour utilisateurs : moins de blanc, moins de couleurs vives).
  private readonly gradients = [
    'linear-gradient(135deg, #1C3366 0%, #0A1733 60%, #050E24 100%)',
    'linear-gradient(135deg, #13254D 0%, #0A1733 55%, #1B3A8C 100%)',
    'linear-gradient(135deg, #0A1733 0%, #13254D 50%, #0E4F6B 100%)',
    'linear-gradient(135deg, #050E24 0%, #13254D 60%, #2C4FA8 100%)',
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private providerProfileService: ProviderProfileService,
    private authService: AuthService,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') || '';
    const colorIdx = Math.abs(this.hashCode(id)) % this.gradients.length;
    this.gradient = this.gradients[colorIdx];

    this.providerProfileService.getPublicProfile(id).subscribe({
      next: (p) => {
        this.profile = p;
        this.loading = false;
      },
      error: () => {
        this.error = 'Ce prestataire n\'existe pas ou n\'est plus actif.';
        this.loading = false;
      },
    });
  }

  get shareLink(): string {
    if (!this.profile?.share_url) return '';
    return whatsappShareUrl(`Découvrez le profil de ${this.displayName} sur Kliq :`, this.profile.share_url);
  }

  get displayName(): string {
    if (!this.profile) return '';
    const initial = this.profile.last_name ? ` ${this.profile.last_name.charAt(0)}.` : '';
    return `${this.profile.first_name}${initial}`.trim();
  }

  get initials(): string {
    if (!this.profile) return '?';
    return `${this.profile.first_name?.[0] || ''}${this.profile.last_name?.[0] || ''}`.toUpperCase();
  }

  get rating(): string {
    if (!this.profile) return '—';
    if (this.profile.avg_rating) return this.profile.avg_rating.toFixed(1);
    return (this.profile.reputation_score / 20).toFixed(1);
  }

  get reputationPercent(): number {
    return Math.max(0, Math.min(100, Number(this.profile?.reputation_score || 0)));
  }

  get levelLabel(): string {
    const levels: Record<string, string> = {
      bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine',
    };
    return `Niveau ${levels[this.profile?.level || ''] || this.profile?.level || '—'}`;
  }

  get memberSince(): string {
    if (!this.profile?.member_since) return '—';
    return new Date(this.profile.member_since).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
  }

  get availabilityLabel(): string {
    const start = this.profile?.working_hours_start;
    const end = this.profile?.working_hours_end;
    if (start && end) return `Horaires habituels : ${start} – ${end}`;
    if (this.workingDayLabels.length) return 'Jours d\'intervention';
    return '';
  }

  get workingDayLabels(): string[] {
    return (this.profile?.working_days || [])
      .map((day) => DAY_LABELS[String(day).toLowerCase()] || String(day))
      .filter(Boolean);
  }

  get certificationLabels(): string[] {
    return (this.profile?.certifications || [])
      .map((item) => {
        if (typeof item === 'string') return item;
        return item?.name || item?.title || '';
      })
      .filter(Boolean);
  }

  get reviews(): PublicProviderReview[] {
    return this.profile?.recent_reviews || [];
  }

  get missionCtaLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/register';
    const role = this.authService.getActiveRole();
    if (role === 'enterprise') return '/enterprise/providers';
    if (role === 'client') return '/client/providers';
    return '/';
  }

  get missionCtaLabel(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return 'Publier une mission';
    const role = this.authService.getActiveRole();
    if (role === 'client' || role === 'enterprise') return 'Attribuer une mission';
    return 'Retour à l\'accueil';
  }

  goBack(): void {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    this.router.navigate(['/']);
  }

  private hashCode(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Observable } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { AuthService, User } from '../../../core/services/auth.service';
import { Mission, MissionService } from '../../../core/services/mission.service';
import { PaymentMethodFlowService } from '../../../core/services/payment-method-flow.service';
import { formatXOF, DEFAULT_MAP_CENTER } from '../../../core/constants/africa.constants';
import { categoryVisual, statusMeta } from '../../../core/utils/category-visual';
import { environment } from '../../../../environments/environment';
import {
  DonutChartComponent,
  DonutSlice,
  MissionThumbComponent,
} from '../../../shared/components/premium/premium.components';

type AvailableMission = Mission & { distance_km?: number };

interface Step {
  label: string;
  state: 'done' | 'current' | 'todo';
}

@Component({
  selector: 'app-provider-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    MatDialogModule,
    MissionThumbComponent,
    DonutChartComponent,
  ],
  template: `
    <div class="bt-dash">
      <header class="bt-greet bt-dash__full">
        <div>
          <h1>Bonjour {{ (currentUser$ | async)?.first_name || '' }}</h1>
          <p>Votre activité, vos paiements à venir et les missions qui vous correspondent.</p>
        </div>
        <div class="bt-greet__actions">
          <div class="presence" [class.is-on]="isAvailable">
            <span class="bt-dot" [class.is-on]="isAvailable"></span>
            {{ isAvailable ? 'Disponible' : 'Indisponible' }}
            <mat-slide-toggle color="primary" [checked]="isAvailable"
                              (change)="onAvailabilityChange($event.checked)" aria-label="Disponibilité"></mat-slide-toggle>
          </div>
          <a class="bt-btn bt-btn--primary" routerLink="/provider/missions/available"><mat-icon>travel_explore</mat-icon> Trouver une mission</a>
        </div>
      </header>

      <!-- Indicateurs -->
      <div class="bt-kpis bt-dash__full">
        <a class="bt-kpi" routerLink="/provider/earnings">
          <div class="bt-kpi__label"><mat-icon>payments</mat-icon> Revenus cumulés</div>
          <div class="bt-kpi__value">{{ totalEarnings }}</div>
          <div class="bt-kpi__hint">{{ earnedThisMonthLabel ? earnedThisMonthLabel + ' ce mois' : 'Aucun versement ce mois' }}</div>
        </a>
        <a class="bt-kpi" routerLink="/provider/missions">
          <div class="bt-kpi__label"><mat-icon>task_alt</mat-icon> Missions terminées</div>
          <div class="bt-kpi__value">{{ completedMissions }}</div>
          <div class="bt-kpi__hint">{{ runningCount }} en cours</div>
        </a>
        <a class="bt-kpi" routerLink="/provider/reputation">
          <div class="bt-kpi__label"><mat-icon>star_outline</mat-icon> Note moyenne</div>
          <div class="bt-kpi__value">{{ averageRating ? (averageRating | number: '1.1-1') : '—' }}<small *ngIf="averageRating">/5</small></div>
          <div class="bt-kpi__hint">Avis clients vérifiés</div>
        </a>
        <a class="bt-kpi" routerLink="/provider/reputation">
          <div class="bt-kpi__label"><mat-icon>workspace_premium</mat-icon> Réputation</div>
          <div class="bt-kpi__value">{{ reputationScore }}<small>/100</small></div>
          <div class="bt-kpi__hint">Niveau {{ reputationLevel }}</div>
        </a>
      </div>

      <div class="bt-dash__main">
        <!-- Paiements à venir -->
        <section class="bt-hero">
          <div class="bt-hero__top">
            <div class="bt-hero__icon"><mat-icon>lock_clock</mat-icon></div>
            <div>
              <div class="bt-hero__label">{{ paymentDirect ? 'Missions en cours et à valider' : 'Paiements sécurisés pour vous' }}</div>
              <div class="bt-hero__amount">{{ xof(upcoming.secured + upcoming.awaiting) }}</div>
              <div class="bt-hero__caption">{{ paymentDirect ? 'Montant convenu, payé directement par vos clients à la fin du travail.' : 'Déjà bloqués par vos clients : versés dès la validation de la mission.' }}</div>
            </div>
            <a class="bt-hero__action" routerLink="/provider/earnings">Revenus <mat-icon>arrow_forward</mat-icon></a>
          </div>
          <div class="bt-hero__stats">
            <div class="bt-hero__stat">
              <span><mat-icon>engineering</mat-icon> Missions en cours</span>
              <strong>{{ xof(upcoming.secured) }}</strong>
            </div>
            <div class="bt-hero__stat">
              <span><mat-icon>fact_check</mat-icon> En validation client</span>
              <strong>{{ xof(upcoming.awaiting) }}</strong>
            </div>
            <div class="bt-hero__stat" *ngIf="!paymentDirect">
              <span><mat-icon>shield</mat-icon> Solde de caution</span>
              <strong>{{ xof(depositBalance) }}</strong>
            </div>
          </div>
        </section>

        <a *ngIf="depositBalance <= 0 && !paymentDirect" class="bt-banner is-alert" routerLink="/provider/deposit">
          <div class="bt-banner__icon"><mat-icon>shield</mat-icon></div>
          <div>
            <strong>Aucune caution disponible</strong>
            <span>Certaines missions exigent une caution avant acceptation. Alimentez votre solde pour y accéder.</span>
          </div>
          <mat-icon>chevron_right</mat-icon>
        </a>

        <!-- Mission en cours -->
        <section>
          <div class="bt-section-head">
            <h2>Mission en cours</h2>
            <a routerLink="/provider/missions">Toutes mes missions <mat-icon>chevron_right</mat-icon></a>
          </div>
          <div class="bt-panel current" *ngIf="currentMission; else noCurrent">
            <div class="current__head" (click)="openMission(currentMission)" tabindex="0" (keydown.enter)="openMission(currentMission)">
              <bt-mission-thumb [category]="currentMission.category?.name" [title]="currentMission.title" [size]="52"></bt-mission-thumb>
              <div class="current__title">
                <h3 class="bt-mrow__title">{{ currentMission.title }}</h3>
                <div class="bt-mrow__meta">
                  <span *ngIf="currentMission.delivery_address || currentMission.pickup_address">
                    <mat-icon>place</mat-icon>{{ currentMission.delivery_address || currentMission.pickup_address }}
                  </span>
                  <span *ngIf="currentMission.deadline">
                    <mat-icon>schedule</mat-icon>{{ currentMission.deadline | date: 'dd MMM, HH:mm' }}
                  </span>
                  <span *ngIf="currentMission.client">
                    <mat-icon>person_outline</mat-icon>{{ currentMission.client.first_name }} {{ currentMission.client.last_name }}
                  </span>
                </div>
              </div>
              <div class="bt-mrow__side">
                <span class="bt-badge bt-badge--{{ meta(currentMission.status).tone }}">{{ meta(currentMission.status).label }}</span>
                <span class="bt-price">{{ xof(currentMission.final_price ?? currentMission.budget) }}</span>
              </div>
            </div>

            <ol class="progress" aria-label="Progression de la mission">
              <li *ngFor="let s of steps" [class.is-done]="s.state === 'done'" [class.is-current]="s.state === 'current'">
                <span class="progress__bar"></span>
                <span class="progress__label">{{ s.label }}</span>
              </li>
            </ol>

            <div class="current__actions" *ngIf="currentMission.status === 'in_progress'">
              <button type="button" class="bt-btn" (click)="updateLocation()"><mat-icon>my_location</mat-icon> Partager ma position</button>
              <button type="button" class="bt-btn" (click)="submitProof()"><mat-icon>add_a_photo</mat-icon> Ajouter des preuves</button>
              <button type="button" class="bt-btn bt-btn--primary" (click)="completeMission()"><mat-icon>check</mat-icon> Terminer la mission</button>
            </div>
            <div class="current__actions" *ngIf="currentMission.status !== 'in_progress'">
              <button type="button" class="bt-btn" (click)="openMission(currentMission)"><mat-icon>open_in_new</mat-icon> Ouvrir la mission</button>
            </div>
          </div>
          <ng-template #noCurrent>
            <div class="bt-panel">
              <div class="bt-empty">
                <div class="bt-empty__icon"><mat-icon>work_outline</mat-icon></div>
                <strong>Aucune mission en cours</strong>
                <p>Postulez à une mission recommandée ci-dessous pour commencer.</p>
              </div>
            </div>
          </ng-template>
        </section>

        <!-- Missions recommandées -->
        <section>
          <div class="bt-section-head">
            <h2>Recommandées près de vous</h2>
            <a routerLink="/provider/missions/available">Explorer <mat-icon>chevron_right</mat-icon></a>
          </div>
          <ng-container *ngIf="nearbyMissions.length; else noNearby">
            <a class="bt-reco" *ngFor="let m of nearbyMissions" [routerLink]="['/provider/missions', m.id]">
              <bt-mission-thumb [category]="m.category?.name" [title]="m.title" [size]="72"></bt-mission-thumb>
              <div class="bt-reco__body">
                <span *ngIf="m.category?.name" class="bt-reco__cat"
                      [style.background]="visual(m).bg" [style.color]="visual(m).tint">{{ m.category?.name }}</span>
                <h3 class="bt-mrow__title">{{ m.title }}</h3>
                <div class="bt-mrow__meta" style="margin-top: 0">
                  <span *ngIf="m.delivery_address || m.pickup_address">
                    <mat-icon>place</mat-icon>{{ m.delivery_address || m.pickup_address }}
                  </span>
                  <span *ngIf="m.distance_km != null"><mat-icon>near_me</mat-icon>{{ m.distance_km | number: '1.0-1' }} km</span>
                  <span *ngIf="m.required_deposit && !paymentDirect"><mat-icon>shield</mat-icon>Caution {{ xof(m.required_deposit) }}</span>
                </div>
                <div class="bt-reco__foot">
                  <span class="bt-reco__price">{{ xof(m.budget) }}</span>
                  <span class="bt-reco__cta" (click)="$event.preventDefault(); $event.stopPropagation(); applyToMission(m)">
                    Postuler
                  </span>
                </div>
              </div>
            </a>
          </ng-container>
          <ng-template #noNearby>
            <div class="bt-panel">
              <div class="bt-empty">
                <div class="bt-empty__icon"><mat-icon>explore</mat-icon></div>
                <strong>Pas de nouvelle mission à proximité</strong>
                <p>Revenez bientôt ou consultez toutes les missions disponibles.</p>
              </div>
            </div>
          </ng-template>
        </section>
      </div>

      <aside class="bt-dash__side">
        <a class="bt-rep" routerLink="/provider/reputation">
          <div class="bt-rep__star"><mat-icon>star</mat-icon></div>
          <div style="flex: 1; min-width: 0">
            <div class="bt-rep__head">
              <strong>Indice de confiance</strong>
              <span class="bt-rep__score">{{ reputationScore }}/100</span>
            </div>
            <div class="bt-rep__track"><i [style.width.%]="reputationScore"></i></div>
            <p>Ponctualité, qualité et fiabilité calculées à partir de vos missions.</p>
          </div>
        </a>

        <div class="bt-panel">
          <h3 class="bt-panel__title">Répartition de mes missions</h3>
          <bt-donut [slices]="slices" [centerTop]="'' + totalMissions" centerBottom="missions"></bt-donut>
        </div>

        <div class="bt-panel">
          <h3 class="bt-panel__title">Raccourcis</h3>
          <nav class="links">
            <a routerLink="/provider/missions/solicitations"><mat-icon>move_to_inbox</mat-icon> Sollicitations reçues</a>
            <a routerLink="/provider/tracking"><mat-icon>near_me</mat-icon> Suivi GPS</a>
            <a routerLink="/provider/deposit" *ngIf="!paymentDirect"><mat-icon>shield</mat-icon> Gérer ma caution</a>
            <a routerLink="/provider/subscription" *ngIf="paymentDirect"><mat-icon>star</mat-icon> Abonnement Pro</a>
            <a routerLink="/provider/profile"><mat-icon>badge</mat-icon> Profil professionnel</a>
          </nav>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .presence {
      display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 4px 0 12px;
      border-radius: 10px; border: 1px solid var(--bt-border-strong); background: #fff;
      font-size: 13.5px; font-weight: 600; color: var(--bt-muted);
      box-shadow: var(--bt-shadow-xs);
      &.is-on { color: var(--bt-success-strong); border-color: var(--bt-success-border); background: var(--bt-success-soft); }
      mat-slide-toggle { transform: scale(0.8); }
    }

    .current { padding: 0; overflow: hidden; }
    .current__head {
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 14px; align-items: center;
      padding: 16px 18px; cursor: pointer;
      &:hover { background: #FAFBFC; }
    }
    .current__title { min-width: 0; }

    .progress {
      list-style: none; margin: 0; padding: 4px 18px 16px;
      display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px;
      li { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    }
    .progress__bar { height: 4px; border-radius: 999px; background: #EEF0F3; }
    .progress__label { font-size: 11.5px; color: var(--bt-subtle); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .progress li.is-done .progress__bar { background: var(--bt-success); }
    .progress li.is-done .progress__label { color: var(--bt-muted); }
    .progress li.is-current .progress__bar { background: var(--bt-blue); }
    .progress li.is-current .progress__label { color: var(--bt-ink); font-weight: 600; }

    .current__actions {
      display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 18px;
      border-top: 1px solid var(--bt-border); background: #FAFBFC;
    }

    .links { display: flex; flex-direction: column; margin: 0 -8px; }
    .links a {
      display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 8px;
      color: var(--bt-text); text-decoration: none; font-size: 13.5px; font-weight: 500;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      &:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); }
    }

    @media (max-width: 640px) {
      .current__head { grid-template-columns: auto minmax(0, 1fr); }
      .current__head .bt-mrow__side { grid-column: 1 / -1; flex-direction: row; justify-content: space-between; }
      .progress__label { font-size: 10.5px; }
      .current__actions .bt-btn { flex: 1 1 100%; }
    }
  `],
})
export class ProviderDashboardComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  currentUser$: Observable<User | null>;

  totalEarnings = formatXOF(0);
  earnedThisMonthLabel = '';
  completedMissions = 0;
  averageRating = 0;
  reputationLevel = 'Bronze';
  reputationScore = 50;
  depositBalance = 0;
  isAvailable = true;

  currentMission: Mission | null = null;
  steps: Step[] = [];
  runningCount = 0;
  upcoming = { secured: 0, awaiting: 0 };
  nearbyMissions: AvailableMission[] = [];
  slices: DonutSlice[] = [];
  totalMissions = 0;

  constructor(
    private authService: AuthService,
    private missionService: MissionService,
    private http: HttpClient,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private paymentMethodFlow: PaymentMethodFlowService,
    private router: Router,
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  loadDashboard(): void {
    this.missionService.getDashboardStats('provider').subscribe({
      next: (s) => {
        this.completedMissions = s.completed_missions || 0;
        this.totalEarnings = formatXOF(Number(s.total_earned) || 0);
        const monthAmt = Number(s.earned_this_month) || 0;
        this.earnedThisMonthLabel = monthAmt > 0 ? formatXOF(monthAmt) : '';
        this.reputationScore = Math.round(s.reputation_score || 50);
        this.reputationLevel = (s.reputation_level || 'bronze').replace(/^./, (c) => c.toUpperCase());
      },
    });

    this.http.get<{ provider_profile?: { deposit_balance?: number; is_available?: boolean } }>(
      `${environment.apiUrl}/users/me/`, { headers: this.headers() },
    ).subscribe({
      next: (me) => {
        this.depositBalance = Number(me.provider_profile?.deposit_balance || 0);
        this.isAvailable = me.provider_profile?.is_available !== false;
      },
    });

    this.http.get<Array<{ average_rating?: number }> | { results: Array<{ average_rating?: number }> }>(
      `${environment.apiUrl}/reputation/scores/`, { headers: this.headers() },
    ).subscribe({
      next: (r) => {
        const list = Array.isArray(r) ? r : r.results || [];
        this.averageRating = Number(list[0]?.average_rating || 0);
      },
    });

    this.missionService.getMyMissions('provider').subscribe({
      next: (missions) => {
        this.currentMission =
          missions.find((m) => m.status === 'in_progress') ||
          missions.find((m) => m.status === 'accepted' || m.status === 'submitted') ||
          null;
        this.steps = this.buildSteps(this.currentMission);
        const amount = (m: Mission) => Number(m.final_price ?? m.budget ?? 0);
        const done = missions.filter((m) => m.status === 'completed').length;
        const running = missions.filter((m) => ['in_progress', 'submitted'].includes(m.status)).length;
        const accepted = missions.filter((m) => m.status === 'accepted').length;
        this.runningCount = running + accepted;
        this.totalMissions = missions.length;
        this.upcoming = {
          secured: missions.filter((m) => ['accepted', 'in_progress'].includes(m.status)).reduce((s, m) => s + amount(m), 0),
          awaiting: missions.filter((m) => m.status === 'submitted').reduce((s, m) => s + amount(m), 0),
        };
        this.slices = [
          { label: 'Terminées', value: done, color: '#12B76A' },
          { label: 'En cours', value: running, color: '#2F6BFF' },
          { label: 'Acceptées', value: accepted, color: '#B7CCFF' },
        ];
      },
    });

    const loadNearby = (lat: number, lng: number) =>
      this.missionService.getAvailable(lat, lng).subscribe({
        next: (missions) => { this.nearbyMissions = (missions as AvailableMission[]).slice(0, 3); },
        error: () => { this.nearbyMissions = []; },
      });

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => loadNearby(pos.coords.latitude, pos.coords.longitude),
        () => loadNearby(DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng),
      );
    } else {
      loadNearby(DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng);
    }
  }

  private buildSteps(m: Mission | null): Step[] {
    const labels = ['Acceptée', this.paymentDirect ? 'Prête' : 'Caution', 'En cours', 'Preuves', 'Payée'];
    if (!m) return [];
    let reached = 0;
    if (m.status === 'accepted') reached = m.deposit_paid ? 2 : 1;
    if (m.status === 'in_progress') reached = 2;
    if (m.status === 'submitted') reached = 3;
    if (m.status === 'completed') reached = 5;
    return labels.map((label, i) => ({
      label,
      state: i < reached ? 'done' : i === reached ? 'current' : 'todo',
    }));
  }

  meta(status: string) {
    return statusMeta(status);
  }

  visual(m: Mission) {
    return categoryVisual(m.category?.name, m.title);
  }

  xof(v: number | string | undefined): string {
    return formatXOF(Number(v || 0));
  }

  openMission(m: Mission): void {
    this.router.navigate(['/provider/missions', m.id]);
  }

  onAvailabilityChange(available: boolean): void {
    if (available === this.isAvailable) return;
    this.isAvailable = available;
    this.http.post(`${environment.apiUrl}/users/toggle-availability/`, {}, { headers: this.headers() }).subscribe({
      error: () => {
        this.isAvailable = !available;
        this.snackBar.open('Erreur mise à jour disponibilité', 'Fermer', { duration: 3000 });
      },
    });
  }

  updateLocation(): void {
    if (!this.currentMission) return;
    if (!navigator.geolocation) {
      this.snackBar.open('Géolocalisation non supportée', 'Fermer', { duration: 3000 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.http.post(
          `${environment.apiUrl}/tracking/locations/`,
          {
            mission: this.currentMission!.id,
            location_type: 'provider',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          },
          { headers: this.headers() },
        ).subscribe({
          next: () => this.snackBar.open('Position envoyée', 'Fermer', { duration: 3000 }),
          error: () => this.snackBar.open('Erreur envoi GPS', 'Fermer', { duration: 3000 }),
        });
      },
      () => this.snackBar.open('Autorisez la géolocalisation', 'Fermer', { duration: 4000 }),
    );
  }

  submitProof(): void {
    if (!this.currentMission) return;
    this.router.navigate(['/provider/missions', this.currentMission.id], { fragment: 'proofs-section' });
  }

  completeMission(): void {
    if (!this.currentMission) return;
    this.missionService.submitProof(this.currentMission.id).subscribe({
      next: () => {
        this.snackBar.open('Preuves soumises — en attente de validation client', 'Fermer', { duration: 5000 });
        this.loadDashboard();
      },
      error: (err) => this.snackBar.open(err.error?.error || 'Erreur soumission', 'Fermer', { duration: 4000 }),
    });
  }

  applyToMission(mission: { id: string; title?: string }): void {
    this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
      next: (ready) => {
        if (ready) this.submitApplication(mission);
      },
    });
  }

  private submitApplication(mission: { id: string; title?: string }): void {
    const message = mission.title
      ? `Bonjour, je suis disponible pour cette mission « ${mission.title} ».`
      : '';
    this.missionService.applyToMission(mission.id, message).subscribe({
      next: () => {
        this.snackBar.open('Candidature envoyée !', 'Fermer', { duration: 4000 });
        this.loadDashboard();
      },
      error: (err) => {
        const body = err.error;
        if (body?.payment_method_required) {
          this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
            next: (ready) => { if (ready) this.submitApplication(mission); },
          });
          return;
        }
        if (body?.already_applied || body?.error?.includes?.('déjà postulé')) {
          this.snackBar.open('Vous avez déjà postulé à cette mission.', 'Fermer', { duration: 5000 });
        } else {
          this.snackBar.open(body?.error || 'Erreur candidature', 'Fermer', { duration: 4000 });
        }
      },
    });
  }
}

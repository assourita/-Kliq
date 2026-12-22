import { MissionThumbComponent } from '../../../shared/components/premium/premium.components';
import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { MissionService } from '../../../core/services/mission.service';
import { BlockchainService } from '../../../core/services/blockchain.service';
import { Web3Service } from '../../../core/services/web3.service';
import { lastValueFrom } from 'rxjs';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

interface Mission {
  id: string;
  title: string;
  description: string;
  budget: number;
  currency: string;
  status: 'pending' | 'funded' | 'accepted' | 'in_progress' | 'submitted' | 'completed' | 'cancelled' | 'disputed' | 'expired';
  pickup_address: string;
  delivery_address: string;
  deadline: string;
  progress?: number;
  client: {
    first_name: string;
    last_name: string;
    profile_picture?: string;
    phone_number?: string;
  };
  created_at: string;
  started_at?: string;
  completed_at?: string;
  rated?: boolean;
  deposit_paid?: boolean;
  required_deposit?: number;
  deposit_deadline?: string;
  mission_contract_id?: number;
  blockchain_status?: string;
}

@Component({
  selector: 'app-provider-missions',
  standalone: true,
  imports: [
    CommonModule, RouterModule,
    MatButtonModule, MatIconModule,
    MatProgressBarModule, MatSnackBarModule,
    MissionThumbComponent,
  ],
  template: `
    <div class="bt-page pm">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Travail</span>
          <h1>Mes missions</h1>
          <p>Les missions pour lesquelles vous avez été retenu, {{ paymentDirect ? 'de l’acceptation jusqu’au paiement par le client' : 'de la caution jusqu’au paiement' }}.</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/provider/missions/solicitations"><mat-icon>mail</mat-icon> Sollicitations</a>
          <a class="bt-btn bt-btn--primary" routerLink="/provider/missions/available"><mat-icon>search</mat-icon> Trouver une mission</a>
        </div>
      </header>

      <div class="pm-stats">
        <button type="button" class="pm-stat" style="--tone:#2F6BFF;--tone-bg:#EEF3FF" (click)="onTabChange(0)" [class.is-active]="selectedTab === 0">
          <span class="pm-stat__icon"><mat-icon>directions_run</mat-icon></span>
          <span><strong>{{ stats.active }}</strong><small>En cours</small></span>
        </button>
        <button type="button" class="pm-stat" style="--tone:#F79009;--tone-bg:#FFF6E8" (click)="onTabChange(2)" [class.is-active]="selectedTab === 2">
          <span class="pm-stat__icon"><mat-icon>hourglass_empty</mat-icon></span>
          <span><strong>{{ pendingApplications.length }}</strong><small>Candidatures en attente</small></span>
        </button>
        <button type="button" class="pm-stat" style="--tone:#12B76A;--tone-bg:#ECFDF3" (click)="onTabChange(1)" [class.is-active]="selectedTab === 1">
          <span class="pm-stat__icon"><mat-icon>check_circle</mat-icon></span>
          <span><strong>{{ stats.completed }}</strong><small>Terminées</small></span>
        </button>
        <div class="pm-stat pm-stat--earn">
          <span class="pm-stat__icon"><mat-icon>payments</mat-icon></span>
          <span><strong>{{ stats.earnings | number:'1.0-0' }} <em>FCFA</em></strong><small>Gagnés ce mois</small></span>
        </div>
      </div>

      <nav class="pm-tabs" aria-label="Filtres missions">
        <button type="button" class="pm-tab" [class.active]="selectedTab === 0" (click)="onTabChange(0)">
          En cours <span class="pm-count">{{ activeMissions.length }}</span>
        </button>
        <button type="button" class="pm-tab" [class.active]="selectedTab === 2" (click)="onTabChange(2)">
          En attente <span class="pm-count">{{ pendingApplications.length }}</span>
        </button>
        <button type="button" class="pm-tab" [class.active]="selectedTab === 1" (click)="onTabChange(1)">
          Historique <span class="pm-count">{{ completedMissions.length }}</span>
        </button>
      </nav>

      <!-- En cours -->
      <section *ngIf="selectedTab === 0">
        <div class="pm-empty" *ngIf="activeMissions.length === 0">
          <span class="pm-empty__icon"><mat-icon>work_outline</mat-icon></span>
          <strong>Aucune mission en cours</strong>
          <p>{{ paymentDirect ? 'Des missions publiées par les clients vous attendent : ils vous paient directement une fois le travail fait.' : 'Les missions financées par les clients vous attendent : le paiement est déjà bloqué en escrow.' }}</p>
          <a class="bt-btn bt-btn--primary" routerLink="/provider/missions/available"><mat-icon>search</mat-icon> Trouver des missions</a>
        </div>

        <div class="pm-grid" *ngIf="activeMissions.length > 0">
          <article *ngFor="let mission of activeMissions"
                   [class]="'pm-card tone-' + statusTone(mission.status)"
                   [class.is-highlight]="highlightMissionId === mission.id"
                   [id]="'mission-' + mission.id">
            <div class="pm-card__head">
              <bt-mission-thumb [category]="$any(mission).category?.name || $any(mission).category_name" [title]="mission.title" [size]="44"></bt-mission-thumb>
              <div class="pm-card__title">
                <h3>{{ mission.title }}</h3>
                <div class="pm-pills">
                  <span class="pm-status">{{ getStatusLabel(mission.status) }}</span>
                  <span class="pm-time" *ngIf="getTimeRemaining(mission) as remaining" [class.is-late]="remaining === 'En retard'">
                    <mat-icon>{{ remaining === 'En retard' ? 'warning_amber' : 'timer' }}</mat-icon>{{ remaining }}
                  </span>
                </div>
              </div>
              <div class="pm-price">{{ mission.budget | number:'1.0-0' }} <em>{{ mission.currency || 'XOF' }}</em></div>
            </div>

            <div class="pm-route" *ngIf="mission.pickup_address || mission.delivery_address">
              <div *ngIf="mission.pickup_address"><span class="dot dot--from"></span>{{ mission.pickup_address }}</div>
              <div *ngIf="mission.delivery_address"><span class="dot dot--to"></span>{{ mission.delivery_address }}</div>
            </div>

            <div class="pm-client">
              <span class="pm-avatar">{{ initials(mission.client.first_name, mission.client.last_name) }}</span>
              <span><small>Client</small>{{ mission.client.first_name }} {{ mission.client.last_name }}</span>
            </div>

            <div class="pm-progress" *ngIf="mission.status === 'in_progress'">
              <div class="pm-progress__labels"><span>Progression</span><span>{{ mission.progress || 0 }} %</span></div>
              <div class="pm-progress__bar"><i [style.width.%]="mission.progress || 0"></i></div>
            </div>

            <div class="pm-alert" *ngIf="mission.status === 'accepted' && !mission.deposit_paid">
              <mat-icon>shield</mat-icon>
              <span>
                <strong>Caution requise</strong>
                Déposez {{ mission.required_deposit | number:'1.0-0' }} {{ mission.currency || 'XOF' }}
                <ng-container *ngIf="mission.deposit_deadline">avant {{ mission.deposit_deadline | date:'HH:mm' }}</ng-container>
                pour démarrer.
              </span>
            </div>

            <div class="pm-actions">
              <button type="button" class="pm-btn" (click)="viewMissionDetails(mission)">Détails</button>
              <button type="button" class="pm-btn pm-btn--icon" (click)="openMissionChat(mission)" aria-label="Ouvrir le chat"><mat-icon>chat_bubble_outline</mat-icon></button>
              <span class="pm-spacer"></span>
              <button type="button" class="pm-btn pm-btn--primary" (click)="payDeposit(mission)"
                      *ngIf="mission.status === 'accepted' && !mission.deposit_paid">
                Déposer et démarrer <mat-icon>arrow_forward</mat-icon>
              </button>
              <button type="button" class="pm-btn pm-btn--primary" (click)="viewMissionProofs(mission)"
                      *ngIf="mission.status === 'in_progress'">
                <mat-icon>photo_camera</mat-icon> Preuves
              </button>
              <button type="button" class="pm-btn pm-btn--primary" (click)="completeMission(mission)"
                      *ngIf="mission.status === 'submitted'">
                Finaliser <mat-icon>arrow_forward</mat-icon>
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- Historique -->
      <section *ngIf="selectedTab === 1">
        <div class="pm-empty" *ngIf="completedMissions.length === 0">
          <span class="pm-empty__icon"><mat-icon>history</mat-icon></span>
          <strong>Aucun historique pour le moment</strong>
          <p>Vos missions terminées apparaîtront ici avec leur paiement.</p>
        </div>

        <div class="pm-list" *ngIf="completedMissions.length > 0">
          <article *ngFor="let mission of completedMissions" [class]="'pm-line tone-' + statusTone(mission.status)" (click)="viewMissionDetails(mission)">
            <bt-mission-thumb [category]="$any(mission).category?.name || $any(mission).category_name" [title]="mission.title" [size]="40"></bt-mission-thumb>
            <div class="pm-line__main">
              <h3>{{ mission.title }}</h3>
              <span>{{ mission.client.first_name }} {{ mission.client.last_name }} · {{ (mission.completed_at || mission.created_at) | date:'dd MMM yyyy' }}</span>
            </div>
            <span class="pm-status">{{ mission.status === 'completed' ? 'Terminée' : getStatusLabel(mission.status) }}</span>
            <div class="pm-price">{{ mission.budget | number:'1.0-0' }} <em>{{ mission.currency || 'XOF' }}</em></div>
            <mat-icon class="pm-chev">chevron_right</mat-icon>
          </article>
        </div>
      </section>

      <!-- En attente -->
      <section *ngIf="selectedTab === 2">
        <div class="pm-empty" *ngIf="pendingApplications.length === 0">
          <span class="pm-empty__icon"><mat-icon>outgoing_mail</mat-icon></span>
          <strong>Aucune candidature en attente</strong>
          <p>Postulez à une mission disponible : le client verra votre profil et votre réputation.</p>
          <a class="bt-btn bt-btn--primary" routerLink="/provider/missions/available"><mat-icon>search</mat-icon> Voir les missions</a>
        </div>

        <div class="pm-list" *ngIf="pendingApplications.length > 0">
          <article class="pm-line tone-pending" *ngFor="let app of pendingApplications">
            <span class="pm-avatar pm-avatar--soft"><mat-icon>outgoing_mail</mat-icon></span>
            <div class="pm-line__main">
              <h3>{{ app.mission_title }}</h3>
              <span>Postulé le {{ app.created_at | date:'dd MMM yyyy à HH:mm' }}</span>
              <p class="pm-msg" *ngIf="app.message">« {{ app.message }} »</p>
            </div>
            <span class="pm-status">En attente</span>
            <div class="pm-price">{{ app.mission_budget | number:'1.0-0' }} <em>{{ app.mission_currency || 'XOF' }}</em></div>
            <button type="button" class="pm-btn pm-btn--danger" (click)="cancelApplication(app.id)">Retirer</button>
          </article>
        </div>
      </section>
    </div>
  `,
  styles: [`
    :host { display: block; --ink: #0B1B3F; --accent: #2F6BFF; --muted: #64748b; --line: rgba(11, 27, 63, 0.08); }
    .pm { gap: 16px; }

    /* Statistiques */
    .pm-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .pm-stat {
      position: relative; overflow: hidden;
      display: flex; align-items: center; gap: 12px;
      padding: 14px 16px;
      border-radius: 16px; border: 1px solid var(--line); background: #fff;
      font: inherit; text-align: left; cursor: pointer;
      box-shadow: 0 10px 24px -22px rgba(11, 27, 63, 0.45);
      transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
      &:hover { transform: translateY(-2px); }
      &.is-active { border-color: var(--tone); box-shadow: 0 0 0 1px var(--tone); }
      strong { display: block; font-size: 22px; font-weight: 800; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
      em { font-style: normal; font-size: 12px; font-weight: 700; color: var(--muted); }
      small { font-size: 12.5px; color: var(--muted); }
    }
    .pm-stat--earn {
      --tone: #fff; --tone-bg: rgba(255, 255, 255, 0.12);
      cursor: default; border: none;
      background: linear-gradient(135deg, #13254D, #0B1B3F);
      &:hover { transform: none; }
      strong { color: #fff; } em { color: rgba(255, 255, 255, 0.7); } small { color: #8FB0FF; }
    }
    .pm-stat__icon {
      flex-shrink: 0; width: 42px; height: 42px; border-radius: 12px;
      display: inline-flex; align-items: center; justify-content: center;
      background: var(--tone-bg);
      mat-icon { color: var(--tone); font-size: 21px; width: 21px; height: 21px; }
    }

    /* Onglets */
    .pm-tabs { display: flex; gap: 6px; padding: 4px; width: fit-content; border-radius: 12px; background: #EEF1F6; }
    .pm-tab {
      appearance: none; border: none; background: none;
      display: inline-flex; align-items: center; gap: 8px;
      padding: 8px 14px; border-radius: 9px;
      font: inherit; font-size: 13.5px; font-weight: 600; color: var(--muted); cursor: pointer;
      transition: background 0.15s, color 0.15s, box-shadow 0.15s;
      &:hover { color: var(--ink); }
      &.active { background: #fff; color: var(--ink); box-shadow: 0 4px 12px -6px rgba(11, 27, 63, 0.3); }
    }
    .pm-count { min-width: 20px; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 700; text-align: center; background: rgba(11, 27, 63, 0.08); }
    .pm-tab.active .pm-count { background: #EEF3FF; color: var(--accent); }

    /* Tons de statut */
    .tone-pending { --tone: #F79009; --tone-bg: #FFF6E8; --tone-ink: #93370D; }
    .tone-active { --tone: #7A5AF8; --tone-bg: #F4F1FF; --tone-ink: #4A1FB8; }
    .tone-info { --tone: #2F6BFF; --tone-bg: #EEF3FF; --tone-ink: #163FB0; }
    .tone-success { --tone: #12B76A; --tone-bg: #ECFDF3; --tone-ink: #05603A; }
    .tone-danger { --tone: #F04438; --tone-bg: #FEF3F2; --tone-ink: #912018; }
    .tone-muted { --tone: #98A2B3; --tone-bg: #F2F4F7; --tone-ink: #475467; }

    /* Cartes en cours */
    .pm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 14px; }
    .pm-card {
      position: relative; overflow: hidden;
      display: flex; flex-direction: column; gap: 12px;
      padding: 16px 16px 14px 20px;
      border-radius: 18px; border: 1px solid var(--line); background: #fff;
      box-shadow: 0 12px 26px -24px rgba(11, 27, 63, 0.5);
      transition: transform 0.2s, box-shadow 0.2s;
      &::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--tone); }
      &:hover { transform: translateY(-2px); box-shadow: 0 20px 36px -26px rgba(11, 27, 63, 0.55); }
      &.is-highlight { box-shadow: 0 0 0 2px var(--accent), 0 20px 36px -26px rgba(47, 107, 255, 0.6); }
    }
    .pm-card__head { display: flex; align-items: flex-start; gap: 12px; }
    .pm-card__title { flex: 1; min-width: 0;
      h3 { margin: 0 0 6px; font-size: 15.5px; font-weight: 700; color: var(--ink); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .pm-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .pm-status { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: var(--tone-bg); color: var(--tone-ink); white-space: nowrap; }
    .pm-time { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; background: #F3F5F9; color: #475467;
      mat-icon { font-size: 13px; width: 13px; height: 13px; }
      &.is-late { background: #FEF3F2; color: #B42318; } }
    .pm-price { flex-shrink: 0; font-size: 16px; font-weight: 800; color: var(--ink); white-space: nowrap; font-variant-numeric: tabular-nums;
      em { font-style: normal; font-size: 11px; font-weight: 700; color: var(--muted); } }

    .pm-route { display: grid; gap: 6px; padding: 10px 12px; border-radius: 12px; background: #F7F8FA; border: 1px solid var(--line);
      div { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #344054; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .dot { flex-shrink: 0; width: 9px; height: 9px; border-radius: 50%;
      &--from { border: 2.5px solid var(--accent); box-sizing: border-box; }
      &--to { background: var(--ink); } }

    .pm-client { display: flex; align-items: center; gap: 10px; font-size: 13.5px; font-weight: 650; color: var(--ink);
      > span:last-child { display: flex; flex-direction: column; }
      small { font-size: 11px; font-weight: 600; color: #98A2B3; } }
    .pm-avatar { flex-shrink: 0; width: 32px; height: 32px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
      background: #EEF3FF; color: var(--accent); font-size: 12px; font-weight: 800;
      mat-icon { font-size: 18px; width: 18px; height: 18px; } }
    .pm-avatar--soft { background: var(--tone-bg); color: var(--tone); }

    .pm-progress__labels { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
    .pm-progress__bar { height: 7px; border-radius: 999px; background: #EEF1F6; overflow: hidden;
      i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #2F6BFF, #7A5AF8); transition: width 0.4s; } }

    .pm-alert { display: flex; gap: 10px; padding: 10px 12px; border-radius: 12px; font-size: 12.5px; line-height: 1.45;
      background: #FFF6E8; border: 1px solid #FEDF89; color: #93370D;
      mat-icon { flex-shrink: 0; font-size: 18px; width: 18px; height: 18px; color: #F79009; }
      strong { display: block; color: #7A2E0E; } }

    .pm-actions { display: flex; align-items: center; gap: 8px; margin: 2px -16px -14px -20px; padding: 12px 16px 12px 20px; border-top: 1px dashed rgba(11, 27, 63, 0.1); background: #FBFCFE; }
    .pm-spacer { flex: 1; }
    .pm-btn {
      display: inline-flex; align-items: center; gap: 6px;
      height: 36px; padding: 0 14px; border-radius: 999px;
      border: 1px solid rgba(11, 27, 63, 0.14); background: #fff; color: var(--ink);
      font: inherit; font-size: 13px; font-weight: 650; cursor: pointer;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
      mat-icon { font-size: 17px; width: 17px; height: 17px; }
      &:hover { border-color: rgba(47, 107, 255, 0.4); color: var(--accent); }
    }
    .pm-btn--icon { width: 36px; padding: 0; justify-content: center; }
    .pm-btn--primary { border-color: var(--accent); background: var(--accent); color: #fff;
      &:hover { background: #1F55E0; border-color: #1F55E0; color: #fff; } }
    .pm-btn--danger { color: #B42318; &:hover { border-color: #FDA29B; color: #912018; background: #FEF3F2; } }

    /* Historique / candidatures */
    .pm-list { display: flex; flex-direction: column; gap: 10px; }
    .pm-line {
      position: relative; overflow: hidden;
      display: flex; align-items: center; gap: 14px;
      padding: 12px 16px 12px 20px;
      border-radius: 14px; border: 1px solid var(--line); background: #fff; cursor: pointer;
      transition: transform 0.18s, box-shadow 0.18s;
      &::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--tone); }
      &:hover { transform: translateY(-1px); box-shadow: 0 14px 28px -24px rgba(11, 27, 63, 0.5); }
    }
    .pm-line__main { flex: 1; min-width: 0;
      h3 { margin: 0; font-size: 14.5px; font-weight: 700; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      > span { font-size: 12.5px; color: var(--muted); } }
    .pm-msg { margin: 4px 0 0; font-size: 12.5px; color: var(--muted); font-style: italic; }
    .pm-chev { color: #98A2B3; }

    /* Vide */
    .pm-empty {
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 48px 24px; text-align: center;
      border-radius: 18px; border: 1px dashed rgba(47, 107, 255, 0.3);
      background: radial-gradient(420px 160px at 50% 0%, rgba(47, 107, 255, 0.08), transparent 70%), #fff;
      strong { font-size: 16px; color: var(--ink); }
      p { margin: 0 0 8px; max-width: 46ch; font-size: 13.5px; color: var(--muted); }
    }
    .pm-empty__icon { width: 56px; height: 56px; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; background: #EEF3FF;
      mat-icon { color: var(--accent); font-size: 26px; width: 26px; height: 26px; } }

    @media (max-width: 900px) {
      .pm-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 560px) {
      .pm-grid { grid-template-columns: minmax(0, 1fr); }
      .pm-tabs { width: 100%; overflow-x: auto; }
      .pm-line { flex-wrap: wrap; }
      .pm-line .pm-status { order: 3; }
      .pm-stat { padding: 12px; } .pm-stat strong { font-size: 19px; }
    }
  `]
})
export class ProviderMissionsComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  private apiUrl = environment.apiUrl;

  activeMissions: Mission[] = [];
  completedMissions: Mission[] = [];
  pendingApplications: any[] = [];
  selectedTab = 0;
  highlightMissionId = '';

  private pendingDepositMissionId = '';
  private depositRedirectHandled = false;

  stats = { total: 0, active: 0, completed: 0, earnings: 0 };

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private snackBar: MatSnackBar,
    private missionService: MissionService,
    private blockchainService: BlockchainService,
    private web3Service: Web3Service,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.loadMissions();
    this.loadStats();
    this.route.queryParams.subscribe(params => {
      if (params['tab'] === 'pending') {
        this.selectedTab = 2;
      }
      if (params['deposit']) {
        this.pendingDepositMissionId = params['deposit'];
        this.depositRedirectHandled = false;
        this.selectedTab = 0;
        this.tryHandleDepositRedirect();
      }
    });
  }

  private clearDepositQueryParam(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { deposit: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private tryHandleDepositRedirect(): void {
    if (this.depositRedirectHandled || !this.pendingDepositMissionId) return;

    const mission = this.activeMissions.find(m => m.id === this.pendingDepositMissionId);
    if (!mission) return;

    this.depositRedirectHandled = true;
    this.highlightMissionId = mission.id;
    this.pendingDepositMissionId = '';
    this.clearDepositQueryParam();

    setTimeout(() => {
      document.getElementById(`mission-${mission.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);

    if (mission.status === 'accepted' && !mission.deposit_paid) {
      this.snackBar.open(
        'Mission acceptée — déposez votre caution pour la démarrer',
        'OK',
        { duration: 6000 },
      );
      setTimeout(() => this.payDeposit(mission), 400);
    }
  }

  private h(): HttpHeaders {
    const token = this.authService.getToken();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadMissions(): void {
    this.missionService.getMyMissions('provider').subscribe({
      next: (missions) => {
        const activeStatuses = ['accepted', 'in_progress', 'submitted'];
        const doneStatuses = ['completed', 'cancelled', 'disputed'];
        this.activeMissions = missions.filter(m => activeStatuses.includes(m.status)) as Mission[];
        this.completedMissions = missions.filter(m => doneStatuses.includes(m.status)) as Mission[];
        this.tryHandleDepositRedirect();
      },
      error: () => this.snackBar.open('Erreur chargement missions', 'Fermer', { duration: 3000 }),
    });

    this.missionService.getMyApplications('provider').subscribe({
      next: (apps) => {
        this.pendingApplications = apps.filter(a => a.status === 'pending');
      },
      error: () => {},
    });
  }

  loadStats(): void {
    this.http.get<any>(`${this.apiUrl}/users/stats/`, { headers: this.h() }).subscribe({
      next: (res) => {
        this.stats = {
          total: res.total_missions || 0,
          active: res.active_missions || 0,
          completed: res.completed_missions || 0,
          earnings: res.total_earned || 0
        };
      }
    });
  }

  onTabChange(index: number): void {
    this.selectedTab = index;
    if (index === 0) this.loadMissions();
    if (index === 2) {
      this.missionService.getMyApplications('provider').subscribe({
        next: (apps) => { this.pendingApplications = apps.filter(a => a.status === 'pending'); },
      });
    }
  }

  statusTone(status: string): string {
    if (status === 'completed') return 'success';
    if (status === 'submitted') return 'info';
    if (['accepted', 'in_progress'].includes(status)) return 'active';
    if (['cancelled', 'disputed', 'expired'].includes(status)) return 'danger';
    return 'pending';
  }

  initials(first?: string, last?: string): string {
    return `${(first || '').charAt(0)}${(last || '').charAt(0)}`.toUpperCase() || '?';
  }

  statusClass(status: string): string {
    const map: Record<string, string> = {
      in_progress: 'dash-status--progress',
      submitted: 'dash-status--validate',
      accepted: 'dash-status--accepted',
      completed: 'dash-status--progress',
      cancelled: '',
      disputed: '',
    };
    return map[status] || '';
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      pending: 'En attente',
      funded: 'Financée',
      accepted: 'Acceptée',
      in_progress: 'En cours',
      submitted: 'Preuves soumises',
      completed: 'Terminée',
      cancelled: 'Annulée',
      expired: 'Expirée',
      disputed: 'Litige'
    };
    return labels[status] || status;
  }

  getTimeRemaining(mission: Mission | string | null | undefined): string {
    const m = typeof mission === 'string' || !mission ? null : mission;
    const deadline = typeof mission === 'string' ? mission : mission?.deadline;
    if (!deadline) return '';
    const status = (m?.status || '') as string;
    const terminalLabels: Record<string, string> = {
      completed: 'Terminée',
      cancelled: 'Annulée',
      expired: 'Expirée',
      disputed: 'Litige',
    };
    if (status in terminalLabels) return terminalLabels[status];
    const diff = new Date(deadline).getTime() - Date.now();
    if (diff < 0) return 'En retard';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 24) return `${hours}h restantes`;
    const days = Math.floor(hours / 24);
    return `${days}j restants`;
  }

  viewMissionDetails(mission: Mission): void {
    if (!mission?.id) {
      this.snackBar.open('Identifiant de mission manquant', 'Fermer', { duration: 3000 });
      return;
    }
    this.router.navigate(['/provider/missions', mission.id]);
  }

  viewMissionProofs(mission: Mission): void {
    if (!mission?.id) {
      this.snackBar.open('Identifiant de mission manquant', 'Fermer', { duration: 3000 });
      return;
    }
    this.router.navigate(['/provider/missions', mission.id], { queryParams: { section: 'proofs' } });
  }

  openMissionChat(mission: Mission): void {
    if (!mission?.id) return;
    this.router.navigate(['/provider/missions', mission.id], { queryParams: { section: 'chat' } });
  }

  payDeposit(mission: Mission): void {
    this.missionService.payDeposit(mission.id).subscribe({
      next: () => {
        mission.deposit_paid = true;
        this.snackBar.open('Caution déposée — mission démarrée', 'Fermer', { duration: 4000 });
        this.anchorProviderDepositOnChain(mission);
        this.loadMissions();
      },
      error: (e) => {
        const body = e.error;
        if (body?.required_deposit != null && body?.current_balance != null) {
          this.snackBar.open(
            `Solde insuffisant (${body.current_balance} FCFA). Alimentez via Mobile Money dans Caution.`,
            'Alimenter',
            { duration: 8000 },
          ).onAction().subscribe(() => this.router.navigate(['/provider/deposit']));
        } else {
          this.snackBar.open(body?.error || 'Erreur dépôt caution', 'Fermer', { duration: 5000 });
        }
        if (body?.deposit_expired) {
          this.loadMissions();
        }
      },
    });
  }

  private async anchorProviderDepositOnChain(mission: Mission): Promise<void> {
    if (!mission.mission_contract_id) return;

    try {
      const status = await lastValueFrom(this.blockchainService.getStatus());
      if (!status.blockchain_enabled && !status.escrow_address) return;

      if (!this.web3Service.getAddress()) {
        await this.web3Service.connectWallet();
      }

      const ethAmount = this.blockchainService.xofToTestEth(Number(mission.required_deposit) || 5000);
      const tx = await this.web3Service.acceptMissionOnChain(mission.mission_contract_id, ethAmount);
      const waitResult: any = await tx.wait();
      const receipt = waitResult?.receipt ?? waitResult;

      await lastValueFrom(this.blockchainService.recordProviderDeposit({
        mission_id: mission.id,
        tx_hash: tx.hash,
        block_number: receipt?.blockNumber,
        gas_used: receipt?.gasUsed ? Number(receipt.gasUsed) : undefined,
      }));

      this.snackBar.open('Caution ancrée sur Sepolia', 'Fermer', { duration: 4000 });
    } catch (err) {
      console.warn('Ancrage caution blockchain optionnel:', err);
    }
  }

  completeMission(mission: Mission): void {
    this.http.post(`${this.apiUrl}/missions/${mission.id}/complete/`, {}, { headers: this.h() }).subscribe({
      next: () => {
        this.snackBar.open('Mission finalisée avec succès !', 'Fermer', { duration: 3000 });
        this.loadMissions();
      },
      error: (err) => {
        const msg = err.error?.error || 'Erreur lors de la finalisation';
        this.snackBar.open(msg, 'Fermer', { duration: 4000 });
      }
    });
  }

  cancelApplication(appId: string): void {
    this.http.post(`${this.apiUrl}/missions/applications/${appId}/withdraw/`, {}, { headers: this.h() }).subscribe({
      next: () => {
        this.snackBar.open('Candidature annulée', 'Fermer', { duration: 3000 });
        this.pendingApplications = this.pendingApplications.filter(a => a.id !== appId);
      },
      error: () => this.snackBar.open('Erreur lors de l\'annulation', 'Fermer', { duration: 3000 })
    });
  }
}

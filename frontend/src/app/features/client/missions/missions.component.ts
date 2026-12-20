import { Component, OnInit, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatBadgeModule } from '@angular/material/badge';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { MissionService } from '../../../core/services/mission.service';
import { MarketService } from '../../../core/services/market.service';
import { mediaUrl } from '../../../core/utils/media-url';
import { MissionThumbComponent } from '../../../shared/components/premium/premium.components';
import { statusMeta } from '../../../core/utils/category-visual';

interface Mission {
  id: string;
  title: string;
  description: string;
  status: string;
  budget: number;
  currency: string;
  pickup_address: string;
  delivery_address: string;
  deadline: string;
  created_at: string;
  category?: { id: string; name: string; icon: string };
  category_name?: string;
  provider?: { id: string; first_name: string; last_name: string; profile_picture?: string };
  application_count?: number;
  applications_count?: number;
  expiry_decision_pending?: boolean;
  expiry_decision_due_at?: string;
}

@Component({
  selector: 'app-client-missions',
  standalone: true,
  imports: [
    CommonModule, RouterModule,
    MatButtonModule, MatIconModule,
    MatChipsModule, MatBadgeModule, MatProgressBarModule,
    MatMenuModule, MatSnackBarModule,
    MissionThumbComponent,
  ],
  template: `
    <div class="bt-page cm">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Missions</span>
          <h1>Mes missions</h1>
          <p *ngIf="!directPayment">Suivez vos missions publiées, du paiement en escrow jusqu'à la validation du travail.</p>
          <p *ngIf="directPayment">Suivez vos missions publiées, de la publication jusqu'à la validation du travail.</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn bt-btn--primary" routerLink="create"><mat-icon>add</mat-icon> Publier une mission</a>
        </div>
      </header>

      <section class="bt-kpis">
        <button type="button" class="bt-kpi cm-kpi" [class.is-on]="activeFilter === 'active'" (click)="setFilter('active')">
          <div class="bt-kpi__label"><span class="cm-ico" style="--c:#2F6BFF;--b:#EEF3FF"><mat-icon>bolt</mat-icon></span> En cours</div>
          <div class="bt-kpi__value">{{ getStatValue('active') }}</div>
          <div class="bt-kpi__hint">Prestataire au travail</div>
        </button>
        <button type="button" class="bt-kpi cm-kpi" [class.is-on]="activeFilter === 'pending'" (click)="setFilter('pending')">
          <div class="bt-kpi__label"><span class="cm-ico" style="--c:#F79009;--b:#FFF6E8"><mat-icon>schedule</mat-icon></span> En attente</div>
          <div class="bt-kpi__value">{{ getStatValue('pending') }}</div>
          <div class="bt-kpi__hint">Paiement ou prestataire à trouver</div>
        </button>
        <button type="button" class="bt-kpi cm-kpi" [class.is-on]="activeFilter === 'completed'" (click)="setFilter('completed')">
          <div class="bt-kpi__label"><span class="cm-ico" style="--c:#12B76A;--b:#ECFDF3"><mat-icon>check_circle</mat-icon></span> Terminées</div>
          <div class="bt-kpi__value">{{ getStatValue('completed') }}</div>
          <div class="bt-kpi__hint">Paiement libéré</div>
        </button>
        <button type="button" class="bt-kpi cm-kpi" [class.is-on]="activeFilter === 'all'" (click)="setFilter('all')">
          <div class="bt-kpi__label"><span class="cm-ico" style="--c:#0B1B3F;--b:#EEF1F6"><mat-icon>work_outline</mat-icon></span> Total</div>
          <div class="bt-kpi__value">{{ getStatValue('total') }}</div>
          <div class="bt-kpi__hint">Toutes vos missions</div>
        </button>
      </section>

      <div class="bt-chips cm-chips">
        <button type="button" [class.is-active]="activeFilter === 'all'" (click)="setFilter('all')">Toutes · {{ getCount('all') }}</button>
        <button type="button" [class.is-active]="activeFilter === 'active'" (click)="setFilter('active')">En cours · {{ getCount('active') }}</button>
        <button type="button" [class.is-active]="activeFilter === 'pending'" (click)="setFilter('pending')">En attente · {{ getCount('pending') }}</button>
        <button type="button" [class.is-active]="activeFilter === 'completed'" (click)="setFilter('completed')">Clôturées · {{ getCount('completed') }}</button>
      </div>

      <div class="bt-panel cm-list" *ngIf="loading">
        <div class="cm-skel" *ngFor="let i of [1,2,3]">
          <div class="bt-skeleton cm-skel__thumb"></div>
          <div class="cm-skel__lines"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
        </div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-panel cm-list" *ngIf="!isFilteredMissionsEmpty(); else empty">
          <article class="cm-row" *ngFor="let mission of filteredMissions" [attr.data-tone]="statusTone(mission.status)" (click)="viewMission(mission)">
            <div class="cm-alert" *ngIf="needsExpiryAttention(mission)" (click)="stopPropagation($event)">
              <mat-icon>warning_amber</mat-icon>
            <span>{{ getExpiryStripMessage(mission) }}</span>
              <button type="button" class="bt-btn bt-btn--sm" (click)="viewMission(mission, $event)">{{ getExpiryButtonText(mission) }}</button>
            </div>

            <div class="cm-body">
              <bt-mission-thumb [category]="getMissionCategory(mission)" [title]="mission.title" [size]="48"></bt-mission-thumb>

              <div class="cm-main">
                <div class="cm-title">
                  <h3>{{ getMissionTitle(mission) }}</h3>
                  <span class="bt-badge" [ngClass]="'bt-badge--' + statusTone(mission.status)">{{ getStatusLabel(mission.status) }}</span>
          </div>
                <div class="cm-meta">
                  <span *ngIf="getMissionCategory(mission)">{{ getMissionCategory(mission) }}</span>
                  <span *ngIf="hasDeadline(mission)" [class.is-late]="isDeadlineOverdue(mission)">
                    <mat-icon>event</mat-icon> {{ mission.deadline | date:'d MMM y' }}<ng-container *ngIf="isDeadlineOverdue(mission)"> · échéance dépassée</ng-container>
            </span>
                  <span *ngIf="hasPickupAddress(mission)"><mat-icon>place</mat-icon> {{ getPickupAddressTruncated(mission) }}</span>
                  <span *ngIf="hasDeliveryAddress(mission)"><mat-icon>flag</mat-icon> {{ getDeliveryAddressTruncated(mission) }}</span>
                  <span *ngIf="hasApplications(mission)" class="is-info"><mat-icon>group</mat-icon> {{ getApplicationsCount(mission) }} candidat{{ getApplicationsLabel(mission) }}</span>
            </div>
          </div>

              <div class="cm-who">
                <ng-container *ngIf="hasProvider(mission); else noProvider">
                  <img *ngIf="getProviderPicture(mission); else initials" [src]="getProviderPicture(mission)" [alt]="getProviderAlt(mission)" class="cm-avatar"
                    (error)="$any(mission).provider.profile_picture = null" />
                  <ng-template #initials><span class="cm-avatar cm-avatar--txt">{{ getProviderName(mission).charAt(0) }}</span></ng-template>
                  <span class="cm-who__txt"><strong>{{ getProviderName(mission) }}</strong><small>Prestataire</small></span>
                </ng-container>
                <ng-template #noProvider>
                  <span class="cm-avatar cm-avatar--empty"><mat-icon>person_search</mat-icon></span>
                  <span class="cm-who__txt"><strong class="is-muted">Pas encore assigné</strong><small>Recherche en cours</small></span>
              </ng-template>
              </div>

              <div class="cm-amount">
                <strong>{{ getMissionBudget(mission) | number:'1.0-0' }}</strong>
                <small>{{ getMissionCurrency(mission) }}</small>
              </div>

              <div class="cm-actions" (click)="stopPropagation($event)">
                <button type="button" class="cm-open" (click)="viewMission(mission, $event)">Ouvrir <mat-icon>arrow_forward</mat-icon></button>
                <button type="button" class="cm-more" [matMenuTriggerFor]="menu" aria-label="Plus d'actions"><mat-icon>more_horiz</mat-icon></button>
                <mat-menu #menu="matMenu" xPosition="before">
                  <button mat-menu-item type="button" (click)="viewMission(mission, $event)"><mat-icon>visibility</mat-icon><span>Voir le détail</span></button>
                  <button mat-menu-item *ngIf="isMissionSubmitted(mission)" (click)="validateMission(mission, $event)"><mat-icon>fact_check</mat-icon><span>Voir les preuves et valider</span></button>
                  <button mat-menu-item *ngIf="canCancel(mission)" (click)="cancelMission(mission, $event)"><mat-icon>cancel</mat-icon><span>Annuler la mission</span></button>
              </mat-menu>
            </div>
          </div>
        </article>
        </div>

        <ng-template #empty>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>work_outline</mat-icon></div>
              <strong>{{ activeFilter === 'all' ? 'Aucune mission pour le moment' : 'Aucune mission dans ce filtre' }}</strong>
              <p *ngIf="!directPayment">Publiez une mission : le paiement reste bloqué en escrow jusqu'à votre validation du travail.</p>
              <p *ngIf="directPayment">Publiez une mission gratuitement : vous payez le prestataire directement, une fois le travail terminé.</p>
              <a class="bt-btn bt-btn--primary" routerLink="create"><mat-icon>add</mat-icon> Publier une mission</a>
        </div>
      </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .cm { gap: 16px; }
    .cm-kpi { font: inherit; text-align: left; background: transparent; border: none; border-right: 1px solid var(--bt-border); cursor: pointer;
      &:last-child { border-right: none; }
      &:hover { background: #FAFBFC; }
      &.is-on { box-shadow: inset 0 -2px 0 var(--bt-blue); } }
    .cm-chips { margin-bottom: 0; align-self: flex-start; }

    .cm-list { padding: 0; overflow: hidden; }
    .cm-row { border-bottom: 1px solid var(--bt-border); cursor: pointer; transition: background var(--bt-fast) var(--bt-ease);
      &:last-child { border-bottom: none; }
      &:hover { background: #FAFBFC; } }
    .cm-alert { display: flex; align-items: center; gap: 10px; padding: 8px 18px; background: var(--bt-warning-soft);
      border-bottom: 1px solid var(--bt-warning-border); color: var(--bt-warning-strong); font-size: 12.5px; font-weight: 500;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      span { flex: 1; } }
    .cm-body { display: grid; grid-template-columns: auto minmax(0, 1fr) 200px 110px auto; align-items: center; gap: 16px; padding: 14px 18px; }
    .cm-main { min-width: 0; }
    .cm-title { display: flex; align-items: center; gap: 10px; min-width: 0;
      h3 { margin: 0; font-size: 14.5px; font-weight: 600; color: var(--bt-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .cm-meta { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 4px; font-size: 12.5px; color: var(--bt-muted);
      span { display: inline-flex; align-items: center; gap: 4px; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--bt-subtle); }
      .is-late { color: var(--bt-danger-strong); mat-icon { color: var(--bt-danger-strong); } }
      .is-info { color: var(--bt-blue-strong); font-weight: 600; mat-icon { color: var(--bt-blue); } } }
    .cm-who { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .cm-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
    .cm-avatar--txt { display: inline-flex; align-items: center; justify-content: center; background: var(--bt-navy-900); color: #fff; font-size: 12.5px; font-weight: 650; text-transform: uppercase; }
    .cm-avatar--empty { display: inline-flex; align-items: center; justify-content: center; background: var(--bt-surface-sunken); border: 1px dashed var(--bt-border-strong); color: var(--bt-subtle);
      mat-icon { font-size: 17px; width: 17px; height: 17px; } }
    .cm-who__txt { min-width: 0;
      strong { display: block; font-size: 13px; font-weight: 600; color: var(--bt-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      strong.is-muted { color: var(--bt-muted); font-weight: 500; }
      small { display: block; font-size: 12px; color: var(--bt-subtle); } }
    .cm-amount { text-align: right;
      strong { display: block; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
      small { font-size: 11.5px; color: var(--bt-subtle); } }
    .cm-actions { display: flex; align-items: center; gap: 4px; }
    .cm-more { width: 30px; height: 30px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--bt-muted); cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center;
      &:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); } }

    .cm-skel { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-bottom: 1px solid var(--bt-border); &:last-child { border-bottom: none; } }
    .cm-skel__thumb { width: 48px; height: 48px; border-radius: 12px; }
    .cm-skel__lines { flex: 1; display: flex; flex-direction: column; gap: 6px; .bt-skeleton { height: 10px; width: 40%; } .bt-skeleton + .bt-skeleton { width: 60%; } }

    /* Finitions : tons de statut, icônes KPI, bouton pilule */
    .cm-ico { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 8px; background: var(--b);
      mat-icon { color: var(--c); font-size: 16px !important; width: 16px !important; height: 16px !important; } }
    .cm-kpi .bt-kpi__value { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
    .cm-kpi.is-on { background: linear-gradient(180deg, #F5F8FF, #fff); }
    .cm-list { display: flex; flex-direction: column; gap: 10px; padding: 0; background: transparent; border: none; box-shadow: none; overflow: visible; }
    .cm-row { --tone: #98A2B3; position: relative; overflow: hidden; border: 1px solid rgba(11, 27, 63, 0.08) !important; border-radius: 16px; background: #fff;
      box-shadow: 0 10px 24px -22px rgba(11, 27, 63, 0.45); transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
      &::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--tone); }
      &:hover { background: #fff; transform: translateY(-2px); border-color: rgba(47, 107, 255, 0.25) !important; box-shadow: 0 18px 32px -24px rgba(11, 27, 63, 0.5); }
      &:hover .cm-open { background: var(--bt-blue, #2F6BFF); border-color: var(--bt-blue, #2F6BFF); color: #fff; }
      &:hover .cm-open mat-icon { transform: translateX(2px); }
      &[data-tone='info'] { --tone: #2F6BFF; } &[data-tone='warning'] { --tone: #F79009; }
      &[data-tone='success'] { --tone: #12B76A; } &[data-tone='danger'] { --tone: #F04438; } }
    .cm-body { padding: 14px 18px 14px 22px; }
    .cm-title h3 { font-size: 15px; font-weight: 700; }
    .cm-amount { padding: 6px 10px; border-radius: 10px; background: #F5F7FB;
      strong { font-size: 15px; font-weight: 800; } }
    .cm-open { display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 12px; border-radius: 999px;
      border: 1px solid rgba(47, 107, 255, 0.3); background: #fff; color: var(--bt-blue, #2F6BFF);
      font: inherit; font-size: 12.5px; font-weight: 650; cursor: pointer; transition: background 0.15s, color 0.15s;
      mat-icon { font-size: 15px; width: 15px; height: 15px; transition: transform 0.15s; } }
    .cm-alert { padding-left: 22px; }

    @media (max-width: 1100px) {
      .cm-body { grid-template-columns: auto minmax(0, 1fr) 110px auto; }
      .cm-who { display: none; }
    }
    @media (max-width: 640px) {
      .cm-body { grid-template-columns: auto minmax(0, 1fr); }
      .cm-amount { grid-column: 2; text-align: left; }
      .cm-actions { grid-column: 1 / -1; justify-content: flex-end; }
      .cm-kpi { border-right: none; }
    }
  `]
})
export class ClientMissionsComponent implements OnInit {
  private ui = inject(UiDialogService);
  private apiUrl = environment.apiUrl;
  missions: Mission[] = [];
  loading = true;
  activeFilter = 'all';

  stats = [
    { key: 'total', icon: 'assignment', label: 'Total', value: 0, color: '#2F6BFF', filter: 'all' },
    { key: 'active', icon: 'pending_actions', label: 'En cours', value: 0, color: '#2F6BFF', filter: 'active' },
    { key: 'pending', icon: 'schedule', label: 'En attente', value: 0, color: '#F79009', filter: 'pending' },
    { key: 'completed', icon: 'check_circle', label: 'Terminées', value: 0, color: '#12B76A', filter: 'completed' }
  ];

  constructor(
    private http: HttpClient,
    private router: Router,
    private snackBar: MatSnackBar,
    private missionService: MissionService,
    private market: MarketService,
  ) {}

  directPayment = false;

  ngOnInit(): void {
    this.market.isDirectPayment().subscribe((direct) => { this.directPayment = direct; });
    this.loadMissions();
  }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  loadMissions(): void {
    this.loading = true;
    this.missionService.getMyMissions('client').subscribe({
      next: (missions) => {
        this.missions = missions as Mission[];
        this.updateStats();
        this.loading = false;
      },
      error: () => {
        this.snackBar.open('Erreur chargement missions', 'Fermer', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  get filteredMissions(): Mission[] {
    switch (this.activeFilter) {
      case 'active':
        return this.missions.filter(m => ['accepted', 'in_progress', 'submitted'].includes(m.status));
      case 'pending':
        return this.missions.filter(m => ['draft', 'pending', 'funded'].includes(m.status));
      case 'completed':
        return this.missions.filter(m => ['completed', 'cancelled', 'expired'].includes(m.status));
      default:
        return this.missions;
    }
  }

  setFilter(filter: string): void {
    this.activeFilter = filter;
  }

  getCount(filter: string): number {
    switch (filter) {
      case 'active':
        return this.missions.filter(m => ['accepted', 'in_progress', 'submitted'].includes(m.status)).length;
      case 'pending':
        return this.missions.filter(m => ['draft', 'pending', 'funded'].includes(m.status)).length;
      case 'completed':
        return this.missions.filter(m => ['completed', 'cancelled', 'expired'].includes(m.status)).length;
      default:
        return this.missions.length;
    }
  }

  updateStats(): void {
    this.stats[0].value = this.missions.length;
    this.stats[1].value = this.missions.filter(m => ['accepted', 'in_progress', 'submitted'].includes(m.status)).length;
    this.stats[2].value = this.missions.filter(m => ['draft', 'pending', 'funded'].includes(m.status)).length;
    this.stats[3].value = this.missions.filter(m => ['completed'].includes(m.status)).length;
  }

  getStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      draft: 'edit',
      pending: 'schedule',
      funded: 'account_balance',
      accepted: 'person',
      in_progress: 'local_shipping',
      submitted: 'task',
      completed: 'check_circle',
      cancelled: 'cancel',
      expired: 'event_busy',
      disputed: 'gavel'
    };
    return icons[status] || 'help';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      draft: 'Brouillon',
      pending: 'En attente',
      funded: this.directPayment ? 'Publiée' : 'Financée',
      accepted: 'Acceptée',
      in_progress: 'En cours',
      submitted: 'Preuves soumises',
      completed: 'Terminée',
      cancelled: 'Annulée',
      expired: 'Expirée',
      disputed: 'En litige'
    };
    return labels[status] || status;
  }

  statusTone(status: string): string {
    return statusMeta(status).tone;
  }

  viewMission(mission: Mission, event?: Event): void {
    event?.stopPropagation();
    this.router.navigate(['/client/missions', mission.id]);
  }

  canCancel(mission: Mission): boolean {
    return ['draft', 'pending', 'funded'].includes(mission.status);
  }

  isDeadlineOverdue(mission: Mission): boolean {
    if (!mission.deadline) return false;
    if (['completed', 'cancelled', 'expired', 'disputed'].includes(mission.status)) return false;
    return new Date(mission.deadline).getTime() < Date.now();
  }

  needsExpiryAttention(mission: Mission): boolean {
    if (mission.status === 'expired') return true;
    if (mission.expiry_decision_pending) return true;
    if (mission.status === 'accepted' && mission.provider && this.isDeadlineOverdue(mission)) return true;
    if (mission.status === 'funded' && !mission.provider && this.isDeadlineOverdue(mission)) return true;
    return false;
  }

  getExpiryStripMessage(mission: Mission): string {
    if (mission.status === 'expired') return 'Mission expirée — fonds remboursés';
    if (mission.status === 'funded' && !mission.provider) {
      return 'Échéance dépassée — remboursement en cours';
    }
    return 'Échéance dépassée — décision requise';
  }

  async cancelMission(mission: Mission, event: Event): Promise<void> {
    event.stopPropagation();
    if (!(await this.ui.confirm('Annuler cette mission ?', { danger: true }))) return;
    
    this.http.post(`${this.apiUrl}/missions/${mission.id}/cancel/`, {}, { headers: this.h() }).subscribe({
      next: () => {
        mission.status = 'cancelled';
        this.updateStats();
        this.snackBar.open('Mission annulée', 'Fermer', { duration: 3000 });
      },
      error: () => this.snackBar.open('Erreur annulation', 'Fermer', { duration: 3000 })
    });
  }

  validateMission(mission: Mission, event: Event): void {
    event.stopPropagation();
    // Le client doit voir les preuves avant de valider le paiement
    this.router.navigate(['/client/missions', mission.id], { queryParams: { section: 'proofs' } });
  }

  stopPropagation(event: Event): void {
    event.stopPropagation();
  }

  // Helper methods for template bindings
  getProviderPicture(mission: Mission): string | null {
    return mediaUrl(mission.provider?.profile_picture || null);
  }

  getProviderAlt(mission: Mission): string {
    return mission.provider?.first_name || 'Prestataire';
  }

  getProviderName(mission: Mission): string {
    return `${mission.provider?.first_name || ''} ${mission.provider?.last_name || ''}`;
  }

  getApplicationsCount(mission: Mission): number {
    return mission.applications_count || mission.application_count || 0;
  }

  getApplicationsLabel(mission: Mission): string {
    const count = this.getApplicationsCount(mission);
    return count > 1 ? 's' : '';
  }

  // Helper methods for template bindings to avoid || operator
  getMissionTitle(mission: Mission): string {
    return mission.title ? mission.title : 'Sans titre';
  }

  getMissionCategory(mission: Mission): string {
    return mission.category_name ? mission.category_name : '';
  }

  getMissionCurrency(mission: Mission): string {
    return mission.currency ? mission.currency : 'XOF';
  }

  hasApplications(mission: Mission): boolean {
    return (mission.applications_count || 0) > 0 || (mission.application_count || 0) > 0;
  }

  hasPickupAddress(mission: Mission): boolean {
    return mission.pickup_address ? true : false;
  }

  hasDeliveryAddress(mission: Mission): boolean {
    return mission.delivery_address ? true : false;
  }

  hasDeadline(mission: Mission): boolean {
    return mission.deadline ? true : false;
  }

  hasDescription(mission: Mission): boolean {
    return mission.description ? true : false;
  }

  getDescriptionTruncated(mission: Mission): string {
    if (!mission.description) return '';
    return mission.description.length > 120 ? mission.description.slice(0, 120) + '...' : mission.description;
  }

  getPickupAddress(mission: Mission): string {
    return mission.pickup_address ? mission.pickup_address : '';
  }

  getDeliveryAddress(mission: Mission): string {
    return mission.delivery_address ? mission.delivery_address : '';
  }

  isMissionExpired(mission: Mission): boolean {
    return mission.status === 'expired';
  }

  getExpiryButtonText(mission: Mission): string {
    return mission.status === 'expired' ? 'Voir' : 'Décider';
  }

  getMissionBudget(mission: Mission): number {
    return mission.budget ? mission.budget : 0;
  }

  getPickupAddressTruncated(mission: Mission): string {
    if (!mission.pickup_address) return '';
    return mission.pickup_address.length > 35 ? mission.pickup_address.slice(0, 35) + '...' : mission.pickup_address;
  }

  getDeliveryAddressTruncated(mission: Mission): string {
    if (!mission.delivery_address) return '';
    return mission.delivery_address.length > 35 ? mission.delivery_address.slice(0, 35) + '...' : mission.delivery_address;
  }

  hasBothAddresses(mission: Mission): boolean {
    return mission.pickup_address && mission.delivery_address ? true : false;
  }

  hasProvider(mission: Mission): boolean {
    return mission.provider ? true : false;
  }

  hasNoProvider(mission: Mission): boolean {
    return mission.provider ? false : true;
  }

  isMissionSubmitted(mission: Mission): boolean {
    return mission.status === 'submitted';
  }

  isFilteredMissionsEmpty(): boolean {
    return this.filteredMissions.length === 0;
  }

  // Helper methods for stats
  getStatValue(key: string): number {
    const stat = this.stats.find(s => s.key === key);
    return stat ? stat.value : 0;
  }

  hasAnyAddress(mission: Mission): boolean {
    return this.hasPickupAddress(mission) || this.hasDeliveryAddress(mission);
  }
}

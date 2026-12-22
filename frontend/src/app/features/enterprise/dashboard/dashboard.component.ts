import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  EnterpriseService,
  EnterpriseMission,
} from '../../../core/services/enterprise.service';
import { statusMeta } from '../../../core/utils/category-visual';
import { formatXOF } from '../../../core/constants/africa.constants';
import { MissionThumbComponent } from '../../../shared/components/premium/premium.components';

@Component({
  selector: 'app-enterprise-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MissionThumbComponent,
  ],
  template: `
    <div class="bt-dash">
      <ng-container *ngIf="loading">
        <div class="bt-dash__full">
          <div class="bt-skeleton" style="height: 28px; width: 280px"></div>
          <div class="bt-skeleton" style="height: 14px; width: 360px; margin-top: 10px"></div>
          <div class="bt-skeleton" style="height: 96px; margin-top: 24px; border-radius: 14px"></div>
          <div class="bt-skeleton" style="height: 280px; margin-top: 20px; border-radius: 14px"></div>
        </div>
      </ng-container>

      <ng-container *ngIf="!loading">
        <header class="bt-greet bt-dash__full">
          <div>
            <div class="org">
              <span class="org__logo">{{ (companyName || 'E').slice(0, 1) }}</span>
              <span class="bt-badge bt-badge--navy is-plain">Business</span>
            </div>
            <h1>{{ companyName || 'Mon entreprise' }}</h1>
            <p>{{ employeeCount }} collaborateur(s) · {{ totalMissions }} mission(s) au total</p>
          </div>
          <div class="bt-greet__actions">
            <a class="bt-btn" routerLink="/enterprise/analytics"><mat-icon>insights</mat-icon> Rapports</a>
            <a class="bt-btn" routerLink="/enterprise/employees"><mat-icon>group_add</mat-icon> Collaborateurs</a>
            <a class="bt-btn bt-btn--primary" routerLink="/enterprise/missions/create"><mat-icon>add</mat-icon> Publier une mission</a>
          </div>
        </header>

        <div class="bt-kpis bt-dash__full">
          <a class="bt-kpi" routerLink="/enterprise/missions">
            <div class="bt-kpi__label"><mat-icon>bolt</mat-icon> Interventions actives</div>
            <div class="bt-kpi__value">{{ activeMissions }}</div>
            <div class="bt-kpi__hint">{{ completedToday }} terminée(s) aujourd'hui</div>
          </a>
          <a class="bt-kpi" routerLink="/enterprise/tracking">
            <div class="bt-kpi__label"><mat-icon>group</mat-icon> Agents disponibles</div>
            <div class="bt-kpi__value">{{ availableAgents }}<small>/ {{ employeeCount }}</small></div>
            <div class="bt-kpi__hint">{{ busyAgents }} en intervention</div>
          </a>
          <a class="bt-kpi" routerLink="/enterprise/finances">
            <div class="bt-kpi__label"><mat-icon>receipt_long</mat-icon> Dépenses du mois</div>
            <div class="bt-kpi__value">{{ xof(monthlyRevenue) }}</div>
            <div class="bt-kpi__hint">{{ paymentDirect ? 'Missions confiées, payées directement' : 'Missions financées en escrow' }}</div>
          </a>
          <a class="bt-kpi" routerLink="/enterprise/deposit" *ngIf="!paymentDirect">
            <div class="bt-kpi__label"><mat-icon>shield</mat-icon> Solde de caution</div>
            <div class="bt-kpi__value">{{ xof(depositBalance) }}</div>
            <div class="bt-kpi__hint">Disponible pour accepter des missions</div>
          </a>
          <a class="bt-kpi" routerLink="/enterprise/subscription" *ngIf="paymentDirect">
            <div class="bt-kpi__label"><mat-icon>star</mat-icon> Abonnement</div>
            <div class="bt-kpi__value">Entreprise</div>
            <div class="bt-kpi__hint">Candidatures illimitées et mises en avant</div>
          </a>
        </div>

        <div class="bt-dash__main">
          <section>
            <div class="bt-section-head">
              <h2>Interventions en cours</h2>
              <a routerLink="/enterprise/missions">Toutes les missions <mat-icon>chevron_right</mat-icon></a>
            </div>

            <div class="bt-table-wrap" *ngIf="activeMissionsList.length; else noMissions">
              <table class="bt-table">
                <thead>
                  <tr>
                    <th>Mission</th>
                    <th class="hide-sm">Trajet</th>
                    <th class="hide-sm">Intervenant</th>
                    <th>Statut</th>
                    <th class="is-num">Montant</th>
                    <th aria-label="Actions"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let mission of activeMissionsList" class="row" (click)="openMission(mission)">
                    <td>
                      <div class="cell-mission">
                        <bt-mission-thumb [title]="mission.title" [size]="32"></bt-mission-thumb>
                        <span>{{ mission.title }}</span>
                      </div>
                    </td>
                    <td class="hide-sm muted">{{ mission.client }} → {{ mission.currentLocation }}</td>
                    <td class="hide-sm">
                      <span class="agent">
                        <span class="agent__avatar">{{ mission.employee.initials }}</span>
                        {{ mission.employee.name }}
                      </span>
                    </td>
                    <td><span class="bt-badge bt-badge--{{ meta(mission.status).tone }}">{{ meta(mission.status).label }}</span></td>
                    <td class="is-num">{{ xof(mission.budget) }}</td>
                    <td class="actions" (click)="$event.stopPropagation()">
                      <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" [matMenuTriggerFor]="menu" aria-label="Actions">
                        <mat-icon>more_horiz</mat-icon>
                      </button>
                      <mat-menu #menu="matMenu" xPosition="before">
                        <button mat-menu-item (click)="openMission(mission)"><mat-icon>open_in_new</mat-icon> Ouvrir</button>
                        <button mat-menu-item (click)="trackMission(mission)"><mat-icon>near_me</mat-icon> Suivre sur la carte</button>
                        <button mat-menu-item (click)="reassignMission(mission)"><mat-icon>swap_horiz</mat-icon> Réassigner</button>
                      </mat-menu>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #noMissions>
              <div class="bt-panel">
                <div class="bt-empty">
                  <div class="bt-empty__icon"><mat-icon>inventory_2</mat-icon></div>
                  <strong>Aucune intervention en cours</strong>
                  <p>Publiez une mission ou consultez le marché des missions ouvertes aux entreprises.</p>
                  <div style="display: flex; gap: 8px; margin-top: 8px">
                    <a class="bt-btn" routerLink="/enterprise/missions/available">Marché des missions</a>
                    <a class="bt-btn bt-btn--primary" routerLink="/enterprise/missions/create">Publier une mission</a>
                  </div>
                </div>
              </div>
            </ng-template>
          </section>

          <nav class="bt-quick" aria-label="Raccourcis">
            <a routerLink="/enterprise/teams"><mat-icon>groups</mat-icon> Équipes</a>
            <a routerLink="/enterprise/payroll"><mat-icon>request_quote</mat-icon> Rémunérations</a>
            <a routerLink="/enterprise/solicitations"><mat-icon>move_to_inbox</mat-icon> Sollicitations</a>
            <a routerLink="/enterprise/appels"><mat-icon>campaign</mat-icon> Recrutement</a>
          </nav>
        </div>

        <aside class="bt-dash__side">
          <div class="bt-panel">
            <div class="bt-section-head">
              <h2>Disponibilité des équipes</h2>
              <a routerLink="/enterprise/tracking">Carte <mat-icon>chevron_right</mat-icon></a>
            </div>
            <div class="avail-bar" *ngIf="activeAgents.length" aria-hidden="true">
              <i class="is-on" [style.flex]="availableAgents || 0"></i>
              <i class="is-busy" [style.flex]="busyAgents || 0"></i>
              <i class="is-off" [style.flex]="otherAgents || 0"></i>
            </div>
            <div class="avail-legend" *ngIf="activeAgents.length">
              <span><span class="bt-dot is-on"></span> {{ availableAgents }} disponible(s)</span>
              <span><span class="bt-dot is-busy"></span> {{ busyAgents }} occupé(s)</span>
            </div>
            <ng-container *ngIf="activeAgents.length; else noAgents">
              <div class="bt-person" *ngFor="let agent of activeAgents">
                <span class="bt-avatar">{{ agent.name.slice(0, 2) }}</span>
                <div class="bt-person__body">
                  <strong>{{ agent.name }}</strong>
                  <small>{{ getStatusLabel(agent.status) }}</small>
                </div>
                <span class="bt-dot" [class.is-on]="agent.status === 'available' || agent.status === 'active'"
                      [class.is-busy]="agent.status === 'busy'"></span>
              </div>
            </ng-container>
            <ng-template #noAgents>
              <p class="empty">Aucun agent suivi pour l'instant. Invitez vos collaborateurs pour piloter leurs interventions.</p>
            </ng-template>
          </div>

          <div class="bt-panel">
            <div class="bt-section-head">
              <h2>Meilleurs collaborateurs</h2>
              <a routerLink="/enterprise/employees">Tous <mat-icon>chevron_right</mat-icon></a>
            </div>
            <ng-container *ngIf="topEmployees.length; else noEmp">
              <div class="bt-person" *ngFor="let emp of topEmployees">
                <span class="rank">{{ emp.rank }}</span>
                <span class="bt-avatar">{{ emp.initials }}</span>
                <div class="bt-person__body">
                  <strong>{{ emp.name }}</strong>
                  <small>{{ emp.missions }} mission(s) terminée(s)</small>
                </div>
              </div>
            </ng-container>
            <ng-template #noEmp><p class="empty">Ajoutez des collaborateurs pour suivre leurs performances.</p></ng-template>
          </div>

          <div class="bt-panel" *ngIf="alerts.length">
            <h3 class="bt-panel__title">Activité</h3>
            <div class="bt-person" *ngFor="let alert of alerts">
              <span class="bt-avatar"><mat-icon style="font-size: 18px; width: 18px; height: 18px">{{ alert.icon }}</mat-icon></span>
              <div class="bt-person__body">
                <strong style="white-space: normal">{{ alert.message }}</strong>
                <small>{{ alert.time }}</small>
              </div>
            </div>
          </div>
        </aside>
      </ng-container>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .org { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
    .org__logo {
      width: 28px; height: 28px; border-radius: 8px; background: var(--bt-navy-900); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; font-weight: 650; font-size: 13px; text-transform: uppercase;
    }

    .row { cursor: pointer; }
    .cell-mission { display: flex; align-items: center; gap: 10px; min-width: 0; font-weight: 600; color: var(--bt-ink); }
    .cell-mission span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
    .muted { color: var(--bt-muted) !important; white-space: nowrap; }
    .agent { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
    .agent__avatar {
      width: 22px; height: 22px; border-radius: 50%; background: var(--bt-blue-soft); color: var(--bt-navy-900);
      font-size: 10px; font-weight: 650; display: inline-flex; align-items: center; justify-content: center;
    }
    .actions { width: 44px; text-align: right; }

    .avail-bar { display: flex; gap: 3px; height: 8px; margin: 2px 0 10px; }
    .avail-bar i { display: block; border-radius: 999px; min-width: 0; }
    .avail-bar .is-on { background: var(--bt-success); }
    .avail-bar .is-busy { background: var(--bt-warning); }
    .avail-bar .is-off { background: #E6E8EE; }
    .avail-legend { display: flex; gap: 16px; font-size: 12.5px; color: var(--bt-muted); margin-bottom: 6px;
      span { display: inline-flex; align-items: center; gap: 6px; } }

    .rank { width: 18px; text-align: center; font-size: 12px; font-weight: 650; color: var(--bt-subtle); font-variant-numeric: tabular-nums; }
    .empty { margin: 0; padding: 8px 0; color: var(--bt-muted); font-size: 13px; }

    @media (max-width: 760px) {
      .hide-sm { display: none; }
    }
  `],
})
export class EnterpriseDashboardComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  loading = true;
  companyName = '';
  employeeCount = 0;
  totalMissions = 0;
  currency = 'XOF';

  activeMissions = 0;
  completedToday = 0;
  monthlyRevenue = 0;
  depositBalance = 0;

  activeAgents: { name: string; status: string }[] = [];
  availableAgents = 0;
  busyAgents = 0;
  otherAgents = 0;
  activeMissionsList: any[] = [];
  topEmployees: { rank: number; name: string; initials: string; missions: number }[] = [];
  alerts: { type: string; icon: string; message: string; time: string }[] = [];

  constructor(
    private enterpriseService: EnterpriseService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    forkJoin({
      profile: this.enterpriseService.getProfile(),
      analytics: this.enterpriseService.getAnalytics(),
      missions: this.enterpriseService.getMissions(),
      employees: this.enterpriseService.getEmployees(),
      availability: this.enterpriseService.getAvailability(),
    }).subscribe({
      next: ({ profile, analytics, missions, employees, availability }) => {
        this.companyName = profile.company_name;
        this.depositBalance = Number(profile.deposit_balance ?? 0);
        this.employeeCount = analytics.employees_count ?? employees.length;
        this.totalMissions = analytics.missions_total ?? missions.length;
        this.activeMissions = analytics.missions_active ?? 0;
        this.completedToday = analytics.missions_completed_today ?? 0;
        this.monthlyRevenue = analytics.spent_this_month ?? 0;

        const activeStatuses = ['accepted', 'in_progress', 'submitted'];
        this.activeMissionsList = missions
          .filter((m) => activeStatuses.includes(m.status))
          .slice(0, 8)
          .map((m) => this.mapMissionRow(m));

        this.topEmployees = [...employees]
          .sort((a, b) => b.missions_completed - a.missions_completed)
          .slice(0, 5)
          .map((e, i) => ({
            rank: i + 1,
            name: `${e.first_name} ${e.last_name}`,
            initials: `${(e.first_name || '?')[0]}${(e.last_name || '?')[0]}`.toUpperCase(),
            missions: e.missions_completed,
          }));

        this.activeAgents = availability.slice(0, 8).map((a) => ({
          name: a.employee_name || 'Agent',
          status: a.status || 'available',
        }));
        this.availableAgents = availability.filter((a) => a.status === 'available').length;
        this.busyAgents = availability.filter((a) => a.status === 'busy' || a.status === 'active').length;
        this.otherAgents = Math.max(0, availability.length - this.availableAgents - this.busyAgents);

        if (!this.activeMissionsList.length && analytics.missions_completed > 0) {
          this.alerts = [{
            type: 'info',
            icon: 'check_circle',
            message: `${analytics.missions_completed} mission(s) terminée(s) au total`,
            time: 'Depuis la création du compte',
          }];
        }

        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  private mapMissionRow(m: EnterpriseMission) {
    const name = (m as any).provider_name || 'Non assigné';
    return {
      id: m.id,
      title: m.title,
      client: m.pickup_city || 'Départ',
      employee: {
        name,
        initials: name.split(' ').map((p: string) => p[0] || '').join('').slice(0, 2).toUpperCase(),
      },
      status: m.status,
      currentLocation: m.delivery_city || '—',
      budget: Number(m.budget || 0),
    };
  }

  meta(status: string) {
    return statusMeta(status);
  }

  xof(v: number): string {
    return formatXOF(Number(v || 0));
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      active: 'En mission',
      busy: 'Occupé',
      available: 'Disponible',
      offline: 'Hors ligne',
      off_duty: 'Hors service',
      on_leave: 'En congé',
    };
    return labels[status] || status;
  }

  getMissionStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      in_progress: 'En cours',
      accepted: 'Acceptée',
      submitted: 'Soumise',
      assigned: 'Assignée',
    };
    return labels[status] || status;
  }

  openMission(mission: { id: string }): void {
    this.router.navigate(['/enterprise/missions', mission.id]);
  }

  trackMission(_mission: any): void {
    this.router.navigate(['/enterprise/tracking']);
  }

  reassignMission(_mission: any): void {
    this.router.navigate(['/enterprise/missions']);
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { AuthService, User } from '../../../core/services/auth.service';
import { AdminService, AdminStats, AdminActivity, AdminFinances, MarketplaceStats } from '../../../core/services/admin.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface DirectRevenue {
  revenue_month: number;
  revenue_total: number;
  active_subscriptions: number;
  purchases_pending: number;
  reports_open: number;
}
import { DonutChartComponent, DonutSlice } from '../../../shared/components/premium/premium.components';

interface QueueItem {
  label: string;
  hint: string;
  count: number;
  icon: string;
  tone: 'warning' | 'danger' | 'info';
  link: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, FormsModule, DonutChartComponent],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Console d'administration</span>
          <h1>Vue d'ensemble</h1>
          <p>{{ today | date: 'EEEE d MMMM y' }} · Bonjour {{ (currentUser$ | async)?.first_name || '' }}</p>
        </div>
        <div class="bt-page-head__actions">
          <form class="bt-search" (submit)="$event.preventDefault(); onSearch()" role="search">
            <mat-icon>search</mat-icon>
            <input type="text" [(ngModel)]="searchQuery" name="q" placeholder="Rechercher un utilisateur…" aria-label="Rechercher un utilisateur" />
          </form>
          </div>
      </header>

      <div class="bt-banner is-alert" *ngIf="finances?.sandbox_mode">
        <div class="bt-banner__icon"><mat-icon>science</mat-icon></div>
        <div>
          <strong>Paiements en mode test</strong>
          <span>Les encaissements Mobile Money sont simulés : aucun fonds réel ne circule sur la plateforme.</span>
        </div>
      </div>

      <!-- Indicateurs d'activité -->
      <div class="bt-kpis" *ngIf="!loading; else kpiSkeleton">
        <a class="bt-kpi" routerLink="/admin/users">
          <div class="bt-kpi__label"><mat-icon>group</mat-icon> Utilisateurs</div>
          <div class="bt-kpi__value">{{ stats.total_users | number }}</div>
          <div class="bt-kpi__hint">{{ stats.total_clients }} clients · {{ stats.total_providers }} prestataires · {{ stats.total_enterprises }} entreprises</div>
        </a>
        <a class="bt-kpi" routerLink="/admin/missions">
          <div class="bt-kpi__label"><mat-icon>inventory_2</mat-icon> Missions</div>
          <div class="bt-kpi__value">{{ stats.total_missions | number }}</div>
          <div class="bt-kpi__hint">{{ stats.active_missions }} actives · {{ stats.completed_missions }} terminées</div>
        </a>
        <a class="bt-kpi" routerLink="/admin/kyc">
          <div class="bt-kpi__label"><mat-icon>verified_user</mat-icon> KYC en attente</div>
          <div class="bt-kpi__value">{{ stats.pending_kyc }}</div>
          <div class="bt-kpi__hint">Identités à vérifier</div>
        </a>
        <a class="bt-kpi" routerLink="/admin/disputes">
          <div class="bt-kpi__label"><mat-icon>gavel</mat-icon> Litiges ouverts</div>
          <div class="bt-kpi__value">{{ stats.pending_disputes }}</div>
          <div class="bt-kpi__hint">{{ paymentDirect ? 'Dossiers à examiner' : 'Paiements suspendus' }}</div>
        </a>
      </div>
      <ng-template #kpiSkeleton>
        <div class="bt-skeleton" style="height: 92px; border-radius: 14px"></div>
      </ng-template>

      <div class="grid">
        <!-- Fonds sous gestion -->
        <section class="bt-panel funds" *ngIf="paymentDirect && revenue" aria-labelledby="revenue-title">
          <div class="funds__head">
            <div>
              <span class="funds__label" id="revenue-title">Revenus du mois (abonnements et mises en avant)</span>
              <div class="funds__total">{{ xof(revenue.revenue_month) }}</div>
            </div>
            <a class="bt-btn bt-btn--sm" routerLink="/admin/reports">Signalements <mat-icon>chevron_right</mat-icon></a>
          </div>
          <dl class="funds__rows">
            <div><dt>Revenus depuis le lancement</dt><dd>{{ xof(revenue.revenue_total) }}</dd></div>
            <div><dt>Abonnés actifs</dt><dd>{{ revenue.active_subscriptions }}</dd></div>
            <div><dt>Paiements en attente</dt><dd>{{ revenue.purchases_pending }}</dd></div>
            <div><dt>Signalements à traiter</dt><dd>{{ revenue.reports_open }}</dd></div>
          </dl>
        </section>
        <ng-container *ngIf="!paymentDirect">
        <section class="bt-panel funds" *ngIf="finances; else financesEmpty" aria-labelledby="funds-title">
          <div class="funds__head">
            <div>
              <span class="funds__label" id="funds-title">Fonds bloqués sur la plateforme</span>
              <div class="funds__total">{{ xof(finances.total_funds_blocked) }}</div>
            </div>
            <a class="bt-btn bt-btn--sm" routerLink="/admin/blockchain">Journal escrow <mat-icon>chevron_right</mat-icon></a>
          </div>

          <div class="funds__bar" aria-hidden="true">
            <i class="is-escrow" [style.flex]="num(finances.escrow_locked) || 0"></i>
            <i class="is-provider" [style.flex]="num(finances.provider_deposits_locked) || 0"></i>
            <i class="is-enterprise" [style.flex]="num(finances.enterprise_deposits_locked) || 0"></i>
          </div>

          <dl class="funds__rows">
            <div><dt><i class="is-escrow"></i> Escrow des missions</dt><dd>{{ xof(finances.escrow_locked) }}</dd></div>
            <div><dt><i class="is-provider"></i> Cautions prestataires bloquées</dt><dd>{{ xof(finances.provider_deposits_locked) }}</dd></div>
            <div><dt><i class="is-enterprise"></i> Cautions entreprises bloquées</dt><dd>{{ xof(finances.enterprise_deposits_locked) }}</dd></div>
          </dl>

          <div class="funds__meta">
            <div>
              <span>Volume encaissé ce mois</span>
              <strong>{{ xof(finances.payment_volume_this_month) }}</strong>
            </div>
            <div>
              <span>Commissions ce mois</span>
              <strong>{{ xof(finances.platform_fees_this_month) }}</strong>
            </div>
            <div>
              <span>Commissions cumulées</span>
              <strong>{{ xof(finances.platform_fees_total) }}</strong>
        </div>
          </div>
        </section>
        </ng-container>
        <ng-template #financesEmpty>
          <section class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>account_balance</mat-icon></div>
              <strong>Données financières indisponibles</strong>
              <p>L'API de statistiques n'a pas renvoyé de données financières.</p>
        </div>
          </section>
        </ng-template>

        <!-- File de traitement -->
        <section class="bt-panel queue" aria-labelledby="queue-title">
          <div class="bt-section-head">
            <h2 id="queue-title">À traiter</h2>
          </div>
          <a class="queue__row" *ngFor="let q of queue" [routerLink]="q.link" [class.is-zero]="!q.count">
            <span class="queue__icon" [attr.data-tone]="q.count ? q.tone : 'neutral'"><mat-icon>{{ q.icon }}</mat-icon></span>
            <span class="queue__body">
              <strong>{{ q.label }}</strong>
              <small>{{ q.hint }}</small>
            </span>
            <span class="queue__count">{{ q.count }}</span>
            <mat-icon class="queue__chev">chevron_right</mat-icon>
          </a>
        </section>
      </div>

      <section class="bt-panel" *ngIf="marketplace" aria-labelledby="mkt-title">
        <div class="bt-section-head">
          <h2 id="mkt-title">Marketplace 2.0</h2>
        </div>
        <div class="bt-kpis" style="margin:0">
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>storefront</mat-icon> Catalogue</div>
            <div class="bt-kpi__value">{{ marketplace.catalog_services_active }}</div>
            <div class="bt-kpi__hint">{{ marketplace.catalog_services_total }} services au total</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>local_offer</mat-icon> Offres ouvertes</div>
            <div class="bt-kpi__value">{{ marketplace.offers_open }}</div>
            <div class="bt-kpi__hint">{{ marketplace.offers_accepted }} acceptées</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>handshake</mat-icon> Négociations</div>
            <div class="bt-kpi__value">{{ marketplace.negotiations_open }}</div>
            <div class="bt-kpi__hint">{{ marketplace.agreements_total }} accords formalisés</div>
          </div>
          <div class="bt-kpi" *ngIf="!paymentDirect">
            <div class="bt-kpi__label"><mat-icon>shield</mat-icon> Cautions</div>
            <div class="bt-kpi__value">{{ marketplace.guarantees_held }}</div>
            <div class="bt-kpi__hint">{{ marketplace.guarantees_contested }} contestée(s)</div>
          </div>
        </div>
      </section>

      <div class="grid grid--even">
        <section class="bt-panel">
          <h3 class="bt-panel__title">Répartition des comptes</h3>
          <bt-donut [slices]="userSlices" [centerTop]="'' + stats.total_users" centerBottom="comptes"></bt-donut>
        </section>
        <section class="bt-panel">
          <h3 class="bt-panel__title">État des missions</h3>
          <bt-donut [slices]="missionSlices" [centerTop]="'' + stats.total_missions" centerBottom="missions"></bt-donut>
        </section>
      </div>

      <section class="bt-panel" aria-labelledby="activity-title">
        <div class="bt-section-head">
          <h2 id="activity-title">Journal d'activité</h2>
              </div>
        <ul class="feed" *ngIf="recentActivity.length; else noActivity">
          <li *ngFor="let a of recentActivity">
            <span class="feed__icon" [attr.data-type]="a.type"><mat-icon>{{ a.icon }}</mat-icon></span>
            <span class="feed__text">{{ a.text }}</span>
            <time>{{ a.time_display || a.time }}</time>
          </li>
        </ul>
        <ng-template #noActivity>
          <p class="muted">Aucune activité récente.</p>
        </ng-template>
      </section>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 20px; }
    .grid--even { grid-template-columns: repeat(2, minmax(0, 1fr)); }

    .funds { padding: 20px 22px; }
    .funds__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .funds__label { font-size: 13px; color: var(--bt-muted); font-weight: 500; }
    .funds__total { margin-top: 4px; font-size: 30px; font-weight: 650; letter-spacing: -0.03em; color: var(--bt-ink); font-variant-numeric: tabular-nums; }

    .funds__bar { display: flex; gap: 3px; height: 10px; margin: 18px 0 14px; border-radius: 999px; overflow: hidden; background: #EEF0F3; }
    .funds__bar i { display: block; min-width: 0; }

    .is-escrow { background: var(--bt-navy-900); }
    .is-provider { background: var(--bt-blue); }
    .is-enterprise { background: #7FA6FF; }

    .funds__rows { margin: 0; display: flex; flex-direction: column; }
    .funds__rows div { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-top: 1px solid var(--bt-border); font-size: 13.5px; }
    .funds__rows dt { display: flex; align-items: center; gap: 8px; color: var(--bt-text); }
    .funds__rows dt i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
    .funds__rows dd { margin: 0; font-weight: 600; color: var(--bt-ink); font-variant-numeric: tabular-nums; }

    .funds__meta {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
      margin: 14px -22px -20px; padding: 14px 22px; border-top: 1px solid var(--bt-border); background: #FAFBFC;
      border-radius: 0 0 14px 14px;
      span { display: block; font-size: 12px; color: var(--bt-muted); }
      strong { display: block; margin-top: 2px; font-size: 15px; font-weight: 650; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
    }

    .queue { padding: 16px 12px 8px; }
    .queue .bt-section-head { padding: 0 8px; }
    .queue__row {
      display: flex; align-items: center; gap: 12px; padding: 10px 8px; border-radius: 10px;
      text-decoration: none; color: inherit;
      transition: background var(--bt-fast) var(--bt-ease);
      &:hover { background: #FAFBFC; }
      &.is-zero { opacity: 0.6; }
    }
    .queue__icon {
      width: 32px; height: 32px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &[data-tone='warning'] { background: var(--bt-warning-soft); color: var(--bt-warning-strong); }
      &[data-tone='danger'] { background: var(--bt-danger-soft); color: var(--bt-danger-strong); }
      &[data-tone='info'] { background: var(--bt-blue-soft); color: var(--bt-blue-strong); }
      &[data-tone='neutral'] { background: var(--bt-surface-sunken); color: var(--bt-subtle); }
    }
    .queue__body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .queue__body strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
    .queue__body small { font-size: 12px; color: var(--bt-muted); }
    .queue__count { font-size: 15px; font-weight: 650; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
    .queue__chev { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }

    .feed { list-style: none; margin: 0; padding: 0; }
    .feed li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--bt-border); font-size: 13.5px; }
    .feed li:first-child { border-top: none; }
    .feed__icon {
      width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      background: var(--bt-surface-sunken); color: var(--bt-muted);
      mat-icon { font-size: 16px; width: 16px; height: 16px; }
      &[data-type='dispute'] { background: var(--bt-danger-soft); color: var(--bt-danger-strong); }
      &[data-type='kyc'] { background: var(--bt-warning-soft); color: var(--bt-warning-strong); }
      &[data-type='mission'] { background: var(--bt-blue-soft); color: var(--bt-blue-strong); }
    }
    .feed__text { flex: 1; min-width: 0; color: var(--bt-text); }
    .feed time { font-size: 12px; color: var(--bt-subtle); white-space: nowrap; }
    .muted { margin: 0; color: var(--bt-muted); font-size: 13px; }

    @media (max-width: 1100px) {
      .grid { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 760px) {
      .grid--even { grid-template-columns: minmax(0, 1fr); }
      .funds__meta { grid-template-columns: minmax(0, 1fr); }
      .feed time { display: none; }
    }
  `],
})
export class AdminDashboardComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => {
    this.paymentDirect = d;
    if (this.stats) this.buildQueue();
  });
  currentUser$: Observable<User | null>;
  loading = true;
  searchQuery = '';
  today = new Date();

  stats: AdminStats = {
    total_users: 0,
    total_clients: 0,
    total_providers: 0,
    total_enterprises: 0,
    total_missions: 0,
    pending_kyc: 0,
    pending_disputes: 0,
    active_missions: 0,
    completed_missions: 0,
  };
  finances: AdminFinances | null = null;
  marketplace: MarketplaceStats | null = null;
  queue: QueueItem[] = [];
  userSlices: DonutSlice[] = [];
  missionSlices: DonutSlice[] = [];
  recentActivity: AdminActivity[] = [];

  constructor(
    private authService: AuthService,
    private adminService: AdminService,
    private router: Router,
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.adminService.getStats().subscribe({
      next: (stats) => {
        this.stats = stats;
        this.buildSlices();
        this.buildQueue();
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
    this.adminService.getFinances().subscribe({
      next: (f) => {
        this.finances = f;
        this.buildQueue();
      },
      error: () => { this.finances = null; },
    });
    this.http.get<DirectRevenue>(`${environment.apiUrl}/subscriptions/admin-summary/`).subscribe({
      next: (r) => { this.revenue = r; this.buildQueue(); },
      error: () => { this.revenue = null; },
    });
    this.adminService.getMarketplaceStats().subscribe({
      next: (m) => { this.marketplace = m; },
      error: () => { this.marketplace = null; },
    });
    this.adminService.getRecentActivity().subscribe({
      next: (activity) => { this.recentActivity = activity; },
      error: () => {},
    });
  }

  private buildSlices(): void {
    const s = this.stats;
    const others = Math.max(0, s.total_users - s.total_clients - s.total_providers - s.total_enterprises);
    this.userSlices = [
      { label: 'Clients', value: s.total_clients, color: '#0B1B3F' },
      { label: 'Prestataires', value: s.total_providers, color: '#2F6BFF' },
      { label: 'Entreprises', value: s.total_enterprises, color: '#7FA6FF' },
      { label: 'Administrateurs', value: others, color: '#D5D9E2' },
    ];
    const other = Math.max(0, s.total_missions - s.active_missions - s.completed_missions - s.pending_disputes);
    this.missionSlices = [
      { label: 'Actives', value: s.active_missions, color: '#2F6BFF' },
      { label: 'Terminées', value: s.completed_missions, color: '#12B76A' },
      { label: 'En litige', value: s.pending_disputes, color: '#F04438' },
      { label: 'Autres', value: other, color: '#D5D9E2' },
    ];
  }

  revenue: DirectRevenue | null = null;
  private http = inject(HttpClient);

  private buildQueue(): void {
    const f = this.finances;
    if (this.paymentDirect) {
      this.queue = [
        { label: 'Signalements à traiter', hint: 'Avertir, suspendre ou classer', count: this.revenue?.reports_open ?? 0, icon: 'flag', tone: 'danger', link: '/admin/reports' },
        { label: 'Litiges à arbitrer', hint: 'Dossiers en attente de décision', count: this.stats.pending_disputes, icon: 'gavel', tone: 'warning', link: '/admin/disputes' },
        { label: 'Vérifications KYC', hint: 'Pièces d\'identité à contrôler', count: this.stats.pending_kyc, icon: 'verified_user', tone: 'warning', link: '/admin/kyc' },
      ];
      return;
    }
    this.queue = [
      { label: 'Litiges à arbitrer', hint: 'Fonds gelés en attente de décision', count: this.stats.pending_disputes, icon: 'gavel', tone: 'danger', link: '/admin/disputes' },
      { label: 'Vérifications KYC', hint: 'Pièces d\'identité à contrôler', count: this.stats.pending_kyc, icon: 'verified_user', tone: 'warning', link: '/admin/kyc' },
      { label: 'Paiements échoués', hint: 'Encaissements à analyser', count: f?.payments_failed ?? 0, icon: 'error_outline', tone: 'danger', link: '/admin/blockchain' },
      { label: 'Paiements en attente', hint: 'Confirmation opérateur attendue', count: f?.payments_pending ?? 0, icon: 'hourglass_top', tone: 'warning', link: '/admin/blockchain' },
      { label: 'Opérations escrow en attente', hint: 'Dépôts ou libérations non confirmés', count: f?.escrow_transactions_pending ?? 0, icon: 'lock_clock', tone: 'info', link: '/admin/blockchain' },
    ];
  }

  num(v: number | string | null | undefined): number {
    return Number(v || 0);
  }

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }

  onSearch(): void {
    if (this.searchQuery.trim()) {
      this.router.navigate(['/admin/users'], { queryParams: { q: this.searchQuery.trim() } });
      this.searchQuery = '';
    }
  }
}

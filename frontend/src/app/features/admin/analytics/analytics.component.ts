import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../../environments/environment';

interface TrendDay { day: string; created: number; completed: number; }

@Component({
  selector: 'app-admin-analytics',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Pilotage</span>
          <h1>Statistiques</h1>
          <p>{{ paymentDirect ? 'Activité et volumes sur l’ensemble de la plateforme.' : 'Activité, volumes et fonds bloqués sur l’ensemble de la plateforme.' }}</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="bt-kpis" *ngIf="loading">
        <div class="bt-kpi" *ngFor="let i of [1,2,3,4]"><div class="bt-skeleton an-sk"></div><div class="bt-skeleton an-sk an-sk--lg"></div></div>
      </div>

      <ng-container *ngIf="!loading && stats">
        <section class="bt-kpis">
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>group</mat-icon> Utilisateurs</div>
            <div class="bt-kpi__value">{{ stats.users?.total || 0 }}</div>
            <div class="bt-kpi__hint">{{ stats.users?.clients || 0 }} clients · {{ stats.users?.providers || 0 }} prestataires</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>work_outline</mat-icon> Missions</div>
            <div class="bt-kpi__value">{{ stats.missions?.total || 0 }}</div>
            <div class="bt-kpi__hint">{{ stats.missions?.active || 0 }} actives · {{ stats.missions?.completed || 0 }} terminées</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>payments</mat-icon> Volume de paiements</div>
            <div class="bt-kpi__value">{{ (stats.payments?.total_volume || 0) | number:'1.0-0' }}<small>FCFA</small></div>
            <div class="bt-kpi__hint">{{ (stats.payments?.this_month || 0) | number:'1.0-0' }} FCFA ce mois</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>star_outline</mat-icon> Réputation moyenne</div>
            <div class="bt-kpi__value">{{ (stats.reputation?.average_score || 0) | number:'1.0-1' }}<small>/100</small></div>
            <div class="bt-kpi__hint">Score des prestataires notés</div>
          </div>
        </section>

        <section class="bt-panel an-fin" *ngIf="!paymentDirect && stats.finances as f">
          <div class="an-fin__head">
            <div>
              <h2>Finances de la plateforme</h2>
              <p>Montants calculés à partir des paiements et des cautions enregistrés.</p>
            </div>
            <span class="bt-badge bt-badge--warning" *ngIf="f.sandbox_mode">Mode simulation Mobile Money</span>
          </div>
          <div class="an-fin__grid">
            <div class="an-fin__cell is-main">
              <span>Fonds bloqués au total</span>
              <strong>{{ (f.total_funds_blocked || 0) | number:'1.0-0' }} <em>FCFA</em></strong>
              <small>{{ f.active_in_progress_missions || 0 }} mission(s) en cours</small>
            </div>
            <div class="an-fin__cell">
              <span>Escrow des missions</span>
              <strong>{{ (f.escrow_locked || 0) | number:'1.0-0' }} <em>FCFA</em></strong>
              <small>{{ f.active_funded_missions || 0 }} mission(s) financée(s)</small>
            </div>
            <div class="an-fin__cell">
              <span>Cautions prestataires</span>
              <strong>{{ (f.provider_deposits_locked || 0) | number:'1.0-0' }} <em>FCFA</em></strong>
              <small>{{ (f.provider_deposits_available || 0) | number:'1.0-0' }} FCFA disponibles</small>
            </div>
            <div class="an-fin__cell">
              <span>Cautions entreprises</span>
              <strong>{{ (f.enterprise_deposits_locked || 0) | number:'1.0-0' }} <em>FCFA</em></strong>
              <small>{{ (f.enterprise_deposits_available || 0) | number:'1.0-0' }} FCFA disponibles</small>
            </div>
            <div class="an-fin__cell">
              <span>Revenus (frais de service)</span>
              <strong class="is-pos">{{ (f.platform_fees_total || 0) | number:'1.0-0' }} <em>FCFA</em></strong>
              <small>{{ (f.platform_fees_this_month || 0) | number:'1.0-0' }} FCFA ce mois</small>
            </div>
            <div class="an-fin__cell">
              <span>Paiements en attente / échoués</span>
              <strong>{{ f.payments_pending || 0 }} <em>/</em> <b [class.is-neg]="f.payments_failed">{{ f.payments_failed || 0 }}</b></strong>
              <small>{{ f.escrow_transactions_pending || 0 }} transaction(s) blockchain en attente</small>
            </div>
          </div>
        </section>
      </ng-container>

      <section class="bt-panel" *ngIf="!loading">
        <div class="an-trend__head">
          <div>
            <h2 class="bt-panel__title">Missions sur 30 jours</h2>
            <p class="an-sub">{{ totalCreated }} créée(s) · {{ totalCompleted }} terminée(s)</p>
          </div>
          <div class="an-legend">
            <span><i class="is-created"></i> Créées</span>
            <span><i class="is-completed"></i> Terminées</span>
          </div>
        </div>
        <ng-container *ngIf="trends.length; else noTrends">
          <div class="an-chart" role="img" aria-label="Missions créées et terminées par jour">
            <div class="an-col" *ngFor="let t of trends" [title]="t.day + ' — ' + t.created + ' créée(s), ' + t.completed + ' terminée(s)'">
              <div class="an-bars">
                <span class="is-created" [style.height.%]="pct(t.created)"></span>
                <span class="is-completed" [style.height.%]="pct(t.completed)"></span>
              </div>
            </div>
          </div>
          <div class="an-axis">
            <span>{{ trends[0].day }}</span>
            <span>{{ trends[trends.length - 1].day }}</span>
          </div>
        </ng-container>
        <ng-template #noTrends>
          <div class="bt-empty">
            <div class="bt-empty__icon"><mat-icon>insights</mat-icon></div>
            <strong>Pas encore de données</strong>
            <p>Les tendances apparaîtront dès les premières missions de la période.</p>
          </div>
        </ng-template>
      </section>
    </div>
  `,
  styles: [`
    .bt-page { gap: 16px; }
    .an-sk { height: 10px; width: 50%; margin-bottom: 10px; }
    .an-sk--lg { height: 20px; width: 35%; }

    .an-fin__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px;
      h2 { margin: 0; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 3px 0 0; font-size: 12.5px; color: var(--bt-muted); }
    }
    .an-fin__grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--bt-border); border-radius: 12px; overflow: hidden; }
    .an-fin__cell { padding: 14px 16px; border-right: 1px solid var(--bt-border); border-bottom: 1px solid var(--bt-border);
      &:nth-child(3n) { border-right: none; }
      &:nth-last-child(-n + 3) { border-bottom: none; }
      > span { display: block; font-size: 12.5px; color: var(--bt-muted); }
      strong { display: block; margin-top: 4px; font-size: 19px; font-weight: 650; color: var(--bt-ink); letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
      em { font-style: normal; font-size: 12px; font-weight: 500; color: var(--bt-subtle); }
      b { font-weight: 650; }
      small { display: block; margin-top: 2px; font-size: 12px; color: var(--bt-subtle); }
      .is-pos { color: var(--bt-success-strong); }
      .is-neg { color: var(--bt-danger-strong); }
      &.is-main { background: var(--bt-navy-900);
        > span, small, em { color: rgba(255, 255, 255, 0.7); }
        strong { color: #fff; }
      }
    }

    .an-trend__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px;
      .bt-panel__title { margin-bottom: 0; }
    }
    .an-sub { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); }
    .an-legend { display: flex; gap: 14px; font-size: 12.5px; color: var(--bt-muted);
      span { display: inline-flex; align-items: center; gap: 6px; }
      i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    }
    .is-created { background: var(--bt-blue); }
    .is-completed { background: var(--bt-success); }
    .an-chart { display: flex; align-items: flex-end; gap: 4px; height: 180px; padding: 8px 0; border-bottom: 1px solid var(--bt-border);
      background-image: linear-gradient(to top, var(--bt-border) 1px, transparent 1px); background-size: 100% 45px; }
    .an-col { flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; border-radius: 4px;
      &:hover { background: rgba(47, 107, 255, 0.05); } }
    .an-bars { display: flex; align-items: flex-end; gap: 2px; height: 100%; width: 100%; max-width: 18px;
      span { flex: 1; min-height: 2px; border-radius: 3px 3px 0 0; } }
    .an-axis { display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: var(--bt-subtle); }

    @media (max-width: 860px) {
      .an-fin__grid { grid-template-columns: minmax(0, 1fr); }
      .an-fin__cell { border-right: none !important; border-bottom: 1px solid var(--bt-border) !important;
        &:last-child { border-bottom: none !important; } }
    }
  `]
})
export class AdminAnalyticsComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  private apiUrl = environment.apiUrl;
  stats: any = null;
  trends: TrendDay[] = [];
  loading = true;

  constructor(private http: HttpClient) {}

  ngOnInit(): void { this.load(); }

  get totalCreated(): number {
    return this.trends.reduce((sum, t) => sum + (t.created || 0), 0);
  }

  get totalCompleted(): number {
    return this.trends.reduce((sum, t) => sum + (t.completed || 0), 0);
  }

  pct(value: number): number {
    const max = Math.max(1, ...this.trends.map((t) => Math.max(t.created || 0, t.completed || 0)));
    return ((value || 0) / max) * 100;
  }

  private fillDays(rows: TrendDay[]): TrendDay[] {
    const byDay = new Map(rows.map((r) => [String(r.day).slice(0, 10), r]));
    const out: TrendDay[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
      const row = byDay.get(key);
      out.push({ day: label, created: row?.created || 0, completed: row?.completed || 0 });
    }
    return out;
  }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    this.http.get<any>(`${this.apiUrl}/analytics/dashboard/`, { headers: this.h() }).subscribe({
      next: (d) => { this.stats = d; },
    });
    this.http.get<TrendDay[]>(`${this.apiUrl}/analytics/mission-trends/`, { headers: this.h() }).subscribe({
      next: (t) => { this.trends = this.fillDays(t || []); this.loading = false; },
      error: () => { this.loading = false; },
    });
  }
}

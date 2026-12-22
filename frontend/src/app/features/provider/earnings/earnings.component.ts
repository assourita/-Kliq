import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { RouterModule } from '@angular/router';
import { PaymentService, Payment } from '../../../core/services/payment.service';
import { MissionService } from '../../../core/services/mission.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import { environment } from '../../../../environments/environment';

interface WalletTx {
  id: string;
  transaction_type: string;
  amount: number;
  currency: string;
  description: string;
  status: string;
  created_at: string;
}

@Component({
  selector: 'app-provider-earnings',
  standalone: true,
  imports: [
    CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressSpinnerModule, MatDividerModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Revenus & confiance</span>
          <h1>Revenus</h1>
          <p>Vos gains de missions et les mouvements de votre portefeuille BlockTask.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="bt-kpis" *ngIf="!loading; else kpiSkeleton">
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>payments</mat-icon> Total gagné</div>
          <div class="bt-kpi__value">{{ xof(stats.total_earned) }}</div>
          <div class="bt-kpi__hint">Missions validées par vos clients</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>lock_clock</mat-icon> À venir</div>
          <div class="bt-kpi__value">{{ xof(pendingAmount) }}</div>
          <div class="bt-kpi__hint">{{ paymentDirect ? 'Missions en cours, payées par le client à la fin' : 'Bloqué en escrow, versé après validation' }}</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>task_alt</mat-icon> Missions terminées</div>
          <div class="bt-kpi__value">{{ stats.completed_missions }}</div>
          <div class="bt-kpi__hint">{{ stats.active_missions }} en cours</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>account_balance_wallet</mat-icon> Mouvements</div>
          <div class="bt-kpi__value">{{ walletTxs.length }}</div>
          <div class="bt-kpi__hint">Opérations du portefeuille</div>
        </div>
      </div>
      <ng-template #kpiSkeleton><div class="bt-skeleton" style="height: 92px; border-radius: 14px"></div></ng-template>

      <div class="grid">
        <section>
          <div class="bt-section-head"><h2>Paiements de missions</h2></div>
          <div class="bt-table-wrap">
            <table class="bt-table" *ngIf="payments.length; else noPayments">
              <thead>
                <tr><th>Date</th><th>Mission</th><th>Statut</th><th class="is-num">Votre part</th></tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of payments">
                  <td class="nowrap">{{ p.created_at | date: 'd MMM y' }}</td>
                  <td><a class="mono" [routerLink]="['/provider/missions', p.mission]">#{{ p.mission | slice: 0:8 }}</a></td>
                  <td><span class="bt-badge bt-badge--{{ paymentTone(p.status) }}">{{ paymentLabel(p.status) }}</span></td>
                  <td class="is-num strong">{{ xof(p.provider_amount) }}</td>
                </tr>
              </tbody>
            </table>
            <ng-template #noPayments>
              <div class="bt-empty">
                <div class="bt-empty__icon"><mat-icon>payments</mat-icon></div>
                <strong>Aucun paiement pour le moment</strong>
                <p>Vos gains apparaîtront ici dès qu'un client financera une mission qui vous est attribuée.</p>
              </div>
            </ng-template>
          </div>
        </section>

        <section>
          <div class="bt-section-head"><h2>Portefeuille</h2></div>
          <div class="bt-table-wrap">
            <table class="bt-table" *ngIf="walletTxs.length; else noWallet">
              <thead>
                <tr><th>Date</th><th>Opération</th><th>Statut</th><th class="is-num">Montant</th></tr>
              </thead>
              <tbody>
                <tr *ngFor="let t of walletTxs">
                  <td class="nowrap">{{ t.created_at | date: 'd MMM y' }}</td>
                  <td>{{ t.description || txLabel(t.transaction_type) }}</td>
                  <td><span class="bt-badge bt-badge--{{ paymentTone(t.status) }}">{{ paymentLabel(t.status) }}</span></td>
                  <td class="is-num strong">{{ xof(t.amount) }}</td>
                </tr>
              </tbody>
            </table>
            <ng-template #noWallet>
              <div class="bt-empty">
                <div class="bt-empty__icon"><mat-icon>account_balance_wallet</mat-icon></div>
                <strong>Aucun mouvement</strong>
                <p>{{ paymentDirect ? 'Vos paiements d’abonnement et de mise en avant s’afficheront dans Abonnement.' : 'Les dépôts de caution, libérations et versements s’afficheront ici.' }}</p>
              </div>
            </ng-template>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: start; }
    .nowrap { white-space: nowrap; }
    .strong { font-weight: 600; color: var(--bt-ink) !important; }
    .mono { font-family: var(--font-mono); font-size: 12.5px; color: var(--bt-blue-strong); text-decoration: none; }
    .mono:hover { text-decoration: underline; }
    @media (max-width: 1100px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class ProviderEarningsComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  private apiUrl = environment.apiUrl;
  payments: Payment[] = [];
  walletTxs: WalletTx[] = [];
  loading = true;
  stats = { total_earned: 0, completed_missions: 0, active_missions: 0 };
  pendingAmount = 0;

  constructor(
    private http: HttpClient,
    private paymentService: PaymentService,
    private missionService: MissionService,
  ) {}

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }

  paymentTone(status: string): string {
    if (status === 'completed') return 'success';
    if (status === 'pending' || status === 'processing') return 'warning';
    if (status === 'failed' || status === 'cancelled') return 'danger';
    return 'neutral';
  }

  paymentLabel(status: string): string {
    const labels: Record<string, string> = {
      completed: 'Confirmé', pending: 'En attente', processing: 'En traitement',
      failed: 'Échoué', refunded: 'Remboursé', cancelled: 'Annulé',
    };
    return labels[status] || status;
  }

  txLabel(type: string): string {
    const labels: Record<string, string> = {
      deposit: 'Dépôt', withdrawal: 'Retrait', mission_payment: 'Paiement de mission', refund: 'Remboursement',
      commission: 'Commission', deposit_lock: 'Blocage de caution', deposit_release: 'Libération de caution',
      employee_payroll: 'Rémunération',
    };
    return labels[type] || type;
  }

  ngOnInit(): void { this.load(); }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    // Même source que le dashboard analytics : missions réelles (final_price || budget)
    this.http.get<any>(`${this.apiUrl}/analytics/dashboard/?role=provider`, { headers: this.h() }).subscribe({
      next: (s) => {
        this.stats.total_earned = Number(s.total_earned) || 0;
        this.stats.completed_missions = s.completed_missions || 0;
        this.stats.active_missions = s.active_missions || 0;
      },
      error: () => {
        this.http.get<any>(`${this.apiUrl}/users/stats/`, { headers: this.h() }).subscribe({
          next: (s) => {
            this.stats.total_earned = s.total_earned || 0;
            this.stats.completed_missions = s.completed_missions || 0;
            this.stats.active_missions = s.active_missions || 0;
          },
        });
      },
    });
    this.paymentService.getPayments().subscribe({
      next: (r) => {
        this.payments = (Array.isArray(r) ? r : (r as any)?.results ?? []) as Payment[];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
    this.missionService.getMyMissions('provider').subscribe({
      next: (missions) => {
        this.pendingAmount = missions
          .filter((m) => ['accepted', 'in_progress', 'submitted'].includes(m.status))
          .reduce((s, m) => s + Number(m.final_price ?? m.budget ?? 0), 0);
      },
    });
    this.http.get<WalletTx[]>(`${this.apiUrl}/users/wallet/transactions/`, { headers: this.h() }).subscribe({
      next: (r) => { this.walletTxs = Array.isArray(r) ? r : (r as any)?.results ?? []; },
    });
  }
}

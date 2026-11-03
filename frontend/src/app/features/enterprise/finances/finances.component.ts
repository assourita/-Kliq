import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  EnterpriseService,
  EnterpriseContract,
  EnterpriseInvoice,
  EnterpriseFinancesSummary,
} from '../../../core/services/enterprise.service';
import {
  DepositFundingPanelComponent,
  DepositFundResult,
} from '../../../shared/components/deposit-funding-panel/deposit-funding-panel.component';
import { statusMeta } from '../../../core/utils/category-visual';
import { formatXOF } from '../../../core/constants/africa.constants';

type TabKey = 'missions' | 'invoices' | 'contracts';

@Component({
  selector: 'app-enterprise-finances',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule, DepositFundingPanelComponent,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Finance</span>
          <h1>Trésorerie</h1>
          <p>Caution, dépenses de missions, factures et contrats de votre entreprise.</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/enterprise/payroll"><mat-icon>request_quote</mat-icon> Rémunérations</a>
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="bt-kpis" *ngIf="!loading && summary; else kpiSkeleton">
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>shield</mat-icon> Caution disponible</div>
          <div class="bt-kpi__value">{{ xof(depositBalance) }}</div>
          <div class="bt-kpi__hint">{{ xof(depositLocked) }} bloqués sur missions</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>lock_clock</mat-icon> Engagé en cours</div>
          <div class="bt-kpi__value">{{ xof(summary.mission_committed_total) }}</div>
          <div class="bt-kpi__hint">Missions financées en escrow</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>task_alt</mat-icon> Dépenses réglées</div>
          <div class="bt-kpi__value">{{ xof(summary.mission_spent_total) }}</div>
          <div class="bt-kpi__hint">{{ summary.missions_count }} mission(s) au total</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>receipt_long</mat-icon> Facturé</div>
          <div class="bt-kpi__value">{{ xof(summary.total_invoiced) }}</div>
          <div class="bt-kpi__hint">{{ summary.pending_invoices }} facture(s) en attente</div>
        </div>
      </div>
      <ng-template #kpiSkeleton><div class="bt-skeleton" style="height: 92px; border-radius: 14px"></div></ng-template>

      <div class="grid">
        <section class="main">
          <div class="bt-section-head">
            <div class="bt-chips" role="tablist" aria-label="Documents" style="margin: 0">
              <button type="button" role="tab" [class.is-active]="tab === 'missions'" (click)="tab = 'missions'">
                Missions <span class="count">{{ summary?.missions_count || 0 }}</span>
              </button>
              <button type="button" role="tab" [class.is-active]="tab === 'invoices'" (click)="tab = 'invoices'">
                Factures <span class="count">{{ invoices.length }}</span>
              </button>
              <button type="button" role="tab" [class.is-active]="tab === 'contracts'" (click)="tab = 'contracts'">
                Contrats <span class="count">{{ contracts.length }}</span>
              </button>
            </div>
          </div>

          <div class="bt-table-wrap">
            <div *ngIf="loading" style="padding: 8px 0">
              <div class="bt-skeleton" *ngFor="let i of [1, 2, 3, 4]" style="height: 14px; margin: 16px"></div>
            </div>

            <ng-container *ngIf="!loading && summary">
              <ng-container *ngIf="tab === 'missions'">
                <table class="bt-table" *ngIf="summary.missions.length; else emptyTpl">
                  <thead><tr><th>Mission</th><th>Créée le</th><th>Statut</th><th class="is-num">Budget</th></tr></thead>
                  <tbody>
                    <tr *ngFor="let m of summary.missions" class="row" [routerLink]="['/enterprise/missions', m.id]">
                      <td class="strong">{{ m.title }}</td>
                      <td class="nowrap muted">{{ m.created_at | date: 'd MMM y' }}</td>
                      <td><span class="bt-badge bt-badge--{{ meta(m.status).tone }}">{{ meta(m.status).label }}</span></td>
                      <td class="is-num strong">{{ money(m.budget, m.currency) }}</td>
                    </tr>
                  </tbody>
                </table>
              </ng-container>

              <ng-container *ngIf="tab === 'invoices'">
                <table class="bt-table" *ngIf="invoices.length; else emptyTpl">
                  <thead><tr><th>Facture</th><th>Échéance</th><th>Statut</th><th class="is-num">Montant</th></tr></thead>
                  <tbody>
                    <tr *ngFor="let inv of invoices">
                      <td class="strong mono">{{ inv.invoice_number }}</td>
                      <td class="nowrap muted">{{ inv.due_date | date: 'd MMM y' }}</td>
                      <td><span class="bt-badge bt-badge--{{ invoiceTone(inv.status) }}">{{ invoiceStatusLabel(inv.status) }}</span></td>
                      <td class="is-num strong">{{ xof(inv.total_amount) }}</td>
                    </tr>
                  </tbody>
                </table>
              </ng-container>

              <ng-container *ngIf="tab === 'contracts'">
                <table class="bt-table" *ngIf="contracts.length; else emptyTpl">
                  <thead><tr><th>Contrat</th><th>Période</th><th>Statut</th><th class="is-num">Mensualité</th></tr></thead>
                  <tbody>
                    <tr *ngFor="let c of contracts">
                      <td class="strong">{{ contractTitle(c) }}</td>
                      <td class="nowrap muted">{{ c.start_date | date: 'd MMM y' }} → {{ c.end_date | date: 'd MMM y' }}</td>
                      <td><span class="bt-badge bt-badge--neutral">{{ c.status }}</span></td>
                      <td class="is-num strong">{{ xof(c.monthly_fee) }}</td>
                    </tr>
                  </tbody>
                </table>
              </ng-container>
            </ng-container>

            <ng-template #emptyTpl>
              <div class="bt-empty">
                <div class="bt-empty__icon"><mat-icon>folder_open</mat-icon></div>
                <strong>Rien à afficher</strong>
                <p>Les documents apparaîtront ici au fil de votre activité.</p>
              </div>
            </ng-template>
          </div>
        </section>

        <aside class="side">
          <section class="bt-panel">
            <app-deposit-funding-panel
              title="Alimenter la caution"
              hint="La caution est exigée avant d'assigner un collaborateur à une mission reçue."
              submitLabel="Payer via Mobile Money"
              (funded)="onFunded($event)"
            />
          </section>
          <a class="bt-banner is-info" routerLink="/enterprise/payroll">
            <div class="bt-banner__icon"><mat-icon>request_quote</mat-icon></div>
            <div>
              <strong>Rémunérations des collaborateurs</strong>
              <span>Paie, fiches individuelles et historique des versements.</span>
            </div>
            <mat-icon>chevron_right</mat-icon>
          </a>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .main { min-width: 0; }
    .side { display: flex; flex-direction: column; gap: 16px; }
    .count { margin-left: 6px; font-size: 12px; color: var(--bt-subtle); font-variant-numeric: tabular-nums; }
    .row { cursor: pointer; }
    .nowrap { white-space: nowrap; }
    .strong { font-weight: 600; color: var(--bt-ink) !important; }
    .muted { color: var(--bt-muted) !important; }
    .mono { font-family: var(--font-mono); font-size: 12.5px; }
    @media (max-width: 1100px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class EnterpriseFinancesComponent implements OnInit {
  summary: EnterpriseFinancesSummary | null = null;
  invoices: EnterpriseInvoice[] = [];
  contracts: EnterpriseContract[] = [];
  loading = true;
  depositBalance = 0;
  depositLocked = 0;
  tab: TabKey = 'missions';

  constructor(private enterpriseService: EnterpriseService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.enterpriseService.getProfile().subscribe({
      next: (p) => {
        this.depositBalance = Number(p.deposit_balance ?? 0);
        this.depositLocked = Number(p.deposit_locked ?? 0);
      },
    });
    this.enterpriseService.getFinancesSummary().subscribe({
      next: (data) => {
        this.summary = data;
        this.invoices = data.invoices;
        this.contracts = data.contracts;
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  onFunded(res: DepositFundResult): void {
    this.depositBalance = res.deposit_balance;
    if (res.deposit_locked != null) this.depositLocked = res.deposit_locked;
  }

  contractTitle(c: EnterpriseContract): string {
    const types: Record<string, string> = {
      standard: 'Contrat Standard', premium: 'Contrat Premium', enterprise: 'Contrat Entreprise',
    };
    return types[c.contract_type] || c.company_name || c.contract_type || 'Contrat';
  }

  missionStatusLabel(s: string): string {
    const m: Record<string, string> = {
      completed: 'Terminée', in_progress: 'En cours', accepted: 'Acceptée', submitted: 'Soumise',
      funded: 'Financée', pending: 'En attente', draft: 'Brouillon', cancelled: 'Annulée',
    };
    return m[s] || s;
  }

  meta(status: string) {
    return statusMeta(status);
  }

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }

  money(v: number | string | null | undefined, currency?: string): string {
    return !currency || currency === 'XOF' ? this.xof(v) : `${Number(v || 0).toLocaleString('fr-FR')} ${currency}`;
  }

  invoiceTone(s: string): string {
    const m: Record<string, string> = { paid: 'success', sent: 'info', draft: 'neutral', overdue: 'danger', cancelled: 'neutral' };
    return m[s] || 'neutral';
  }

  invoiceStatusLabel(s: string): string {
    const m: Record<string, string> = {
      paid: 'Payée', sent: 'Envoyée', draft: 'Brouillon', overdue: 'En retard', cancelled: 'Annulée',
    };
    return m[s] || s;
  }
}

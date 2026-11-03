import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { environment } from '../../../../environments/environment';
import { formatXOF } from '../../../core/constants/africa.constants';
import { DepositFundingPanelComponent, DepositFundResult } from '../../../shared/components/deposit-funding-panel/deposit-funding-panel.component';

interface Deposit {
  id: string;
  amount: number;
  currency: string;
  status: string;
  locked_for_mission_title?: string;
  deposit_tx_hash?: string;
  created_at: string;
  locked_at?: string;
  released_at?: string;
}

@Component({
  selector: 'app-provider-deposit',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressSpinnerModule, MatSnackBarModule,
    DepositFundingPanelComponent,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Revenus & confiance</span>
          <h1>Caution</h1>
          <p>Votre dépôt de garantie : il est bloqué pendant une mission puis libéré à sa validation.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="grid">
        <div class="main">
          <section class="bt-hero">
            <div class="bt-hero__top">
              <div class="bt-hero__icon"><mat-icon>shield</mat-icon></div>
              <div>
                <div class="bt-hero__label">Solde de caution disponible</div>
                <div class="bt-hero__amount">{{ xof(profileBalance) }}</div>
                <div class="bt-hero__caption">Utilisable pour accepter les missions qui exigent une caution.</div>
              </div>
            </div>
            <div class="bt-hero__stats">
              <div class="bt-hero__stat">
                <span><mat-icon>lock</mat-icon> Bloquée sur missions</span>
                <strong>{{ xof(profileLocked) }}</strong>
              </div>
              <div class="bt-hero__stat">
                <span><mat-icon>account_balance</mat-icon> Total déposé</span>
                <strong>{{ xof(profileBalance + profileLocked) }}</strong>
              </div>
              <div class="bt-hero__stat">
                <span><mat-icon>receipt_long</mat-icon> Opérations</span>
                <strong>{{ deposits.length }}</strong>
              </div>
            </div>
          </section>

          <section>
            <div class="bt-section-head"><h2>Historique des cautions</h2></div>
            <div class="bt-table-wrap">
              <div *ngIf="loading" style="padding: 8px 0">
                <div class="bt-skeleton" *ngFor="let i of [1, 2, 3]" style="height: 14px; margin: 16px"></div>
              </div>
              <table class="bt-table" *ngIf="!loading && deposits.length">
                <thead>
                  <tr><th>Date</th><th>Mission</th><th>Statut</th><th class="is-num">Montant</th></tr>
                </thead>
                <tbody>
                  <tr *ngFor="let d of deposits">
                    <td class="nowrap">{{ d.created_at | date: 'd MMM y' }}</td>
                    <td>
                      {{ d.locked_for_mission_title || '—' }}
                      <code class="hash" *ngIf="d.deposit_tx_hash" [title]="d.deposit_tx_hash">{{ d.deposit_tx_hash | slice: 0:10 }}…</code>
                    </td>
                    <td><span class="bt-badge bt-badge--{{ statusTone(d.status) }}">{{ statusLabel(d.status) }}</span></td>
                    <td class="is-num strong">{{ xof(d.amount) }}</td>
                  </tr>
                </tbody>
              </table>
              <div class="bt-empty" *ngIf="!loading && !deposits.length">
                <div class="bt-empty__icon"><mat-icon>shield</mat-icon></div>
                <strong>Aucune caution enregistrée</strong>
                <p>Alimentez votre solde pour accéder aux missions qui exigent une caution.</p>
              </div>
            </div>
          </section>
        </div>

        <aside class="side">
          <section class="bt-panel">
            <app-deposit-funding-panel
              title="Alimenter ma caution"
              hint="Débitez votre compte Mobile Money pour augmenter votre solde de caution."
              submitLabel="Payer via Mobile Money"
              (funded)="onFunded($event)"
            />
          </section>

          <section class="bt-panel">
            <h3 class="bt-panel__title">Comment fonctionne la caution</h3>
            <ol class="bt-timeline steps">
              <li><span class="bt-timeline__dot">1</span><div><strong>Vous alimentez votre solde</strong><small>Par Mobile Money, en FCFA</small></div></li>
              <li><span class="bt-timeline__dot">2</span><div><strong>Bloquée à l'acceptation</strong><small>Le montant exigé par la mission est réservé</small></div></li>
              <li><span class="bt-timeline__dot">3</span><div><strong>Libérée à la validation</strong><small>Elle revient sur votre solde disponible</small></div></li>
            </ol>
            <p class="note">En cas de manquement avéré, la caution peut être retenue après examen du litige.</p>
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .main, .side { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
    .nowrap { white-space: nowrap; }
    .strong { font-weight: 600; color: var(--bt-ink) !important; }
    .hash { margin-left: 6px; font-family: var(--font-mono); font-size: 11.5px; color: var(--bt-subtle); }
    .steps .bt-timeline__dot { font-size: 11px; font-weight: 650; color: var(--bt-navy-900); background: var(--bt-blue-soft); border-color: var(--bt-blue-border); }
    .steps li strong { color: var(--bt-ink) !important; font-weight: 600 !important; }
    .note { margin: 14px 0 0; padding-top: 12px; border-top: 1px solid var(--bt-border); font-size: 12.5px; color: var(--bt-muted); line-height: 1.5; }
    @media (max-width: 1000px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `]
})

export class ProviderDepositComponent implements OnInit {
  private apiUrl = environment.apiUrl;
  deposits: Deposit[] = [];
  profileBalance = 0;
  profileLocked = 0;
  loading = true;

  constructor(private http: HttpClient, private snack: MatSnackBar) {}

  ngOnInit(): void { this.load(); }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    this.http.get<any>(`${this.apiUrl}/users/me/`, { headers: this.h() }).subscribe({
      next: (u) => {
        const p = u.provider_profile;
        if (p) {
          this.profileBalance = Number(p.deposit_balance || 0);
          this.profileLocked = Number(p.deposit_locked || 0);
        }
      },
    });
    this.http.get<any>(`${this.apiUrl}/escrow/deposits/`, { headers: this.h() }).subscribe({
      next: (r) => {
        this.deposits = (Array.isArray(r) ? r : r?.results ?? []) as Deposit[];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  onFunded(res: DepositFundResult): void {
    this.profileBalance = res.deposit_balance;
    if (res.deposit_locked != null) this.profileLocked = res.deposit_locked;
    this.load();
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = { active: 'Disponible', locked: 'Bloquée', released: 'Libérée', forfeited: 'Retenue', pending: 'En attente' };
    return m[s] || s;
  }

  statusTone(s: string): string {
    const m: Record<string, string> = { active: 'success', locked: 'info', released: 'neutral', forfeited: 'danger', pending: 'warning' };
    return m[s] || 'neutral';
  }

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EnterpriseService } from '../../../core/services/enterprise.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import {
  DepositFundingPanelComponent,
  DepositFundResult,
} from '../../../shared/components/deposit-funding-panel/deposit-funding-panel.component';

@Component({
  selector: 'app-enterprise-deposit',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule, DepositFundingPanelComponent,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Finance</span>
          <h1>Caution entreprise</h1>
          <p>Alimentez votre solde avant d'accepter des missions qui exigent une caution.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="grid">
        <div class="main">
          <section class="bt-hero" *ngIf="!loading; else heroSkeleton">
            <div class="bt-hero__top">
              <div class="bt-hero__icon"><mat-icon>shield</mat-icon></div>
              <div>
                <div class="bt-hero__label">Solde de caution disponible</div>
                <div class="bt-hero__amount">{{ xof(depositBalance) }}</div>
                <div class="bt-hero__caption">Réservé automatiquement lorsque vous acceptez une mission reçue.</div>
              </div>
            </div>
            <div class="bt-hero__stats">
              <div class="bt-hero__stat"><span><mat-icon>lock</mat-icon> Bloquée sur missions</span><strong>{{ xof(depositLocked) }}</strong></div>
              <div class="bt-hero__stat"><span><mat-icon>account_balance</mat-icon> Total déposé</span><strong>{{ xof(depositBalance + depositLocked) }}</strong></div>
            </div>
          </section>
          <ng-template #heroSkeleton><div class="bt-skeleton" style="height: 170px; border-radius: 16px"></div></ng-template>

          <section class="bt-panel">
            <h3 class="bt-panel__title">À quoi sert la caution</h3>
            <ol class="bt-timeline steps">
              <li><span class="bt-timeline__dot">1</span><div><strong>Vous alimentez le solde</strong><small>Par Mobile Money, depuis le compte du gérant</small></div></li>
              <li><span class="bt-timeline__dot">2</span><div><strong>Elle est bloquée à l'acceptation</strong><small>Le montant exigé par la mission est réservé</small></div></li>
              <li><span class="bt-timeline__dot">3</span><div><strong>Elle est libérée à la validation</strong><small>Le montant revient sur votre solde disponible</small></div></li>
            </ol>
          </section>
        </div>

        <aside class="bt-panel">
          <app-deposit-funding-panel
            title="Alimenter le solde"
            hint="Le gérant paie via Mobile Money avant d'assigner un collaborateur à une mission reçue."
            submitLabel="Payer via Mobile Money"
            (funded)="onFunded($event)"
          />
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .main { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
    .steps .bt-timeline__dot { font-size: 11px; font-weight: 650; color: var(--bt-navy-900); background: var(--bt-blue-soft); border-color: var(--bt-blue-border); }
    .steps li strong { color: var(--bt-ink) !important; font-weight: 600 !important; }
    @media (max-width: 1000px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class EnterpriseDepositComponent implements OnInit {
  loading = true;
  depositBalance = 0;
  depositLocked = 0;

  constructor(private enterpriseService: EnterpriseService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.enterpriseService.getProfile().subscribe({
      next: (p) => {
        this.depositBalance = Number(p.deposit_balance ?? 0);
        this.depositLocked = Number(p.deposit_locked ?? 0);
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }

  onFunded(result: DepositFundResult): void {
    this.depositBalance = result.deposit_balance;
    if (result.deposit_locked != null) this.depositLocked = result.deposit_locked;
    this.load();
  }
}

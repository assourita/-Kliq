import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OffersService, OfferItem, NegotiationItem } from '../../../core/services/offers.service';
import { FinanceService, FinanceSummary } from '../../../core/services/finance.service';
import { AuthService } from '../../../core/services/auth.service';
import { formatXOF } from '../../../core/constants/africa.constants';

@Component({
  selector: 'app-mission-offers',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Comparaison</span>
          <h1>Offres reçues</h1>
          <p>Comparez les propositions, négociez, puis choisissez votre prestataire.</p>
        </div>
        <a class="bt-btn" [routerLink]="['/client/missions', missionId]"><mat-icon>arrow_back</mat-icon> Mission</a>
      </header>

      <div *ngIf="loading" class="center"><mat-spinner diameter="40"></mat-spinner></div>

      <div class="grid" *ngIf="!loading">
        <article class="card" *ngFor="let o of offers">
          <div class="top">
            <strong>{{ o.provider?.display_name || (o.provider?.first_name + ' ' + o.provider?.last_name) }}</strong>
            <span class="price">{{ xof(o.price) }}</span>
          </div>
          <p class="muted">Budget mission : {{ xof(o.mission_budget || 0) }}</p>
          <p>{{ o.solution_description || 'Sans description' }}</p>
          <p class="muted" *ngIf="o.estimated_duration_minutes">Délai estimé : {{ o.estimated_duration_minutes }} min</p>
          <span class="badge">{{ o.status }}</span>
          <div class="actions" *ngIf="o.is_open">
            <button type="button" class="bt-btn bt-btn--primary" (click)="select(o)">Choisir</button>
            <button type="button" class="bt-btn" (click)="openNego(o)">Négocier</button>
          </div>
          <div class="nego" *ngIf="negoOfferId === o.id">
            <mat-form-field appearance="outline" class="full">
              <mat-label>Votre proposition (FCFA)</mat-label>
              <input matInput type="number" [(ngModel)]="negoAmount">
            </mat-form-field>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Message</mat-label>
              <input matInput [(ngModel)]="negoMessage">
            </mat-form-field>
            <button type="button" class="bt-btn bt-btn--primary" (click)="startNego(o)" [disabled]="!negoAmount">Envoyer</button>
          </div>
        </article>
        <div class="empty" *ngIf="!offers.length">Aucune offre pour le moment.</div>
      </div>

      <section class="finance" *ngIf="finance && paymentDirect">
        <h2>Paiement</h2>
        <p>Vous paierez le prestataire directement, au prix convenu, une fois le travail fait. Aucune commission, aucune caution.</p>
      </section>
      <section class="finance" *ngIf="finance && !paymentDirect">
        <h2>Conditions financières</h2>
        <p>Vous payez : <strong>{{ xof(finance.commission.gross_amount) }}</strong></p>
        <p>Commission plateforme ({{ finance.commission.fee_percent }}%) :
          <strong>{{ xof(finance.commission.platform_fee) }}</strong></p>
        <p>Prestataire reçoit : <strong>{{ xof(finance.commission.provider_amount) }}</strong></p>
        <p *ngIf="finance.guarantee?.required">
          Caution conditionnelle : <strong>{{ xof(finance.guarantee.amount) }}</strong>
          — {{ finance.guarantee.reason }}
        </p>
        <p *ngIf="!finance.guarantee?.required">Aucune caution requise pour cette mission.</p>
      </section>

      <section class="nego-panel" *ngIf="activeNego">
        <h2>Négociation en cours</h2>
        <div class="prop" *ngFor="let p of activeNego.proposals">
          <div>
            <strong>{{ p.author?.display_name || 'Partie' }}</strong>
            — {{ xof(p.amount) }}
            <span class="badge">{{ p.status }}</span>
          </div>
          <p *ngIf="p.message">{{ p.message }}</p>
          <div class="actions" *ngIf="p.is_actionable && p.author?.id !== meId">
            <button type="button" class="bt-btn bt-btn--primary" (click)="accept(p.id)">Accepter</button>
            <button type="button" class="bt-btn" (click)="refuse(p.id)">Refuser</button>
            <input type="number" [(ngModel)]="counterAmount" placeholder="Contre-proposition">
            <button type="button" class="bt-btn" (click)="counter(p.id)" [disabled]="!counterAmount">Contre</button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1rem; background: #fff; }
    .top { display: flex; justify-content: space-between; gap: .5rem; }
    .price { font-weight: 700; font-size: 1.1rem; }
    .muted { color: #6b7280; font-size: .85rem; }
    .badge { display: inline-block; font-size: .75rem; background: #e5e7eb; padding: .15rem .5rem; border-radius: 999px; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .75rem; align-items: center; }
    .nego, .nego-panel { margin-top: 1rem; border-top: 1px solid #eee; padding-top: .75rem; }
    .full { width: 100%; }
    .prop { padding: .75rem 0; border-bottom: 1px solid #f3f4f6; }
    .center { display: flex; justify-content: center; padding: 2rem; }
    .empty { color: #6b7280; }
    .finance { margin: 1rem 0; padding: 1rem; border-radius: 14px; border: 1px solid rgba(0,0,0,.08); background: #fff; }
  `],
})
export class MissionOffersComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  missionId = '';
  offers: OfferItem[] = [];
  loading = false;
  negoOfferId: string | null = null;
  negoAmount: number | null = null;
  negoMessage = '';
  activeNego: NegotiationItem | null = null;
  counterAmount: number | null = null;
  finance: FinanceSummary | null = null;
  meId = '';
  xof = formatXOF;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private offersApi: OffersService,
    private financeApi: FinanceService,
    private auth: AuthService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.missionId = this.route.snapshot.paramMap.get('id') || '';
    this.meId = this.auth.getCurrentUser()?.id || '';
    this.load();
    this.loadFinance();
  }

  load(): void {
    this.loading = true;
    this.offersApi.offersForMission(this.missionId).subscribe({
      next: (list) => { this.offers = list; this.loading = false; },
      error: () => { this.loading = false; this.snack.open('Chargement impossible', 'OK', { duration: 3000 }); },
    });
  }

  loadFinance(): void {
    this.financeApi.missionSummary(this.missionId).subscribe({
      next: (s) => { this.finance = s; },
      error: () => { this.finance = null; },
    });
  }

  select(o: OfferItem): void {
    this.offersApi.selectOffer(o.id).subscribe({
      next: (agreement: any) => {
        this.finance = agreement?.finance || this.finance;
        const caution = this.paymentDirect ? ' Vous le paierez directement à la fin.' : agreement?.finance?.guarantee?.required
          ? ` Caution : ${this.xof(agreement.finance.guarantee.amount)}.`
          : ' Aucune caution.';
        this.snack.open(`Prestataire sélectionné.${caution}`, 'OK', { duration: 4000 });
        this.router.navigate(['/client/missions', this.missionId]);
      },
      error: (err) => this.snack.open(err?.error?.detail || 'Sélection impossible', 'OK', { duration: 4000 }),
    });
  }

  openNego(o: OfferItem): void {
    this.negoOfferId = o.id;
    this.negoAmount = Number(o.price);
  }

  startNego(o: OfferItem): void {
    if (!this.negoAmount) return;
    this.offersApi.startOfferNegotiation(o.id, this.negoAmount, this.negoMessage).subscribe({
      next: (n) => {
        this.activeNego = n;
        this.negoOfferId = null;
        this.snack.open('Proposition envoyée', 'OK', { duration: 2500 });
        this.load();
      },
      error: (err) => this.snack.open(err?.error?.detail || 'Négociation impossible', 'OK', { duration: 4000 }),
    });
  }

  accept(id: string): void {
    this.offersApi.acceptProposal(id).subscribe({
      next: (a) => {
        this.snack.open(`Accord à ${this.xof(a.final_price)}`, 'OK', { duration: 3000 });
        this.router.navigate(['/client/missions', a.mission]);
      },
      error: (err) => this.snack.open(err?.error?.detail || 'Acceptation impossible', 'OK', { duration: 4000 }),
    });
  }

  refuse(id: string): void {
    this.offersApi.refuseProposal(id).subscribe({
      next: (n) => { this.activeNego = n; this.snack.open('Proposition refusée', 'OK', { duration: 2500 }); },
      error: (err) => this.snack.open(err?.error?.detail || 'Action impossible', 'OK', { duration: 4000 }),
    });
  }

  counter(id: string): void {
    if (!this.counterAmount) return;
    this.offersApi.counterProposal(id, this.counterAmount).subscribe({
      next: (n) => { this.activeNego = n; this.counterAmount = null; },
      error: (err) => this.snack.open(err?.error?.detail || 'Contre-proposition impossible', 'OK', { duration: 4000 }),
    });
  }
}

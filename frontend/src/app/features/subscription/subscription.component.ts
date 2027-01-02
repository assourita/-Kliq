import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { formatXOF } from '../../core/constants/africa.constants';
import {
  Purchase, PurchaseKind, SubscriptionOffers, SubscriptionsService,
} from '../../core/services/subscriptions.service';
import { BuyDialogComponent, BuyDialogData } from '../../shared/components/buy-dialog/buy-dialog.component';

@Component({
  selector: 'app-subscription',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule],
  template: `
    <div class="page" *ngIf="offers as o">
      <h1>Abonnement et mise en avant</h1>

      <div class="card quota" *ngIf="o.launch_free_until && sellsToProviders(o)">
        <mat-icon>celebration</mat-icon>
        <div>
          <strong>Période de lancement</strong>
          <p>Candidatures illimitées et gratuites jusqu'au {{ o.launch_free_until | date:'dd/MM/yyyy' }}.</p>
        </div>
      </div>

      <div class="card quota" *ngIf="!o.launch_free_until && sellsToProviders(o)">
        <mat-icon>send</mat-icon>
        <div>
          <strong>Candidatures ce mois-ci</strong>
          <p *ngIf="o.quota.unlimited">Illimitées grâce à votre abonnement.</p>
          <p *ngIf="!o.quota.unlimited">
            {{ o.quota.used }} / {{ o.quota.limit }} gratuites utilisées
            ({{ o.quota.remaining }} restantes). Le compteur repart à zéro le 1er du mois.
          </p>
        </div>
      </div>

      <div class="grid">
        <div class="card offer" *ngIf="o.kinds.includes(o.subscription_kind)">
          <h2>{{ o.labels[o.subscription_kind] }}</h2>
          <p class="price">{{ xof(o.prices[o.subscription_kind]) }} <span>/ {{ o.durations[o.subscription_kind] }} jours</span></p>
          <ul>
            <li>Candidatures illimitées</li>
            <li>Paiement entre vous et vos clients, sans commission</li>
          </ul>
          <p *ngIf="o.active_subscription" class="active">
            Actif jusqu'au {{ o.active_subscription.ends_at | date:'dd/MM/yyyy' }}
          </p>
          <button mat-flat-button color="primary" (click)="buy(o.subscription_kind)">
            {{ o.active_subscription ? 'Prolonger' : 'S\\'abonner' }}
          </button>
        </div>

        <div class="card offer" *ngIf="o.kinds.includes('client_regular')">
          <h2>{{ o.labels.client_regular }}</h2>
          <p class="price">{{ xof(o.prices.client_regular) }} <span>/ {{ o.durations.client_regular }} jours</span></p>
          <ul>
            <li>Un conseiller joignable sur WhatsApp, qui vous aide à trouver un prestataire vérifié</li>
            <li>Un bilan de vos missions chaque mois</li>
          </ul>
          <ng-container *ngIf="o.client_regular as c">
            <p class="active">Actif jusqu'au {{ c.ends_at | date:'dd/MM/yyyy' }}</p>
            <p>
              Ce mois-ci : {{ c.summary.published }} mission(s) publiée(s), {{ c.summary.completed }} terminée(s),
              {{ xof(c.summary.spent) }} de prestations.
            </p>
            <p *ngIf="c.whatsapp_url">
              <a mat-button [href]="c.whatsapp_url" target="_blank" rel="noopener">Écrire à mon conseiller</a>
            </p>
          </ng-container>
          <button mat-flat-button color="primary" (click)="buy('client_regular')">
            {{ o.client_regular ? 'Prolonger' : 'S\\'abonner' }}
          </button>
        </div>

        <div class="card offer" *ngIf="o.kinds.includes('profile_boost')">
          <h2>{{ o.labels.profile_boost }}</h2>
          <p class="price">{{ xof(o.prices.profile_boost) }} <span>/ {{ o.durations.profile_boost }} jours</span></p>
          <ul>
            <li>Votre profil remonte en tête des suggestions faites aux clients</li>
            <li>Mention « Mis en avant »</li>
          </ul>
          <p *ngIf="o.profile_boost_until" class="active">
            Actif jusqu'au {{ o.profile_boost_until | date:'dd/MM/yyyy' }}
          </p>
          <button mat-stroked-button color="primary" (click)="buy('profile_boost')">
            {{ o.profile_boost_until ? 'Prolonger' : 'Mettre en avant' }}
          </button>
        </div>
      </div>

      <h2 class="history-title" *ngIf="purchases.length">Historique</h2>
      <div class="row" *ngFor="let p of purchases">
        <span>{{ p.kind_label }}<span *ngIf="p.mission_title"> — {{ p.mission_title }}</span></span>
        <span>{{ xof(+p.amount) }}</span>
        <span>{{ p.status_label }}</span>
        <span>{{ p.created_at | date:'dd/MM/yyyy' }}</span>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 900px; margin: 0 auto; padding: 1.5rem 1rem; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1.1rem; background: #fff; }
    .quota { display: flex; gap: .75rem; align-items: flex-start; margin-bottom: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .price { font-size: 1.5rem; font-weight: 700; margin: .25rem 0 .5rem; }
    .price span { font-size: .9rem; font-weight: 400; color: #64748b; }
    ul { padding-left: 1.1rem; color: #334155; }
    .active { color: #166534; font-weight: 600; }
    .history-title { margin-top: 1.5rem; }
    .row { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: .5rem; padding: .5rem 0; border-bottom: 1px solid #f1f5f9; font-size: .9rem; }
  `],
})
export class SubscriptionComponent implements OnInit {
  offers: SubscriptionOffers | null = null;
  purchases: Purchase[] = [];
  xof = formatXOF;

  constructor(private service: SubscriptionsService, private dialog: MatDialog) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.offers().subscribe((o) => (this.offers = o));
    this.service.purchases().subscribe((p) => (this.purchases = p));
  }

  sellsToProviders(o: SubscriptionOffers): boolean {
    return o.kinds.includes('profile_boost');
  }

  buy(kind: PurchaseKind): void {
    if (!this.offers) return;
    const data: BuyDialogData = {
      kind,
      label: this.offers.labels[kind],
      price: this.offers.prices[kind],
      durationDays: this.offers.durations[kind],
    };
    this.dialog.open(BuyDialogComponent, { data, width: '440px' }).afterClosed().subscribe(() => this.load());
  }
}

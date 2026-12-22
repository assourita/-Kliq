import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpClient } from '@angular/common/http';
import {
  CatalogService,
  CatalogServiceItem,
  ServiceOption,
} from '../../../core/services/catalog.service';
import { OffersService } from '../../../core/services/offers.service';
import { FinanceService, FinanceSummary } from '../../../core/services/finance.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import { MarketService } from '../../../core/services/market.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-client-explore',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatCheckboxModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Explorer</span>
          <h1>Catalogue de services</h1>
          <p>Comparez les prestations à prix fixe et commandez directement un prestataire.</p>
        </div>
      </header>

      <div class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Recherche</mat-label>
          <input matInput [(ngModel)]="q" (keyup.enter)="load()" placeholder="climatiseur, réparation…">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Ville</mat-label>
          <input matInput [(ngModel)]="city">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Catégorie</mat-label>
          <mat-select [(ngModel)]="category">
            <mat-option value="">Toutes</mat-option>
            <mat-option *ngFor="let c of categories" [value]="c.id">{{ c.name }}</mat-option>
          </mat-select>
        </mat-form-field>
        <button type="button" class="bt-btn bt-btn--primary" (click)="load()"><mat-icon>search</mat-icon> Filtrer</button>
      </div>

      <div *ngIf="loading" class="center"><mat-spinner diameter="40"></mat-spinner></div>

      <div class="layout" *ngIf="!loading">
        <div class="svc-grid">
          <article
            class="svc-card"
            *ngFor="let s of services"
            [class.selected]="selected?.id === s.id"
            (click)="select(s)"
          >
            <div class="svc-card__top">
              <span class="badge">{{ s.pricing_type === 'negotiable' ? 'Négociable' : 'Prix fixe' }}</span>
              <strong>{{ xof(s.price) }}</strong>
            </div>
            <h3>{{ s.title }}</h3>
            <p class="muted">{{ s.provider?.display_name || (s.provider?.first_name + ' ' + s.provider?.last_name) }}</p>
            <p class="muted">{{ s.city || 'Bamako' }} · {{ s.category_name || 'Service' }}</p>
            <p class="desc">{{ s.description }}</p>
          </article>
          <div class="empty" *ngIf="!services.length">
            <mat-icon>travel_explore</mat-icon>
            <p>Aucun service publié pour ces critères.</p>
          </div>
        </div>

        <aside class="detail" *ngIf="selected">
          <h2>{{ selected.title }}</h2>
          <p class="price">{{ xof(selected.price) }}</p>
          <p>{{ selected.description }}</p>
          <p class="muted" *ngIf="selected.includes"><strong>Inclus :</strong> {{ selected.includes }}</p>

          <div class="options" *ngIf="selected.options?.length">
            <h3>Options</h3>
            <label class="opt" *ngFor="let o of selected.options">
              <mat-checkbox
                [checked]="isOptionSelected(o)"
                (change)="toggleOption(o, $event.checked)"
              ></mat-checkbox>
              <span>{{ o.name }} (+{{ xof(o.price) }})</span>
            </label>
          </div>

          <mat-form-field appearance="outline" class="full">
            <mat-label>Adresse d'intervention</mat-label>
            <input matInput [(ngModel)]="orderAddress">
          </mat-form-field>
          <mat-form-field appearance="outline" class="full">
            <mat-label>Notes</mat-label>
            <textarea matInput rows="2" [(ngModel)]="orderNotes"></textarea>
          </mat-form-field>

          <div class="total" *ngIf="selected.pricing_type === 'fixed'">
            Total estimé : <strong>{{ xof(orderTotal) }}</strong>
          </div>
          <div class="finance-box" *ngIf="directPayment">
            <p>Paiement direct : vous payez le prestataire vous-même (espèces, Orange Money ou Moov Money)
              une fois le travail terminé. Rien n'est débité maintenant.</p>
          </div>
          <div class="finance-box" *ngIf="financePreview && !directPayment">
            <p>Commission ({{ financePreview.commission.fee_percent }}%) :
              {{ xof(financePreview.commission.platform_fee) }}</p>
            <p>Prestataire : {{ xof(financePreview.commission.provider_amount) }}</p>
            <p *ngIf="financePreview.guarantee?.required">
              Caution : {{ xof(financePreview.guarantee.amount) }} — {{ financePreview.guarantee.reason }}
            </p>
            <p *ngIf="!financePreview.guarantee?.required">Aucune caution requise.</p>
          </div>

          <ng-container *ngIf="selected.pricing_type === 'fixed'">
            <button
              type="button"
              class="bt-btn bt-btn--primary full-btn"
              [disabled]="ordering"
              (click)="order()"
            >
              {{ ordering ? 'Commande…' : 'Commander' }}
            </button>
          </ng-container>

          <ng-container *ngIf="selected.pricing_type === 'negotiable'">
            <mat-form-field appearance="outline" class="full">
              <mat-label>Votre proposition (FCFA)</mat-label>
              <input matInput type="number" [(ngModel)]="negoAmount">
            </mat-form-field>
            <button
              type="button"
              class="bt-btn bt-btn--primary full-btn"
              [disabled]="ordering || !negoAmount"
              (click)="negotiate()"
            >
              {{ ordering ? 'Envoi…' : 'Négocier le prix' }}
            </button>
          </ng-container>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .filters { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin-bottom: 1rem; }
    .layout { display: grid; grid-template-columns: 1fr minmax(280px, 360px); gap: 1.25rem; align-items: start; }
    .svc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1rem; }
    .svc-card { border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1rem; background: #fff; cursor: pointer; transition: box-shadow .15s; }
    .svc-card:hover, .svc-card.selected { box-shadow: 0 8px 24px rgba(0,0,0,.08); border-color: rgba(0,0,0,.18); }
    .svc-card__top { display: flex; justify-content: space-between; margin-bottom: .35rem; }
    .badge { font-size: .75rem; background: #e0f2fe; color: #075985; padding: .15rem .5rem; border-radius: 999px; }
    .muted { color: #6b7280; font-size: .85rem; margin: .15rem 0; }
    .desc { font-size: .9rem; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .detail { position: sticky; top: 1rem; border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1.1rem; background: #fff; }
    .price { font-size: 1.35rem; font-weight: 700; margin: .25rem 0 0.75rem; }
    .options { margin: .75rem 0; }
    .opt { display: flex; align-items: center; gap: .5rem; margin: .35rem 0; }
    .full { width: 100%; }
    .total { margin: .75rem 0; }
    .full-btn { width: 100%; }
    .center { display: flex; justify-content: center; padding: 2rem; }
    .empty { grid-column: 1 / -1; text-align: center; color: #6b7280; padding: 2rem; }
    .finance-box { margin: .75rem 0; padding: .75rem; border-radius: 12px; background: #f8fafc; font-size: .9rem; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .detail { position: static; } }
  `],
})
export class ClientExploreComponent implements OnInit {
  services: CatalogServiceItem[] = [];
  categories: { id: string; name: string }[] = [];
  selected: CatalogServiceItem | null = null;
  selectedOptionIds = new Set<string>();
  loading = false;
  ordering = false;
  q = '';
  city = 'Bamako';
  category = '';
  orderAddress = '';
  orderNotes = '';
  negoAmount: number | null = null;
  financePreview: FinanceSummary | null = null;
  directPayment = false;

  xof = formatXOF;

  constructor(
    private catalog: CatalogService,
    private offers: OffersService,
    private finance: FinanceService,
    private http: HttpClient,
    private snack: MatSnackBar,
    private router: Router,
    private market: MarketService,
  ) {}

  ngOnInit(): void {
    this.market.isDirectPayment().subscribe((d) => (this.directPayment = d));
    this.load();
    this.http.get<any>(`${environment.apiUrl}/categories/`).subscribe({
      next: (res) => { this.categories = Array.isArray(res) ? res : (res.results || []); },
    });
  }

  get orderTotal(): number {
    if (!this.selected) return 0;
    const base = Number(this.selected.price) || 0;
    const opts = (this.selected.options || [])
      .filter((o) => o.id && this.selectedOptionIds.has(o.id))
      .reduce((sum, o) => sum + Number(o.price || 0), 0);
    return base + opts;
  }

  load(): void {
    this.loading = true;
    this.selected = null;
    this.catalog.explore({
      q: this.q,
      city: this.city,
      category: this.category || undefined,
    }).subscribe({
      next: (list) => { this.services = list; this.loading = false; },
      error: () => {
        this.loading = false;
        this.snack.open('Impossible de charger le catalogue', 'OK', { duration: 3000 });
      },
    });
  }

  select(s: CatalogServiceItem): void {
    this.selectedOptionIds.clear();
    this.catalog.get(s.id).subscribe({
      next: (detail) => {
        this.selected = detail;
        this.orderAddress = detail.service_area || detail.city || 'Bamako';
        this.negoAmount = Number(detail.price) || null;
        (detail.options || []).filter((o) => o.is_required && o.id).forEach((o) => this.selectedOptionIds.add(o.id!));
        this.refreshFinancePreview();
      },
      error: () => this.snack.open('Détail indisponible', 'OK', { duration: 3000 }),
    });
  }

  refreshFinancePreview(): void {
    if (!this.selected) {
      this.financePreview = null;
      return;
    }
    this.finance.preview({
      amount: this.orderTotal || Number(this.selected.price),
      category_id: this.selected.category || undefined,
      provider_id: this.selected.provider?.id,
      currency: this.selected.currency || 'XOF',
    }).subscribe({
      next: (s) => { this.financePreview = s; },
      error: () => { this.financePreview = null; },
    });
  }

  isOptionSelected(o: ServiceOption): boolean {
    return !!o.id && this.selectedOptionIds.has(o.id);
  }

  toggleOption(o: ServiceOption, checked: boolean): void {
    if (!o.id) return;
    if (checked) this.selectedOptionIds.add(o.id);
    else this.selectedOptionIds.delete(o.id);
  }

  order(): void {
    if (!this.selected) return;
    this.ordering = true;
    this.catalog.order(this.selected.id, {
      address: this.orderAddress,
      city: this.city || this.selected.city || 'Bamako',
      notes: this.orderNotes,
      option_ids: [...this.selectedOptionIds],
    }).subscribe({
      next: (mission) => {
        this.ordering = false;
        this.snack.open('Commande créée — en attente du prestataire', 'OK', { duration: 3500 });
        this.router.navigate(['/client/missions', mission.id]);
      },
      error: (err) => {
        this.ordering = false;
        this.snack.open(err?.error?.detail || 'Commande impossible', 'OK', { duration: 4000 });
      },
    });
  }

  negotiate(): void {
    if (!this.selected || !this.negoAmount) return;
    this.ordering = true;
    this.offers.startCatalogNegotiation(this.selected.id, this.negoAmount, this.orderNotes).subscribe({
      next: () => {
        this.ordering = false;
        this.snack.open('Proposition envoyée au prestataire', 'OK', { duration: 3500 });
        this.router.navigate(['/client/negotiations']);
      },
      error: (err) => {
        this.ordering = false;
        this.snack.open(err?.error?.detail || 'Négociation impossible', 'OK', { duration: 4000 });
      },
    });
  }
}

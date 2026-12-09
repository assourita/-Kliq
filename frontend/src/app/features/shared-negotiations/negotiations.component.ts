import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OffersService, NegotiationItem } from '../../core/services/offers.service';
import { AuthService } from '../../core/services/auth.service';
import { formatXOF } from '../../core/constants/africa.constants';

@Component({
  selector: 'app-negotiations',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Commercial</span>
          <h1>Négociations</h1>
          <p>Suivez vos propositions de prix et contre-propositions.</p>
        </div>
        <button type="button" class="bt-btn" (click)="load()"><mat-icon>refresh</mat-icon></button>
      </header>

      <div *ngIf="loading" class="center"><mat-spinner diameter="40"></mat-spinner></div>

      <div class="list" *ngIf="!loading">
        <article class="card" *ngFor="let n of negotiations" [class.open]="selected?.id === n.id" (click)="select(n)">
          <div class="top">
            <strong>{{ n.service_title || n.mission_title || n.subject_type }}</strong>
            <span class="badge">{{ n.status }}</span>
          </div>
          <p class="muted">
            {{ n.subject_type === 'catalog_service' ? 'Catalogue' : 'Mission' }}
            · {{ n.proposals.length || 0 }} proposition(s)
          </p>
          <p *ngIf="n.final_price">Accord : {{ xof(n.final_price) }}</p>
        </article>
        <div class="empty" *ngIf="!negotiations.length">Aucune négociation.</div>
      </div>

      <aside class="detail" *ngIf="selected">
        <h2>Historique</h2>
        <div class="prop" *ngFor="let p of selected.proposals">
          <div>
            <strong>{{ p.author?.display_name || '—' }}</strong>
            {{ xof(p.amount) }}
            <span class="badge">{{ p.status }}</span>
          </div>
          <p *ngIf="p.message">{{ p.message }}</p>
          <div class="actions" *ngIf="p.is_actionable && p.author?.id !== meId">
            <button type="button" class="bt-btn bt-btn--primary" (click)="accept(p.id); $event.stopPropagation()">Accepter</button>
            <button type="button" class="bt-btn" (click)="refuse(p.id); $event.stopPropagation()">Refuser</button>
            <input type="number" [(ngModel)]="counterAmount" (click)="$event.stopPropagation()" placeholder="Contre-proposition FCFA">
            <button type="button" class="bt-btn" (click)="counter(p.id); $event.stopPropagation()" [disabled]="!counterAmount">Contre</button>
          </div>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    .list { display: grid; gap: .75rem; margin-bottom: 1rem; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 1rem; background: #fff; cursor: pointer; }
    .card.open { border-color: rgba(0,0,0,.25); }
    .top { display: flex; justify-content: space-between; gap: .5rem; }
    .badge { font-size: .75rem; background: #e5e7eb; padding: .15rem .5rem; border-radius: 999px; }
    .muted { color: #6b7280; font-size: .85rem; }
    .detail { border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 1rem; background: #fff; }
    .prop { padding: .65rem 0; border-bottom: 1px solid #f3f4f6; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .4rem; align-items: center; }
    .center { display: flex; justify-content: center; padding: 2rem; }
    .empty { color: #6b7280; }
  `],
})
export class NegotiationsComponent implements OnInit {
  negotiations: NegotiationItem[] = [];
  selected: NegotiationItem | null = null;
  loading = false;
  counterAmount: number | null = null;
  meId = '';
  xof = formatXOF;

  constructor(
    private offers: OffersService,
    private auth: AuthService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.meId = this.auth.getCurrentUser()?.id || '';
    this.load();
  }

  load(): void {
    this.loading = true;
    this.offers.listNegotiations().subscribe({
      next: (res) => {
        this.negotiations = Array.isArray(res) ? res : (res.results || []);
        this.loading = false;
        if (this.selected) {
          this.selected = this.negotiations.find((n) => n.id === this.selected!.id) || null;
        }
      },
      error: () => { this.loading = false; },
    });
  }

  select(n: NegotiationItem): void {
    this.offers.getNegotiation(n.id).subscribe({
      next: (detail) => { this.selected = detail; },
    });
  }

  accept(id: string): void {
    this.offers.acceptProposal(id).subscribe({
      next: (a) => {
        this.snack.open(`Accord verrouillé : ${this.xof(a.final_price)}`, 'OK', { duration: 3500 });
        this.load();
      },
      error: (err) => this.snack.open(err?.error?.detail || 'Impossible', 'OK', { duration: 4000 }),
    });
  }

  refuse(id: string): void {
    this.offers.refuseProposal(id).subscribe({
      next: (n) => { this.selected = n; this.load(); },
      error: (err) => this.snack.open(err?.error?.detail || 'Impossible', 'OK', { duration: 4000 }),
    });
  }

  counter(id: string): void {
    if (!this.counterAmount) return;
    this.offers.counterProposal(id, this.counterAmount).subscribe({
      next: (n) => { this.selected = n; this.counterAmount = null; this.load(); },
      error: (err) => this.snack.open(err?.error?.detail || 'Impossible', 'OK', { duration: 4000 }),
    });
  }
}

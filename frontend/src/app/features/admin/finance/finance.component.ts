import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { environment } from '../../../../environments/environment';
import { formatXOF } from '../../../core/constants/africa.constants';

@Component({
  selector: 'app-admin-finance',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Finance</span>
          <h1>Cautions & registre</h1>
          <p>Supervision des cautions conditionnelles, contestations et écritures ledger.</p>
        </div>
        <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon></button>
      </header>

      <div class="filters">
        <select [(ngModel)]="contestFilter" (change)="load()">
          <option value="">Toutes contestations</option>
          <option value="open">Contestations ouvertes</option>
          <option value="upheld">Acceptées</option>
          <option value="rejected">Rejetées</option>
        </select>
        <select [(ngModel)]="statusFilter" (change)="load()">
          <option value="">Tous statuts caution</option>
          <option value="held">Bloquées</option>
          <option value="disputed">Contestées</option>
          <option value="forfeited">Retenues</option>
          <option value="released">Restituées</option>
          <option value="pending_deposit">En attente dépôt</option>
        </select>
      </div>

      <div *ngIf="loading" class="center"><mat-spinner diameter="40"></mat-spinner></div>

      <div class="grid" *ngIf="!loading">
        <article class="card" *ngFor="let g of guarantees">
          <div class="top">
            <strong>{{ g.mission }}</strong>
            <span class="badge">{{ g.status }}</span>
          </div>
          <p>Montant : <strong>{{ xof(g.amount) }}</strong>
            <span *ngIf="g.amount_held"> · bloqué {{ xof(g.amount_held) }}</span>
            <span *ngIf="g.amount_forfeited"> · retenu {{ xof(g.amount_forfeited) }}</span>
          </p>
          <p class="muted">{{ g.reason || '—' }}</p>
          <p class="muted" *ngIf="g.contest_status && g.contest_status !== 'none'">
            Contestation : {{ g.contest_status }} — {{ g.contest_reason }}
          </p>
          <div class="actions" *ngIf="g.contest_status === 'open'">
            <textarea [(ngModel)]="resolutions[g.id]" rows="2" placeholder="Décision admin…"></textarea>
            <button type="button" class="bt-btn bt-btn--primary" (click)="resolve(g, true)">Restituer</button>
            <button type="button" class="bt-btn" (click)="resolve(g, false)">Rejeter</button>
          </div>
        </article>
        <div class="empty" *ngIf="!guarantees.length">Aucune caution pour ces filtres.</div>
      </div>

      <section class="ledger">
        <h2>Dernières écritures</h2>
        <table *ngIf="ledger.length">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Sens</th><th>Montant</th><th>Libellé</th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let e of ledger">
              <td>{{ e.created_at | date:'short' }}</td>
              <td>{{ e.entry_type }}</td>
              <td>{{ e.direction }}</td>
              <td>{{ xof(e.amount) }}</td>
              <td>{{ e.label }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  `,
  styles: [`
    .filters { display: flex; gap: .75rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .filters select { padding: .5rem .75rem; border-radius: 10px; border: 1px solid #ddd; }
    .grid { display: grid; gap: .75rem; margin-bottom: 1.5rem; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 1rem; background: #fff; }
    .top { display: flex; justify-content: space-between; gap: .5rem; }
    .badge { font-size: .75rem; background: #e5e7eb; padding: .15rem .5rem; border-radius: 999px; }
    .muted { color: #6b7280; font-size: .85rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .5rem; align-items: flex-start; }
    .actions textarea { width: 100%; border-radius: 8px; border: 1px solid #ddd; padding: .5rem; }
    .ledger table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; }
    .ledger th, .ledger td { padding: .55rem .7rem; border-bottom: 1px solid #f3f4f6; text-align: left; font-size: .875rem; }
    .center { display: flex; justify-content: center; padding: 2rem; }
    .empty { color: #6b7280; }
  `],
})
export class AdminFinanceComponent implements OnInit {
  guarantees: any[] = [];
  ledger: any[] = [];
  loading = false;
  contestFilter = 'open';
  statusFilter = '';
  resolutions: Record<string, string> = {};
  xof = formatXOF;
  private base = `${environment.apiUrl}/finance`;

  constructor(private http: HttpClient, private snack: MatSnackBar) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    const params: any = {};
    if (this.contestFilter) params.contest_status = this.contestFilter;
    if (this.statusFilter) params.status = this.statusFilter;

    this.http.get<any>(`${this.base}/guarantees/`, { params }).subscribe({
      next: (res) => {
        this.guarantees = Array.isArray(res) ? res : (res.results || []);
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
    this.http.get<any>(`${this.base}/ledger/`).subscribe({
      next: (res) => {
        this.ledger = (Array.isArray(res) ? res : (res.results || [])).slice(0, 30);
      },
    });
  }

  resolve(g: any, uphold: boolean): void {
    this.http.post(`${this.base}/guarantees/${g.id}/resolve-contest/`, {
      uphold,
      resolution: this.resolutions[g.id] || (uphold ? 'Restitution ordonnée' : 'Contestation rejetée'),
    }).subscribe({
      next: () => {
        this.snack.open(uphold ? 'Restitution ordonnée' : 'Contestation rejetée', 'OK', { duration: 3000 });
        this.load();
      },
      error: (err) => this.snack.open(err?.error?.detail || 'Action impossible', 'OK', { duration: 4000 }),
    });
  }
}

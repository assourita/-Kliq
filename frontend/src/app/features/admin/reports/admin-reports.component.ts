import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ReportsService, UserReport } from '../../../core/services/reports.service';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatSnackBarModule,
  ],
  template: `
    <div class="page">
      <div class="top">
        <h1>Signalements</h1>
        <mat-form-field appearance="outline" class="filter">
          <mat-label>Statut</mat-label>
          <mat-select [(ngModel)]="status" (selectionChange)="load()">
            <mat-option value="">Tous</mat-option>
            <mat-option value="open">Ouverts</mat-option>
            <mat-option value="under_review">En cours d'examen</mat-option>
            <mat-option value="founded">Fondés</mat-option>
            <mat-option value="unfounded">Non fondés</mat-option>
          </mat-select>
        </mat-form-field>
      </div>
      <p class="intro">
        Fondé : avertissement au 1er, suspension de 7 jours au 2e, bannissement au 3e signalement fondé
        de la même personne. La personne signalée et l'auteur sont notifiés.
      </p>
      <p *ngIf="!reports.length" class="empty">Aucun signalement.</p>
      <div class="card" *ngFor="let r of reports">
        <div class="head">
          <strong>{{ r.reason_label }}</strong>
          <span class="status" [class]="r.status">{{ r.status_label }}</span>
        </div>
        <p class="meta">
          {{ r.reporter?.full_name }} → <strong>{{ r.reported_user.full_name }}</strong>
          ({{ r.reported_user.user_type }}<span *ngIf="!r.reported_user.is_active">, compte fermé</span>
          <span *ngIf="r.reported_user.suspended_until">, suspendu jusqu'au {{ r.reported_user.suspended_until | date:'dd/MM/yyyy' }}</span>)
          <span *ngIf="r.mission"> · Mission « {{ r.mission.title }} »</span>
          · {{ r.created_at | date:'dd/MM/yyyy HH:mm' }}
        </p>
        <p class="desc">{{ r.description }}</p>
        <a *ngIf="r.evidence" [href]="r.evidence" target="_blank" rel="noopener">Voir la preuve</a>
        <p *ngIf="r.sanction" class="sanction">Sanction : {{ r.sanction_label }}</p>
        <p *ngIf="r.admin_note" class="note">Note : {{ r.admin_note }}</p>

        <div class="actions" *ngIf="r.status === 'open' || r.status === 'under_review'">
          <button mat-stroked-button *ngIf="r.status === 'open'" (click)="review(r)">Prendre en charge</button>
          <mat-form-field appearance="outline" class="note-field">
            <mat-label>Note de décision</mat-label>
            <input matInput [(ngModel)]="notes[r.id]">
          </mat-form-field>
          <button mat-flat-button color="warn" [disabled]="busy" (click)="decide(r, true)">Fondé</button>
          <button mat-stroked-button [disabled]="busy" (click)="decide(r, false)">Non fondé</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 960px; margin: 0 auto; padding: 1.5rem 1rem; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .filter { width: 220px; }
    .intro { color: #475569; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 1rem; margin-bottom: .75rem; background: #fff; }
    .head { display: flex; align-items: center; gap: .5rem; }
    .status { margin-left: auto; font-size: .75rem; padding: .15rem .6rem; border-radius: 999px; background: #f1f5f9; }
    .status.founded { background: #fee2e2; color: #991b1b; }
    .status.unfounded { background: #dcfce7; color: #166534; }
    .status.under_review { background: #fef9c3; color: #854d0e; }
    .meta { font-size: .85rem; color: #64748b; margin: .35rem 0; }
    .desc { white-space: pre-line; }
    .sanction { font-weight: 600; color: #991b1b; }
    .note { color: #475569; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-top: .5rem; }
    .note-field { flex: 1; min-width: 220px; }
    .empty { color: #64748b; }
  `],
})
export class AdminReportsComponent implements OnInit {
  reports: UserReport[] = [];
  status = 'open';
  notes: Record<string, string> = {};
  busy = false;

  constructor(private service: ReportsService, private snack: MatSnackBar) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.list(this.status || undefined).subscribe((rows) => (this.reports = rows));
  }

  review(r: UserReport): void {
    this.service.review(r.id).subscribe({ next: () => this.load() });
  }

  decide(r: UserReport, founded: boolean): void {
    this.busy = true;
    this.service.decide(r.id, founded, this.notes[r.id] || '').subscribe({
      next: (res) => {
        this.busy = false;
        this.snack.open(
          founded ? `Sanction appliquée : ${res.sanction_label}` : 'Signalement classé non fondé',
          'OK', { duration: 3500 },
        );
        this.load();
      },
      error: (err) => {
        this.busy = false;
        this.snack.open(err?.error?.error || 'Décision impossible', 'OK', { duration: 3500 });
      },
    });
  }
}

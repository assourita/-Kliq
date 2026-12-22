import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import { ReportsService, UserReport } from '../../core/services/reports.service';

@Component({
  selector: 'app-my-reports',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="page">
      <h1>Signalements</h1>
      <p class="intro">
        Signalez une personne depuis la page de la mission concernée (bouton « Signaler »).
        Vous voyez ici vos signalements et ceux qui vous concernent.
      </p>
      <mat-spinner *ngIf="loading" diameter="32"></mat-spinner>
      <p *ngIf="!loading && !reports.length" class="empty">Aucun signalement.</p>
      <div class="card" *ngFor="let r of reports">
        <div class="head">
          <mat-icon>{{ isMine(r) ? 'outgoing_mail' : 'report' }}</mat-icon>
          <strong>{{ r.reason_label }}</strong>
          <span class="status" [class]="r.status">{{ r.status_label }}</span>
        </div>
        <p class="meta">
          <ng-container *ngIf="isMine(r)">Vous avez signalé {{ r.reported_user.full_name }}</ng-container>
          <ng-container *ngIf="!isMine(r)">Un signalement vous concerne</ng-container>
          <span *ngIf="r.mission"> · Mission « {{ r.mission.title }} »</span>
          · {{ r.created_at | date:'dd/MM/yyyy' }}
        </p>
        <p class="desc">{{ r.description }}</p>
        <p class="sanction" *ngIf="r.sanction">Décision : {{ r.sanction_label }}</p>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 820px; margin: 0 auto; padding: 1.5rem 1rem; }
    .intro { color: #475569; margin-bottom: 1rem; }
    .card { border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 1rem; margin-bottom: .75rem; background: #fff; }
    .head { display: flex; align-items: center; gap: .5rem; }
    .status { margin-left: auto; font-size: .75rem; padding: .15rem .6rem; border-radius: 999px; background: #f1f5f9; }
    .status.founded { background: #fee2e2; color: #991b1b; }
    .status.unfounded { background: #dcfce7; color: #166534; }
    .status.under_review { background: #fef9c3; color: #854d0e; }
    .meta { font-size: .85rem; color: #64748b; margin: .35rem 0; }
    .desc { white-space: pre-line; }
    .sanction { font-weight: 600; color: #991b1b; }
    .empty { color: #64748b; }
  `],
})
export class MyReportsComponent implements OnInit {
  reports: UserReport[] = [];
  loading = true;
  private userId = '';

  constructor(private service: ReportsService, private auth: AuthService) {}

  ngOnInit(): void {
    this.userId = String(this.auth.getCurrentUser()?.id || '');
    this.service.list().subscribe({
      next: (rows) => { this.reports = rows; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  isMine(r: UserReport): boolean {
    return r.reported_user.id !== this.userId;
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MissionService, MissionSolicitation } from '../../../core/services/mission.service';
import { formatXOF } from '../../../core/constants/africa.constants';

@Component({
  selector: 'app-enterprise-solicitations',
  standalone: true,
  imports: [
    CommonModule, RouterModule, MatIconModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Opérations</span>
          <h1>Sollicitations reçues</h1>
          <p>Missions que des clients souhaitent confier directement à votre entreprise. Ouvrez une demande pour l'accepter ou la refuser.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="bt-chips">
        <button type="button" [class.is-active]="tab === 'pending'" (click)="tab = 'pending'">À traiter · {{ pending.length }}</button>
        <button type="button" [class.is-active]="tab === 'accepted'" (click)="tab = 'accepted'">Acceptées · {{ accepted.length }}</button>
        <button type="button" [class.is-active]="tab === 'closed'" (click)="tab = 'closed'">Refusées ou expirées · {{ closed.length }}</button>
      </div>

      <div class="bt-panel so-list" *ngIf="loading">
        <div class="so-skel" *ngFor="let i of [1,2,3]"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-panel so-list" *ngIf="current.length; else empty">
          <a class="so-row" *ngFor="let s of current" [routerLink]="['/enterprise/solicitations', s.id]">
            <span class="so-ico"><mat-icon>inbox</mat-icon></span>
            <div class="so-main">
              <strong>{{ s.mission_title }}</strong>
              <small>
                <ng-container *ngIf="s.client">{{ s.client.first_name }} {{ s.client.last_name }}</ng-container>
                <ng-container *ngIf="s.pickup_address"> · {{ s.pickup_address }}</ng-container>
                <ng-container *ngIf="s.deadline"> · avant le {{ s.deadline | date:'d MMM, HH:mm' }}</ng-container>
              </small>
              <p class="so-msg" *ngIf="s.message">« {{ s.message }} »</p>
            </div>
            <div class="so-side">
              <span class="so-amount">{{ formatBudget(s) }}</span>
              <span class="bt-badge" [ngClass]="'bt-badge--' + tone(s.status)">{{ statusLabel(s.status) }}</span>
            </div>
            <mat-icon class="so-go">chevron_right</mat-icon>
          </a>
        </div>
        <ng-template #empty>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>inbox</mat-icon></div>
              <strong>{{ tab === 'pending' ? 'Aucune demande à traiter' : 'Rien dans cette liste' }}</strong>
              <p>Les clients peuvent solliciter votre entreprise depuis votre profil public.</p>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .bt-page { gap: 16px; }
    .bt-chips { margin-bottom: 0; align-self: flex-start; }
    .so-list { padding: 0; overflow: hidden; }
    .so-row { display: flex; align-items: flex-start; gap: 14px; padding: 14px 18px; border-bottom: 1px solid var(--bt-border);
      text-decoration: none; color: inherit; transition: background var(--bt-fast) var(--bt-ease);
      &:last-child { border-bottom: none; }
      &:hover { background: #FAFBFC; .so-go { color: var(--bt-ink); } } }
    .so-ico { width: 36px; height: 36px; border-radius: 10px; background: var(--bt-blue-soft); border: 1px solid var(--bt-blue-border);
      color: var(--bt-navy-900); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 19px; width: 19px; height: 19px; } }
    .so-main { flex: 1; min-width: 0;
      strong { display: block; font-size: 14px; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12.5px; color: var(--bt-muted); margin-top: 2px; } }
    .so-msg { margin: 6px 0 0; font-size: 12.5px; color: var(--bt-text); font-style: italic; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .so-side { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; }
    .so-amount { font-weight: 650; color: var(--bt-ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .so-go { color: var(--bt-subtle); align-self: center; }
    .so-skel { padding: 16px 18px; border-bottom: 1px solid var(--bt-border); display: flex; flex-direction: column; gap: 6px;
      &:last-child { border-bottom: none; }
      .bt-skeleton { height: 10px; width: 35%; } .bt-skeleton + .bt-skeleton { width: 55%; } }
  `]
})
export class EnterpriseSolicitationsComponent implements OnInit {
  solicitations: MissionSolicitation[] = [];
  loading = true;
  tab: 'pending' | 'accepted' | 'closed' = 'pending';

  get current(): MissionSolicitation[] {
    if (this.tab === 'accepted') return this.accepted;
    if (this.tab === 'closed') return this.closed;
    return this.pending;
  }

  tone(status: string): string {
    const tones: Record<string, string> = { pending: 'warning', accepted: 'success', rejected: 'danger' };
    return tones[status] || 'neutral';
  }

  constructor(
    private missionService: MissionService,
    private snackBar: MatSnackBar,
  ) {}

  ngOnInit(): void { this.load(); }

  get pending() { return this.solicitations.filter(s => s.status === 'pending'); }
  get accepted() { return this.solicitations.filter(s => s.status === 'accepted'); }
  get closed() {
    return this.solicitations.filter(s => ['rejected', 'cancelled', 'expired'].includes(s.status));
  }

  load(): void {
    this.loading = true;
    this.missionService.getMySolicitations(undefined, 'enterprise').subscribe({
      next: (data) => { this.solicitations = data; this.loading = false; },
      error: () => { this.loading = false; this.snackBar.open('Erreur', 'Fermer', { duration: 4000 }); },
    });
  }

  formatBudget(s: MissionSolicitation): string {
    return formatXOF(Number(s.mission_budget));
  }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'En attente', accepted: 'Acceptée', rejected: 'Refusée',
      cancelled: 'Annulée', expired: 'Expirée',
    };
    return labels[status] || status;
  }
}

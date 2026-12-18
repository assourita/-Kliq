import { Component, OnInit, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { EnterpriseService, EnterpriseInvite } from '../../../core/services/enterprise.service';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'Ressources humaines',
  accountant: 'Comptable',
};

type InviteFilter = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired' | 'all';

@Component({
  selector: 'app-enterprise-invitations',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Équipe</span>
          <h1>Invitations</h1>
          <p>Invitations envoyées par email à des prestataires inscrits. Pour un recrutement ouvert, publiez un appel à candidature.</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/enterprise/appels"><mat-icon>campaign</mat-icon> Appels à candidature</a>
          <a class="bt-btn bt-btn--primary" routerLink="/enterprise/employees"><mat-icon>send</mat-icon> Inviter un prestataire</a>
        </div>
      </header>

      <div class="bt-chips">
        <button *ngFor="let f of filters" type="button" [class.is-active]="statusFilter === f.id" (click)="setFilter(f.id)">{{ f.label }}</button>
      </div>

      <div class="bt-table-wrap" *ngIf="loading">
        <div class="iv-skel" *ngFor="let i of [1,2,3]"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-table-wrap" *ngIf="invites.length; else empty">
          <table class="bt-table">
            <thead>
              <tr>
                <th>Destinataire</th>
                <th>Rôle proposé</th>
                <th>Envoyée</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let inv of invites">
                <td>
                  <strong class="iv-mail">{{ inv.email }}</strong>
                  <small class="iv-sub">
                    {{ inv.position || 'Poste non précisé' }}<ng-container *ngIf="inv.invited_by_name"> · par {{ inv.invited_by_name }}</ng-container>
                  </small>
                  <small class="iv-msg" *ngIf="inv.message">« {{ inv.message }} »</small>
                </td>
                <td><span class="bt-badge bt-badge--neutral is-plain">{{ roleLabel(inv.role) }}</span></td>
                <td>
                  <span class="iv-date">{{ inv.created_at | date:'d MMM y' }}</span>
                  <small class="iv-sub" *ngIf="inv.expires_at && inv.status === 'pending'">Expire le {{ inv.expires_at | date:'d MMM' }}</small>
                  <small class="iv-sub" *ngIf="inv.responded_at">Réponse le {{ inv.responded_at | date:'d MMM' }}</small>
                </td>
                <td><span class="bt-badge" [ngClass]="'bt-badge--' + tone(inv)">{{ statusLabel(inv) }}</span></td>
                <td class="iv-actions">
                  <button type="button" class="bt-btn bt-btn--sm bt-btn--danger" *ngIf="inv.status === 'pending'" (click)="cancel(inv)" [disabled]="actionId === inv.id">
                    Annuler
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #empty>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>mail_outline</mat-icon></div>
              <strong>Aucune invitation</strong>
              <p>Aucune invitation ne correspond à ce filtre.</p>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .bt-page { gap: 16px; }
    .bt-chips { margin-bottom: 0; align-self: flex-start; }
    .iv-mail { display: block; font-weight: 600; color: var(--bt-ink); }
    .iv-sub { display: block; font-size: 12px; color: var(--bt-muted); margin-top: 1px; }
    .iv-msg { display: block; font-size: 12px; color: var(--bt-text); font-style: italic; margin-top: 4px; max-width: 420px; }
    .iv-date { white-space: nowrap; }
    .iv-actions { text-align: right; white-space: nowrap; }
    .iv-skel { padding: 14px 16px; border-bottom: 1px solid var(--bt-border); display: flex; flex-direction: column; gap: 6px;
      &:last-child { border-bottom: none; }
      .bt-skeleton { height: 10px; width: 30%; } .bt-skeleton + .bt-skeleton { width: 18%; } }
  `],
})
export class EnterpriseInvitationsComponent implements OnInit {
  private ui = inject(UiDialogService);
  invites: EnterpriseInvite[] = [];
  loading = true;
  actionId: string | null = null;
  statusFilter: InviteFilter = 'pending';

  filters: { id: InviteFilter; label: string }[] = [
    { id: 'pending', label: 'En attente' },
    { id: 'accepted', label: 'Acceptées' },
    { id: 'rejected', label: 'Refusées' },
    { id: 'cancelled', label: 'Annulées' },
    { id: 'expired', label: 'Expirées' },
    { id: 'all', label: 'Tout' },
  ];

  constructor(
    private enterpriseService: EnterpriseService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  setFilter(id: InviteFilter): void {
    this.statusFilter = id;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.enterpriseService.listEnterpriseInvites(this.statusFilter).subscribe({
      next: (list) => {
        this.invites = list || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Erreur chargement invitations', 'Fermer', { duration: 3000 });
      },
    });
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] || role;
  }

  statusLabel(inv: EnterpriseInvite): string {
    if (inv.status === 'pending' && inv.expires_at && new Date(inv.expires_at) <= new Date()) {
      return 'Expirée';
    }
    const map: Record<string, string> = {
      pending: 'En attente',
      accepted: 'Acceptée',
      rejected: 'Refusée',
      cancelled: 'Annulée',
      expired: 'Expirée',
    };
    return map[inv.status] || inv.status;
  }

  tone(inv: EnterpriseInvite): string {
    const tones: Record<string, string> = {
      pending: 'warning', accepted: 'success', rejected: 'danger', cancelled: 'neutral', expired: 'neutral',
    };
    return tones[this.statusClass(inv)] || 'neutral';
  }

  statusClass(inv: EnterpriseInvite): string {
    if (inv.status === 'pending' && inv.expires_at && new Date(inv.expires_at) <= new Date()) {
      return 'expired';
    }
    return inv.status;
  }

  async cancel(inv: EnterpriseInvite): Promise<void> {
    if (!(await this.ui.confirm(`Annuler l'invitation pour ${inv.email} ?`, { danger: true }))) return;
    this.actionId = inv.id;
    this.enterpriseService.cancelEnterpriseInvite(inv.id).subscribe({
      next: () => {
        this.actionId = null;
        this.snack.open('Invitation annulée', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (err) => {
        this.actionId = null;
        this.snack.open(err.error?.error || err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }
}

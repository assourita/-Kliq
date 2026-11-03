import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  EnterpriseService,
  EnterpriseInvite,
  EnterpriseInviteSummary,
  ProviderEnterpriseMembership,
} from '../../../core/services/enterprise.service';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'Ressources humaines',
  accountant: 'Comptable',
};

@Component({
  selector: 'app-provider-enterprises',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="bt-page pe">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Entreprises</span>
          <h1>Mes entreprises</h1>
          <p>Les entreprises auxquelles vous êtes rattaché. Les missions qu'elles vous confient apparaissent dans « Mes missions ».</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/provider/invitations"><mat-icon>mail_outline</mat-icon> Invitations</a>
          <a class="bt-btn" routerLink="/provider/missions"><mat-icon>work_outline</mat-icon> Mes missions</a>
        </div>
      </header>

      <a class="bt-banner is-info" *ngIf="pendingInvites.length" routerLink="/provider/invitations">
        <span class="bt-banner__icon"><mat-icon>mail</mat-icon></span>
        <div>
          <strong>{{ pendingInvites.length }} invitation(s) en attente</strong>
          <span>Ouvrez vos invitations pour accepter ou refuser.</span>
        </div>
        <mat-icon>chevron_right</mat-icon>
      </a>

      <div class="bt-panel pe-list" *ngIf="loading">
        <div class="pe-skel" *ngFor="let i of [1,2]"><div class="bt-skeleton pe-skel__logo"></div><div class="pe-skel__lines"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div></div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-panel pe-list" *ngIf="memberships.length; else empty">
          <div class="pe-row" *ngFor="let m of memberships">
            <a class="pe-main" [routerLink]="['/provider/enterprises', m.enterprise_id]">
              <img *ngIf="logoOk(m)" class="pe-logo" [src]="enterpriseOf(m)?.logo!" [alt]="m.enterprise_name" (error)="onLogoError(m.id)" />
              <span class="pe-logo pe-logo--txt" *ngIf="!logoOk(m)">{{ initials(m.enterprise_name) }}</span>
              <span class="pe-txt">
                <strong>
                  {{ m.enterprise_name }}
                  <mat-icon class="pe-verified" *ngIf="enterpriseOf(m)?.is_verified" title="Entreprise vérifiée">verified</mat-icon>
                </strong>
                <small>
                  {{ m.position || roleLabel(m.role) }}
                  <ng-container *ngIf="m.hired_at"> · membre depuis {{ m.hired_at | date:'MMM y' }}</ng-container>
                </small>
              </span>
            </a>
            <span class="bt-badge" [ngClass]="m.is_active ? 'bt-badge--success' : 'bt-badge--neutral'">{{ m.is_active ? 'Actif' : 'Inactif' }}</span>
            <div class="pe-actions">
              <a class="bt-btn bt-btn--sm" [routerLink]="['/provider/enterprises', m.enterprise_id, 'salaires']"><mat-icon>payments</mat-icon> Rémunération</a>
              <a class="bt-btn bt-btn--ghost bt-btn--sm" [routerLink]="['/provider/enterprises', m.enterprise_id]">Détail <mat-icon>chevron_right</mat-icon></a>
            </div>
          </div>
        </div>
        <ng-template #empty>
          <div class="bt-panel" *ngIf="!pendingInvites.length">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>business</mat-icon></div>
              <strong>Aucune entreprise liée</strong>
              <p>Une entreprise peut vous inviter à rejoindre son équipe, ou vous pouvez répondre à ses appels à candidature.</p>
              <a class="bt-btn bt-btn--primary" routerLink="/provider/appels"><mat-icon>campaign</mat-icon> Voir les appels</a>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .pe { max-width: 960px; gap: 16px; }
    .pe-list { padding: 0; overflow: hidden; }
    .pe-row { display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-bottom: 1px solid var(--bt-border); flex-wrap: wrap;
      &:last-child { border-bottom: none; } }
    .pe-main { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 240px; text-decoration: none; color: inherit;
      &:hover strong { color: var(--bt-blue-strong); } }
    .pe-logo { width: 42px; height: 42px; border-radius: 10px; object-fit: cover; flex-shrink: 0; border: 1px solid var(--bt-border); }
    .pe-logo--txt { display: inline-flex; align-items: center; justify-content: center; background: var(--bt-navy-900); color: #fff;
      font-weight: 650; font-size: 13px; border-color: var(--bt-navy-900); }
    .pe-txt { min-width: 0;
      strong { display: flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12.5px; color: var(--bt-muted); margin-top: 1px; } }
    .pe-verified { font-size: 16px; width: 16px; height: 16px; color: var(--bt-blue); }
    .pe-actions { display: flex; gap: 6px; }
    .pe-skel { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--bt-border); &:last-child { border-bottom: none; } }
    .pe-skel__logo { width: 42px; height: 42px; border-radius: 10px; }
    .pe-skel__lines { flex: 1; display: flex; flex-direction: column; gap: 6px; .bt-skeleton { height: 10px; width: 30%; } .bt-skeleton + .bt-skeleton { width: 45%; } }
  `],
})
export class ProviderEnterprisesComponent implements OnInit {
  pendingInvites: EnterpriseInvite[] = [];
  memberships: ProviderEnterpriseMembership[] = [];
  loading = true;
  brokenLogos = new Set<string>();

  constructor(private enterpriseService: EnterpriseService) {}

  ngOnInit(): void {
    this.load();
  }

  enterpriseOf(item: ProviderEnterpriseMembership): EnterpriseInviteSummary | null {
    return item.enterprise || null;
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] || role;
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'E';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  logoOk(m: ProviderEnterpriseMembership): boolean {
    return !!(this.enterpriseOf(m)?.logo && !this.brokenLogos.has(m.id));
  }

  onLogoError(id: string): void {
    this.brokenLogos.add(id);
  }

  load(): void {
    this.loading = true;
    this.enterpriseService.getMyEnterpriseInvites('pending').subscribe({
      next: (invites) => {
        this.pendingInvites = invites || [];
      },
    });
    this.enterpriseService.getMyEnterprises().subscribe({
      next: (memberships) => {
        this.memberships = memberships;
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }
}

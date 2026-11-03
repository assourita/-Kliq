import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  EnterpriseService,
  RecruitmentApplication,
  RecruitmentCall,
} from '../../../core/services/enterprise.service';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'Ressources humaines',
  accountant: 'Comptable',
};

type Tab = 'open' | 'mine';

@Component({
  selector: 'app-provider-appels',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="page bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Entreprises</span>
          <h1>Appels à candidature</h1>
          <p>Postulez pour rejoindre l'équipe d'une entreprise. Les invitations qui vous sont adressées directement sont dans « Invitations ».</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/provider/invitations"><mat-icon>mail_outline</mat-icon> Invitations</a>
        </div>
      </header>

      <div class="bt-chips">
        <button type="button" [class.is-active]="tab === 'open'" (click)="setTab('open')">Appels ouverts</button>
        <button type="button" [class.is-active]="tab === 'mine'" (click)="setTab('mine')">Mes candidatures</button>
      </div>

      <div class="list" *ngIf="loading">
        <div class="call-card sk-card" *ngFor="let i of [1,2]"><div class="bt-skeleton"></div><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
      </div>

      <div class="list" *ngIf="!loading && tab === 'open'">
        <article class="call-card" *ngFor="let call of calls">
          <header class="card-head">
            <div class="avatar" *ngIf="!logoOk(call)">
              {{ initials(call.enterprise_name) }}
            </div>
            <img *ngIf="logoOk(call)"
              class="avatar-img"
              [src]="call.enterprise!.logo!"
              [alt]="call.enterprise_name"
              (error)="onLogoError(call.id)" />
            <div class="head-text">
              <div class="badges">
                <span class="badge open">Ouvert</span>
                <span class="badge muted">{{ roleLabel(call.role) }}</span>
                <span class="badge applied" *ngIf="call.my_application?.status === 'pending'">Déjà postulé</span>
                <span class="badge accepted" *ngIf="call.my_application?.status === 'accepted'">Accepté</span>
                <span class="badge rejected" *ngIf="call.my_application?.status === 'rejected'">Refusé</span>
              </div>
              <h3>{{ call.title }}</h3>
              <p class="ent">
                {{ call.enterprise_name }}
                <span *ngIf="call.city"> · {{ call.city }}</span>
              </p>
            </div>
          </header>

          <div class="card-body">
            <div class="info-row" *ngIf="call.position">
              <mat-icon>badge</mat-icon>
              <span>{{ call.position }}</span>
            </div>
            <p class="desc" *ngIf="call.description">{{ call.description }}</p>
            <div class="req-box" *ngIf="call.requirements">
              <strong>Prérequis</strong>
              <p>{{ call.requirements }}</p>
            </div>
            <p class="meta" *ngIf="call.expires_at">
              <mat-icon>schedule</mat-icon>
              Expire le {{ call.expires_at | date:'medium' }}
            </p>
          </div>

          <footer class="card-foot"
            *ngIf="!call.my_application || call.my_application.status === 'rejected' || call.my_application.status === 'withdrawn'">
            <textarea
              class="field"
              [(ngModel)]="messages[call.id]"
              placeholder="Message de candidature (optionnel)"
              rows="3"></textarea>
            <button type="button" class="bt-btn bt-btn--primary apply-btn"
              (click)="apply(call)" [disabled]="actionId === call.id">
              <mat-icon>send</mat-icon>
              {{ actionId === call.id ? 'Envoi…' : 'Postuler' }}
            </button>
          </footer>
        </article>

        <div class="empty" *ngIf="!calls.length">
          <mat-icon>campaign</mat-icon>
          <h3>Aucun appel ouvert</h3>
          <p>Revenez plus tard — les entreprises publient ici leurs besoins d'équipe.</p>
        </div>
      </div>

      <div class="list" *ngIf="!loading && tab === 'mine'">
        <article class="call-card app-card" *ngFor="let app of applications">
          <div class="badges">
            <span class="badge" [ngClass]="app.status">{{ appStatusLabel(app.status) }}</span>
          </div>
          <h3>{{ app.call?.title || 'Appel' }}</h3>
          <p class="ent">{{ app.call?.enterprise_name }}</p>
          <p class="pos">{{ app.call?.position || roleLabel(app.call?.role || '') }}</p>
          <p class="message" *ngIf="app.message">« {{ app.message }} »</p>
          <p class="meta">
            <mat-icon>event</mat-icon>
            Postulé le {{ app.created_at | date:'medium' }}
            <span *ngIf="app.reviewed_at"> · traité {{ app.reviewed_at | date:'medium' }}</span>
          </p>
        </article>

        <div class="empty" *ngIf="!applications.length">
          <mat-icon>inbox</mat-icon>
          <h3>Aucune candidature</h3>
          <p>Parcourez les appels ouverts pour postuler.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 860px; padding-bottom: 48px; gap: 16px; }
    .bt-chips { margin-bottom: 0; align-self: flex-start; }
    .sk-card { padding: 18px; display: flex; flex-direction: column; gap: 8px;
      .bt-skeleton { height: 10px; width: 40%; } .bt-skeleton:nth-child(2) { width: 65%; } .bt-skeleton:nth-child(3) { width: 30%; } }
    .list { display: flex; flex-direction: column; gap: 14px; }

    .call-card {
      background: #fff;
      border: 1px solid #E6E8EE;
      border-radius: 14px;
      padding: 0;
      overflow: hidden;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }
    .card-head {
      display: flex; gap: 14px; align-items: flex-start;
      padding: 18px 18px 14px;
      background: linear-gradient(180deg, #F9FAFB 0%, #fff 100%);
      border-bottom: 1px solid #F2F4F7;
    }
    .avatar, .avatar-img {
      width: 46px; height: 46px; border-radius: 10px; flex-shrink: 0;
    }
    .avatar {
      background: var(--bt-navy-900); color: #fff; font-weight: 650; font-size: 14px;
      display: flex; align-items: center; justify-content: center; letter-spacing: 0.02em;
    }
    .avatar-img { object-fit: cover; border: 1px solid #E6E8EE; }
    .head-text { flex: 1; min-width: 0; }
    .badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .badge {
      font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px;
      &.open { background: #ECFDF3; color: #067647; }
      &.pending { background: #FFFAEB; color: #B54708; }
      &.accepted { background: #ECFDF3; color: #067647; }
      &.rejected, &.withdrawn { background: #FEF3F2; color: #B42318; }
      &.muted { background: #EEF3FF; color: #1849D6; }
      &.applied { background: #EEF3FF; color: #1849D6; }
    }
    h3 { margin: 0 0 4px; font-size: 17px; color: #101828; line-height: 1.3; }
    .ent { margin: 0; font-size: 13px; font-weight: 600; color: #344054; }
    .pos { margin: 4px 0 0; font-size: 13px; color: #5B6475; }

    .card-body { padding: 14px 18px 8px; display: grid; gap: 10px; }
    .info-row {
      display: flex; align-items: center; gap: 8px; font-size: 13px; color: #344054;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: #2F6BFF; }
    }
    .desc {
      margin: 0; font-size: 14px; color: #344054; line-height: 1.55; white-space: pre-wrap;
    }
    .req-box {
      background: #F7F8FA; border: 1px solid #E6E8EE; border-radius: 14px; padding: 10px 12px;
      strong { display: block; font-size: 12px; color: #344054; margin-bottom: 4px; }
      p { margin: 0; font-size: 13px; color: #5B6475; line-height: 1.45; white-space: pre-wrap; }
    }
    .meta {
      margin: 0; display: flex; align-items: center; gap: 6px;
      font-size: 12px; color: #8A93A5;
      mat-icon { font-size: 15px; width: 15px; height: 15px; }
    }
    .message { margin: 8px 0 0; font-style: italic; color: #344054; font-size: 13px; }

    .card-foot {
      padding: 12px 18px 18px; display: grid; gap: 10px;
      border-top: 1px solid #F2F4F7; background: #F7F8FA;
    }
    .field {
      border: 1px solid var(--bt-border-strong); border-radius: 10px; padding: 10px 12px; font: inherit; font-size: 13.5px; width: 100%;
      box-sizing: border-box; background: #fff; resize: vertical; min-height: 72px;
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }
    .apply-btn { justify-self: start; }
    .app-card { padding: 18px; }

    .empty { text-align: center; padding: 48px 16px; color: #8A93A5;
      mat-icon { font-size: 40px; width: 40px; height: 40px; }
      h3 { color: #344054; margin: 8px 0 4px; }
      p { margin: 0; font-size: 14px; }
    }
    @media (max-width: 640px) {
      .card-head { padding: 14px; }
      .card-body, .card-foot { padding-left: 14px; padding-right: 14px; }
    }
  `],
})
export class ProviderAppelsComponent implements OnInit {
  tab: Tab = 'open';
  calls: RecruitmentCall[] = [];
  applications: RecruitmentApplication[] = [];
  loading = true;
  actionId: string | null = null;
  messages: Record<string, string> = {};
  brokenLogos = new Set<string>();

  constructor(
    private enterpriseService: EnterpriseService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'E';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  logoOk(call: RecruitmentCall): boolean {
    return !!(call.enterprise?.logo && !this.brokenLogos.has(call.id));
  }

  onLogoError(callId: string): void {
    this.brokenLogos.add(callId);
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] || role;
  }

  appStatusLabel(status: string): string {
    const map: Record<string, string> = {
      pending: 'En attente',
      accepted: 'Acceptée',
      rejected: 'Refusée',
      withdrawn: 'Retirée',
    };
    return map[status] || status;
  }

  setTab(tab: Tab): void {
    this.tab = tab;
    this.load();
  }

  load(): void {
    this.loading = true;
    if (this.tab === 'open') {
      this.enterpriseService.listOpenRecruitmentCalls().subscribe({
        next: (list) => {
          this.calls = list || [];
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.snack.open('Erreur chargement des appels', 'Fermer', { duration: 3000 });
        },
      });
      return;
    }
    this.enterpriseService.getMyRecruitmentApplications().subscribe({
      next: (list) => {
        this.applications = list || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Erreur chargement candidatures', 'Fermer', { duration: 3000 });
      },
    });
  }

  apply(call: RecruitmentCall): void {
    this.actionId = call.id;
    this.enterpriseService.applyToRecruitmentCall(call.id, this.messages[call.id] || '').subscribe({
      next: () => {
        this.actionId = null;
        this.snack.open('Candidature envoyée', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (err) => {
        this.actionId = null;
        this.snack.open(err.error?.error || err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }
}

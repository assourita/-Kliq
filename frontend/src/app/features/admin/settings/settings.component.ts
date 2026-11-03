import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { AdminService, PlatformSettings } from '../../../core/services/admin.service';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    FormsModule,
  ],
  template: `
    <div class="bt-page st">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Plateforme</span>
          <h1>Paramètres</h1>
          <p>
            Règles globales appliquées à tous les espaces BlockTask.
            <ng-container *ngIf="settings.updated_at">Dernière mise à jour le {{ settings.updated_at | date:'d MMM y à HH:mm' }}.</ng-container>
          </p>
        </div>
      </header>

      <div class="bt-panel" *ngIf="loading">
        <div class="st-skel" *ngFor="let i of [1,2,3]"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
      </div>

      <ng-container *ngIf="!loading">
        <section class="bt-panel st-sec">
          <div class="st-sec__intro">
            <h2>Accès à la plateforme</h2>
            <p>Contrôle des inscriptions et de la disponibilité du service.</p>
          </div>
          <div class="st-sec__body">
            <div class="st-row">
              <div>
                <strong>Mode maintenance</strong>
                <p>Bloque les nouvelles inscriptions pendant une intervention.</p>
              </div>
              <mat-slide-toggle [(ngModel)]="settings.maintenance_mode" color="primary" aria-label="Mode maintenance"></mat-slide-toggle>
            </div>
            <div class="st-row">
              <div>
                <strong>Inscriptions ouvertes</strong>
                <p>Autorise la création de nouveaux comptes.</p>
              </div>
              <mat-slide-toggle [(ngModel)]="settings.registration_open" color="primary" aria-label="Inscriptions ouvertes"></mat-slide-toggle>
            </div>
            <div class="st-row">
              <div>
                <strong>Notifications email</strong>
                <p>Emails transactionnels et alertes envoyés aux utilisateurs.</p>
              </div>
              <mat-slide-toggle [(ngModel)]="settings.email_notifications" color="primary" aria-label="Notifications email"></mat-slide-toggle>
            </div>
          </div>
        </section>

        <section class="bt-panel st-sec">
          <div class="st-sec__intro">
            <h2>Paiements</h2>
            <p>Commission prélevée par BlockTask sur chaque mission et devise d'affichage.</p>
          </div>
          <div class="st-sec__body st-fields">
            <label class="st-f">
              <span>Frais de service</span>
              <div class="st-input st-input--suffix">
                <input type="number" min="0" max="100" step="0.5" [(ngModel)]="settings.service_fee_percent" />
                <em>%</em>
              </div>
              <small>Appliqués au montant de la mission.</small>
            </label>
            <label class="st-f">
              <span>Devise par défaut</span>
              <div class="st-input"><input [(ngModel)]="settings.default_currency" /></div>
              <small>Exemple : FCFA.</small>
            </label>
          </div>
        </section>

        <section class="bt-panel st-sec">
          <div class="st-sec__intro">
            <h2>Sécurité et conformité</h2>
            <p>Exigences d'identité et d'authentification.</p>
          </div>
          <div class="st-sec__body">
            <div class="st-row">
              <div>
                <strong>Double authentification pour les admins</strong>
                <p>Exige un second facteur à la connexion d'un administrateur.</p>
              </div>
              <mat-slide-toggle [(ngModel)]="settings.require_2fa_admin" color="primary" aria-label="2FA admin"></mat-slide-toggle>
            </div>
            <div class="st-row">
              <div>
                <strong>KYC obligatoire</strong>
                <p>Validation de l'identité par un administrateur avant l'accès aux fonctions de paiement.</p>
              </div>
              <mat-slide-toggle [(ngModel)]="settings.require_kyc" color="primary" aria-label="KYC obligatoire"></mat-slide-toggle>
            </div>
          </div>
        </section>

        <div class="st-bar">
          <span>Les modifications s'appliquent après enregistrement.</span>
          <div class="st-bar__actions">
            <button type="button" class="bt-btn" (click)="loadSettings()" [disabled]="saving">Annuler les modifications</button>
            <button type="button" class="bt-btn bt-btn--primary" (click)="saveSettings()" [disabled]="saving">
              <mat-icon>check</mat-icon> {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
            </button>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .st { max-width: 1000px; gap: 16px; }
    .st-sec { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 24px; }
    .st-sec__intro {
      h2 { margin: 0; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 4px 0 0; font-size: 13px; color: var(--bt-muted); line-height: 1.5; }
    }
    .st-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 0;
      border-bottom: 1px solid var(--bt-border);
      &:first-child { padding-top: 0; }
      &:last-child { border-bottom: none; padding-bottom: 0; }
      strong { display: block; font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); }
    }
    .st-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .st-f { display: flex; flex-direction: column; gap: 6px;
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
      small { font-size: 12px; color: var(--bt-subtle); }
    }
    .st-input { display: flex; align-items: center; height: 38px; border: 1px solid var(--bt-border-strong); border-radius: 10px; background: #fff;
      box-shadow: var(--bt-shadow-xs); overflow: hidden;
      &:focus-within { border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; padding: 0 12px; font: inherit; font-size: 13.5px; color: var(--bt-ink); background: transparent; }
      em { font-style: normal; padding: 0 12px; height: 100%; display: flex; align-items: center; color: var(--bt-muted);
        background: var(--bt-surface-sunken); border-left: 1px solid var(--bt-border); font-size: 13px; }
    }
    .st-bar { position: sticky; bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
      padding: 12px 16px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-pop);
      > span { font-size: 13px; color: var(--bt-muted); }
    }
    .st-bar__actions { display: flex; gap: 8px; }
    .st-skel { padding: 12px 0; display: flex; flex-direction: column; gap: 8px;
      .bt-skeleton { height: 10px; width: 40%; }
      .bt-skeleton + .bt-skeleton { width: 65%; } }
    @media (max-width: 860px) {
      .st-sec { grid-template-columns: minmax(0, 1fr); gap: 12px; }
      .st-fields { grid-template-columns: minmax(0, 1fr); }
    }
  `],
})
export class AdminSettingsComponent implements OnInit {
  loading = true;
  saving = false;
  settings: PlatformSettings = {
    maintenance_mode: false,
    registration_open: true,
    email_notifications: true,
    service_fee_percent: 5,
    default_currency: 'FCFA',
    require_2fa_admin: true,
    require_kyc: true,
  };

  constructor(
    private adminService: AdminService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading = true;
    this.adminService.getPlatformSettings().subscribe({
      next: (s) => {
        this.settings = { ...this.settings, ...s };
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Impossible de charger les paramètres', 'Fermer', { duration: 4000 });
      },
    });
  }

  saveSettings(): void {
    this.saving = true;
    this.adminService.updatePlatformSettings(this.settings).subscribe({
      next: (s) => {
        this.settings = s;
        this.saving = false;
        this.snack.open('Paramètres enregistrés avec succès', 'Fermer', { duration: 3000 });
      },
      error: (err) => {
        this.saving = false;
        const msg = err?.error?.service_fee_percent?.[0] || err?.error?.error || 'Erreur lors de la sauvegarde';
        this.snack.open(msg, 'Fermer', { duration: 5000 });
      },
    });
  }
}

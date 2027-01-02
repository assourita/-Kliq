import { Component, inject } from '@angular/core';
import { MarketService } from '../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';
import {
  LEGAL_STUB_NOTICE,
  PRIVACY_SUMMARY,
  SECURITY_TIPS,
  securityTipsFor,
  SUPPORT_CONTACT,
} from '../../core/constants/help-content';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="sec-page">
      <header class="sec-hero">
        <mat-icon>verified_user</mat-icon>
        <h1>Sécurité & confidentialité</h1>
        <p>Protégez votre compte, vos paiements et vos données.</p>
      </header>

      <mat-card class="block">
        <mat-card-header>
          <mat-card-title>Conseils de sécurité</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <ul>
            <li *ngFor="let tip of tips">{{ tip }}</li>
          </ul>
        </mat-card-content>
      </mat-card>

      <div class="actions">
        <mat-card>
          <mat-icon>badge</mat-icon>
          <h3>Vérification d’identité</h3>
          <p>Complétez le KYC (téléphone + pièce d’identité) pour débloquer la plateforme.</p>
          <a mat-stroked-button color="primary" [routerLink]="profileLink">Mon profil</a>
        </mat-card>
        <mat-card>
          <mat-icon>lock</mat-icon>
          <h3>Mot de passe & 2FA</h3>
          <p>Renforcez l’accès à votre compte depuis les paramètres de sécurité.</p>
          <a mat-stroked-button color="primary" [routerLink]="profileLink">Ouvrir le profil</a>
        </mat-card>
        <mat-card>
          <mat-icon>support_agent</mat-icon>
          <h3>Aide & Support</h3>
          <p>FAQ, guides et contact {{ contact.email }}</p>
          <a mat-stroked-button color="primary" routerLink="/help">Centre d’aide</a>
        </mat-card>
      </div>

      <mat-card class="block">
        <mat-card-header>
          <mat-card-title>Confidentialité</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <p class="summary">{{ privacySummary }}</p>
          <div class="legal-links">
            <a routerLink="/privacy">Politique de confidentialité</a>
            <a routerLink="/terms">Conditions d’utilisation</a>
          </div>
          <p class="notice">{{ legalNotice }}</p>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .sec-page { max-width: 900px; margin: 0 auto; padding: 0 12px 40px; }
    .sec-hero {
      text-align: center; padding: 32px 24px; background: #F5F8FF;
      border: 1px solid rgba(47, 107, 255, 0.22); border-radius: 16px; margin-bottom: 24px;
    }
    .sec-hero mat-icon { font-size: 48px; width: 48px; height: 48px; color: #2F6BFF; margin-bottom: 8px; }
    .sec-hero h1 { margin: 0 0 8px; font-size: 28px; color: #0B1B3F; }
    .sec-hero p { margin: 0; color: #64748b; }
    .block { border-radius: 14px; margin-bottom: 20px; }
    .block ul { margin: 0; padding-left: 20px; color: #374151; line-height: 1.8; }
    .actions {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 20px;
    }
    .actions mat-card {
      padding: 20px; border-radius: 14px; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
    }
    .actions mat-icon { color: #2F6BFF; font-size: 32px; width: 32px; height: 32px; }
    .actions h3 { margin: 0; font-size: 16px; color: #0B1B3F; }
    .actions p { margin: 0 0 8px; font-size: 13.5px; color: #64748b; line-height: 1.45; }
    .summary { color: #475569; line-height: 1.6; }
    .legal-links { display: flex; flex-wrap: wrap; gap: 16px; margin: 12px 0; }
    .legal-links a { color: #2F6BFF; font-weight: 600; text-decoration: none; }
    .notice { font-size: 12.5px; color: #94a3b8; font-style: italic; margin: 0; }
    @media (max-width: 768px) {
      .actions { grid-template-columns: 1fr; }
    }
  `]
})
export class SecurityComponent {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  get tips() { return securityTipsFor(this.paymentDirect); }
  privacySummary = PRIVACY_SUMMARY;
  legalNotice = LEGAL_STUB_NOTICE;
  contact = SUPPORT_CONTACT;

  constructor(private authService: AuthService) {}

  get profileLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/login';
    const role = user.active_role || user.user_type;
    return `/${role}/profile`;
  }
}

import { Component, inject } from '@angular/core';
import { MarketService } from '../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { AuthService } from '../../core/services/auth.service';
import {
  DEMO_FAQ,
  FAQ_CATEGORIES,
  faqCategoriesFor,
  helpGuidesFor,
  HELP_GUIDES,
  SUPPORT_CONTACT,
} from '../../core/constants/help-content';

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [
    CommonModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatExpansionModule,
  ],
  template: `
    <div class="help-page">
      <header class="help-hero">
        <mat-icon>support_agent</mat-icon>
        <h1>Aide & Support</h1>
        <p>Guides, questions fréquentes et contact — pour tous les âges et tous les rôles.</p>
      </header>

      <div class="quick-links">
        <a class="quick-card" [routerLink]="createMissionLink">
          <mat-icon>add_task</mat-icon>
          <span>{{ isProvider ? 'Missions disponibles' : 'Publier une mission' }}</span>
        </a>
        <a class="quick-card" [routerLink]="availableMissionsLink" *ngIf="isProvider || isClient">
          <mat-icon>search</mat-icon>
          <span>{{ isProvider ? 'Explorer missions' : 'Catalogue' }}</span>
        </a>
        <a class="quick-card" [routerLink]="disputesLink">
          <mat-icon>gavel</mat-icon>
          <span>Litiges</span>
        </a>
        <a class="quick-card" [routerLink]="profileLink">
          <mat-icon>person</mat-icon>
          <span>Mon profil</span>
        </a>
      </div>

      <mat-card class="guides-card">
        <mat-card-header>
          <mat-card-title>Guides rapides</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="guides-grid">
            <div class="guide" *ngFor="let g of guides">
              <mat-icon>{{ g.icon }}</mat-icon>
              <strong>{{ g.title }}</strong>
              <p>{{ g.body }}</p>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <mat-card class="faq-card" *ngFor="let cat of faqCategories">
        <mat-card-header>
          <mat-card-title>{{ cat.title }}</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-accordion>
            <mat-expansion-panel *ngFor="let faq of cat.items">
              <mat-expansion-panel-header>
                <mat-panel-title>{{ faq.q }}</mat-panel-title>
              </mat-expansion-panel-header>
              <p>{{ faq.a }}</p>
            </mat-expansion-panel>
          </mat-accordion>
        </mat-card-content>
      </mat-card>

      <mat-card class="faq-card demo-card">
        <mat-card-header>
          <mat-card-title>Mode démo</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-accordion>
            <mat-expansion-panel>
              <mat-expansion-panel-header>
                <mat-panel-title>{{ demoFaq.q }}</mat-panel-title>
              </mat-expansion-panel-header>
              <p>{{ demoFaq.a }}</p>
            </mat-expansion-panel>
          </mat-accordion>
        </mat-card-content>
      </mat-card>

      <div class="contact-grid">
        <mat-card>
          <mat-icon>email</mat-icon>
          <h3>Email</h3>
          <a [href]="'mailto:' + contact.email">{{ contact.email }}</a>
          <small>{{ contact.hours }}</small>
        </mat-card>
        <mat-card>
          <mat-icon>phone</mat-icon>
          <h3>Téléphone</h3>
          <a [href]="'tel:' + contact.phoneTel">{{ contact.phoneDisplay }}</a>
          <small>{{ contact.hours }}</small>
        </mat-card>
        <mat-card>
          <mat-icon>chat</mat-icon>
          <h3>WhatsApp</h3>
          <a [href]="contact.whatsappUrl" target="_blank" rel="noopener">Écrire au support</a>
          <small>Réponse sous horaires ouvrés</small>
        </mat-card>
      </div>

      <mat-card class="cross-card">
        <mat-icon>verified_user</mat-icon>
        <div>
          <strong>Sécurité & confidentialité</strong>
          <p>Conseils, KYC, 2FA, politique de confidentialité et CGU.</p>
        </div>
        <a mat-stroked-button color="primary" routerLink="/security">Ouvrir</a>
      </mat-card>
    </div>
  `,
  styles: [`
    .help-page { max-width: 900px; margin: 0 auto; padding: 0 12px 40px; }

    .help-hero {
      text-align: center;
      padding: 32px 24px;
      background: #F5F8FF;
      border: 1px solid rgba(47, 107, 255, 0.22);
      border-radius: 16px;
      margin-bottom: 24px;
    }
    .help-hero mat-icon {
      font-size: 48px; width: 48px; height: 48px;
      color: #2F6BFF; margin-bottom: 8px;
    }
    .help-hero h1 { margin: 0 0 8px; font-size: 28px; color: #0B1B3F; }
    .help-hero p { margin: 0; color: #64748b; }

    .quick-links {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }
    .quick-card {
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 16px; background: white; border: 1px solid #E6E8EE;
      border-radius: 14px; text-decoration: none; color: #374151;
      font-size: 13px; font-weight: 600; transition: border-color 0.15s, color 0.15s;
    }
    .quick-card:hover { border-color: #2F6BFF; color: #2F6BFF; }
    .quick-card mat-icon { color: #2F6BFF; }

    .guides-card, .faq-card, .cross-card { border-radius: 14px; margin-bottom: 20px; }
    .faq-card p { color: #4b5563; line-height: 1.6; margin: 0; }

    .guides-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }
    .guide {
      padding: 12px; border: 1px solid #E6E8EE; border-radius: 12px;
      display: flex; flex-direction: column; gap: 4px;
    }
    .guide mat-icon { color: #2F6BFF; }
    .guide strong { color: #0B1B3F; font-size: 14px; }
    .guide p { margin: 0; font-size: 13px; color: #64748b; line-height: 1.45; }

    .contact-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 20px;
    }
    .contact-grid mat-card {
      padding: 20px; text-align: center; border-radius: 14px;
      display: flex; flex-direction: column; align-items: center; gap: 6px;
    }
    .contact-grid mat-icon { font-size: 32px; width: 32px; height: 32px; color: #2F6BFF; }
    .contact-grid h3 { margin: 4px 0; font-size: 16px; }
    .contact-grid a { color: #2F6BFF; font-weight: 600; text-decoration: none; }
    .contact-grid small { color: #94a3b8; font-size: 12px; }

    .cross-card {
      display: flex; align-items: center; gap: 16px; padding: 16px 20px;
    }
    .cross-card mat-icon { color: #2F6BFF; font-size: 28px; width: 28px; height: 28px; }
    .cross-card div { flex: 1; }
    .cross-card strong { display: block; color: #0B1B3F; margin-bottom: 4px; }
    .cross-card p { margin: 0; color: #64748b; font-size: 13.5px; }

    @media (max-width: 768px) {
      .quick-links { grid-template-columns: repeat(2, 1fr); }
      .guides-grid { grid-template-columns: 1fr; }
      .contact-grid { grid-template-columns: 1fr; }
      .cross-card { flex-wrap: wrap; }
    }
  `]
})
export class HelpComponent {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  contact = SUPPORT_CONTACT;
  get faqCategories() { return faqCategoriesFor(this.paymentDirect); }
  get guides() { return helpGuidesFor(this.paymentDirect); }
  demoFaq = DEMO_FAQ;

  constructor(private authService: AuthService) {}

  get isProvider(): boolean {
    const u = this.authService.getCurrentUser();
    const role = u?.active_role || u?.user_type;
    return role === 'provider';
  }

  get isClient(): boolean {
    const u = this.authService.getCurrentUser();
    const role = u?.active_role || u?.user_type;
    return role === 'client' || !u;
  }

  get createMissionLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/register';
    if (user.user_type === 'enterprise' || user.active_role === 'enterprise') return '/enterprise/missions/create';
    if (this.isProvider) return '/provider/missions/available';
    return '/client/missions/create';
  }

  get availableMissionsLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/register';
    if (this.isProvider) return '/provider/missions/available';
    return '/client/explore';
  }

  get disputesLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/login';
    if (user.user_type === 'enterprise' || user.active_role === 'enterprise') return '/enterprise/disputes';
    if (user.user_type === 'admin' || user.active_role === 'admin') return '/admin/disputes';
    if (this.isProvider) return '/provider/disputes';
    return '/client/disputes';
  }

  get profileLink(): string {
    const user = this.authService.getCurrentUser();
    if (!user) return '/login';
    const role = user.active_role || user.user_type;
    return `/${role}/profile`;
  }
}

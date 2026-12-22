import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PRIVACY_BODY, termsBodyFor } from '../../core/constants/help-content';

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="legal-page">
      <header>
        <a routerLink="/security" class="back"><mat-icon>arrow_back</mat-icon> Sécurité</a>
        <h1>{{ title }}</h1>
        <p>Version provisoire</p>
      </header>
      <mat-card>
        <mat-card-content>
          <pre class="body">{{ body }}</pre>
        </mat-card-content>
      </mat-card>
      <div class="actions">
        <a mat-stroked-button routerLink="/help">Aide & Support</a>
        <a mat-stroked-button color="primary" routerLink="/security">Sécurité</a>
      </div>
    </div>
  `,
  styles: [`
    .legal-page { max-width: 760px; margin: 0 auto; padding: 24px 12px 48px; }
    header { margin-bottom: 20px; }
    .back {
      display: inline-flex; align-items: center; gap: 4px;
      color: #2F6BFF; text-decoration: none; font-weight: 600; font-size: 14px;
    }
    .back mat-icon { font-size: 18px; width: 18px; height: 18px; }
    h1 { margin: 12px 0 4px; font-size: 26px; color: #0B1B3F; }
    header p { margin: 0; color: #94a3b8; font-size: 13px; }
    mat-card { border-radius: 14px; }
    .body {
      white-space: pre-wrap; font-family: inherit; font-size: 14.5px;
      line-height: 1.65; color: #334155; margin: 0;
    }
    .actions { display: flex; gap: 10px; margin-top: 16px; flex-wrap: wrap; }
  `]
})
export class LegalPageComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  title = '';
  private privacyBody = '';
  private isTerms = false;

  get body(): string {
    return this.isTerms ? termsBodyFor(this.paymentDirect) : this.privacyBody;
  }

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    const kind = this.route.snapshot.data['legal'] as 'privacy' | 'terms';
    if (kind === 'terms') {
      this.title = 'Conditions d’utilisation';
      this.isTerms = true;
    } else {
      this.title = 'Politique de confidentialité';
      this.privacyBody = PRIVACY_BODY;
    }
  }
}

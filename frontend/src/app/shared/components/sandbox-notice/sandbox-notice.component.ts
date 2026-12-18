import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MarketService } from '../../../core/services/market.service';

/** Encadré affiché sur les écrans de paiement tant que Mobile Money est en mode sandbox. */
@Component({
  selector: 'app-sandbox-notice',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="sbx" *ngIf="sandbox" role="note">
      <mat-icon>science</mat-icon>
      <div>
        <strong>Mode test</strong>
        <span>Les paiements Mobile Money sont simulés : aucun débit réel ne sera effectué.</span>
      </div>
    </div>
  `,
  styles: [`
    .sbx { display: flex; gap: 10px; align-items: flex-start; padding: 10px 14px; margin: 0 0 14px;
      border-radius: 12px; background: #FFFAEB; border: 1px solid #FEDF89; color: #93370D; font-size: 13px; line-height: 1.45; }
    .sbx mat-icon { color: #F79009; font-size: 20px; width: 20px; height: 20px; flex: none; margin-top: 1px; }
    .sbx strong { display: block; font-weight: 800; color: #7A2E0E; }
  `],
})
export class SandboxNoticeComponent implements OnInit {
  sandbox = false;

  constructor(private market: MarketService) {}

  ngOnInit(): void {
    this.market.loadConfig().subscribe((cfg) => { this.sandbox = !!cfg.payments_sandbox; });
  }
}

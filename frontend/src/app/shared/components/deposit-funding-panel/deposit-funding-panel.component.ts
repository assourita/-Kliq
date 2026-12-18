import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BlockchainService } from '../../../core/services/blockchain.service';
import { PaymentService } from '../../../core/services/payment.service';
import { SandboxNoticeComponent } from '../sandbox-notice/sandbox-notice.component';
import { DEFAULT_PHONE_PREFIX } from '../../../core/constants/africa.constants';

export interface DepositFundResult {
  deposit_balance: number;
  deposit_locked?: number;
  message: string;
  transaction_id?: string;
}

@Component({
  selector: 'app-deposit-funding-panel',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule, MatSnackBarModule, SandboxNoticeComponent,
  ],
  template: `
    <div class="panel">
      <h3 *ngIf="title">{{ title }}</h3>
      <p class="hint" *ngIf="hint">{{ hint }}</p>
      <app-sandbox-notice></app-sandbox-notice>

      <div class="form">
        <label class="lbl">
          <span>Montant</span>
          <div class="amount">
            <input class="field" type="number" min="1000" step="1000" [(ngModel)]="amount" placeholder="10 000" />
            <em>FCFA</em>
          </div>
          <small>Minimum 1 000 FCFA</small>
        </label>

        <div class="presets">
          <button type="button" *ngFor="let v of presets" [class.is-on]="amount === v" (click)="amount = v">{{ v | number }}</button>
        </div>

        <label class="lbl">
          <span>Opérateur</span>
          <select class="field" [(ngModel)]="operator">
            <option *ngFor="let op of operators" [value]="op.id">{{ op.name }}</option>
          </select>
        </label>

        <label class="lbl">
          <span>Numéro Mobile Money</span>
          <input class="field" [(ngModel)]="phone" [placeholder]="phonePlaceholder" inputmode="tel" />
        </label>

        <label class="lbl">
          <span>Code de confirmation</span>
          <input class="field" [(ngModel)]="otp" placeholder="1234" maxlength="6" inputmode="numeric" />
          <small>Environnement de test : utilisez 1234.</small>
        </label>
      </div>

      <button type="button" class="submit" [disabled]="funding || !canSubmit" (click)="submit()">
        <mat-spinner *ngIf="funding" diameter="16"></mat-spinner>
        <span>{{ funding ? 'Paiement en cours…' : submitLabel }}</span>
      </button>
      <p class="secure"><mat-icon>lock</mat-icon> Débit Orange Money ou Moov Money, confirmé sur votre téléphone.</p>
    </div>
  `,
  styles: [`
    .panel h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--bt-ink); }
    .hint { margin: 4px 0 14px; color: var(--bt-muted); font-size: 13px; line-height: 1.5; }
    .form { display: flex; flex-direction: column; gap: 12px; margin-bottom: 14px; }
    .lbl { display: flex; flex-direction: column; gap: 6px; }
    .lbl > span { font-size: 13px; font-weight: 600; color: var(--bt-ink); }
    .lbl small { font-size: 12px; color: var(--bt-muted); }
    .field {
      width: 100%; box-sizing: border-box; height: 40px; padding: 0 12px; border: 1px solid var(--bt-border-strong);
      border-radius: 10px; font: inherit; font-size: 14px; color: var(--bt-ink); background: #fff; box-shadow: var(--bt-shadow-xs);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }
    .amount { position: relative; display: flex; align-items: center;
      .field { padding-right: 56px; font-weight: 600; font-variant-numeric: tabular-nums; }
      em { position: absolute; right: 12px; font-style: normal; font-size: 12.5px; font-weight: 600; color: var(--bt-subtle); } }
    .presets { display: flex; flex-wrap: wrap; gap: 6px; margin-top: -4px;
      button { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--bt-border); background: #fff; font: inherit;
        font-size: 12.5px; font-weight: 500; color: var(--bt-text); cursor: pointer; font-variant-numeric: tabular-nums;
        &:hover { border-color: var(--bt-border-strong); }
        &.is-on { border-color: var(--bt-blue); background: var(--bt-blue-soft); color: var(--bt-blue-strong); } } }
    .submit {
      width: 100%; height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border: none; border-radius: 10px; background: var(--bt-blue); color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
      box-shadow: 0 1px 2px rgba(16, 24, 40, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.1);
      &:hover:not(:disabled) { background: var(--bt-blue-hover); }
      &:disabled { background: #B7CCFF; cursor: not-allowed; box-shadow: none; }
    }
    .secure { display: flex; align-items: center; gap: 6px; margin: 10px 0 0; font-size: 12px; color: var(--bt-muted);
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: var(--bt-success); } }
  `],
})
export class DepositFundingPanelComponent implements OnInit {
  @Input() title = 'Déposer via Mobile Money';
  @Input() hint = '';
  @Input() submitLabel = 'Payer et alimenter la caution';
  @Output() funded = new EventEmitter<DepositFundResult>();

  amount: number | null = 10000;
  readonly presets = [5000, 10000, 25000, 50000];
  operator = 'orange';
  phone = '';
  otp = '1234';
  funding = false;
  operators = this.paymentService.getMobileMoneyOperators('ML');
  phonePlaceholder = `${DEFAULT_PHONE_PREFIX} 70 00 00 00`;

  constructor(
    private blockchainService: BlockchainService,
    private paymentService: PaymentService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.paymentService.getPaymentMethods().subscribe({
      next: (methods) => {
        const list = Array.isArray(methods) ? methods : (methods as { results?: typeof methods })?.results ?? [];
        const mm = list.find((m) => m.type === 'mobile_money' && m.is_default)
          || list.find((m) => m.type === 'mobile_money');
        if (mm?.phone_number) this.phone = mm.phone_number;
        if (mm?.operator) this.operator = mm.operator;
      },
    });
  }

  get canSubmit(): boolean {
    return !!this.amount && this.amount >= 1000 && !!this.phone.trim() && !!this.operator;
  }

  submit(): void {
    if (!this.canSubmit || this.funding) return;
    this.funding = true;
    this.blockchainService.fundDepositBalance(this.amount!, {
      phone_number: this.phone.trim(),
      operator: this.operator,
      otp: this.otp.trim() || undefined,
    }).subscribe({
      next: (res) => {
        this.funding = false;
        this.snack.open(res.message || 'Caution alimentée', 'Fermer', { duration: 4000 });
        this.funded.emit(res);
      },
      error: (e) => {
        this.funding = false;
        const body = e.error;
        if (body?.payment_method_required) {
          this.snack.open('Renseignez votre numéro Mobile Money ci-dessus.', 'Fermer', { duration: 5000 });
        } else {
          this.snack.open(body?.error || body?.detail || 'Paiement impossible', 'Fermer', { duration: 5000 });
        }
      },
    });
  }
}

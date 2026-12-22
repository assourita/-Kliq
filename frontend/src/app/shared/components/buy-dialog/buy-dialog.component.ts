import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Purchase, PurchaseKind, SubscriptionsService } from '../../../core/services/subscriptions.service';
import { formatXOF } from '../../../core/constants/africa.constants';

export interface BuyDialogData {
  kind: PurchaseKind;
  label: string;
  price: number;
  durationDays: number;
  missionId?: string;
}

/** Paiement Mobile Money d'un abonnement ou d'une mise en avant (encaissé par BlockTask). */
@Component({
  selector: 'bt-buy-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ data.label }}</h2>
    <mat-dialog-content>
      <p><strong>{{ xof(data.price) }}</strong> pour {{ data.durationDays }} jours.</p>
      <ng-container *ngIf="!purchase">
        <mat-form-field appearance="outline" class="full">
          <mat-label>Opérateur</mat-label>
          <mat-select [(ngModel)]="operator">
            <mat-option value="orange">Orange Money</mat-option>
            <mat-option value="moov">Moov Money</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Numéro Mobile Money</mat-label>
          <input matInput [(ngModel)]="phone" placeholder="+223 70 00 00 00">
        </mat-form-field>
      </ng-container>
      <ng-container *ngIf="purchase?.status === 'pending'">
        <p>{{ purchase?.message || 'Validez le paiement sur votre téléphone ou sur la page de paiement.' }}</p>
        <a *ngIf="purchase?.checkout_url" [href]="purchase?.checkout_url" target="_blank" rel="noopener">
          Ouvrir la page de paiement
        </a>
      </ng-container>
      <p *ngIf="purchase?.status === 'paid'" class="ok">
        Paiement reçu : actif jusqu'au {{ purchase?.ends_at | date:'dd/MM/yyyy' }}.
      </p>
      <p *ngIf="purchase?.status === 'failed'" class="error">Le paiement a échoué.</p>
      <p class="error" *ngIf="error">{{ error }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close(purchase?.status === 'paid')">Fermer</button>
      <button *ngIf="!purchase" mat-flat-button color="primary" type="button"
              [disabled]="!phone.trim() || busy" (click)="pay()">
        {{ busy ? 'Paiement…' : 'Payer ' + xof(data.price) }}
      </button>
      <button *ngIf="purchase?.status === 'pending'" mat-flat-button color="primary" type="button"
              [disabled]="busy" (click)="check()">J'ai validé, vérifier</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .full { width: 100%; }
    .ok { color: #166534; font-weight: 600; }
    .error { color: #b91c1c; }
  `],
})
export class BuyDialogComponent {
  operator = 'orange';
  phone = '';
  busy = false;
  error = '';
  purchase: Purchase | null = null;
  xof = formatXOF;

  constructor(
    public ref: MatDialogRef<BuyDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: BuyDialogData,
    private subscriptions: SubscriptionsService,
  ) {}

  pay(): void {
    this.busy = true;
    this.error = '';
    this.subscriptions.buy({
      kind: this.data.kind,
      mission_id: this.data.missionId,
      phone_number: this.phone.trim(),
      operator: this.operator,
    }).subscribe({
      next: (p) => {
        this.busy = false;
        this.purchase = p;
        if (p.status === 'pending' && p.checkout_url) window.open(p.checkout_url, '_blank', 'noopener');
      },
      error: (err) => {
        this.busy = false;
        this.error = err?.error?.error || 'Paiement impossible';
      },
    });
  }

  check(): void {
    if (!this.purchase) return;
    this.busy = true;
    const message = this.purchase.message;
    this.subscriptions.sync(this.purchase.id).subscribe({
      next: (p) => { this.busy = false; this.purchase = { ...p, message }; },
      error: () => { this.busy = false; },
    });
  }
}

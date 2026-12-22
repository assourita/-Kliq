import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { REPORT_REASONS, ReportReason, ReportsService } from '../../../core/services/reports.service';

export interface ReportDialogData {
  reportedUserId: string;
  reportedName: string;
  missionId?: string | null;
  /** Motifs proposés (par défaut : tous). */
  reasons?: ReportReason[];
}

@Component({
  selector: 'bt-report-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Signaler {{ data.reportedName }}</h2>
    <mat-dialog-content>
      <p class="hint">
        L'équipe BlockTask examine chaque signalement. S'il est fondé : avertissement la première fois,
        suspension de 7 jours la deuxième, fermeture du compte la troisième.
      </p>
      <mat-form-field appearance="outline" class="full">
        <mat-label>Motif</mat-label>
        <mat-select [(ngModel)]="reason">
          <mat-option *ngFor="let r of reasons" [value]="r.value">{{ r.label }}</mat-option>
        </mat-select>
      </mat-form-field>
      <label class="field-label" for="report-description">Ce qui s'est passé</label>
      <textarea id="report-description" class="desc" rows="4" [(ngModel)]="description"
                placeholder="Dates, montants, échanges…"></textarea>
      <small class="count">{{ description.trim().length }}/20 caractères minimum</small>
      <label class="file">
        Preuve (photo, capture, reçu — optionnel, 10 Mo max)
        <input type="file" accept="image/*,application/pdf" (change)="onFile($event)">
      </label>
      <p class="error" *ngIf="error">{{ error }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close(false)">Annuler</button>
      <button type="button" class="send-btn" [disabled]="!canSend || sending" (click)="send()">
        {{ sending ? 'Envoi…' : 'Envoyer le signalement' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .full { width: 100%; }
    .field-label { display: block; font-size: .85rem; font-weight: 600; color: #0B1B3F; margin-bottom: .35rem; }
    .desc {
      width: 100%; box-sizing: border-box; border: 1px solid #CBD5E1; border-radius: 10px;
      padding: .65rem .75rem; font: inherit; resize: vertical; color: #0B1B3F;
    }
    .desc:focus { outline: 2px solid #2F6BFF; border-color: transparent; }
    .count { display: block; color: #64748B; font-size: .75rem; margin-top: .25rem; }
    .send-btn {
      border: 0; border-radius: 10px; padding: .6rem 1rem; font-weight: 600; cursor: pointer;
      background: #B91C1C; color: #fff;
    }
    .send-btn:disabled { background: #FCA5A5; cursor: not-allowed; }
    .hint { font-size: .85rem; color: #475569; margin-bottom: 1rem; }
    .file { display: flex; flex-direction: column; gap: .35rem; font-size: .85rem; margin-top: .5rem; }
    .error { color: #b91c1c; font-size: .85rem; }
  `],
})
export class ReportDialogComponent {
  reason: ReportReason | null = null;
  description = '';
  evidence: File | null = null;
  sending = false;
  error = '';
  reasons = REPORT_REASONS;

  constructor(
    public ref: MatDialogRef<ReportDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: ReportDialogData,
    private reports: ReportsService,
  ) {
    if (data.reasons?.length) {
      this.reasons = REPORT_REASONS.filter((r) => data.reasons!.includes(r.value));
    }
  }

  get canSend(): boolean {
    return !!this.reason && this.description.trim().length >= 20;
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.evidence = input.files?.[0] || null;
  }

  send(): void {
    if (!this.reason) return;
    this.sending = true;
    this.error = '';
    this.reports.create({
      reported_user_id: this.data.reportedUserId,
      mission_id: this.data.missionId,
      reason: this.reason,
      description: this.description.trim(),
      evidence: this.evidence,
    }).subscribe({
      next: () => this.ref.close(true),
      error: (err) => {
        this.sending = false;
        const e = err?.error;
        this.error = e?.error || e?.description?.[0] || e?.evidence?.[0] || 'Envoi impossible';
      },
    });
  }
}

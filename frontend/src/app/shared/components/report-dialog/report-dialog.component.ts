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
      <mat-form-field appearance="outline" class="full">
        <mat-label>Ce qui s'est passé</mat-label>
        <textarea matInput rows="4" [(ngModel)]="description" placeholder="Dates, montants, échanges…"></textarea>
        <mat-hint>{{ description.trim().length }}/20 caractères minimum</mat-hint>
      </mat-form-field>
      <label class="file">
        Preuve (photo, capture, reçu — optionnel, 10 Mo max)
        <input type="file" accept="image/*,application/pdf" (change)="onFile($event)">
      </label>
      <p class="error" *ngIf="error">{{ error }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close(false)">Annuler</button>
      <button mat-flat-button color="warn" type="button" [disabled]="!canSend || sending" (click)="send()">
        {{ sending ? 'Envoi…' : 'Envoyer le signalement' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .full { width: 100%; }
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

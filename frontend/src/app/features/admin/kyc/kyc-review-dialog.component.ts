import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface KycReviewUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  kyc_status: string;
  kyc_submitted_at?: string;
  kyc_rejection_reason?: string;
  nina?: string;
  user_type: string;
  phone_number?: string;
  phone_verified?: boolean;
  email_verified?: boolean;
  city?: string;
  country?: string;
  company_name?: string;
  id_card_front_url?: string | null;
  id_card_back_url?: string | null;
  selfie_verification_url?: string | null;
  has_id_card_front?: boolean;
  has_id_card_back?: boolean;
  has_selfie_verification?: boolean;
}

export interface KycReviewDialogResult {
  action: 'approve' | 'reject';
  reason?: string;
}

export interface KycReviewDialogData {
  user: KycReviewUser;
  canDecide: boolean;
}

@Component({
  selector: 'app-kyc-review-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule,
  ],
  template: `
    <div class="kr">
      <header class="kr-head">
        <span class="kr-avatar">{{ (data.user.first_name || '?')[0] }}{{ (data.user.last_name || '')[0] }}</span>
        <div class="kr-head__txt">
          <h2>{{ data.user.first_name }} {{ data.user.last_name }}</h2>
          <p>{{ getUserTypeLabel(data.user.user_type) }}<ng-container *ngIf="data.user.company_name"> · {{ data.user.company_name }}</ng-container> · {{ data.user.email }}</p>
        </div>
        <span class="bt-badge" [ngClass]="'bt-badge--' + statusTone">{{ statusLabel }}</span>
        <button type="button" class="kr-close" (click)="close()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
      </header>

      <div class="kr-body">
        <section class="kr-check">
          <div class="kr-check__head">
            <strong>Complétude du dossier</strong>
            <span [class.is-ok]="canApprove()">{{ checks.length - missingCount }}/{{ checks.length }} éléments</span>
          </div>
          <ul>
            <li *ngFor="let c of checks" [class.is-ok]="c.ok">
              <mat-icon>{{ c.ok ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              <span>{{ c.label }}</span>
              <small *ngIf="c.value">{{ c.value }}</small>
            </li>
          </ul>
        </section>

        <dl class="kr-info">
          <div><dt>Téléphone</dt><dd>{{ data.user.phone_number || '—' }}</dd></div>
          <div><dt>Ville</dt><dd>{{ data.user.city || '—' }}{{ data.user.country ? ', ' + data.user.country : '' }}</dd></div>
          <div><dt>Soumis le</dt><dd>{{ data.user.kyc_submitted_at ? (data.user.kyc_submitted_at | date:'d MMM y, HH:mm') : '—' }}</dd></div>
        </dl>

        <h3 class="kr-title">Pièces fournies</h3>
        <div class="kr-docs">
          <figure class="kr-doc" *ngFor="let d of docs">
            <a *ngIf="d.url" [href]="d.url" target="_blank" rel="noopener" [attr.aria-label]="'Ouvrir ' + d.label">
              <img [src]="d.url" [alt]="d.label" />
              <span class="kr-doc__zoom"><mat-icon>open_in_new</mat-icon></span>
            </a>
            <div class="kr-doc__missing" *ngIf="!d.url"><mat-icon>hide_image</mat-icon> Non fourni</div>
            <figcaption>{{ d.label }}</figcaption>
          </figure>
        </div>
        <p class="kr-hint" *ngIf="!rejectMode">Cliquez sur une pièce pour l'ouvrir en grand dans un nouvel onglet.</p>

        <section class="kr-reject" *ngIf="rejectMode">
          <label for="kr-reason"><strong>Motif du rejet</strong> · envoyé à l'utilisateur</label>
          <textarea id="kr-reason" class="kr-input" [(ngModel)]="rejectionReason" rows="4"
            placeholder="Ex. : photo floue, NINA illisible, le selfie ne correspond pas à la pièce…"></textarea>
        </section>

        <section class="kr-reject kr-reject--read" *ngIf="!data.canDecide && data.user.kyc_rejection_reason">
          <strong>Motif du rejet</strong>
          <p>{{ data.user.kyc_rejection_reason }}</p>
        </section>
      </div>

      <footer class="kr-foot">
        <ng-container *ngIf="data.canDecide && !rejectMode">
          <span class="kr-foot__note" *ngIf="!canApprove()">Dossier incomplet : approbation impossible.</span>
          <button type="button" class="bt-btn bt-btn--danger" (click)="startReject()"><mat-icon>close</mat-icon> Rejeter</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="decide('approve')" [disabled]="!canApprove()"><mat-icon>check</mat-icon> Approuver l'identité</button>
        </ng-container>
        <ng-container *ngIf="data.canDecide && rejectMode">
          <button type="button" class="bt-btn" (click)="cancelReject()">Retour</button>
          <button type="button" class="bt-btn kr-btn-danger" (click)="confirmReject()" [disabled]="!rejectionReason.trim()"><mat-icon>send</mat-icon> Confirmer le rejet</button>
        </ng-container>
        <button type="button" class="bt-btn" *ngIf="!data.canDecide" (click)="close()">Fermer</button>
      </footer>
    </div>
  `,
  styles: [`
    .kr { width: 100%; display: flex; flex-direction: column; max-height: 88vh; }
    .kr-head { display: flex; align-items: center; gap: 12px; padding: 18px 20px; border-bottom: 1px solid var(--bt-border); }
    .kr-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; font-weight: 650; font-size: 13px;
      display: inline-flex; align-items: center; justify-content: center; text-transform: uppercase; flex-shrink: 0; }
    .kr-head__txt { flex: 1; min-width: 0;
      h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .kr-close { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--bt-border); background: #fff; color: var(--bt-muted); cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 18px; width: 18px; height: 18px; } &:hover { color: var(--bt-ink); } }

    .kr-body { padding: 18px 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }

    .kr-check { border: 1px solid var(--bt-border); border-radius: 12px; overflow: hidden;
      ul { list-style: none; margin: 0; padding: 6px 14px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 20px; }
      li { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 13px; color: var(--bt-muted); min-width: 0;
        mat-icon { font-size: 17px; width: 17px; height: 17px; color: var(--bt-border-strong); flex-shrink: 0; }
        span { white-space: nowrap; }
        small { margin-left: auto; font-size: 12px; color: var(--bt-subtle); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
        &.is-ok { color: var(--bt-ink); mat-icon { color: var(--bt-success); } } } }
    .kr-check__head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #FAFBFC; border-bottom: 1px solid var(--bt-border);
      strong { font-size: 13px; color: var(--bt-ink); }
      span { font-size: 12px; font-weight: 600; color: var(--bt-warning-strong); &.is-ok { color: var(--bt-success-strong); } } }

    .kr-info { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0;
      dt { font-size: 12px; color: var(--bt-muted); }
      dd { margin: 2px 0 0; font-size: 13.5px; font-weight: 500; color: var(--bt-ink); } }

    .kr-title { margin: 0; font-size: 13.5px; font-weight: 650; color: var(--bt-ink); }
    .kr-docs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: -6px; }
    .kr-doc { margin: 0; border: 1px solid var(--bt-border); border-radius: 12px; overflow: hidden; background: #fff;
      a { position: relative; display: block; line-height: 0; }
      img { width: 100%; height: 150px; object-fit: cover; background: var(--bt-surface-sunken); cursor: zoom-in; }
      figcaption { padding: 8px 10px; font-size: 12.5px; font-weight: 600; color: var(--bt-ink); border-top: 1px solid var(--bt-border); } }
    .kr-doc__zoom { position: absolute; top: 8px; right: 8px; width: 26px; height: 26px; border-radius: 7px; background: rgba(11, 27, 63, 0.7); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; opacity: 0; transition: opacity var(--bt-fast) var(--bt-ease);
      mat-icon { font-size: 15px; width: 15px; height: 15px; } }
    .kr-doc a:hover .kr-doc__zoom { opacity: 1; }
    .kr-doc__missing { height: 150px; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12.5px;
      color: var(--bt-danger-strong); background: var(--bt-danger-soft);
      mat-icon { font-size: 18px; width: 18px; height: 18px; } }
    .kr-hint { margin: -6px 0 0; font-size: 12px; color: var(--bt-subtle); }

    .kr-reject { padding: 14px; border-radius: 12px; border: 1px solid var(--bt-danger-border); background: var(--bt-danger-soft);
      label, strong { display: block; font-size: 13px; color: var(--bt-danger-strong); margin-bottom: 8px; }
      label strong { display: inline; }
      p { margin: 0; font-size: 13px; color: var(--bt-danger-strong); white-space: pre-wrap; line-height: 1.5; } }
    .kr-input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong); background: #fff;
      font: inherit; font-size: 13.5px; color: var(--bt-ink); resize: vertical;
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); } }

    .kr-foot { display: flex; justify-content: flex-end; align-items: center; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--bt-border); background: #FAFBFC; }
    .kr-foot__note { margin-right: auto; font-size: 12.5px; color: var(--bt-warning-strong); }
    .kr-btn-danger { background: var(--bt-danger-strong); border-color: var(--bt-danger-strong); color: #fff !important; &:hover { background: #912018; } }

    @media (max-width: 720px) {
      .kr-check ul, .kr-info, .kr-docs { grid-template-columns: minmax(0, 1fr); }
    }
  `]
})
export class KycReviewDialogComponent {
  rejectMode = false;
  rejectionReason = '';

  constructor(
    private dialogRef: MatDialogRef<KycReviewDialogComponent, KycReviewDialogResult | null>,
    @Inject(MAT_DIALOG_DATA) public data: KycReviewDialogData,
  ) {}

  getUserTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      client: 'Client',
      provider: 'Prestataire',
      enterprise: 'Entreprise',
      admin: 'Admin',
    };
    return labels[type] || type;
  }

  get checks(): { label: string; ok: boolean; value?: string }[] {
    const u = this.data.user;
    return [
      { label: 'NINA renseigné', ok: !!u.nina, value: u.nina || undefined },
      { label: 'Téléphone vérifié', ok: !!u.phone_verified },
      { label: 'Email vérifié', ok: !!u.email_verified },
      { label: "Recto de la pièce", ok: !!u.has_id_card_front },
      { label: "Verso de la pièce", ok: !!u.has_id_card_back },
      { label: 'Selfie avec la pièce', ok: !!u.has_selfie_verification },
    ];
  }

  get missingCount(): number {
    return this.checks.filter((c) => !c.ok).length;
  }

  get docs(): { label: string; url?: string | null }[] {
    const u = this.data.user;
    return [
      { label: 'Recto', url: u.id_card_front_url },
      { label: 'Verso', url: u.id_card_back_url },
      { label: 'Selfie avec la pièce', url: u.selfie_verification_url },
    ];
  }

  get statusLabel(): string {
    const labels: Record<string, string> = { pending: 'En attente', verified: 'Vérifié', rejected: 'Rejeté' };
    return labels[this.data.user.kyc_status] || 'Non soumis';
  }

  get statusTone(): string {
    const tones: Record<string, string> = { pending: 'warning', verified: 'success', rejected: 'danger' };
    return tones[this.data.user.kyc_status] || 'neutral';
  }

  canApprove(): boolean {
    const u = this.data.user;
    return !!(u.has_id_card_front && u.has_id_card_back && u.has_selfie_verification && u.nina);
  }

  decide(action: 'approve'): void {
    this.dialogRef.close({ action });
  }

  startReject(): void {
    this.rejectMode = true;
  }

  cancelReject(): void {
    this.rejectMode = false;
    this.rejectionReason = '';
  }

  confirmReject(): void {
    const reason = this.rejectionReason.trim();
    if (!reason) return;
    this.dialogRef.close({ action: 'reject', reason });
  }

  close(): void {
    this.dialogRef.close(null);
  }
}

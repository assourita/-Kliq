import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { KycService } from '../../../core/services/kyc.service';
import { DEFAULT_PHONE_PREFIX } from '../../../core/constants/africa.constants';

@Component({
  selector: 'app-kyc-verification',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="kyc" data-profile-field="nina">
      <div class="kyc-status" [ngClass]="'is-' + statusTone">
        <span class="kyc-status__icon"><mat-icon>{{ statusIcon }}</mat-icon></span>
        <div class="kyc-status__txt">
          <strong>{{ statusLabel }}</strong>
          <p>{{ statusDescription }}</p>
        </div>
        <span class="kyc-progress" *ngIf="user?.kyc_status !== 'verified'">{{ stepsDone }}/3 étapes</span>
      </div>

      <!-- Étape 1 : NINA + téléphone -->
      <section class="kyc-step" [class.is-done]="user?.phone_verified" [class.is-missing]="isMissing('nina') || isMissing('phone_verified')">
        <header class="kyc-step__head">
          <span class="kyc-step__num"><mat-icon *ngIf="user?.phone_verified">check</mat-icon><ng-container *ngIf="!user?.phone_verified">1</ng-container></span>
          <div>
            <h4>NINA et téléphone</h4>
            <p>Votre numéro NINA est rattaché au téléphone qui reçoit le code de confirmation.</p>
          </div>
          <span class="bt-badge bt-badge--success" *ngIf="user?.phone_verified">Vérifié</span>
        </header>

        <form [formGroup]="phoneForm" class="kyc-grid">
          <label class="kyc-f" data-profile-field="nina">
            <span>NINA / carte d'identité nationale <em class="req">*</em></span>
            <input class="kyc-input" formControlName="nina" placeholder="Ex. ML1234567890" [readonly]="user?.phone_verified" />
            <small>Simulation : les 4 derniers chiffres du NINA doivent correspondre à ceux du téléphone.</small>
          </label>
          <label class="kyc-f" data-profile-field="phone_verified">
            <span>Numéro de téléphone <em class="req">*</em></span>
            <input class="kyc-input" formControlName="phone_number" [placeholder]="phonePlaceholder" [readonly]="user?.phone_verified" />
          </label>
        </form>

        <div class="kyc-otp" *ngIf="otpSent && !user?.phone_verified">
          <label class="kyc-f">
            <span>Code reçu par SMS</span>
            <div class="kyc-otp__row">
              <input class="kyc-input kyc-otp__input" [(ngModel)]="otpCode" [ngModelOptions]="{standalone: true}" maxlength="6" placeholder="000000" inputmode="numeric" />
              <button type="button" class="bt-btn bt-btn--primary" (click)="confirmOtp()" [disabled]="confirmingOtp || otpCode.length < 6">
                {{ confirmingOtp ? 'Vérification…' : 'Confirmer' }}
              </button>
            </div>
          </label>
          <p class="kyc-sim" *ngIf="simulationOtp"><mat-icon>info</mat-icon> Mode simulation : le code est <strong>{{ simulationOtp }}</strong></p>
        </div>

        <div class="kyc-step__foot" *ngIf="!user?.phone_verified">
          <button type="button" class="bt-btn" [class.bt-btn--primary]="!otpSent" (click)="sendOtp()" [disabled]="sendingOtp || phoneForm.invalid">
            <mat-icon>sms</mat-icon>
            {{ sendingOtp ? 'Envoi…' : (otpSent ? 'Renvoyer le code' : 'Recevoir le code par SMS') }}
          </button>
        </div>
      </section>

      <!-- Étape 2 : Documents -->
      <section class="kyc-step" [class.is-done]="docsReady">
        <header class="kyc-step__head">
          <span class="kyc-step__num"><mat-icon *ngIf="docsReady">check</mat-icon><ng-container *ngIf="!docsReady">2</ng-container></span>
          <div>
            <h4>Pièces d'identité</h4>
            <p>Photos nettes, sans reflet, avec les quatre coins visibles. Formats image acceptés.</p>
          </div>
          <span class="kyc-count">{{ docsCount }}/3</span>
        </header>

        <div class="kyc-uploads">
          <button type="button" class="kyc-up" [class.has-img]="idFrontPreview || user?.id_card_front_url" [class.is-missing]="isMissing('id_card_front')"
            data-profile-field="id_card_front" (click)="idFrontInput.click()">
            <img *ngIf="idFrontPreview || user?.id_card_front_url" [src]="idFrontPreview || user?.id_card_front_url" alt="Recto de la pièce" />
            <span class="kyc-up__empty" *ngIf="!(idFrontPreview || user?.id_card_front_url)"><mat-icon>badge</mat-icon></span>
            <span class="kyc-up__label">
              <strong>Recto</strong>
              <small>{{ (idFrontPreview || user?.has_id_card_front) ? 'Remplacer la photo' : 'Ajouter une photo' }}</small>
            </span>
          </button>
          <input #idFrontInput type="file" accept="image/*" hidden (change)="onFile($event, 'front')" />

          <button type="button" class="kyc-up" [class.has-img]="idBackPreview || user?.id_card_back_url" [class.is-missing]="isMissing('id_card_back')"
            data-profile-field="id_card_back" (click)="idBackInput.click()">
            <img *ngIf="idBackPreview || user?.id_card_back_url" [src]="idBackPreview || user?.id_card_back_url" alt="Verso de la pièce" />
            <span class="kyc-up__empty" *ngIf="!(idBackPreview || user?.id_card_back_url)"><mat-icon>flip</mat-icon></span>
            <span class="kyc-up__label">
              <strong>Verso</strong>
              <small>{{ (idBackPreview || user?.has_id_card_back) ? 'Remplacer la photo' : 'Ajouter une photo' }}</small>
            </span>
          </button>
          <input #idBackInput type="file" accept="image/*" hidden (change)="onFile($event, 'back')" />

          <button type="button" class="kyc-up" [class.has-img]="selfiePreview || user?.selfie_verification_url" [class.is-missing]="isMissing('selfie_verification')"
            data-profile-field="selfie_verification" (click)="selfieInput.click()">
            <img *ngIf="selfiePreview || user?.selfie_verification_url" [src]="selfiePreview || user?.selfie_verification_url" alt="Selfie avec la pièce" />
            <span class="kyc-up__empty" *ngIf="!(selfiePreview || user?.selfie_verification_url)"><mat-icon>face</mat-icon></span>
            <span class="kyc-up__label">
              <strong>Selfie avec la pièce</strong>
              <small>{{ (selfiePreview || user?.has_selfie_verification) ? 'Remplacer la photo' : 'Ajouter une photo' }}</small>
            </span>
          </button>
          <input #selfieInput type="file" accept="image/*" hidden (change)="onFile($event, 'selfie')" />
        </div>
      </section>

      <!-- Étape 3 : Soumission -->
      <div class="kyc-submit">
        <div class="kyc-submit__txt">
          <mat-icon>lock</mat-icon>
          <span>Vos documents sont transmis de façon sécurisée et ne sont consultés que par l'équipe de vérification BlockTask.</span>
        </div>
        <button type="button" class="bt-btn bt-btn--primary bt-btn--lg" (click)="submitKyc()" [disabled]="submitting || !canSubmit">
          <mat-icon>send</mat-icon> {{ submitting ? 'Envoi du dossier…' : 'Soumettre le dossier' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .kyc { display: flex; flex-direction: column; gap: 14px; }

    .kyc-status { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 12px; border: 1px solid var(--bt-border); background: #FAFBFC;
      &.is-success { background: var(--bt-success-soft); border-color: var(--bt-success-border); .kyc-status__icon { background: #D1FADF; color: var(--bt-success-strong); } }
      &.is-warning { background: var(--bt-warning-soft); border-color: var(--bt-warning-border); .kyc-status__icon { background: #FEF0C7; color: var(--bt-warning-strong); } }
      &.is-danger { background: var(--bt-danger-soft); border-color: var(--bt-danger-border); .kyc-status__icon { background: #FEE4E2; color: var(--bt-danger-strong); } }
      &.is-info { background: var(--bt-blue-soft); border-color: var(--bt-blue-border); .kyc-status__icon { background: #DCE7FF; color: var(--bt-blue-strong); } } }
    .kyc-status__icon { width: 34px; height: 34px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 19px; width: 19px; height: 19px; } }
    .kyc-status__txt { flex: 1; min-width: 0;
      strong { display: block; font-size: 14px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 13px; color: var(--bt-text); line-height: 1.5; } }
    .kyc-progress { font-size: 12px; font-weight: 600; color: var(--bt-muted); background: #fff; border: 1px solid var(--bt-border); border-radius: 999px; padding: 2px 9px; white-space: nowrap; }

    .kyc-step { background: #fff; border: 1px solid var(--bt-border); border-radius: 14px; padding: 16px 18px; box-shadow: var(--bt-shadow-xs);
      &.is-missing { border-color: var(--bt-warning-border); box-shadow: 0 0 0 3px rgba(247, 144, 9, 0.12); } }
    .kyc-step__head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px;
      > div { flex: 1; min-width: 0; }
      h4 { margin: 0; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); line-height: 1.5; } }
    .kyc-step__num { width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--bt-border-strong); color: var(--bt-muted);
      display: inline-flex; align-items: center; justify-content: center; font-size: 12.5px; font-weight: 650; flex-shrink: 0;
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .kyc-step.is-done .kyc-step__num { background: var(--bt-success); border-color: var(--bt-success); color: #fff; }
    .kyc-count { font-size: 12px; font-weight: 600; color: var(--bt-muted); font-variant-numeric: tabular-nums; }
    .kyc-step.is-done .kyc-count { color: var(--bt-success-strong); }

    .kyc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 14px; }
    .kyc-f { display: flex; flex-direction: column; gap: 6px; min-width: 0;
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
      small { font-size: 12px; color: var(--bt-subtle); line-height: 1.45; } }
    .req { font-style: normal; color: var(--bt-danger-strong); }
    .kyc-input { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      &[readonly] { background: var(--bt-surface-sunken); color: var(--bt-muted); } }

    .kyc-otp { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--bt-border); }
    .kyc-otp__row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .kyc-otp__input { max-width: 150px; letter-spacing: 6px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
    .kyc-sim { display: flex; align-items: center; gap: 6px; margin: 10px 0 0; padding: 8px 12px; border-radius: 10px; font-size: 12.5px;
      background: var(--bt-warning-soft); border: 1px solid var(--bt-warning-border); color: var(--bt-warning-strong);
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .kyc-step__foot { margin-top: 14px; display: flex; justify-content: flex-end; }

    .kyc-uploads { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .kyc-up { position: relative; display: flex; flex-direction: column; align-items: stretch; padding: 0; overflow: hidden; cursor: pointer;
      border: 1.5px dashed var(--bt-border-strong); border-radius: 12px; background: #FAFBFC; font: inherit; text-align: left;
      transition: border-color var(--bt-fast) var(--bt-ease), background var(--bt-fast) var(--bt-ease);
      &:hover { border-color: var(--bt-blue); background: var(--bt-blue-soft); }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
      &.has-img { border-style: solid; border-color: var(--bt-border); background: #fff; }
      &.is-missing { border-color: var(--bt-warning); background: var(--bt-warning-soft); }
      img { width: 100%; height: 120px; object-fit: cover; display: block; border-bottom: 1px solid var(--bt-border); } }
    .kyc-up__empty { height: 120px; display: flex; align-items: center; justify-content: center; color: var(--bt-subtle);
      mat-icon { font-size: 30px; width: 30px; height: 30px; } }
    .kyc-up__label { padding: 10px 12px;
      strong { display: block; font-size: 13px; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12px; color: var(--bt-blue-strong); font-weight: 500; margin-top: 1px; } }

    .kyc-submit { position: sticky; bottom: 72px; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
      padding: 12px 16px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-pop); }
    .kyc-submit__txt { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 220px; font-size: 12.5px; color: var(--bt-muted);
      mat-icon { font-size: 17px; width: 17px; height: 17px; color: var(--bt-subtle); flex-shrink: 0; } }

    @media (max-width: 900px) { .kyc-uploads { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 700px) { .kyc-grid { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 600px) {
      .kyc { padding-bottom: 96px; }
      .kyc-submit { bottom: 64px; .bt-btn { width: 100%; } }
    }
  `],
})
export class KycVerificationComponent implements OnChanges {
  @Input() user: any;
  @Input() missingFields: string[] = [];
  @Input() showOnboarding = false;
  @Output() kycUpdated = new EventEmitter<void>();

  phoneForm!: FormGroup;
  phonePlaceholder = DEFAULT_PHONE_PREFIX + '70123456';

  sendingOtp = false;
  confirmingOtp = false;
  submitting = false;
  otpSent = false;
  otpCode = '';
  simulationOtp = '';

  idFrontFile: File | null = null;
  idBackFile: File | null = null;
  selfieFile: File | null = null;
  idFrontPreview = '';
  idBackPreview = '';
  selfiePreview = '';

  constructor(
    private fb: FormBuilder,
    private kycService: KycService,
    private snack: MatSnackBar,
  ) {
    this.phoneForm = this.fb.group({
      nina: ['', [Validators.required, Validators.minLength(8)]],
      phone_number: ['', Validators.required],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user'] && this.user) {
      this.phoneForm.patchValue({
        nina: this.user.nina || '',
        phone_number: this.user.phone_number || '',
      });
    }
  }

  get statusIcon(): string {
    const s = this.user?.kyc_status;
    if (s === 'verified') return 'verified_user';
    if (s === 'rejected') return 'error';
    if (s === 'pending') return 'hourglass_top';
    return 'info';
  }

  get statusLabel(): string {
    const labels: Record<string, string> = {
      verified: 'Identité vérifiée',
      pending: 'Dossier en attente de validation',
      rejected: 'Dossier rejeté — veuillez resoumettre',
    };
    return labels[this.user?.kyc_status] || 'Vérification requise';
  }

  get statusDescription(): string {
    const s = this.user?.kyc_status;
    if (s === 'verified') return 'Votre identité a été validée par l\'équipe BlockTask. Badge visible sur vos candidatures.';
    if (s === 'pending' && this.documentsComplete) {
      return 'Dossier soumis. L\'accès à la plateforme sera débloqué après validation admin (24-48h).';
    }
    if (s === 'rejected') {
      const reason = (this.user?.kyc_rejection_reason || '').trim();
      if (reason) {
        return `Motif du rejet : ${reason}. Corrigez vos documents puis resoumettez votre dossier.`;
      }
      return this.user?.kyc_block_message
        || 'Dossier rejeté : corrigez vos documents et resoumettez. L\'accès missions reste bloqué.';
    }
    return 'Complétez le NINA, vérifiez votre téléphone et uploadez vos documents.';
  }

  get statusTone(): 'success' | 'warning' | 'danger' | 'info' {
    const s = this.user?.kyc_status;
    if (s === 'verified') return 'success';
    if (s === 'rejected') return 'danger';
    if (s === 'pending' && this.documentsComplete) return 'warning';
    return 'info';
  }

  get docsCount(): number {
    return [
      this.idFrontFile || this.user?.has_id_card_front,
      this.idBackFile || this.user?.has_id_card_back,
      this.selfieFile || this.user?.has_selfie_verification,
    ].filter(Boolean).length;
  }

  get docsReady(): boolean {
    return this.docsCount === 3;
  }

  get stepsDone(): number {
    const submitted = this.user?.kyc_status === 'pending' && this.documentsComplete;
    return (this.user?.phone_verified ? 1 : 0) + (this.docsReady ? 1 : 0) + (submitted ? 1 : 0);
  }

  get documentsComplete(): boolean {
    return !!(this.user?.has_id_card_front && this.user?.has_id_card_back && this.user?.has_selfie_verification);
  }

  get canSubmit(): boolean {
    const hasDocs = (this.idFrontFile || this.user?.has_id_card_front)
      && (this.idBackFile || this.user?.has_id_card_back)
      && (this.selfieFile || this.user?.has_selfie_verification);
    return !!this.user?.phone_verified && hasDocs && !!this.phoneForm.value.nina;
  }

  isMissing(field: string): boolean {
    return this.showOnboarding && this.missingFields.includes(field);
  }

  sendOtp(): void {
    if (this.phoneForm.invalid) return;
    this.sendingOtp = true;
    const { nina, phone_number } = this.phoneForm.value;
    this.kycService.requestPhoneVerification(nina, phone_number).subscribe({
      next: (res) => {
        this.sendingOtp = false;
        this.otpSent = true;
        this.simulationOtp = res.simulation_otp || '';
        this.snack.open(res.message, 'Fermer', { duration: 5000 });
      },
      error: (e) => {
        this.sendingOtp = false;
        this.snack.open(e.error?.error || 'Erreur vérification téléphone', 'Fermer', { duration: 5000 });
      },
    });
  }

  confirmOtp(): void {
    if (this.otpCode.length < 6) return;
    this.confirmingOtp = true;
    this.kycService.confirmPhoneOtp(this.otpCode).subscribe({
      next: (res) => {
        this.confirmingOtp = false;
        this.snack.open(res.message, 'Fermer', { duration: 4000 });
        this.kycUpdated.emit();
      },
      error: (e) => {
        this.confirmingOtp = false;
        this.snack.open(e.error?.error || 'Code incorrect', 'Fermer', { duration: 4000 });
      },
    });
  }

  onFile(event: Event, kind: 'front' | 'back' | 'selfie'): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === 'front') { this.idFrontFile = file; this.idFrontPreview = url; }
    if (kind === 'back') { this.idBackFile = file; this.idBackPreview = url; }
    if (kind === 'selfie') { this.selfieFile = file; this.selfiePreview = url; }
  }

  submitKyc(): void {
    if (!this.canSubmit) {
      this.snack.open('Vérifiez d\'abord votre téléphone et ajoutez tous les documents.', 'Fermer', { duration: 4000 });
      return;
    }
    const fd = new FormData();
    fd.append('nina', this.phoneForm.value.nina);
    if (this.idFrontFile) fd.append('id_card_front', this.idFrontFile);
    if (this.idBackFile) fd.append('id_card_back', this.idBackFile);
    if (this.selfieFile) fd.append('selfie_verification', this.selfieFile);

    this.submitting = true;
    this.kycService.submitKyc(fd).subscribe({
      next: () => {
        this.submitting = false;
        this.snack.open('Dossier KYC soumis avec succès', 'Fermer', { duration: 4000 });
        this.kycUpdated.emit();
      },
      error: (e) => {
        this.submitting = false;
        const err = e.error;
        const msg = typeof err === 'string' ? err : (err?.error || err?.nina?.[0] || 'Erreur soumission KYC');
        this.snack.open(msg, 'Fermer', { duration: 5000 });
      },
    });
  }
}

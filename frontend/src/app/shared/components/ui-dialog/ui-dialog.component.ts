import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export type UiDialogKind = 'confirm' | 'prompt' | 'alert';

export interface UiDialogData {
  kind: UiDialogKind;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Action dangereuse (suppression, confiscation…) : bouton rouge. */
  danger?: boolean;
  /** prompt : valeur initiale, libellé du champ, champ obligatoire. */
  value?: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
  readonly?: boolean;
}

/** Remplace confirm() / prompt() / alert() du navigateur par une boîte aux couleurs BlockTask. */
@Component({
  selector: 'app-ui-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="ud" [class.ud--danger]="data.danger">
      <div class="ud__icon">
        <mat-icon>{{ data.danger ? 'warning_amber' : data.kind === 'alert' ? 'info' : data.kind === 'prompt' ? 'edit_note' : 'help_outline' }}</mat-icon>
      </div>
      <h2 class="ud__title">{{ data.title }}</h2>
      <p class="ud__msg">{{ data.message }}</p>

      <ng-container *ngIf="data.kind === 'prompt'">
        <textarea *ngIf="data.multiline; else single" class="ud__field" rows="3"
          [(ngModel)]="value" [placeholder]="data.placeholder || ''" [readonly]="data.readonly"
          (keydown.control.enter)="ok()" cdkFocusInitial></textarea>
        <ng-template #single>
          <input class="ud__field" [(ngModel)]="value" [placeholder]="data.placeholder || ''"
            [readonly]="data.readonly" (keydown.enter)="ok()" cdkFocusInitial />
        </ng-template>
        <small class="ud__hint" *ngIf="data.required && touched && !value.trim()">Ce champ est obligatoire.</small>
      </ng-container>

      <div class="ud__actions">
        <button mat-button type="button" class="ud__cancel" *ngIf="data.kind !== 'alert'" (click)="cancel()">
          {{ data.cancelLabel || 'Annuler' }}
        </button>
        <button mat-flat-button type="button" class="ud__ok" (click)="ok()">
          {{ data.confirmLabel || (data.kind === 'alert' ? 'Compris' : 'Confirmer') }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .ud { padding: 26px 26px 20px; max-width: 440px; font-family: inherit; text-align: left; }
    .ud__icon { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center;
      background: #EEF3FF; color: #2F6BFF; margin-bottom: 14px; }
    .ud--danger .ud__icon { background: #FEF3F2; color: #F04438; }
    .ud__title { margin: 0 0 6px; font-size: 18px; font-weight: 800; color: #0B1B3F; letter-spacing: -.01em; }
    .ud__msg { margin: 0; color: #475467; font-size: 14px; line-height: 1.55; white-space: pre-line; }
    .ud__field { width: 100%; box-sizing: border-box; margin-top: 16px; border: 1.5px solid #D0D5DD;
      border-radius: 12px; padding: 11px 13px; font: inherit; font-size: 14px; color: #0B1B3F; resize: vertical;
      outline: none; transition: border-color .15s, box-shadow .15s; }
    .ud__field:focus { border-color: #2F6BFF; box-shadow: 0 0 0 4px rgba(47,107,255,.12); }
    .ud__hint { display: block; margin-top: 6px; color: #F04438; font-size: 12px; }
    .ud__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 22px; flex-wrap: wrap; }
    .ud__cancel { border-radius: 999px !important; color: #475467 !important; }
    .ud__ok { border-radius: 999px !important; background: #2F6BFF !important; color: #fff !important; padding: 0 20px !important; }
    .ud--danger .ud__ok { background: #F04438 !important; }
  `],
})
export class UiDialogComponent {
  value: string;
  touched = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: UiDialogData,
    private ref: MatDialogRef<UiDialogComponent, boolean | string | null>,
  ) {
    this.value = data.value ?? '';
  }

  ok(): void {
    if (this.data.kind === 'prompt') {
      this.touched = true;
      if (this.data.required && !this.value.trim()) return;
      this.ref.close(this.value);
      return;
    }
    this.ref.close(true);
  }

  cancel(): void {
    this.ref.close(this.data.kind === 'prompt' ? null : false);
  }
}

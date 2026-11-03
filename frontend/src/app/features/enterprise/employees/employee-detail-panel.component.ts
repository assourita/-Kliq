import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { EnterpriseEmployee } from '../../../core/services/enterprise.service';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'Ressources humaines',
  accountant: 'Comptable',
};

export interface EmployeeDetailDialogData {
  employee: EnterpriseEmployee;
  editing: boolean;
}

export interface EmployeeDetailDialogResult {
  action: 'save' | 'toggle' | 'delete' | 'close';
  payload?: Partial<EnterpriseEmployee>;
}

@Component({
  selector: 'app-employee-detail-panel',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule,
  ],
  template: `
    <div class="ed">
      <header class="ed__head">
        <span class="ed__avatar" [class.is-off]="!data.employee.is_active">{{ data.employee.first_name[0] }}{{ data.employee.last_name[0] }}</span>
        <div class="ed__title">
          <h2>{{ data.employee.first_name }} {{ data.employee.last_name }}</h2>
          <p>{{ data.employee.position || roleLabel(data.employee.role) }}</p>
        </div>
        <span class="bt-badge" [ngClass]="data.employee.is_active ? 'bt-badge--success' : 'bt-badge--neutral'">
          {{ data.employee.is_active ? 'Actif' : 'Inactif' }}
        </span>
        <button type="button" class="ed__close" (click)="close()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
      </header>

      <div class="ed__body">
        <ng-container *ngIf="editing; else viewMode">
          <div class="ed__grid">
            <label class="ed__f"><span>Prénom</span><input class="ed__input" [(ngModel)]="form.first_name" /></label>
            <label class="ed__f"><span>Nom</span><input class="ed__input" [(ngModel)]="form.last_name" /></label>
            <label class="ed__f is-wide"><span>Email</span><input class="ed__input" [(ngModel)]="form.email" readonly /></label>
            <label class="ed__f"><span>Téléphone</span><input class="ed__input" [(ngModel)]="form.phone" /></label>
            <label class="ed__f"><span>Poste</span><input class="ed__input" [(ngModel)]="form.position" /></label>
            <label class="ed__f is-wide">
              <span>Rôle</span>
              <select class="ed__input" [(ngModel)]="form.role">
                <option value="agent">Agent terrain</option>
                <option value="manager">Manager</option>
                <option value="admin">Administrateur</option>
                <option value="hr">Ressources humaines</option>
                <option value="accountant">Comptable</option>
              </select>
            </label>
            <label class="ed__f"><span>Coefficient de paie</span><input class="ed__input" type="number" min="0.1" step="0.1" [(ngModel)]="form.pay_weight" /></label>
            <label class="ed__f"><span>Mobile Money (paie)</span><input class="ed__input" [(ngModel)]="form.pay_phone" /></label>
          </div>
        </ng-container>

        <ng-template #viewMode>
          <dl class="bt-dl">
            <dt>Email</dt><dd>{{ data.employee.email }}</dd>
            <dt>Téléphone</dt><dd>{{ data.employee.phone || '—' }}</dd>
            <dt>Poste</dt><dd>{{ data.employee.position || '—' }}</dd>
            <dt>Rôle</dt><dd>{{ roleLabel(data.employee.role) }}</dd>
            <dt>Missions terminées</dt><dd>{{ data.employee.missions_completed || 0 }}</dd>
            <dt>Coefficient de paie</dt><dd>{{ data.employee.pay_weight || 1 }}</dd>
            <dt>Mobile Money (paie)</dt><dd>{{ data.employee.pay_phone || '—' }}</dd>
          </dl>
        </ng-template>
      </div>

      <footer class="ed__foot">
        <ng-container *ngIf="editing; else actionsView">
          <button type="button" class="bt-btn" (click)="editing = false">Annuler</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="save()"><mat-icon>check</mat-icon> Enregistrer</button>
        </ng-container>
        <ng-template #actionsView>
          <button type="button" class="bt-btn bt-btn--danger ed__delete" (click)="remove()"><mat-icon>delete_outline</mat-icon> Supprimer</button>
          <button type="button" class="bt-btn" (click)="toggle()">
            <mat-icon>{{ data.employee.is_active ? 'pause_circle' : 'play_circle' }}</mat-icon>
            {{ data.employee.is_active ? 'Désactiver' : 'Activer' }}
          </button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="editing = true"><mat-icon>edit</mat-icon> Modifier</button>
        </ng-template>
      </footer>
    </div>
  `,
  styles: [`
    .ed { width: min(500px, 92vw); }
    .ed__head { display: flex; align-items: center; gap: 12px; padding: 20px 20px 16px; border-bottom: 1px solid var(--bt-border); }
    .ed__avatar { width: 44px; height: 44px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center; font-weight: 650; font-size: 14px; text-transform: uppercase;
      &.is-off { background: #E4E7EC; color: var(--bt-muted); }
    }
    .ed__title { flex: 1; min-width: 0;
      h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 13px; color: var(--bt-muted); }
    }
    .ed__close { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--bt-border); background: #fff; color: var(--bt-muted);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); }
    }
    .ed__body { padding: 16px 20px; max-height: 56vh; overflow-y: auto; }
    .ed__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .ed__f { display: flex; flex-direction: column; gap: 6px; min-width: 0;
      &.is-wide { grid-column: 1 / -1; }
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
    }
    .ed__input { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      &[readonly] { background: var(--bt-surface-sunken); color: var(--bt-muted); }
    }
    .ed__foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--bt-border); background: #FAFBFC; }
    .ed__delete { margin-right: auto; }
  `],
})
export class EmployeeDetailPanelComponent {
  editing = false;
  form = {
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    position: '',
    role: 'agent',
    pay_weight: 1 as number | string,
    pay_phone: '',
  };

  constructor(
    private dialogRef: MatDialogRef<EmployeeDetailPanelComponent, EmployeeDetailDialogResult>,
    @Inject(MAT_DIALOG_DATA) public data: EmployeeDetailDialogData,
  ) {
    this.editing = data.editing;
    this.resetForm();
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] || role;
  }

  resetForm(): void {
    const e = this.data.employee;
    this.form = {
      first_name: e.first_name,
      last_name: e.last_name,
      email: e.email,
      phone: e.phone || '',
      position: e.position || '',
      role: e.role || 'agent',
      pay_weight: Number(e.pay_weight ?? 1),
      pay_phone: e.pay_phone || '',
    };
  }

  close(): void {
    this.dialogRef.close({ action: 'close' });
  }

  save(): void {
    this.dialogRef.close({ action: 'save', payload: { ...this.form } });
  }

  toggle(): void {
    this.dialogRef.close({ action: 'toggle' });
  }

  remove(): void {
    this.dialogRef.close({ action: 'delete' });
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  EnterpriseService,
  EnterpriseEmployee,
  EnterpriseTeam,
} from '../../../core/services/enterprise.service';

interface MemberDraft {
  employee_id: string;
  category: string;
}

@Component({
  selector: 'app-enterprise-teams',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Équipe</span>
          <h1>Équipes</h1>
          <p>Regroupez vos collaborateurs en équipes réutilisables et désignez un chef pour chaque intervention.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn bt-btn--primary" (click)="showForm ? cancelForm() : (showForm = true)">
            <mat-icon>{{ showForm ? 'close' : 'add' }}</mat-icon> {{ showForm ? 'Fermer' : 'Nouvelle équipe' }}
          </button>
        </div>
      </header>

      <section class="bt-panel tm-form" *ngIf="showForm">
        <h2 class="tm-form__title">{{ formTitle }}</h2>
        <div class="tm-grid">
          <label class="tm-f">
            <span>Nom de l'équipe</span>
            <input class="tm-input" [(ngModel)]="form.name" placeholder="Ex. Équipe livraison Bamako" />
          </label>
          <label class="tm-f">
            <span>Chef d'équipe <em>(optionnel)</em></span>
            <select class="tm-input" [(ngModel)]="form.manager">
              <option value="">Aucun</option>
              <option *ngFor="let e of employees" [value]="e.id">{{ e.first_name }} {{ e.last_name }}</option>
            </select>
          </label>
          <label class="tm-f is-wide">
            <span>Description <em>(optionnel)</em></span>
            <textarea class="tm-input" [(ngModel)]="form.description" rows="2"></textarea>
          </label>
        </div>

        <div class="tm-members">
          <div class="tm-members__head">
            <strong>Membres</strong>
            <span>{{ selectedMemberIds.length }} sélectionné(s) · la catégorie est optionnelle</span>
          </div>
          <div class="tm-pick" *ngFor="let e of employees" [class.is-on]="isSelected(e.id)">
            <label class="tm-check">
              <input type="checkbox" [checked]="isSelected(e.id)" (change)="toggleMember(e.id, $any($event.target).checked)" />
              <span class="tm-avatar">{{ e.first_name[0] }}{{ e.last_name[0] }}</span>
              <span class="tm-check__txt">
                <strong>{{ e.first_name }} {{ e.last_name }}</strong>
                <small *ngIf="e.position">{{ e.position }}</small>
              </span>
            </label>
            <input *ngIf="isSelected(e.id)" class="tm-input tm-input--sm" [(ngModel)]="memberCategories[e.id]" placeholder="Catégorie" />
          </div>
          <p class="tm-muted" *ngIf="!employees.length">Aucun collaborateur actif disponible.</p>
        </div>

        <div class="tm-form__foot">
          <button type="button" class="bt-btn" (click)="cancelForm()">Annuler</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="save()" [disabled]="saving">
            <mat-icon>check</mat-icon> {{ saving ? 'Enregistrement…' : (editingId ? 'Enregistrer' : "Créer l'équipe") }}
          </button>
        </div>
      </section>

      <div class="bt-panel" *ngIf="loading">
        <div class="tm-skel" *ngFor="let i of [1,2,3]"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
      </div>

      <ng-container *ngIf="!loading">
        <article class="bt-panel tm-card" *ngFor="let team of teams" [class.is-open]="expandedId === team.id">
          <div class="tm-card__top">
            <div class="tm-card__id">
              <span class="tm-card__ico"><mat-icon>groups</mat-icon></span>
              <div>
                <h3>{{ team.name }}</h3>
                <p>
                  {{ team.members_count || team.members?.length || 0 }} membre(s)
                  <ng-container *ngIf="team.manager_name"> · Chef : {{ team.manager_name }}</ng-container>
                </p>
              </div>
            </div>
            <span class="bt-badge" [ngClass]="team.is_active ? 'bt-badge--success' : 'bt-badge--neutral'">{{ team.is_active ? 'Active' : 'Inactive' }}</span>
            <div class="tm-card__actions">
              <button type="button" class="bt-btn bt-btn--sm" (click)="toggleExpand(team)">
                <mat-icon>{{ expandedId === team.id ? 'expand_less' : 'expand_more' }}</mat-icon> Membres
              </button>
              <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" (click)="edit(team)"><mat-icon>edit</mat-icon> Modifier</button>
              <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm tm-del" (click)="remove(team)" aria-label="Supprimer l'équipe"><mat-icon>delete_outline</mat-icon></button>
            </div>
          </div>
          <p class="tm-desc" *ngIf="team.description">{{ team.description }}</p>

          <div class="tm-detail" *ngIf="expandedId === team.id">
            <div class="tm-add">
              <select class="tm-input" [(ngModel)]="memberPick[team.id]">
                <option value="">Ajouter un collaborateur…</option>
                <option *ngFor="let e of availableEmployees(team)" [value]="e.id">{{ e.first_name }} {{ e.last_name }}</option>
              </select>
              <input class="tm-input tm-input--sm" [(ngModel)]="memberCategoryPick[team.id]" placeholder="Catégorie (optionnel)" />
              <button type="button" class="bt-btn bt-btn--primary bt-btn--sm" (click)="addMember(team)" [disabled]="!memberPick[team.id] || busyId === team.id">
                <mat-icon>person_add</mat-icon> Ajouter
              </button>
            </div>

            <div class="bt-person" *ngFor="let m of team.members || []">
              <div class="bt-avatar">{{ m.first_name[0] }}{{ m.last_name[0] }}</div>
              <div class="bt-person__body">
                <strong>
                  {{ m.first_name }} {{ m.last_name }}
                  <span class="bt-badge bt-badge--navy is-plain tm-chef" *ngIf="m.is_manager || team.manager === m.employee_id">Chef</span>
                </strong>
                <small>{{ m.email }}<ng-container *ngIf="m.category"> · {{ m.category }}</ng-container></small>
              </div>
              <button type="button" class="bt-pill-btn" *ngIf="team.manager !== m.employee_id" (click)="makeManager(team, m.employee_id)" [disabled]="busyId === team.id">Définir chef</button>
              <button type="button" class="bt-pill-btn tm-remove" (click)="removeMember(team, m.employee_id)" [disabled]="busyId === team.id">Retirer</button>
            </div>
            <p class="tm-muted" *ngIf="!(team.members || []).length">Aucun membre dans cette équipe.</p>
          </div>
        </article>

        <div class="bt-panel" *ngIf="!teams.length">
          <div class="bt-empty">
            <div class="bt-empty__icon"><mat-icon>groups</mat-icon></div>
            <strong>Aucune équipe</strong>
            <p>Créez une équipe pour l'affecter ensuite à une mission en un clic.</p>
            <button type="button" class="bt-btn bt-btn--primary" (click)="showForm = true"><mat-icon>add</mat-icon> Nouvelle équipe</button>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .bt-page { gap: 12px; }
    .bt-page-head { margin-bottom: 4px; }
    .tm-form__title { margin: 0 0 14px; font-size: 15px; font-weight: 650; color: var(--bt-ink); }
    .tm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 14px; }
    .tm-f { display: flex; flex-direction: column; gap: 6px; min-width: 0;
      &.is-wide { grid-column: 1 / -1; }
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
      em { font-style: normal; font-weight: 400; color: var(--bt-subtle); } }
    .tm-input { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      &--sm { height: 32px; max-width: 200px; font-size: 13px; } }
    textarea.tm-input { height: auto; padding: 10px 12px; resize: vertical; }

    .tm-members { margin-top: 16px; border: 1px solid var(--bt-border); border-radius: 12px; overflow: hidden; }
    .tm-members__head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 10px 14px; background: #FAFBFC; border-bottom: 1px solid var(--bt-border);
      strong { font-size: 13px; color: var(--bt-ink); } span { font-size: 12px; color: var(--bt-muted); } }
    .tm-pick { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 14px; border-bottom: 1px solid var(--bt-border);
      &:last-of-type { border-bottom: none; }
      &.is-on { background: var(--bt-blue-soft); } }
    .tm-check { display: flex; align-items: center; gap: 10px; cursor: pointer; min-width: 0; flex: 1;
      input { width: 16px; height: 16px; accent-color: var(--bt-blue); margin: 0; } }
    .tm-check__txt { min-width: 0;
      strong { display: block; font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12px; color: var(--bt-muted); } }
    .tm-avatar { width: 30px; height: 30px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; font-size: 11.5px; font-weight: 650;
      display: inline-flex; align-items: center; justify-content: center; text-transform: uppercase; flex-shrink: 0; }
    .tm-form__foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--bt-border); }

    .tm-card { &.is-open { border-color: var(--bt-blue-border); } }
    .tm-card__top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .tm-card__id { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 220px;
      h3 { margin: 0; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); } }
    .tm-card__ico { width: 38px; height: 38px; border-radius: 10px; background: var(--bt-blue-soft); border: 1px solid var(--bt-blue-border); color: var(--bt-navy-900);
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 20px; width: 20px; height: 20px; } }
    .tm-card__actions { display: flex; gap: 6px; align-items: center; }
    .tm-del:hover { color: var(--bt-danger-strong); background: var(--bt-danger-soft); }
    .tm-desc { margin: 10px 0 0; font-size: 13px; color: var(--bt-text); }
    .tm-detail { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--bt-border); }
    .tm-add { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 8px;
      > select { max-width: 280px; height: 32px; font-size: 13px; } }
    .tm-chef { margin-left: 6px; vertical-align: 1px; font-size: 11px; padding: 0 6px; }
    .tm-remove { color: var(--bt-danger-strong) !important; }
    .tm-muted { margin: 8px 0 0; font-size: 13px; color: var(--bt-subtle); }
    .tm-skel { padding: 12px 0; display: flex; flex-direction: column; gap: 8px;
      .bt-skeleton { height: 10px; width: 30%; } .bt-skeleton + .bt-skeleton { width: 50%; } }
    @media (max-width: 720px) { .tm-grid { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class EnterpriseTeamsComponent implements OnInit {
  private ui = inject(UiDialogService);
  teams: EnterpriseTeam[] = [];
  employees: EnterpriseEmployee[] = [];
  loading = true;
  saving = false;
  showForm = false;
  editingId: string | null = null;
  expandedId: string | null = null;
  busyId: string | null = null;
  memberPick: Record<string, string> = {};
  memberCategoryPick: Record<string, string> = {};
  selectedMemberIds: string[] = [];
  memberCategories: Record<string, string> = {};
  form = { name: '', description: '', manager: '' };

  constructor(
    private enterpriseService: EnterpriseService,
    private snack: MatSnackBar,
  ) {}

  get formTitle(): string {
    return this.editingId ? "Modifier l'équipe" : 'Créer une équipe';
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.enterpriseService.getTeams().subscribe({
      next: (list) => {
        this.teams = list || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Erreur chargement équipes', 'Fermer', { duration: 3000 });
      },
    });
    this.enterpriseService.getEmployees().subscribe({
      next: (list) => { this.employees = (list || []).filter((e) => e.is_active); },
    });
  }

  isSelected(employeeId: string): boolean {
    return this.selectedMemberIds.includes(employeeId);
  }

  toggleMember(employeeId: string, checked: boolean): void {
    if (checked) {
      if (!this.selectedMemberIds.includes(employeeId)) {
        this.selectedMemberIds = [...this.selectedMemberIds, employeeId];
      }
      if (!(employeeId in this.memberCategories)) {
        this.memberCategories[employeeId] = '';
      }
    } else {
      this.selectedMemberIds = this.selectedMemberIds.filter((id) => id !== employeeId);
      delete this.memberCategories[employeeId];
      if (this.form.manager === employeeId) {
        this.form.manager = '';
      }
    }
  }

  buildMembersPayload(): MemberDraft[] {
    return this.selectedMemberIds.map((employee_id) => ({
      employee_id,
      category: (this.memberCategories[employee_id] || '').trim(),
    }));
  }

  availableEmployees(team: EnterpriseTeam): EnterpriseEmployee[] {
    const ids = new Set((team.members || []).map((m) => m.employee_id));
    return this.employees.filter((e) => !ids.has(e.id));
  }

  cancelForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.form = { name: '', description: '', manager: '' };
    this.selectedMemberIds = [];
    this.memberCategories = {};
  }

  edit(team: EnterpriseTeam): void {
    this.editingId = team.id;
    this.form = {
      name: team.name,
      description: team.description || '',
      manager: (team.manager as string) || '',
    };
    this.selectedMemberIds = (team.members || []).map((m) => m.employee_id);
    this.memberCategories = {};
    for (const m of team.members || []) {
      this.memberCategories[m.employee_id] = m.category || '';
    }
    this.showForm = true;
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.snack.open('Nom requis', 'Fermer', { duration: 2500 });
      return;
    }
    if (!this.selectedMemberIds.length && !this.form.manager) {
      this.snack.open('Ajoutez au moins un membre ou un chef', 'Fermer', { duration: 3000 });
      return;
    }
    this.saving = true;
    const members_payload = this.buildMembersPayload();
    // Si un chef est choisi mais pas coché membre, l'inclure
    if (this.form.manager && !members_payload.some((m) => m.employee_id === this.form.manager)) {
      members_payload.push({ employee_id: this.form.manager, category: '' });
    }
    const payload = {
      name: this.form.name.trim(),
      description: this.form.description.trim(),
      manager: this.form.manager || null,
      is_active: true,
      members_payload,
    };
    const req = this.editingId
      ? this.enterpriseService.updateTeam(this.editingId, payload)
      : this.enterpriseService.createTeam(payload);
    req.subscribe({
      next: () => {
        this.saving = false;
        this.cancelForm();
        this.snack.open('Équipe enregistrée', 'Fermer', { duration: 2500 });
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err.error?.detail || err.error?.error || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }

  async remove(team: EnterpriseTeam): Promise<void> {
    if (!(await this.ui.confirm(`Supprimer l'équipe « ${team.name} » ?`, { danger: true }))) return;
    this.enterpriseService.deleteTeam(team.id).subscribe({
      next: () => {
        this.snack.open('Équipe supprimée', 'Fermer', { duration: 2500 });
        this.load();
      },
      error: () => this.snack.open('Suppression impossible', 'Fermer', { duration: 3000 }),
    });
  }

  toggleExpand(team: EnterpriseTeam): void {
    this.expandedId = this.expandedId === team.id ? null : team.id;
    this.memberPick[team.id] ??= '';
  }

  addMember(team: EnterpriseTeam): void {
    const employeeId = this.memberPick[team.id];
    if (!employeeId) return;
    const category = (this.memberCategoryPick[team.id] || '').trim();
    this.busyId = team.id;
    this.enterpriseService.addTeamMember(team.id, employeeId, category).subscribe({
      next: (updated) => {
        this.busyId = null;
        this.memberPick[team.id] = '';
        this.memberCategoryPick[team.id] = '';
        this.replaceTeam(updated);
      },
      error: (err) => {
        this.busyId = null;
        this.snack.open(err.error?.error || 'Erreur', 'Fermer', { duration: 3000 });
      },
    });
  }

  removeMember(team: EnterpriseTeam, employeeId: string): void {
    this.busyId = team.id;
    this.enterpriseService.removeTeamMember(team.id, employeeId).subscribe({
      next: (updated) => {
        this.busyId = null;
        this.replaceTeam(updated);
      },
      error: () => {
        this.busyId = null;
        this.snack.open('Retrait impossible', 'Fermer', { duration: 3000 });
      },
    });
  }

  makeManager(team: EnterpriseTeam, employeeId: string): void {
    this.busyId = team.id;
    this.enterpriseService.setTeamManager(team.id, employeeId).subscribe({
      next: (updated) => {
        this.busyId = null;
        this.replaceTeam(updated);
        this.snack.open('Chef mis à jour', 'Fermer', { duration: 2500 });
      },
      error: () => {
        this.busyId = null;
        this.snack.open('Erreur', 'Fermer', { duration: 3000 });
      },
    });
  }

  private replaceTeam(updated: EnterpriseTeam): void {
    this.teams = this.teams.map((t) => (t.id === updated.id ? updated : t));
  }
}

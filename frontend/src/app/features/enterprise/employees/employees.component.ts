import { Component, OnInit, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import {
  EnterpriseService,
  EnterpriseEmployee,
  EmployeeAssignment,
  EnterpriseInvite,
} from '../../../core/services/enterprise.service';
import {
  EmployeeDetailPanelComponent,
  EmployeeDetailDialogResult,
} from './employee-detail-panel.component';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrateur',
  operations: 'Responsable opérationnel',
  commercial: 'Gestionnaire commercial',
  technician: 'Technicien',
  agent: 'Intervenant',
  manager: 'Manager',
  accountant: 'Comptable',
  hr: 'Ressources humaines',
};

type EmployeeFilter = 'all' | 'active' | 'inactive';
type PageTab = 'employees' | 'assignments';

@Component({
  selector: 'app-enterprise-employees',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatIconModule, MatSnackBarModule, MatDialogModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Équipe</span>
          <h1>Collaborateurs</h1>
          <p>Gérez les comptes de vos agents, leurs rôles et leurs affectations aux missions.</p>
        </div>
        <div class="bt-page-head__actions">
          <a class="bt-btn" routerLink="/enterprise/appels"><mat-icon>campaign</mat-icon> Appels à candidature</a>
          <button type="button" class="bt-btn" (click)="openInviteForm()"><mat-icon>send</mat-icon> Inviter un prestataire</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="openCreateForm()"><mat-icon>person_add</mat-icon> Nouveau collaborateur</button>
        </div>
      </header>

      <section class="bt-kpis">
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>groups</mat-icon> Collaborateurs</div>
          <div class="bt-kpi__value">{{ employees.length }}</div>
          <div class="bt-kpi__hint">Comptes rattachés à l'entreprise</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>check_circle</mat-icon> Actifs</div>
          <div class="bt-kpi__value">{{ activeCount }}</div>
          <div class="bt-kpi__hint">{{ employees.length - activeCount }} inactif(s)</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>assignment_ind</mat-icon> Affectations</div>
          <div class="bt-kpi__value">{{ assignments.length }}</div>
          <div class="bt-kpi__hint">{{ pendingAssignments }} en attente de réponse</div>
        </div>
        <a class="bt-kpi" routerLink="/enterprise/invitations">
          <div class="bt-kpi__label"><mat-icon>mail</mat-icon> Invitations en attente</div>
          <div class="bt-kpi__value">{{ pendingInvites.length }}</div>
          <div class="bt-kpi__hint">Voir l'historique</div>
        </a>
      </section>

      <!-- Inviter un prestataire existant -->
      <section class="bt-panel em-form" *ngIf="showInviteForm">
        <div class="em-form__head">
          <div>
            <h2>Inviter un prestataire</h2>
            <p>Pour une personne qui a déjà un compte BlockTask. Elle recevra une invitation à rejoindre votre entreprise.</p>
          </div>
          <button type="button" class="em-close" (click)="cancelInviteForm()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
        </div>
        <div class="em-grid">
          <label class="em-f">
            <span>Email du prestataire</span>
            <input class="em-input" [(ngModel)]="inviteForm.email" placeholder="nom@exemple.com" type="email" />
          </label>
          <label class="em-f">
            <span>Poste</span>
            <input class="em-input" [(ngModel)]="inviteForm.position" placeholder="Ex. Livreur, technicien…" />
          </label>
          <label class="em-f">
            <span>Rôle</span>
            <select class="em-input" [(ngModel)]="inviteForm.role">
              <option *ngFor="let r of roleOptions" [value]="r.value">{{ r.label }}</option>
            </select>
          </label>
        </div>
        <label class="em-f">
          <span>Message <em>(optionnel)</em></span>
          <textarea class="em-input" [(ngModel)]="inviteForm.message" rows="2" placeholder="Un mot d'accueil pour accompagner l'invitation"></textarea>
        </label>
        <div class="em-form__foot">
          <button type="button" class="bt-btn" (click)="cancelInviteForm()">Annuler</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="submitInvite()" [disabled]="inviting">
            <mat-icon>send</mat-icon> {{ inviting ? 'Envoi…' : "Envoyer l'invitation" }}
          </button>
        </div>
      </section>

      <!-- Créer un compte collaborateur -->
      <section class="bt-panel em-form" *ngIf="showForm">
        <div class="em-form__head">
          <div>
            <h2>Nouveau collaborateur</h2>
            <p>Un compte est créé pour cette personne. Un mot de passe temporaire s'affichera après la création.</p>
          </div>
          <button type="button" class="em-close" (click)="cancelForm()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
        </div>
        <div class="em-grid">
          <label class="em-f"><span>Prénom</span><input class="em-input" [(ngModel)]="form.first_name" /></label>
          <label class="em-f"><span>Nom</span><input class="em-input" [(ngModel)]="form.last_name" /></label>
          <label class="em-f"><span>Email</span><input class="em-input" [(ngModel)]="form.email" type="email" /></label>
          <label class="em-f"><span>Téléphone <em>(optionnel)</em></span><input class="em-input" [(ngModel)]="form.phone" /></label>
          <label class="em-f"><span>Poste <em>(optionnel)</em></span><input class="em-input" [(ngModel)]="form.position" /></label>
          <label class="em-f">
            <span>Rôle</span>
            <select class="em-input" [(ngModel)]="form.role">
              <option *ngFor="let r of roleOptions" [value]="r.value">{{ r.label }}</option>
            </select>
          </label>
        </div>
        <div class="em-form__foot">
          <button type="button" class="bt-btn" (click)="cancelForm()">Annuler</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="saveEmployee()" [disabled]="saving">
            <mat-icon>person_add</mat-icon> {{ saving ? 'Enregistrement…' : 'Créer le compte' }}
          </button>
        </div>
      </section>

      <!-- Invitations en attente -->
      <section class="bt-panel em-invites" *ngIf="pendingInvites.length">
        <h2 class="bt-panel__title">Invitations en attente</h2>
        <div class="bt-person" *ngFor="let inv of pendingInvites">
          <div class="bt-avatar"><mat-icon>schedule_send</mat-icon></div>
          <div class="bt-person__body">
            <strong>{{ inv.email }}</strong>
            <small>{{ roleLabel(inv.role) }}<ng-container *ngIf="inv.position"> · {{ inv.position }}</ng-container><ng-container *ngIf="inv.created_at"> · envoyée le {{ inv.created_at | date:'d MMM y' }}</ng-container></small>
          </div>
          <button type="button" class="bt-pill-btn" (click)="cancelInvite(inv)" [disabled]="cancellingInviteId === inv.id">
            {{ cancellingInviteId === inv.id ? 'Annulation…' : 'Annuler' }}
          </button>
        </div>
      </section>

      <div class="em-bar">
        <div class="bt-chips em-tabs">
          <button type="button" [class.is-active]="pageTab === 'employees'" (click)="pageTab = 'employees'">Collaborateurs</button>
          <button type="button" [class.is-active]="pageTab === 'assignments'" (click)="pageTab = 'assignments'">Affectations · {{ assignments.length }}</button>
        </div>
        <div class="bt-toolbar" *ngIf="pageTab === 'employees'">
          <label class="bt-search">
            <mat-icon>search</mat-icon>
            <input type="search" [(ngModel)]="query" placeholder="Nom, email, poste…" />
          </label>
          <div class="bt-chips em-filter">
            <button type="button" [class.is-active]="filter === 'all'" (click)="filter = 'all'">Tous</button>
            <button type="button" [class.is-active]="filter === 'active'" (click)="filter = 'active'">Actifs</button>
            <button type="button" [class.is-active]="filter === 'inactive'" (click)="filter = 'inactive'">Inactifs</button>
          </div>
          <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon></button>
        </div>
      </div>

      <div class="bt-table-wrap" *ngIf="loading">
        <div class="em-skel" *ngFor="let i of [1,2,3,4]">
          <div class="bt-skeleton em-skel__avatar"></div>
          <div class="em-skel__lines"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
        </div>
      </div>

      <!-- Liste des collaborateurs -->
      <ng-container *ngIf="!loading && pageTab === 'employees'">
        <div class="bt-table-wrap" *ngIf="visibleEmployees.length; else noEmployees">
          <table class="bt-table em-table">
            <thead>
              <tr>
                <th>Collaborateur</th>
                <th>Rôle</th>
                <th>Contact</th>
                <th class="is-num">Missions terminées</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let e of visibleEmployees" (click)="openEmployeePanel(e)" [class.is-selected]="selectedId === e.id">
                <td>
                  <div class="em-who">
                    <span class="em-avatar" [class.is-off]="!e.is_active">{{ initials(e) }}</span>
                    <div>
                      <strong>{{ e.first_name }} {{ e.last_name }}</strong>
                      <small>{{ e.position || '—' }}</small>
                    </div>
                  </div>
                </td>
                <td><span class="bt-badge bt-badge--neutral">{{ roleLabel(e.role) }}</span></td>
                <td>
                  <div class="em-contact">
                    <span>{{ e.email }}</span>
                    <small *ngIf="e.phone">{{ e.phone }}</small>
                  </div>
                </td>
                <td class="is-num">{{ e.missions_completed || 0 }}</td>
                <td>
                  <span class="bt-badge" [ngClass]="e.is_active ? 'bt-badge--success' : 'bt-badge--neutral'">
                    {{ e.is_active ? 'Actif' : 'Inactif' }}
                  </span>
                </td>
                <td class="em-go"><mat-icon>chevron_right</mat-icon></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #noEmployees>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>{{ employees.length ? 'search_off' : 'groups' }}</mat-icon></div>
              <strong>{{ employees.length ? 'Aucun collaborateur ne correspond' : 'Aucun collaborateur pour le moment' }}</strong>
              <p>{{ employees.length ? 'Modifiez la recherche ou le filtre.' : 'Créez un compte ou invitez un prestataire déjà inscrit sur BlockTask.' }}</p>
              <button type="button" class="bt-btn bt-btn--primary" *ngIf="!employees.length" (click)="openCreateForm()">
                <mat-icon>person_add</mat-icon> Nouveau collaborateur
              </button>
            </div>
          </div>
        </ng-template>
      </ng-container>

      <!-- Affectations -->
      <ng-container *ngIf="!loading && pageTab === 'assignments'">
        <div class="bt-table-wrap" *ngIf="assignments.length; else noAssignments">
          <table class="bt-table">
            <thead>
              <tr>
                <th>Mission</th>
                <th>Collaborateur</th>
                <th>Affectée le</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let a of assignments">
                <td>
                  <strong class="em-mission">{{ a.mission_title || ('Mission ' + (a.mission | slice:0:8)) }}</strong>
                  <small class="em-lead" *ngIf="a.is_lead">Chef d'équipe</small>
                </td>
                <td>{{ a.employee_name || '—' }}</td>
                <td>{{ a.assigned_at | date:'d MMM y, HH:mm' }}</td>
                <td><span class="bt-badge" [ngClass]="'bt-badge--' + assignmentTone(a.assignment_status)">{{ assignmentLabel(a.assignment_status) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #noAssignments>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>assignment_ind</mat-icon></div>
              <strong>Aucune affectation</strong>
              <p>Assignez un collaborateur depuis une mission reçue pour la voir apparaître ici.</p>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .bt-page { gap: 16px; }
    .em-form__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px;
      h2 { margin: 0; font-size: 15px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 4px 0 0; font-size: 13px; color: var(--bt-muted); max-width: 620px; }
    }
    .em-close { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--bt-border); background: #fff; color: var(--bt-muted);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); }
    }
    .em-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 14px; margin-bottom: 12px; }
    .em-f { display: flex; flex-direction: column; gap: 6px; min-width: 0;
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
      em { font-style: normal; font-weight: 400; color: var(--bt-subtle); }
    }
    .em-input { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink);
      transition: border-color var(--bt-fast) var(--bt-ease), box-shadow var(--bt-fast) var(--bt-ease);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }
    textarea.em-input { height: auto; padding: 10px 12px; resize: vertical; min-height: 64px; }
    .em-form__foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--bt-border); }

    .em-invites {
      .bt-avatar { background: var(--bt-warning-soft); color: var(--bt-warning-strong);
        mat-icon { font-size: 18px; width: 18px; height: 18px; } }
    }

    .em-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
      .bt-chips { margin-bottom: 0; }
    }
    .em-bar .bt-toolbar { flex: 1 1 auto; justify-content: flex-end; }

    .em-table tbody tr { cursor: pointer; }
    .em-table tbody tr.is-selected td { background: var(--bt-blue-soft); }
    .em-who { display: flex; align-items: center; gap: 12px; min-width: 0;
      strong { display: block; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12px; color: var(--bt-muted); margin-top: 1px; }
    }
    .em-avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 650; text-transform: uppercase;
      &.is-off { background: #E4E7EC; color: var(--bt-muted); }
    }
    .em-contact { display: flex; flex-direction: column; min-width: 0;
      span { color: var(--bt-text); }
      small { font-size: 12px; color: var(--bt-muted); }
    }
    .em-go { width: 32px; text-align: right; color: var(--bt-subtle);
      mat-icon { font-size: 20px; width: 20px; height: 20px; vertical-align: middle; }
    }
    .em-mission { display: block; font-weight: 600; color: var(--bt-ink); }
    .em-lead { display: block; font-size: 12px; color: var(--bt-blue-strong); margin-top: 1px; }

    .em-skel { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--bt-border);
      &:last-child { border-bottom: none; }
    }
    .em-skel__avatar { width: 34px; height: 34px; border-radius: 50%; }
    .em-skel__lines { flex: 1; display: flex; flex-direction: column; gap: 6px;
      .bt-skeleton { height: 10px; width: 40%; }
      .bt-skeleton + .bt-skeleton { width: 25%; }
    }

    @media (max-width: 900px) {
      .em-grid { grid-template-columns: minmax(0, 1fr); }
      .em-bar .bt-toolbar { justify-content: flex-start; }
    }
  `],
})
export class EnterpriseEmployeesComponent implements OnInit {
  private ui = inject(UiDialogService);
  employees: EnterpriseEmployee[] = [];
  assignments: EmployeeAssignment[] = [];
  loading = true;
  saving = false;
  showForm = false;
  showInviteForm = false;
  inviting = false;
  cancellingInviteId: string | null = null;
  pendingInvites: EnterpriseInvite[] = [];
  selectedId: string | null = null;
  filter: EmployeeFilter = 'all';
  pageTab: PageTab = 'employees';
  query = '';
  readonly roleOptions = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));
  form = { first_name: '', last_name: '', email: '', phone: '', position: '', role: 'agent' };
  inviteForm = { email: '', role: 'agent', position: '', message: '' };

  constructor(
    private enterpriseService: EnterpriseService,
    private snack: MatSnackBar,
    private dialog: MatDialog,
  ) {}

  ngOnInit(): void { this.load(); }

  get activeCount(): number {
    return this.employees.filter((e) => e.is_active).length;
  }

  get filteredEmployees(): EnterpriseEmployee[] {
    if (this.filter === 'active') return this.employees.filter((e) => e.is_active);
    if (this.filter === 'inactive') return this.employees.filter((e) => !e.is_active);
    return this.employees;
  }

  get visibleEmployees(): EnterpriseEmployee[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.filteredEmployees;
    return this.filteredEmployees.filter((e) =>
      [e.first_name, e.last_name, e.email, e.position, e.phone, this.roleLabel(e.role)]
        .some((v) => (v || '').toLowerCase().includes(q)),
    );
  }

  get pendingAssignments(): number {
    return this.assignments.filter((a) => a.assignment_status === 'pending').length;
  }

  initials(e: EnterpriseEmployee): string {
    return `${e.first_name?.[0] || ''}${e.last_name?.[0] || ''}` || '?';
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] || role;
  }

  assignmentLabel(s?: string): string {
    const m: Record<string, string> = {
      pending: 'En attente', accepted: 'Confirmée', rejected: 'Refusée', completed: 'Terminée',
    };
    return m[s || ''] || s || '—';
  }

  assignmentTone(s?: string): string {
    const m: Record<string, string> = {
      pending: 'warning', accepted: 'info', rejected: 'danger', completed: 'success',
    };
    return m[s || ''] || 'neutral';
  }

  load(): void {
    this.loading = true;
    this.enterpriseService.getEmployees().subscribe({
      next: (e) => { this.employees = e; },
    });
    this.enterpriseService.getAssignments().subscribe({
      next: (a) => { this.assignments = a; this.loading = false; },
      error: () => { this.loading = false; },
    });
    this.enterpriseService.listEnterpriseInvites('pending').subscribe({
      next: (invites) => { this.pendingInvites = invites; },
    });
  }

  openCreateForm(): void {
    this.selectedId = null;
    this.showInviteForm = false;
    this.form = { first_name: '', last_name: '', email: '', phone: '', position: '', role: 'agent' };
    this.showForm = true;
  }

  openInviteForm(): void {
    this.selectedId = null;
    this.showForm = false;
    this.inviteForm = { email: '', role: 'agent', position: '', message: '' };
    this.showInviteForm = true;
  }

  cancelInviteForm(): void {
    this.showInviteForm = false;
  }

  submitInvite(): void {
    if (!this.inviteForm.email?.trim()) {
      this.snack.open('L\'email est requis', 'Fermer', { duration: 3000 });
      return;
    }
    this.inviting = true;
    this.enterpriseService.inviteProvider({
      email: this.inviteForm.email.trim(),
      role: this.inviteForm.role,
      position: this.inviteForm.position || undefined,
      message: this.inviteForm.message || undefined,
    }).subscribe({
      next: () => {
        this.inviting = false;
        this.snack.open('Invitation envoyée', 'Fermer', { duration: 3000 });
        this.cancelInviteForm();
        this.load();
      },
      error: (err) => {
        this.inviting = false;
        this.snack.open(err.error?.detail || 'Erreur envoi invitation', 'Fermer', { duration: 4000 });
      },
    });
  }

  async cancelInvite(inv: EnterpriseInvite): Promise<void> {
    if (!(await this.ui.confirm(`Annuler l'invitation pour ${inv.email} ?`, { danger: true }))) return;
    this.cancellingInviteId = inv.id;
    this.enterpriseService.cancelEnterpriseInvite(inv.id).subscribe({
      next: () => {
        this.cancellingInviteId = null;
        this.snack.open('Invitation annulée', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (err) => {
        this.cancellingInviteId = null;
        this.snack.open(err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }

  openEmployeePanel(e: EnterpriseEmployee, editing = false): void {
    this.showForm = false;
    this.selectedId = e.id;
    const ref = this.dialog.open(EmployeeDetailPanelComponent, {
      width: '520px',
      maxWidth: '95vw',
      panelClass: 'employee-detail-dialog',
      data: { employee: e, editing },
    });
    ref.afterClosed().subscribe((result?: EmployeeDetailDialogResult) => {
      if (!result || result.action === 'close') return;
      if (result.action === 'save' && result.payload) {
        this.saveEmployeeUpdate(e, result.payload);
      } else if (result.action === 'toggle') {
        this.toggleActive(e);
      } else if (result.action === 'delete') {
        this.removeEmployee(e);
      }
    });
  }

  cancelForm(): void {
    this.showForm = false;
  }

  saveEmployee(): void {
    if (!this.form.first_name || !this.form.last_name || !this.form.email) {
      this.snack.open('Prénom, nom et email sont requis', 'Fermer', { duration: 3000 });
      return;
    }
    this.saving = true;
    this.enterpriseService.createEmployee(this.form).subscribe({
      next: (res) => {
        this.saving = false;
        const msg = res.temporary_password
          ? `Compte créé — mot de passe temporaire : ${res.temporary_password}`
          : 'Employé ajouté';
        this.snack.open(msg, 'Fermer', { duration: res.temporary_password ? 15000 : 3000 });
        this.cancelForm();
        this.load();
      },
      error: (err) => {
        this.saving = false;
        const detail = err.error?.detail || '';
        if (typeof detail === 'string' && detail.toLowerCase().includes('existe déjà')) {
          this.snack.open(
            'Un compte existe déjà avec cet email. Utilisez « Inviter un prestataire » pour l\'ajouter à votre entreprise.',
            'Fermer',
            { duration: 6000 },
          );
        } else {
          this.snack.open(detail || 'Erreur', 'Fermer', { duration: 4000 });
        }
      },
    });
  }

  saveEmployeeUpdate(e: EnterpriseEmployee, payload: Partial<EnterpriseEmployee>): void {
    this.saving = true;
    this.enterpriseService.updateEmployee(e.id, payload).subscribe({
      next: () => {
        this.saving = false;
        this.snack.open('Employé mis à jour', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }

  toggleActive(e: EnterpriseEmployee): void {
    const next = !e.is_active;
    this.enterpriseService.updateEmployee(e.id, { is_active: next }).subscribe({
      next: () => {
        this.snack.open(next ? 'Employé réactivé' : 'Employé désactivé', 'Fermer', { duration: 2500 });
        this.load();
      },
      error: (err) => this.snack.open(err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 }),
    });
  }

  async removeEmployee(e: EnterpriseEmployee): Promise<void> {
    if (!(await this.ui.confirm(`Supprimer ${e.first_name} ${e.last_name} ? Le compte sera désactivé.`, { danger: true }))) return;
    this.enterpriseService.deactivateEmployee(e.id).subscribe({
      next: () => {
        this.snack.open('Employé supprimé', 'Fermer', { duration: 3000 });
        this.selectedId = null;
        this.load();
      },
      error: (err) => this.snack.open(err.error?.detail || 'Erreur', 'Fermer', { duration: 4000 }),
    });
  }
}

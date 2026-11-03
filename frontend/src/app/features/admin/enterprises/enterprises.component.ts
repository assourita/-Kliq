import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface EnterpriseRow {
  id: string;
  user_id: string;
  company_name: string;
  email: string;
  phone?: string;
  city?: string;
  is_verified: boolean;
  is_active: boolean;
  total_employees: number;
  total_missions_posted: number;
  created_at?: string;
}

@Component({
  selector: 'app-admin-enterprises',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatIconModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Partenaires B2B</span>
          <h1>Entreprises</h1>
          <p>Vérifiez les entreprises inscrites et suivez leur activité sur la plateforme.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <section class="bt-kpis">
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>business</mat-icon> Entreprises</div>
          <div class="bt-kpi__value">{{ enterprises.length }}</div>
          <div class="bt-kpi__hint">Selon les filtres actifs</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>verified</mat-icon> Vérifiées</div>
          <div class="bt-kpi__value">{{ verifiedCount }}</div>
          <div class="bt-kpi__hint">{{ enterprises.length - verifiedCount }} à vérifier</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>groups</mat-icon> Collaborateurs</div>
          <div class="bt-kpi__value">{{ totalEmployees }}</div>
          <div class="bt-kpi__hint">Tous comptes confondus</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>work_outline</mat-icon> Missions publiées</div>
          <div class="bt-kpi__value">{{ totalMissions }}</div>
          <div class="bt-kpi__hint">Par ces entreprises</div>
        </div>
      </section>

      <div class="ae-bar">
        <label class="bt-search">
          <mat-icon>search</mat-icon>
          <input type="search" [(ngModel)]="search" (ngModelChange)="load()" placeholder="Nom, ville, email…" />
        </label>
        <div class="bt-chips">
          <button type="button" [class.is-active]="verifiedFilter === ''" (click)="setFilter('')">Toutes</button>
          <button type="button" [class.is-active]="verifiedFilter === 'true'" (click)="setFilter('true')">Vérifiées</button>
          <button type="button" [class.is-active]="verifiedFilter === 'false'" (click)="setFilter('false')">À vérifier</button>
        </div>
      </div>

      <div class="bt-table-wrap" *ngIf="loading">
        <div class="ae-skel" *ngFor="let i of [1,2,3,4]">
          <div class="bt-skeleton ae-skel__logo"></div>
          <div class="ae-skel__lines"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
        </div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-table-wrap" *ngIf="enterprises.length; else empty">
          <table class="bt-table ae-table">
            <thead>
              <tr>
                <th>Entreprise</th>
                <th>Ville</th>
                <th class="is-num">Collaborateurs</th>
                <th class="is-num">Missions</th>
                <th>Compte</th>
                <th>Vérification</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let e of enterprises">
                <td>
                  <a class="ae-who" [routerLink]="['/admin/enterprises', e.id]">
                    <span class="ae-logo">{{ initial(e) }}</span>
                    <span class="ae-who__txt">
                      <strong>{{ e.company_name || 'Sans nom' }}</strong>
                      <small>{{ e.email }}</small>
                    </span>
                  </a>
                </td>
                <td>{{ e.city || '—' }}</td>
                <td class="is-num">{{ e.total_employees || 0 }}</td>
                <td class="is-num">{{ e.total_missions_posted || 0 }}</td>
                <td>
                  <span class="bt-badge" [ngClass]="e.is_active ? 'bt-badge--success' : 'bt-badge--danger'">{{ e.is_active ? 'Actif' : 'Inactif' }}</span>
                </td>
                <td>
                  <span class="bt-badge" [class.is-plain]="e.is_verified" [ngClass]="e.is_verified ? 'bt-badge--info' : 'bt-badge--warning'">
                    <mat-icon *ngIf="e.is_verified">verified</mat-icon>{{ e.is_verified ? 'Vérifiée' : 'À vérifier' }}
                  </span>
                </td>
                <td class="ae-actions">
                  <button type="button" class="bt-btn bt-btn--primary bt-btn--sm" *ngIf="!e.is_verified" (click)="setVerified(e, true)" [disabled]="busyId === e.id">
                    Vérifier
                  </button>
                  <button type="button" class="bt-btn bt-btn--sm" *ngIf="e.is_verified" (click)="setVerified(e, false)" [disabled]="busyId === e.id">
                    Retirer
                  </button>
                  <a class="bt-btn bt-btn--ghost bt-btn--sm" [routerLink]="['/admin/enterprises', e.id]">Gérer <mat-icon>chevron_right</mat-icon></a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #empty>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>business_center</mat-icon></div>
              <strong>Aucune entreprise trouvée</strong>
              <p>Modifiez la recherche ou le filtre de vérification.</p>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    .bt-page { gap: 16px; }
    .ae-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
      .bt-chips { margin-bottom: 0; }
    }
    .ae-who { display: flex; align-items: center; gap: 12px; text-decoration: none; color: inherit; min-width: 0;
      strong { display: block; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12px; color: var(--bt-muted); margin-top: 1px; }
      &:hover strong { color: var(--bt-blue-strong); }
    }
    .ae-logo { width: 34px; height: 34px; border-radius: 9px; background: var(--bt-blue-soft); border: 1px solid var(--bt-blue-border);
      color: var(--bt-navy-900); display: inline-flex; align-items: center; justify-content: center; font-weight: 650; font-size: 13px; flex-shrink: 0; }
    .bt-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .ae-actions { text-align: right; white-space: nowrap;
      .bt-btn + .bt-btn { margin-left: 6px; }
      .bt-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }
    .ae-skel { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--bt-border);
      &:last-child { border-bottom: none; } }
    .ae-skel__logo { width: 34px; height: 34px; border-radius: 9px; }
    .ae-skel__lines { flex: 1; display: flex; flex-direction: column; gap: 6px;
      .bt-skeleton { height: 10px; width: 36%; }
      .bt-skeleton + .bt-skeleton { width: 22%; } }
  `]
})
export class AdminEnterprisesComponent implements OnInit {
  enterprises: EnterpriseRow[] = [];
  loading = true;
  search = '';
  verifiedFilter = '';
  busyId = '';

  private apiUrl = environment.apiUrl;
  private searchTimer: any;

  constructor(private http: HttpClient, private snack: MatSnackBar) {}

  ngOnInit(): void { this.load(); }

  get verifiedCount(): number {
    return this.enterprises.filter((e) => e.is_verified).length;
  }

  get totalEmployees(): number {
    return this.enterprises.reduce((sum, e) => sum + (e.total_employees || 0), 0);
  }

  get totalMissions(): number {
    return this.enterprises.reduce((sum, e) => sum + (e.total_missions_posted || 0), 0);
  }

  initial(e: EnterpriseRow): string {
    return (e.company_name || e.email || '?').trim().charAt(0).toUpperCase();
  }

  setFilter(value: string): void {
    this.verifiedFilter = value;
    this.load();
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.fetch(), 250);
  }

  private fetch(): void {
    this.loading = true;
    let params = new HttpParams();
    if (this.search.trim()) params = params.set('search', this.search.trim());
    if (this.verifiedFilter) params = params.set('verified', this.verifiedFilter);
    this.http.get<any>(`${this.apiUrl}/users/admin/enterprises/`, { headers: this.headers(), params }).subscribe({
      next: (res) => {
        this.enterprises = res?.results ?? [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Impossible de charger les entreprises', 'Fermer', { duration: 3000 });
      }
    });
  }

  setVerified(e: EnterpriseRow, is_verified: boolean): void {
    this.busyId = e.id;
    this.http.post(`${this.apiUrl}/users/admin/enterprises/${e.id}/verify/`, { is_verified }, { headers: this.headers() }).subscribe({
      next: () => {
        this.busyId = '';
        e.is_verified = is_verified;
        this.snack.open(is_verified ? 'Entreprise vérifiée' : 'Vérification retirée', 'OK', { duration: 2500 });
      },
      error: () => {
        this.busyId = '';
        this.snack.open('Erreur', 'Fermer', { duration: 3000 });
      }
    });
  }
}

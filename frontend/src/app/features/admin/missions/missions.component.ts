import { Component, OnInit, ViewChild, AfterViewInit, inject } from '@angular/core';
import { CurrencyLabelPipe } from '../../../shared/pipes/currency-label.pipe';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

interface UserInfo {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  username?: string;
}

interface Mission {
  id: string;
  title: string;
  client: UserInfo;
  provider?: UserInfo | null;
  category_name?: string;
  category_icon?: string;
  status: string;
  priority: string;
  budget: number;
  currency: string;
  pickup_address?: string;
  delivery_address?: string;
  deadline?: string;
  created_at: string;
  application_count?: number;
}

@Component({
  selector: 'app-admin-missions',
  standalone: true,
  imports: [CurrencyLabelPipe, 
    CommonModule, RouterModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatTableModule, MatPaginatorModule, MatSortModule,
    MatProgressSpinnerModule, MatSelectModule, MatFormFieldModule,
    MatInputModule, MatSnackBarModule, MatTooltipModule, MatDividerModule,
    MatMenuModule,
  ],
  template: `
    <div class="missions-container">

      <!-- Header -->
      <div class="page-header">
        <div class="header-left">
          <h1>Missions</h1>
          <p>{{ dataSource.data.length }} missions sur la plateforme</p>
        </div>
        <button class="btn-refresh" (click)="loadMissions()">
          <mat-icon>refresh</mat-icon> Actualiser
        </button>
      </div>

      <!-- KPI Stats -->
      <div class="kpi-row" *ngIf="!loading">
        <div class="kpi-card" *ngFor="let s of statCards" [style.border-left]="'4px solid ' + s.color">
          <div class="kpi-icon" [style.background]="s.bg" [style.color]="s.color">
            <mat-icon>{{ s.icon }}</mat-icon>
          </div>
          <div class="kpi-body">
            <span class="kpi-value">{{ s.value }}</span>
            <span class="kpi-label">{{ s.label }}</span>
          </div>
        </div>
      </div>

      <!-- Charts -->
      <div class="charts-row" *ngIf="!loading && dataSource.data.length > 0">
        <div class="chart-card">
          <div class="chart-title"><mat-icon>donut_large</mat-icon> Statut des missions</div>
          <div class="chart-wrap"><canvas id="statusDonut"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-title"><mat-icon>bar_chart</mat-icon> Priorité</div>
          <div class="chart-wrap"><canvas id="priorityBar"></canvas></div>
        </div>
      </div>

      <!-- Loading -->
      <div class="loading-container" *ngIf="loading">
        <mat-spinner diameter="40"></mat-spinner>
        <p>Chargement des missions...</p>
      </div>

      <!-- Filters + Table -->
      <div class="main-content" *ngIf="!loading">
        <div class="table-section" [class.with-panel]="selectedMission">

          <!-- Filters bar -->
          <div class="filters-bar">
            <div class="search-wrap">
              <mat-icon class="si">search</mat-icon>
              <input class="search-input" placeholder="Rechercher titre, client..." [(ngModel)]="searchTerm" (input)="applyFilters()" />
            </div>
            <select class="filter-select" [(ngModel)]="filterStatus" (change)="applyFilters()">
              <option value="">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="funded">Financée</option>
              <option value="accepted">Acceptée</option>
              <option value="in_progress">En cours</option>
              <option value="submitted">Preuves soumises</option>
              <option value="completed">Terminée</option>
              <option value="cancelled">Annulée</option>
              <option value="disputed">En litige</option>
            </select>
            <select class="filter-select" [(ngModel)]="filterPriority" (change)="applyFilters()">
              <option value="">Toutes priorités</option>
              <option value="urgent">Urgente</option>
              <option value="high">Haute</option>
              <option value="normal">Normale</option>
              <option value="low">Basse</option>
            </select>
            <span class="results-count">{{ dataSource.filteredData.length }} résultat(s)</span>
          </div>

          <!-- Table -->
          <mat-card class="table-card">
            <table mat-table [dataSource]="dataSource" matSort class="missions-table">

              <ng-container matColumnDef="title">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Mission</th>
                <td mat-cell *matCellDef="let m">
                  <div class="mission-cell">
                    <span class="mission-title">{{ m.title }}</span>
                    <span class="mission-category" *ngIf="m.category_name">{{ m.category_name }}</span>
                  </div>
                </td>
              </ng-container>

              <ng-container matColumnDef="client">
                <th mat-header-cell *matHeaderCellDef>Client</th>
                <td mat-cell *matCellDef="let m">
                  <div class="user-cell">
                    <div class="avatar-sm">{{ (m.client.first_name[0] || '') + (m.client.last_name[0] || '') }}</div>
                    <span>{{ m.client.first_name }} {{ m.client.last_name }}</span>
                  </div>
                </td>
              </ng-container>

              <ng-container matColumnDef="provider">
                <th mat-header-cell *matHeaderCellDef>Prestataire</th>
                <td mat-cell *matCellDef="let m">
                  <div class="user-cell" *ngIf="m.provider; else noProvider">
                    <div class="avatar-sm provider">{{ (m.provider.first_name[0] || '') + (m.provider.last_name[0] || '') }}</div>
                    <span>{{ m.provider.first_name }} {{ m.provider.last_name }}</span>
                  </div>
                  <ng-template #noProvider>
                    <span class="no-provider">— Non assigné</span>
                  </ng-template>
                </td>
              </ng-container>

              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Statut</th>
                <td mat-cell *matCellDef="let m">
                  <span class="status-badge" [class]="'s-' + m.status">{{ getStatusLabel(m.status) }}</span>
                </td>
              </ng-container>

              <ng-container matColumnDef="priority">
                <th mat-header-cell *matHeaderCellDef>Priorité</th>
                <td mat-cell *matCellDef="let m">
                  <span class="priority-badge" [class]="'p-' + m.priority">{{ getPriorityLabel(m.priority) }}</span>
                </td>
              </ng-container>

              <ng-container matColumnDef="budget">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Budget</th>
                <td mat-cell *matCellDef="let m">
                  <strong class="nowrap">{{ m.budget | number:'1.0-0' }} {{ m.currency | cur }}</strong>
                </td>
              </ng-container>

              <ng-container matColumnDef="created_at">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Date</th>
                <td mat-cell *matCellDef="let m">{{ m.created_at | date:'dd/MM/yy' }}</td>
              </ng-container>

              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef>Actions</th>
                <td mat-cell *matCellDef="let m" (click)="$event.stopPropagation()" class="actions-cell">
                  <button mat-icon-button type="button" [matMenuTriggerFor]="missionMenu" class="btn-more" aria-label="Actions">
                    <mat-icon>more_vert</mat-icon>
                  </button>
                  <mat-menu #missionMenu="matMenu">
                    <button mat-menu-item type="button" (click)="openPanel(m)">
                      <mat-icon>visibility</mat-icon>
                      <span>Voir détails</span>
                    </button>
                    <button mat-menu-item type="button" (click)="cancelMission(m)"
                      *ngIf="!['completed','cancelled'].includes(m.status)">
                      <mat-icon color="warn">cancel</mat-icon>
                      <span>Annuler</span>
                    </button>
                  </mat-menu>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedColumns;"
                (click)="openPanel(row)"
                [class.selected-row]="selectedMission?.id === row.id"
                class="clickable-row"></tr>
            </table>
            <mat-paginator [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons></mat-paginator>
          </mat-card>
        </div>

        <!-- Detail Panel -->
        <div class="detail-panel" *ngIf="selectedMission">
          <div class="panel-header">
            <h3>Détails de la mission</h3>
            <button class="btn-close" (click)="closePanel()"><mat-icon>close</mat-icon></button>
          </div>

          <div class="panel-body">
            <h4 class="panel-title">{{ selectedMission.title }}</h4>
            <div class="panel-badges">
              <span class="status-badge" [class]="'s-' + selectedMission.status">{{ getStatusLabel(selectedMission.status) }}</span>
              <span class="priority-badge" [class]="'p-' + selectedMission.priority">{{ getPriorityLabel(selectedMission.priority) }}</span>
            </div>

            <mat-divider style="margin: 16px 0"></mat-divider>

            <div class="info-row">
              <mat-icon>person</mat-icon>
              <div>
                <span class="info-label">Client</span>
                <span class="info-val">{{ selectedMission.client.first_name }} {{ selectedMission.client.last_name }}</span>
              </div>
            </div>
            <div class="info-row">
              <mat-icon>engineering</mat-icon>
              <div>
                <span class="info-label">Prestataire</span>
                <span class="info-val">{{ selectedMission.provider ? selectedMission.provider.first_name + ' ' + selectedMission.provider.last_name : 'Non assigné' }}</span>
              </div>
            </div>
            <div class="info-row">
              <mat-icon>payments</mat-icon>
              <div>
                <span class="info-label">Budget</span>
                <span class="info-val budget-val">{{ selectedMission.budget | number:'1.0-0' }} {{ selectedMission.currency | cur }}</span>
              </div>
            </div>
            <div class="info-row" *ngIf="selectedMission.category_name">
              <mat-icon>category</mat-icon>
              <div>
                <span class="info-label">Catégorie</span>
                <span class="info-val">{{ selectedMission.category_name }}</span>
              </div>
            </div>
            <div class="info-row" *ngIf="selectedMission.deadline">
              <mat-icon>schedule</mat-icon>
              <div>
                <span class="info-label">Délai</span>
                <span class="info-val">{{ selectedMission.deadline | date:'dd/MM/yyyy HH:mm' }}</span>
              </div>
            </div>
            <div class="info-row" *ngIf="selectedMission.pickup_address">
              <mat-icon>place</mat-icon>
              <div>
                <span class="info-label">Collecte</span>
                <span class="info-val">{{ selectedMission.pickup_address }}</span>
              </div>
            </div>
            <div class="info-row" *ngIf="selectedMission.delivery_address">
              <mat-icon>flag</mat-icon>
              <div>
                <span class="info-label">Livraison</span>
                <span class="info-val">{{ selectedMission.delivery_address }}</span>
              </div>
            </div>
            <div class="info-row">
              <mat-icon>calendar_today</mat-icon>
              <div>
                <span class="info-label">Créée le</span>
                <span class="info-val">{{ selectedMission.created_at | date:'dd/MM/yyyy HH:mm' }}</span>
              </div>
            </div>
            <div class="info-row" *ngIf="selectedMission.application_count !== undefined">
              <mat-icon>group</mat-icon>
              <div>
                <span class="info-label">Candidatures</span>
                <span class="info-val">{{ selectedMission.application_count }}</span>
              </div>
            </div>

            <mat-divider style="margin: 16px 0"></mat-divider>

            <div class="panel-actions">
              <button class="action-fund-btn"
                *ngIf="selectedMission.status === 'pending' || selectedMission.status === 'draft'"
                (click)="adminAction(selectedMission, 'fund')" [disabled]="actionLoading">
                <mat-icon>account_balance_wallet</mat-icon> Marquer financée
              </button>
              <button class="action-release-btn"
                *ngIf="selectedMission.status === 'submitted'"
                (click)="adminAction(selectedMission, 'release_payment')" [disabled]="actionLoading">
                <mat-icon>payments</mat-icon> Libérer le paiement
              </button>
              <button class="action-complete-btn"
                *ngIf="['in_progress','accepted','submitted'].includes(selectedMission.status)"
                (click)="adminAction(selectedMission, 'complete')" [disabled]="actionLoading">
                <mat-icon>check_circle</mat-icon> Terminer + payer
              </button>
              <button class="action-cancel-btn"
                *ngIf="!['completed','cancelled'].includes(selectedMission.status)"
                (click)="cancelMission(selectedMission)" [disabled]="actionLoading">
                <mat-icon>cancel</mat-icon> Annuler la mission
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .missions-container {
      padding: 0;
      max-width: 1500px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    /* Header */
    .page-header {
      background: var(--bt-surface-strong);
      color: #fff;
      padding: 28px 32px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      h1 { margin: 0 0 4px; font-size: 22px; font-weight: 700; }
      p  { margin: 0; font-size: 13px; opacity: 0.8; }
    }
    .btn-refresh {
      display: flex; align-items: center; gap: 6px;
      background: #fff; color: var(--bt-ink);
      border: 1px solid var(--bt-border-strong); border-radius: 10px;
      padding: 7px 14px; cursor: pointer; font-size: 13.5px; font-weight: 600;
      box-shadow: var(--bt-shadow-xs);
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:hover { background: #F9FAFB; }
    }

    /* KPI */
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 14px;
    }
    .kpi-card {
      background: #fff; border-radius: 14px; padding: 16px 18px;
      display: flex; align-items: center; gap: 12px;
      border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
    }
    .kpi-icon {
      width: 40px; height: 40px; border-radius: 10px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .kpi-body { display: flex; flex-direction: column; }
    .kpi-value { font-size: 22px; font-weight: 700; color: #101828; line-height: 1; }
    .kpi-label { font-size: 11px; color: #5B6475; margin-top: 3px; }

    /* Charts */
    .charts-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    .chart-card {
      background: #fff; border-radius: 14px; padding: 20px;
      border: 1px solid #E6E8EE; box-shadow: var(--bt-shadow-soft);
    }
    .chart-title {
      display: flex; align-items: center; gap: 8px;
      font-size: 13px; font-weight: 700; color: #101828; margin-bottom: 14px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #2F6BFF; }
    }
    .chart-wrap { height: 200px; position: relative; }

    /* Loading */
    .loading-container {
      display: flex; flex-direction: column; align-items: center;
      padding: 60px; gap: 16px; color: #6c757d;
    }

    /* Main content */
    .main-content {
      display: flex;
      gap: 20px;
      align-items: flex-start;
    }
    .table-section {
      flex: 1;
      min-width: 0;
    }

    /* Filters */
    .filters-bar {
      display: flex; align-items: center; gap: 10px;
      margin-bottom: 12px; flex-wrap: wrap;
    }
    .search-wrap {
      display: flex; align-items: center; gap: 8px;
      background: #fff; border: 1px solid var(--bt-border-strong); border-radius: 10px;
      padding: 0 12px; height: 38px; flex: 1; min-width: 200px;
      .si { color: #8A93A5; font-size: 18px; width: 18px; height: 18px; }
    }
    .search-input {
      flex: 1; border: none; outline: none; font-size: 14px; color: #101828;
      &::placeholder { color: #8A93A5; }
    }
    .filter-select {
      border: 1px solid #E6E8EE; border-radius: 14px; padding: 8px 12px;
      font-size: 13px; color: #344054; background: #fff; outline: none; cursor: pointer;
    }
    .results-count {
      font-size: 13px; color: #5B6475; margin-left: auto; white-space: nowrap;
    }

    /* Table */
    .table-card {
      overflow: auto;
      border-radius: 14px !important;
      box-shadow: var(--bt-shadow-soft) !important;
    }
    .missions-table { width: 100%; }
    .clickable-row { cursor: pointer; }
    .clickable-row:hover { background: #F7F8FA; }
    .selected-row { background: #EEF3FF !important; }

    .mission-cell { display: flex; flex-direction: column; gap: 2px; }
    .mission-title { font-size: 14px; font-weight: 500; color: #101828; }
    .mission-category { font-size: 11px; color: #5B6475; }

    .user-cell { display: flex; align-items: center; gap: 8px; }
    .avatar-sm {
      width: 28px; height: 28px; border-radius: 50%;
      background: #EEF3FF; color: #2F6BFF;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 700; flex-shrink: 0;
      &.provider { background: #ECFDF3; color: #067647; }
    }
    .no-provider { color: #8A93A5; font-size: 13px; }

    /* Status badges */
    .status-badge {
      padding: 3px 10px; border-radius: 20px; font-size: 12px; font-weight: 600;
    }
    .s-pending      { background: #FFFAEB; color: #B54708; }
    .s-funded       { background: #EEF3FF; color: #1849D6; }
    .s-accepted     { background: #EEF3FF; color: #2F6BFF; }
    .s-in_progress  { background: #cffafe; color: #2F6BFF; }
    .s-submitted    { background: #FFFAEB; color: #ca8a04; }
    .s-completed    { background: #ECFDF3; color: #067647; }
    .s-cancelled    { background: #FEF3F2; color: #B42318; }
    .s-disputed     { background: #EEF3FF; color: #1849D6; }
    .s-draft        { background: #F2F4F7; color: #5B6475; }
    .s-expired      { background: #E6E8EE; color: #5B6475; }

    /* Priority badges */
    .priority-badge {
      padding: 2px 8px; border-radius: 20px; font-size: 11px; font-weight: 600;
    }
    .p-urgent { background: #FEF3F2; color: #B42318; }
    .p-high   { background: #FEDF89; color: #B54708; }
    .p-normal { background: #EEF3FF; color: #1849D6; }
    .p-low    { background: #F2F4F7; color: #5B6475; }

    /* Action menu */
    .actions-cell { white-space: nowrap; width: 56px; }
    .btn-more { color: #5B6475; }

    /* Detail panel */
    .detail-panel {
      width: 320px;
      flex-shrink: 0;
      background: #fff;
      border-radius: 14px;
      border: 1px solid #E6E8EE;
      box-shadow: var(--bt-shadow-soft);
      overflow: hidden;
    }
    .panel-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 18px;
      border-bottom: 1px solid #F2F4F7;
      background: #F7F8FA;
      h3 { margin: 0; font-size: 15px; font-weight: 700; color: #101828; }
    }
    .btn-close {
      background: none; border: none; cursor: pointer; border-radius: 12px; padding: 4px;
      mat-icon { color: #8A93A5; }
      &:hover { background: #F2F4F7; }
    }
    .panel-body { padding: 18px; }
    .panel-title { margin: 0 0 10px; font-size: 15px; font-weight: 600; color: #101828; }
    .panel-badges { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 4px; }

    .info-row {
      display: flex; align-items: flex-start; gap: 10px;
      margin-bottom: 12px;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: #2F6BFF; margin-top: 2px; flex-shrink: 0; }
      div { display: flex; flex-direction: column; }
    }
    .info-label { font-size: 11px; color: #8A93A5; font-weight: 500; }
    .info-val { font-size: 13px; color: #101828; font-weight: 500; }
    .budget-val { color: var(--bt-ink); font-size: 15px; font-weight: 650; font-variant-numeric: tabular-nums; }
    .nowrap { white-space: nowrap; font-variant-numeric: tabular-nums; }

    .panel-actions { margin-top: 8px; display: flex; flex-direction: column; gap: 8px; }
    .action-cancel-btn,
    .action-fund-btn,
    .action-release-btn,
    .action-complete-btn {
      width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px;
      border: none; border-radius: 14px; padding: 10px; cursor: pointer; font-weight: 600; font-size: 13px;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:disabled { opacity: 0.6; cursor: not-allowed; }
    }
    .action-cancel-btn {
      background: #FEF3F2; color: #B42318;
      &:hover:not(:disabled) { background: #FECDCA; }
    }
    .action-fund-btn {
      background: #EEF3FF; color: #163FB0;
      &:hover:not(:disabled) { background: #D6E2FF; }
    }
    .action-release-btn, .action-complete-btn {
      background: #ECFDF3; color: #067647;
      &:hover:not(:disabled) { background: #ABEFC6; }
    }

    @media (max-width: 900px) {
      .kpi-row { grid-template-columns: repeat(3, 1fr); }
      .charts-row { grid-template-columns: 1fr; }
      .detail-panel { width: 100%; }
      .main-content { flex-direction: column; }
    }
  `]
})
export class AdminMissionsComponent implements OnInit, AfterViewInit {
  private ui = inject(UiDialogService);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dataSource = new MatTableDataSource<Mission>([]);
  loading = true;
  displayedColumns = ['title', 'client', 'provider', 'status', 'priority', 'budget', 'created_at', 'actions'];

  selectedMission: Mission | null = null;
  searchTerm = '';
  filterStatus = '';
  filterPriority = '';

  statCards: any[] = [];
  private charts: Chart[] = [];
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient, private snackBar: MatSnackBar) {}

  ngOnInit(): void { this.loadMissions(); }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadMissions(): void {
    this.loading = true;
    this.http.get<any>(`${this.apiUrl}/missions/admin_list/`, { headers: this.getHeaders() }).subscribe({
      next: (res) => {
        const missions: Mission[] = Array.isArray(res) ? res : (res?.results ?? []);
        this.dataSource.data = missions;
        this.loading = false;
        this.applyFilters();
        this.buildStats();
        setTimeout(() => this.renderCharts(), 150);
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Erreur lors du chargement des missions', 'Fermer', { duration: 3000 });
      }
    });
  }

  applyFilters(): void {
    this.dataSource.filterPredicate = (m: Mission, filter: string) => {
      const f = JSON.parse(filter);
      const searchMatch = !f.search || (
        m.title.toLowerCase().includes(f.search) ||
        (m.client.first_name + ' ' + m.client.last_name).toLowerCase().includes(f.search)
      );
      const statusMatch = !f.status || m.status === f.status;
      const priorityMatch = !f.priority || m.priority === f.priority;
      return searchMatch && statusMatch && priorityMatch;
    };
    this.dataSource.filter = JSON.stringify({
      search: this.searchTerm.toLowerCase(),
      status: this.filterStatus,
      priority: this.filterPriority
    });
  }

  buildStats(): void {
    const missions = this.dataSource.data;
    const total = missions.length;
    const active = missions.filter(m => ['funded', 'accepted', 'in_progress', 'submitted'].includes(m.status)).length;
    const completed = missions.filter(m => m.status === 'completed').length;
    const cancelled = missions.filter(m => m.status === 'cancelled').length;
    const disputed = missions.filter(m => m.status === 'disputed').length;

    this.statCards = [
      { label: 'Total', value: total, icon: 'list_alt', color: '#2F6BFF', bg: '#E8EFFF' },
      { label: 'Actives', value: active, icon: 'play_circle', color: '#2F6BFF', bg: '#cffafe' },
      { label: 'Terminées', value: completed, icon: 'check_circle', color: '#067647', bg: '#ECFDF3' },
      { label: 'Annulées', value: cancelled, icon: 'cancel', color: '#B42318', bg: '#FEF3F2' },
      { label: 'Litiges', value: disputed, icon: 'gavel', color: '#1849D6', bg: '#EEF3FF' }
    ];
  }

  renderCharts(): void {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
    const missions = this.dataSource.data;

    const el1 = document.getElementById('statusDonut') as HTMLCanvasElement;
    if (el1) {
      const statusGroups = ['pending', 'in_progress', 'completed', 'cancelled', 'disputed', 'funded', 'accepted'];
      this.charts.push(new Chart(el1, {
        type: 'doughnut',
        data: {
          labels: statusGroups.map(s => this.getStatusLabel(s)),
          datasets: [{
            data: statusGroups.map(s => missions.filter(m => m.status === s).length),
            backgroundColor: ['#F79009', '#2F6BFF', '#12B76A', '#F04438', '#2F6BFF', '#2F6BFF', '#2F6BFF'],
            borderWidth: 2, borderColor: '#fff'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { font: { size: 11 } } } } }
      }));
    }

    const el2 = document.getElementById('priorityBar') as HTMLCanvasElement;
    if (el2) {
      this.charts.push(new Chart(el2, {
        type: 'bar',
        data: {
          labels: ['Urgente', 'Haute', 'Normale', 'Basse'],
          datasets: [{
            label: 'Missions',
            data: ['urgent', 'high', 'normal', 'low'].map(p => missions.filter(m => m.priority === p).length),
            backgroundColor: ['#F04438', '#F79009', '#2F6BFF', '#8A93A5'],
            borderRadius: 8, borderWidth: 0
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
        }
      }));
    }
  }

  openPanel(mission: Mission): void { this.selectedMission = mission; }
  closePanel(): void { this.selectedMission = null; }

  actionLoading = false;

  async adminAction(mission: Mission, action: 'fund' | 'release_payment' | 'complete'): Promise<void> {
    const labels: Record<string, string> = {
      fund: 'Marquer cette mission comme financée ?',
      release_payment: 'Libérer le paiement au prestataire ?',
      complete: 'Terminer la mission et libérer le paiement ?',
    };
    if (!(await this.ui.confirm(labels[action]))) return;
    this.actionLoading = true;
    this.http.post<any>(
      `${this.apiUrl}/missions/${mission.id}/admin_action/`,
      { action, reason: `Admin Angular : ${action}` },
      { headers: this.getHeaders() },
    ).subscribe({
      next: (res) => {
        this.actionLoading = false;
        mission.status = res?.status || (action === 'fund' ? 'funded' : 'completed');
        if (this.selectedMission?.id === mission.id) {
          this.selectedMission = { ...mission };
        }
        this.buildStats();
        setTimeout(() => this.renderCharts(), 100);
        this.snackBar.open('Action effectuée', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.actionLoading = false;
        this.snackBar.open(err?.error?.error || 'Erreur action admin', 'Fermer', { duration: 4000 });
      }
    });
  }

  async cancelMission(mission: Mission): Promise<void> {
    if (!(await this.ui.confirm(`Annuler la mission "${mission.title}" ?`, { danger: true }))) return;
    this.actionLoading = true;
    this.http.post(`${this.apiUrl}/missions/${mission.id}/admin_cancel/`, { reason: 'Annulée par un administrateur' }, { headers: this.getHeaders() }).subscribe({
      next: () => {
        this.actionLoading = false;
        mission.status = 'cancelled';
        this.buildStats();
        this.renderCharts();
        this.snackBar.open('Mission annulée', 'Fermer', { duration: 3000 });
      },
      error: () => {
        this.actionLoading = false;
        this.snackBar.open('Erreur lors de l\'annulation', 'Fermer', { duration: 3000 });
      }
    });
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      draft: 'Brouillon', pending: 'En attente', funded: 'Financée',
      accepted: 'Acceptée', in_progress: 'En cours', submitted: 'Preuves soumises',
      completed: 'Terminée', cancelled: 'Annulée', disputed: 'En litige', expired: 'Expirée'
    };
    return labels[status] || status;
  }

  getPriorityLabel(priority: string): string {
    const labels: { [key: string]: string } = {
      urgent: 'Urgente', high: 'Haute', normal: 'Normale', low: 'Basse'
    };
    return labels[priority] || priority;
  }
}

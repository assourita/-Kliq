import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MissionService } from '../../../../core/services/mission.service';
import { MissionThumbComponent } from '../../../../shared/components/premium/premium.components';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { PaymentMethodFlowService } from '../../../../core/services/payment-method-flow.service';

interface Mission {
  is_boosted?: boolean;
  id: string;
  title: string;
  description?: string;
  budget: number;
  currency: string;
  deposit_amount: number;
  pickup_address: string;
  delivery_address: string;
  deadline: string;
  expected_duration?: number;
  status: string;
  category?: { name: string; icon: string };
  category_name?: string;
  category_icon?: string;
  distance_km?: number;
  distance?: number;
  is_applied?: boolean;
  can_apply?: boolean;
  is_enterprise_call?: boolean;
  client_display_name?: string;
  listing_mode?: string;
  client?: {
    first_name: string;
    last_name: string;
    profile_picture?: string;
    user_type?: string;
    enterprise_name?: string;
  };
}

@Component({
  selector: 'app-available-missions',
  standalone: true,
  imports: [
    CommonModule, RouterModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
    MissionThumbComponent,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">{{ enterpriseContext ? 'Marché des missions' : 'Travail' }}</span>
          <h1>Missions disponibles</h1>
          <p>
            <ng-container *ngIf="!paymentDirect">
              {{ filteredMissions.length }} mission(s) financée(s) en escrow{{ enterpriseContext ? ' — postulez pour votre entreprise' : '' }}.
              Le paiement est déjà bloqué par le client.
            </ng-container>
            <ng-container *ngIf="paymentDirect">
              {{ filteredMissions.length }} mission(s) publiée(s){{ enterpriseContext ? ' — postulez pour votre entreprise' : '' }}.
              Le client vous paie directement une fois le travail fait.
            </ng-container>
          </p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="loadMissions()" [disabled]="loading">
            <mat-icon>refresh</mat-icon> Actualiser
          </button>
        </div>
      </header>

      <!-- Barre de filtres -->
      <div class="toolbar">
        <div class="bt-search">
          <mat-icon>search</mat-icon>
          <input type="text" [(ngModel)]="query" (ngModelChange)="applyFilters()" placeholder="Titre, adresse, description…" aria-label="Rechercher une mission" />
        </div>

        <div class="bt-chips" *ngIf="!enterpriseContext" role="tablist" aria-label="Origine des missions" style="margin: 0">
          <button type="button" role="tab" [class.is-active]="sourceFilter === 'all'" (click)="setSourceFilter('all')">Toutes</button>
          <button type="button" role="tab" [class.is-active]="sourceFilter === 'enterprise'" (click)="setSourceFilter('enterprise')">Entreprises</button>
          <button type="button" role="tab" [class.is-active]="sourceFilter === 'client'" (click)="setSourceFilter('client')">Particuliers</button>
        </div>

        <div class="selects">
          <label class="select">
            <span>Catégorie</span>
            <select [(ngModel)]="categoryFilter" (change)="applyFilters()">
              <option value="">Toutes</option>
              <option *ngFor="let c of categoryOptions" [value]="c">{{ c }}</option>
            </select>
          </label>
          <label class="select">
            <span>Distance</span>
            <select [(ngModel)]="filters.maxDistance" (change)="applyFilters()">
              <option value="">Toutes</option>
              <option value="5">≤ 5 km</option>
              <option value="10">≤ 10 km</option>
              <option value="20">≤ 20 km</option>
            </select>
          </label>
          <label class="select">
            <span>Budget</span>
            <select [(ngModel)]="filters.minBudget" (change)="applyFilters()">
              <option value="">Tous</option>
              <option value="5000">5 000+</option>
              <option value="10000">10 000+</option>
              <option value="50000">50 000+</option>
            </select>
          </label>
          <label class="select">
            <span>Trier</span>
            <select [(ngModel)]="filters.sortBy" (change)="applyFilters()">
              <option value="budget">Budget le plus élevé</option>
              <option value="deadline">Échéance la plus proche</option>
              <option value="distance">Plus proche de moi</option>
            </select>
          </label>
          <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" *ngIf="hasActiveFilters" (click)="resetFilters()">
            Effacer
          </button>
        </div>
      </div>

      <!-- Chargement -->
      <div class="feed" *ngIf="loading">
        <div class="job skeleton" *ngFor="let i of [1, 2, 3]">
          <div class="bt-skeleton" style="width: 56px; height: 56px; border-radius: 12px"></div>
          <div style="flex: 1">
            <div class="bt-skeleton" style="height: 14px; width: 50%"></div>
            <div class="bt-skeleton" style="height: 11px; width: 80%; margin-top: 10px"></div>
            <div class="bt-skeleton" style="height: 11px; width: 35%; margin-top: 8px"></div>
          </div>
        </div>
      </div>

      <!-- Vide -->
      <div class="bt-panel" *ngIf="!loading && filteredMissions.length === 0">
        <div class="bt-empty">
          <div class="bt-empty__icon"><mat-icon>travel_explore</mat-icon></div>
          <strong>Aucune mission ne correspond</strong>
          <p>Élargissez vos filtres ou revenez plus tard : de nouvelles missions sont publiées chaque jour.</p>
          <button type="button" class="bt-btn" (click)="resetFilters()" style="margin-top: 8px">Réinitialiser les filtres</button>
        </div>
      </div>

      <!-- Liste -->
      <div class="feed" *ngIf="!loading && filteredMissions.length > 0">
        <article class="job" *ngFor="let mission of filteredMissions" [class.is-applied]="mission.is_applied">
          <bt-mission-thumb [category]="mission.category_name || mission.category?.name" [title]="mission.title" [size]="56"></bt-mission-thumb>

          <div class="job__main">
            <div class="job__tags">
              <span class="tag" *ngIf="mission.category_name || mission.category">{{ mission.category_name || mission.category?.name }}</span>
              <span class="tag tag--navy" *ngIf="mission.is_enterprise_call || mission.client?.user_type === 'enterprise'">
                <mat-icon>apartment</mat-icon> Entreprise
              </span>
              <span class="tag" *ngIf="mission.distance_km || mission.distance">
                <mat-icon>near_me</mat-icon> {{ (mission.distance_km || mission.distance) | number:'1.1-1' }} km
              </span>
              <span class="bt-badge bt-badge--success" *ngIf="mission.is_applied">Candidature envoyée</span>
            </div>

            <h2 class="job__title">
              <a [routerLink]="missionDetailLink(mission.id)">{{ mission.title }}</a>
              <span class="boost-chip" *ngIf="mission.is_boosted">Mise en avant</span>
            </h2>
            <p class="job__desc" *ngIf="mission.description">{{ mission.description }}</p>

            <div class="job__meta">
              <span *ngIf="mission.pickup_address || mission.delivery_address">
                <mat-icon>route</mat-icon>
                {{ mission.pickup_address || '—' }}<ng-container *ngIf="mission.delivery_address"> → {{ mission.delivery_address }}</ng-container>
              </span>
              <span *ngIf="mission.deadline"><mat-icon>schedule</mat-icon> {{ mission.deadline | date:'d MMM, HH:mm' }}</span>
              <span *ngIf="mission.expected_duration"><mat-icon>timer</mat-icon> {{ mission.expected_duration }} min</span>
              <span *ngIf="mission.client || mission.client_display_name"><mat-icon>person_outline</mat-icon> {{ clientLabel(mission) }}</span>
            </div>

            <div class="apply-panel" *ngIf="messageForMissionId === mission.id">
              <label for="msg-{{ mission.id }}">Message au client (optionnel)</label>
              <textarea id="msg-{{ mission.id }}" [(ngModel)]="applyMessage" rows="3" placeholder="Présentez-vous brièvement…"></textarea>
            </div>
          </div>

          <aside class="job__side">
            <div class="job__price">
              <strong>{{ mission.budget | number:'1.0-0' }} <small>{{ mission.currency || 'XOF' }}</small></strong>
              <span *ngIf="!paymentDirect"><mat-icon>lock</mat-icon> Bloqué en escrow</span>
              <span *ngIf="paymentDirect"><mat-icon>handshake</mat-icon> Payé par le client</span>
            </div>
            <div class="job__deposit" *ngIf="mission.deposit_amount && !paymentDirect">
              <mat-icon>shield</mat-icon>
              <span>Caution {{ mission.deposit_amount | number:'1.0-0' }} {{ mission.currency || 'XOF' }}<small>à déposer après acceptation</small></span>
            </div>

            <div class="job__actions">
              <ng-container *ngIf="mission.can_apply !== false && !mission.is_applied">
                <button type="button" class="bt-btn bt-btn--primary" (click)="applyToMission(mission)" [disabled]="submittingId === mission.id">
                  <mat-spinner *ngIf="submittingId === mission.id" diameter="16"></mat-spinner>
                  {{ submittingId === mission.id ? 'Envoi…' : 'Postuler' }}
                </button>
                <button type="button" class="bt-btn" (click)="toggleMessage(mission)" [class.is-on]="messageForMissionId === mission.id"
                        [attr.aria-label]="'Ajouter un message'" title="Ajouter un message">
                  <mat-icon>edit_note</mat-icon>
                </button>
              </ng-container>
              <a class="bt-btn" *ngIf="mission.is_applied" [routerLink]="['/provider/missions']" [queryParams]="{ tab: 'pending' }">
                Suivre ma candidature
              </a>
              <button type="button" class="bt-btn" disabled *ngIf="!mission.is_applied && mission.can_apply === false">
                Indisponible
              </button>
              <a class="bt-btn bt-btn--ghost" [routerLink]="missionDetailLink(mission.id)">Détails</a>
            </div>
          </aside>
        </article>
      </div>

      <nav class="pager" *ngIf="!loading && totalPages > 1" aria-label="Pagination">
        <button type="button" class="bt-btn bt-btn--sm" [disabled]="currentPage === 1" (click)="changePage(currentPage - 1)">
          <mat-icon>chevron_left</mat-icon> Précédent
        </button>
        <span>Page {{ currentPage }} sur {{ totalPages }}</span>
        <button type="button" class="bt-btn bt-btn--sm" [disabled]="currentPage === totalPages" (click)="changePage(currentPage + 1)">
          Suivant <mat-icon>chevron_right</mat-icon>
        </button>
      </nav>
    </div>
  `,
  styles: [`
    .boost-chip { margin-left: .5rem; font-size: .7rem; font-weight: 600; padding: .1rem .5rem; border-radius: 999px; background: #fef3c7; color: #92400e; vertical-align: middle; }
    :host { display: block; }

    .toolbar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
      padding: 10px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
    }
    .toolbar .bt-search { flex: 1 1 220px; max-width: none; }
    .selects { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .select {
      display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 4px 0 10px;
      border-radius: 10px; border: 1px solid var(--bt-border-strong); background: #fff; font-size: 13px;
      span { color: var(--bt-muted); }
      select { border: none; background: transparent; font: inherit; font-size: 13px; font-weight: 600; color: var(--bt-ink); padding: 0 4px; cursor: pointer; }
      select:focus { outline: none; }
      &:focus-within { border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }

    .feed { display: flex; flex-direction: column; gap: 10px; }

    .job {
      display: grid; grid-template-columns: auto minmax(0, 1fr) 240px; gap: 16px;
      padding: 16px; border-radius: 14px; background: #fff; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-xs);
      transition: border-color var(--bt-fast) var(--bt-ease), box-shadow var(--bt-fast) var(--bt-ease);
      &:hover { border-color: var(--bt-border-strong); box-shadow: var(--bt-shadow-card); }
      &.is-applied { background: #FCFDFC; }
      &.skeleton { grid-template-columns: auto 1fr; }
    }

    .job__main { min-width: 0; }
    .job__tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
    .tag {
      display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 6px;
      background: var(--bt-surface-sunken); border: 1px solid var(--bt-border); font-size: 12px; font-weight: 500; color: var(--bt-text);
      mat-icon { font-size: 13px; width: 13px; height: 13px; color: var(--bt-subtle); }
      &--navy { background: var(--bt-navy-900); border-color: var(--bt-navy-900); color: #fff; mat-icon { color: #B7CCFF; } }
    }

    .job__title { margin: 0; font-size: 16px; font-weight: 650; letter-spacing: -0.015em; line-height: 1.3; }
    .job__title a { color: var(--bt-ink); text-decoration: none; }
    .job__title a:hover { color: var(--bt-blue-strong); }
    .job__desc {
      margin: 4px 0 0; font-size: 13.5px; color: var(--bt-muted); line-height: 1.5;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .job__meta {
      display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 10px; font-size: 12.5px; color: var(--bt-muted);
      span { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--bt-subtle); }
    }

    .job__side { display: flex; flex-direction: column; gap: 10px; padding-left: 16px; border-left: 1px solid var(--bt-border); }
    .job__price strong { display: block; font-size: 20px; font-weight: 650; letter-spacing: -0.02em; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
    .job__price strong small { font-size: 12px; font-weight: 500; color: var(--bt-subtle); }
    .job__price span { display: inline-flex; align-items: center; gap: 4px; margin-top: 2px; font-size: 12px; font-weight: 500; color: var(--bt-success-strong);
      mat-icon { font-size: 13px; width: 13px; height: 13px; } }

    .job__deposit {
      display: flex; gap: 8px; padding: 8px 10px; border-radius: 10px;
      background: var(--bt-warning-soft); border: 1px solid var(--bt-warning-border); color: var(--bt-warning-strong);
      mat-icon { font-size: 16px; width: 16px; height: 16px; flex-shrink: 0; margin-top: 1px; }
      span { font-size: 12.5px; font-weight: 600; line-height: 1.35; }
      small { display: block; font-weight: 400; font-size: 11.5px; opacity: 0.9; }
    }

    .job__actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; }
    .job__actions .bt-btn--primary { flex: 1; }
    .job__actions .is-on { background: var(--bt-blue-soft); border-color: var(--bt-blue-border); color: var(--bt-blue-strong); }

    .apply-panel {
      margin-top: 12px; padding: 12px; border-radius: 10px; background: #FAFBFC; border: 1px solid var(--bt-border);
      label { display: block; margin-bottom: 6px; font-size: 12.5px; font-weight: 500; color: var(--bt-muted); }
      textarea {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--bt-border-strong);
        font: inherit; font-size: 13.5px; resize: vertical;
        &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
      }
    }

    .pager { display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 13px; color: var(--bt-muted); }

    @media (max-width: 900px) {
      .job { grid-template-columns: auto minmax(0, 1fr); }
      .job__side { grid-column: 1 / -1; padding-left: 0; border-left: none; padding-top: 12px; border-top: 1px solid var(--bt-border);
        flex-direction: row; flex-wrap: wrap; align-items: center; }
      .job__actions { margin-top: 0; flex: 1 1 100%; }
    }
    @media (max-width: 640px) {
      .selects { width: 100%; }
      .select { flex: 1 1 calc(50% - 8px); }
      .select select { flex: 1; min-width: 0; }
    }
  `]
})
export class AvailableMissionsComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  missions: Mission[] = [];
  filteredMissions: Mission[] = [];
  loading = true;
  showFilters = false;
  messageForMissionId: string | null = null;
  applyMessage = '';
  submittingId: string | null = null;

  filters = { maxDistance: '', minBudget: '', sortBy: 'budget' };
  query = '';
  categoryFilter = '';
  categoryOptions: string[] = [];

  get hasActiveFilters(): boolean {
    return !!(this.query || this.categoryFilter || this.filters.maxDistance || this.filters.minBudget);
  }
  sourceFilter: 'all' | 'enterprise' | 'client' = 'all';
  currentPage = 1;
  totalPages = 1;
  pageSize = 12;

  constructor(
    private missionService: MissionService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private paymentMethodFlow: PaymentMethodFlowService,
    private route: ActivatedRoute,
  ) {}

  get enterpriseContext(): boolean {
    return !!this.route.snapshot.data['enterpriseContext'];
  }

  clientLabel(mission: Mission): string {
    if (mission.client_display_name) return mission.client_display_name;
    if (mission.client?.enterprise_name) return mission.client.enterprise_name;
    if (mission.client) return `${mission.client.first_name} ${mission.client.last_name}`.trim();
    return 'Client';
  }

  setSourceFilter(source: 'all' | 'enterprise' | 'client'): void {
    this.sourceFilter = source;
    this.currentPage = 1;
    this.loadMissions();
  }

  missionDetailLink(id: string): string[] {
    return this.enterpriseContext
      ? ['/enterprise/missions/available', id]
      : ['/provider/missions', id];
  }

  ngOnInit(): void { this.loadMissions(); }

  loadMissions(): void {
    this.loading = true;
    forkJoin({
      missions: this.missionService.listFunded(
        this.currentPage,
        this.pageSize,
        this.enterpriseContext,
        this.enterpriseContext ? 'all' : this.sourceFilter,
      ),
      applications: this.missionService.getMyApplications('provider'),
    }).subscribe({
      next: ({ missions: response, applications }) => {
        const appliedIds = new Set(
          applications.filter(a => a.status === 'pending').map(a => a.mission)
        );
        const list = response.results || [];
        this.missions = list.map(m => ({
          ...m,
          distance: (m as any).distance_km ?? (m as any).distance,
          category: m.category || ((m as any).category_name
            ? { name: (m as any).category_name, icon: (m as any).category_icon || 'work' }
            : undefined),
          is_applied: (m as any).is_applied || appliedIds.has(m.id),
          can_apply: appliedIds.has(m.id) ? false : (m as any).can_apply,
          is_enterprise_call: (m as any).is_enterprise_call,
          client_display_name: (m as any).client_display_name,
        })) as Mission[];
        this.totalPages = Math.max(1, Math.ceil((response.count || this.missions.length) / this.pageSize));
        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Erreur chargement missions', 'Fermer', { duration: 3000 });
      },
    });
  }

  applyFilters(): void {
    this.categoryOptions = Array.from(
      new Set(this.missions.map((m) => m.category_name || m.category?.name).filter((c): c is string => !!c)),
    ).sort((a, b) => a.localeCompare(b, 'fr'));
    let filtered = [...this.missions];
    const q = this.normalize(this.query.trim());
    if (q) {
      filtered = filtered.filter((m) =>
        this.normalize(`${m.title} ${m.description || ''} ${m.pickup_address || ''} ${m.delivery_address || ''}`).includes(q),
      );
    }
    if (this.categoryFilter) {
      filtered = filtered.filter((m) => (m.category_name || m.category?.name) === this.categoryFilter);
    }
    if (this.filters.maxDistance) {
      filtered = filtered.filter(m => (m.distance || 999) <= parseInt(this.filters.maxDistance, 10));
    }
    if (this.filters.minBudget) {
      filtered = filtered.filter(m => m.budget >= parseInt(this.filters.minBudget, 10));
    }
    filtered.sort((a, b) => {
      // Missions mises en avant (paiement direct) toujours en tête
      const boost = Number(!!b.is_boosted) - Number(!!a.is_boosted);
      if (boost !== 0) return boost;
      switch (this.filters.sortBy) {
        case 'budget': return b.budget - a.budget;
        case 'deadline': return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        case 'distance': return (a.distance || 999) - (b.distance || 999);
        default: return 0;
      }
    });
    this.filteredMissions = filtered;
  }

  resetFilters(): void {
    this.filters = { maxDistance: '', minBudget: '', sortBy: 'budget' };
    this.query = '';
    this.categoryFilter = '';
    this.applyFilters();
  }

  private normalize(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  changePage(page: number): void {
    this.currentPage = page;
    this.loadMissions();
  }

  toggleMessage(mission: Mission): void {
    if (this.messageForMissionId === mission.id) {
      this.messageForMissionId = null;
      return;
    }
    this.messageForMissionId = mission.id;
    if (!this.applyMessage) {
      this.applyMessage = `Bonjour, je suis disponible pour cette mission « ${mission.title} ».`;
    }
  }

  applyToMission(mission: Mission): void {
    if (this.submittingId) return;

    this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
      next: (ready) => {
        if (ready) {
          this.submitApplication(mission);
        }
      },
    });
  }

  private submitApplication(mission: Mission): void {
    this.submittingId = mission.id;
    const message = this.messageForMissionId === mission.id
      ? this.applyMessage.trim()
      : `Bonjour, je suis disponible pour cette mission « ${mission.title} ».`;

    this.missionService.applyToMission(mission.id, message).subscribe({
      next: () => {
        this.submittingId = null;
        this.messageForMissionId = null;
        this.applyMessage = '';
        this.snackBar.open(
          this.enterpriseContext
            ? 'Candidature envoyée ! Suivez-la dans Missions reçues ou commandées.'
            : 'Candidature envoyée ! Suivez-la dans Mes missions → En attente.',
          'Fermer',
          {
          duration: 5000,
          panelClass: ['snack-success'],
        });
        const m = this.missions.find(x => x.id === mission.id);
        if (m) {
          m.is_applied = true;
          m.can_apply = false;
        }
        this.applyFilters();
      },
      error: (err) => {
        this.submittingId = null;
        if (err.error?.payment_method_required) {
          this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
            next: (ready) => { if (ready) this.submitApplication(mission); },
          });
          return;
        }
        const msg = this.parseApplyError(err);
        this.snackBar.open(msg, 'Fermer', { duration: 6000 });
        if (err.error?.already_applied) {
          const m = this.missions.find(x => x.id === mission.id);
          if (m) {
            m.is_applied = true;
            m.can_apply = false;
          }
          this.applyFilters();
        }
      },
    });
  }

  private parseApplyError(err: any): string {
    if (err.status === 403) {
      return 'Accès refusé : vérifiez que vous êtes en espace Prestataire et que votre disponibilité est activée (Mon profil).';
    }
    const body = err.error;
    if (body?.already_applied || body?.error?.includes?.('déjà postulé')) {
      return 'Vous avez déjà postulé à cette mission. Consultez Mes missions pour le suivi.';
    }
    if (body?.payment_method_required) {
      return 'Ajoutez une méthode Mobile Money pour recevoir vos gains.';
    }
    if (typeof body === 'string') return body;
    if (body?.error) return body.error;
    if (body?.detail) return body.detail;
    if (body?.non_field_errors?.length) return String(body.non_field_errors[0]);
    for (const key of Object.keys(body || {})) {
      const val = body[key];
      if (Array.isArray(val) && val[0]) return String(val[0]);
    }
    return 'Erreur lors de la candidature';
  }
}

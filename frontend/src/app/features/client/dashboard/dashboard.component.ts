import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { AuthService, User } from '../../../core/services/auth.service';
import { MissionService, Mission } from '../../../core/services/mission.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import { ESCROW_STAGE, escrowStage, statusMeta } from '../../../core/utils/category-visual';
import {
  DonutChartComponent,
  DonutSlice,
  MissionThumbComponent,
  ProgressRingComponent,
} from '../../../shared/components/premium/premium.components';

type Filter = 'all' | 'running' | 'waiting' | 'done';

const RUNNING = ['accepted', 'in_progress', 'submitted'];
const WAITING = ['draft', 'pending', 'funded', 'published'];
const FAILED = ['cancelled', 'disputed', 'expired'];

interface TodoItem {
  mission: Mission;
  icon: string;
  tone: 'warning' | 'info' | 'danger';
  title: string;
  hint: string;
  cta: string;
  query?: Record<string, string>;
}

@Component({
  selector: 'app-client-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MissionThumbComponent,
    DonutChartComponent,
    ProgressRingComponent,
  ],
  template: `
    <div class="bt-dash">
      <header class="bt-greet bt-dash__full">
        <div>
          <h1>Bonjour {{ (currentUser$ | async)?.first_name || '' }}</h1>
          <p>Publiez une mission, suivez son exécution et gardez la main sur votre argent.</p>
        </div>
        <div class="bt-greet__actions">
          <a class="bt-btn" routerLink="/client/providers"><mat-icon>person_search</mat-icon> Trouver un prestataire</a>
          <a class="bt-btn bt-btn--primary" routerLink="/client/missions/create"><mat-icon>add</mat-icon> Publier une mission</a>
        </div>
      </header>

      <div class="bt-dash__main">
        <!-- Où est mon argent -->
        <section class="bt-hero funds" aria-labelledby="funds-title" *ngIf="!paymentDirect">
          <div class="bt-hero__top">
            <div class="bt-hero__icon"><mat-icon>lock</mat-icon></div>
            <div>
              <div class="bt-hero__label" id="funds-title">Fonds bloqués en escrow</div>
              <div class="bt-hero__amount">{{ xof(funds.locked) }}</div>
              <div class="bt-hero__caption">
                Libérés au prestataire uniquement après votre validation des preuves.
              </div>
            </div>
            <a class="bt-hero__action" routerLink="/client/payments">
              Paiements <mat-icon>arrow_forward</mat-icon>
            </a>
          </div>
          <div class="bt-hero__stats">
            <div class="bt-hero__stat">
              <span><mat-icon>check_circle</mat-icon> Versé aux prestataires</span>
              <strong>{{ xof(funds.released) }}</strong>
            </div>
            <div class="bt-hero__stat">
              <span><mat-icon>ac_unit</mat-icon> Gelé (litige)</span>
              <strong>{{ xof(funds.frozen) }}</strong>
            </div>
            <div class="bt-hero__stat">
              <span><mat-icon>calendar_today</mat-icon> Dépensé ce mois</span>
              <strong>{{ spentThisMonth }}</strong>
            </div>
          </div>
        </section>

        <!-- À faire -->
        <section *ngIf="todos.length" aria-labelledby="todo-title">
          <div class="bt-section-head">
            <h2 id="todo-title">À faire <span class="count">{{ todos.length }}</span></h2>
          </div>
          <div class="bt-panel is-flush todo">
            <button type="button" class="todo-row" *ngFor="let t of todos" (click)="openTodo(t)">
              <span class="todo-icon" [attr.data-tone]="t.tone"><mat-icon>{{ t.icon }}</mat-icon></span>
              <span class="todo-body">
                <strong>{{ t.title }}</strong>
                <small>{{ t.mission.title }} · {{ t.hint }}</small>
              </span>
              <span class="bt-btn bt-btn--sm">{{ t.cta }}</span>
            </button>
          </div>
        </section>

        <!-- Missions -->
        <section aria-labelledby="missions-title">
          <div class="bt-section-head">
            <h2 id="missions-title">Mes missions</h2>
            <a routerLink="/client/missions">Tout voir <mat-icon>chevron_right</mat-icon></a>
          </div>
          <div class="bt-chips" role="tablist" aria-label="Filtrer les missions">
            <button *ngFor="let f of filters" role="tab" [attr.aria-selected]="filter === f.id"
                    [class.is-active]="filter === f.id" (click)="filter = f.id">
              {{ f.label }}<span class="chip-count" *ngIf="count(f.id)">{{ count(f.id) }}</span>
            </button>
          </div>

          <div class="bt-panel is-flush">
            <ng-container *ngIf="loading">
              <div class="skeleton-row" *ngFor="let i of [1, 2, 3]">
                <div class="bt-skeleton" style="width: 48px; height: 48px; border-radius: 10px"></div>
                <div style="flex: 1">
                  <div class="bt-skeleton" style="height: 12px; width: 55%"></div>
                  <div class="bt-skeleton" style="height: 10px; width: 35%; margin-top: 8px"></div>
                </div>
              </div>
            </ng-container>

            <ng-container *ngIf="!loading">
              <ng-container *ngIf="visibleMissions.length; else empty">
                <div class="bt-mrow" *ngFor="let m of visibleMissions" (click)="open(m)" tabindex="0" (keydown.enter)="open(m)">
                  <bt-mission-thumb [category]="m.category?.name" [title]="m.title" [size]="48"></bt-mission-thumb>
                  <div style="min-width: 0">
                    <h3 class="bt-mrow__title">{{ m.title }}</h3>
                    <div class="bt-mrow__meta">
                      <span *ngIf="m.delivery_address || m.pickup_address">
                        <mat-icon>place</mat-icon>{{ m.delivery_address || m.pickup_address }}
                      </span>
                      <span *ngIf="m.provider">
                        <mat-icon>person_outline</mat-icon>{{ m.provider.first_name }} {{ m.provider.last_name }}
                      </span>
                      <span class="escrow" [attr.data-tone]="stage(m).tone" *ngIf="!paymentDirect">
                        <mat-icon>{{ stage(m).icon }}</mat-icon>{{ stage(m).label }}
                      </span>
                    </div>
                  </div>
                  <div class="bt-mrow__side">
                    <span class="bt-badge bt-badge--{{ meta(m.status).tone }}">{{ meta(m.status).label }}</span>
                    <span class="bt-price">{{ xof(m.final_price ?? m.budget) }}</span>
                  </div>
                  <mat-icon>chevron_right</mat-icon>
                </div>
              </ng-container>
              <ng-template #empty>
                <div class="bt-empty">
                  <div class="bt-empty__icon"><mat-icon>inventory_2</mat-icon></div>
                  <strong>{{ filter === 'all' ? 'Aucune mission pour le moment' : 'Aucune mission dans ce filtre' }}</strong>
                  <p>Décrivez votre besoin en quelques minutes.
                    {{ paymentDirect ? 'Vous paierez le prestataire directement, une fois le travail fait.' : 'Le paiement reste bloqué jusqu’à votre validation.' }}</p>
                  <a *ngIf="filter === 'all'" class="bt-btn bt-btn--primary" routerLink="/client/missions/create" style="margin-top: 8px">
                    <mat-icon>add</mat-icon> Publier une mission
                  </a>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </section>
      </div>

      <aside class="bt-dash__side">
        <!-- Fonctionnement de l'escrow -->
        <div class="bt-panel" *ngIf="paymentDirect">
          <h3 class="bt-panel__title">Comment ça marche</h3>
          <ol class="bt-timeline steps">
            <li>
              <span class="bt-timeline__dot">1</span>
              <div><strong>Vous publiez gratuitement</strong><small>Rien à payer à l'avance</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">2</span>
              <div><strong>Vous choisissez un prestataire</strong><small>Identité vérifiée, avis, badge « Vérifié »</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">3</span>
              <div><strong>Mission réalisée et prouvée</strong><small>Suivi GPS, photos et preuves</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">4</span>
              <div><strong>Vous le payez directement</strong><small>Espèces ou Mobile Money, puis « J'ai payé »</small></div>
            </li>
          </ol>
        </div>
        <div class="bt-panel" *ngIf="!paymentDirect">
          <h3 class="bt-panel__title">Comment votre argent est protégé</h3>
          <ol class="bt-timeline steps">
            <li>
              <span class="bt-timeline__dot">1</span>
              <div><strong>Vous payez la mission</strong><small>Mobile Money, montant affiché à l'avance</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">2</span>
              <div><strong>Les fonds sont bloqués</strong><small>Le prestataire ne peut pas y toucher</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">3</span>
              <div><strong>Mission réalisée et prouvée</strong><small>Suivi GPS, photos et preuves</small></div>
            </li>
            <li>
              <span class="bt-timeline__dot">4</span>
              <div><strong>Vous validez, il est payé</strong><small>Ou ouvrez un litige : les fonds restent gelés</small></div>
            </li>
          </ol>
        </div>

        <div class="bt-panel">
          <h3 class="bt-panel__title">Budget par état</h3>
          <bt-donut [slices]="slices" [centerTop]="compact(spendTotal)" centerBottom="FCFA"></bt-donut>
        </div>

        <div class="bt-panel">
          <h3 class="bt-panel__title">Taux de réussite</h3>
          <div class="bt-ring-wrap"><bt-ring [percent]="successRate"></bt-ring></div>
          <p class="bt-chart-foot">{{ doneCount }} mission(s) terminée(s) · {{ stats.active }} active(s)</p>
        </div>

      </aside>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .bt-section-head .count {
      display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px;
      margin-left: 6px; border-radius: 6px; background: var(--bt-warning-soft); color: var(--bt-warning-strong);
      font-size: 12px; font-weight: 600; vertical-align: 1px;
    }

    .chip-count { margin-left: 6px; font-size: 12px; color: var(--bt-subtle); font-variant-numeric: tabular-nums; }

    .todo-row {
      width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border: none; background: transparent;
      font: inherit; text-align: left; cursor: pointer; border-radius: 10px;
      transition: background var(--bt-fast) var(--bt-ease);
      & + & { border-top: 1px solid var(--bt-border); border-radius: 0; }
      &:hover { background: #FAFBFC; }
    }

    .todo-icon {
      width: 34px; height: 34px; border-radius: 9px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &[data-tone='warning'] { background: var(--bt-warning-soft); color: var(--bt-warning-strong); }
      &[data-tone='info'] { background: var(--bt-blue-soft); color: var(--bt-blue-strong); }
      &[data-tone='danger'] { background: var(--bt-danger-soft); color: var(--bt-danger-strong); }
    }

    .todo-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .todo-body strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
    .todo-body small { font-size: 12.5px; color: var(--bt-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .escrow { font-weight: 500; }
    .escrow[data-tone='info'] { color: var(--bt-blue-strong); }
    .escrow[data-tone='success'] { color: var(--bt-success-strong); }
    .escrow[data-tone='danger'] { color: var(--bt-danger-strong); }
    .escrow[data-tone='warning'] { color: var(--bt-warning-strong); }

    .steps .bt-timeline__dot { font-size: 11px; font-weight: 650; color: var(--bt-navy-900); background: var(--bt-blue-soft); border-color: var(--bt-blue-border); }
    .steps li strong { color: var(--bt-ink) !important; font-weight: 600 !important; }

    .skeleton-row { display: flex; gap: 14px; align-items: center; padding: 12px; }
    .skeleton-row + .skeleton-row { border-top: 1px solid var(--bt-border); }

    @media (max-width: 640px) {
      .todo-row .bt-btn { display: none; }
    }
  `],
})
export class ClientDashboardComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  currentUser$: Observable<User | null>;
  loading = true;

  stats = { active: 0, completed: 0, pending: 0 };
  spentThisMonth = formatXOF(0);
  funds = { locked: 0, frozen: 0, released: 0 };
  todos: TodoItem[] = [];

  missions: Mission[] = [];
  filter: Filter = 'all';
  filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Toutes' },
    { id: 'running', label: 'En cours' },
    { id: 'waiting', label: 'En attente' },
    { id: 'done', label: 'Terminées' },
  ];

  slices: DonutSlice[] = [];
  spendTotal = 0;
  successRate = 0;
  doneCount = 0;

  constructor(
    private authService: AuthService,
    private missionService: MissionService,
    private router: Router,
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.missionService.getDashboardStats('client').subscribe({
      next: (s) => {
        this.stats = {
          active: s.active_missions || 0,
          completed: s.completed_missions || 0,
          pending: s.pending_missions || 0,
        };
        this.spentThisMonth = formatXOF(s.spent_this_month || 0);
      },
    });
    this.missionService.getMyMissions('client').subscribe({
      next: (missions) => {
        const priority = ['submitted', 'disputed', 'in_progress', 'accepted', 'funded', 'published', 'pending', 'draft'];
        this.missions = [...missions].sort((a, b) => {
          const pa = priority.indexOf(a.status);
          const pb = priority.indexOf(b.status);
          return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
        });
        this.computeFunds();
        this.computeTodos();
        this.computeCharts();
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  private amount(m: Mission): number {
    return Number(m.final_price ?? m.budget ?? 0);
  }

  private computeFunds(): void {
    const funds = { locked: 0, frozen: 0, released: 0 };
    for (const m of this.missions) {
      const stage = escrowStage(m.status);
      if (stage === 'locked') funds.locked += this.amount(m);
      if (stage === 'frozen') funds.frozen += this.amount(m);
      if (stage === 'released') funds.released += this.amount(m);
    }
    this.funds = funds;
  }

  private computeTodos(): void {
    const todos: TodoItem[] = [];
    for (const m of this.missions) {
      if (m.status === 'submitted') {
        todos.push({
          mission: m, icon: 'fact_check', tone: 'warning', title: 'Preuves à vérifier',
          hint: 'validez pour libérer le paiement', cta: 'Vérifier', query: { section: 'proofs' },
        });
      } else if (m.status === 'disputed') {
        todos.push({ mission: m, icon: 'gavel', tone: 'danger', title: 'Litige en cours', hint: 'fonds gelés', cta: 'Suivre' });
      } else if (m.status === 'pending' || m.status === 'draft') {
        todos.push({ mission: m, icon: 'payments', tone: 'warning', title: 'Paiement à finaliser', hint: 'la mission n\'est pas encore publiée', cta: 'Payer' });
      } else if ((m.pending_applications_count || 0) > 0 && ['funded', 'published'].includes(m.status)) {
        const n = m.pending_applications_count || 0;
        todos.push({
          mission: m, icon: 'how_to_reg', tone: 'info', title: `${n} candidature${n > 1 ? 's' : ''} à examiner`,
          hint: 'choisissez votre prestataire', cta: 'Comparer',
        });
      }
    }
    this.todos = todos.slice(0, 5);
  }

  private byFilter(f: Filter): Mission[] {
    if (f === 'running') return this.missions.filter((m) => RUNNING.includes(m.status));
    if (f === 'waiting') return this.missions.filter((m) => WAITING.includes(m.status));
    if (f === 'done') return this.missions.filter((m) => m.status === 'completed');
    return this.missions;
  }

  get visibleMissions(): Mission[] {
    return this.byFilter(this.filter).slice(0, 6);
  }

  count(f: Filter): number {
    return this.byFilter(f).length;
  }

  private budget(list: Mission[]): number {
    return list.reduce((s, m) => s + this.amount(m), 0);
  }

  private computeCharts(): void {
    const done = this.missions.filter((m) => m.status === 'completed');
    const running = this.missions.filter((m) => RUNNING.includes(m.status));
    const waiting = this.missions.filter((m) => WAITING.includes(m.status));
    const failed = this.missions.filter((m) => FAILED.includes(m.status)).length;
    this.slices = [
      { label: 'Terminées', value: this.budget(done), color: '#12B76A' },
      { label: 'En cours', value: this.budget(running), color: '#2F6BFF' },
      { label: 'En attente', value: this.budget(waiting), color: '#B7CCFF' },
    ];
    this.spendTotal = this.slices.reduce((s, x) => s + x.value, 0);
    this.doneCount = done.length;
    this.successRate = done.length + failed > 0 ? (done.length / (done.length + failed)) * 100 : 0;
  }

  meta(status: string) {
    return statusMeta(status);
  }

  stage(m: Mission) {
    return ESCROW_STAGE[escrowStage(m.status)];
  }

  xof(v: number | string | undefined): string {
    return formatXOF(Number(v || 0));
  }

  compact(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} M`;
    if (n >= 10_000) return `${Math.round(n / 1000)} k`;
    return Math.round(n).toLocaleString('fr-FR');
  }

  open(m: Mission): void {
    this.router.navigate(['/client/missions', m.id]);
  }

  openTodo(t: TodoItem): void {
    if (t.mission.status === 'disputed') {
      this.router.navigate(['/client/disputes'], { queryParams: { mission: t.mission.id } });
      return;
    }
    this.router.navigate(['/client/missions', t.mission.id], { queryParams: t.query || {} });
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { environment } from '../../../../environments/environment';

interface ReputationScore {
  overall_score: number;
  level: string;
  total_missions: number;
  successful_missions: number;
  average_rating: number;
  rating_count: number;
  on_time_rate: number;
  dispute_count: number;
  success_rate: number;
}

interface RepHistory {
  event_type: string;
  old_score: number;
  new_score: number;
  change_amount: number;
  description: string;
  created_at: string;
  mission_title?: string;
}

interface Penalty {
  penalty_type: string;
  points_deducted: number;
  description: string;
  created_at: string;
  mission_title?: string;
}

@Component({
  selector: 'app-provider-reputation',
  standalone: true,
  imports: [
    CommonModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatProgressSpinnerModule, MatChipsModule, MatDividerModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Revenus & confiance</span>
          <h1>Réputation</h1>
          <p>Votre indice de confiance, calculé à partir de vos missions réelles.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
        </div>
      </header>

      <div class="bt-skeleton" *ngIf="loading" style="height: 180px; border-radius: 16px"></div>

      <div class="bt-panel" *ngIf="!loading && !score">
        <div class="bt-empty">
          <div class="bt-empty__icon"><mat-icon>workspace_premium</mat-icon></div>
          <strong>Pas encore de score</strong>
          <p>Votre réputation se construit dès votre première mission terminée.</p>
          <a class="bt-btn bt-btn--primary" routerLink="/provider/missions/available" style="margin-top: 8px">Trouver une mission</a>
        </div>
      </div>

      <ng-container *ngIf="!loading && score">
        <section class="bt-hero rep-hero">
          <div class="rep-hero__ring">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" class="track" />
              <circle cx="60" cy="60" r="52" class="value" [attr.stroke-dasharray]="ringDash(score.overall_score)" />
            </svg>
            <div class="rep-hero__score">
              <strong>{{ score.overall_score | number: '1.0-0' }}</strong>
              <span>/ 100</span>
            </div>
          </div>
          <div class="rep-hero__body">
            <span class="rep-level"><mat-icon>workspace_premium</mat-icon> Niveau {{ levelLabel(score.level) }}</span>
            <h2>Indice de confiance</h2>
            <p>Les clients voient ce score sur votre profil. Il évolue à chaque mission validée, avis reçu ou incident.</p>
            <div class="rep-hero__facts">
              <span><mat-icon>star</mat-icon> {{ score.average_rating | number: '1.1-1' }} / 5 · {{ score.rating_count }} avis</span>
              <span><mat-icon>schedule</mat-icon> {{ score.on_time_rate | number: '1.0-0' }} % à l'heure</span>
              <span><mat-icon>task_alt</mat-icon> {{ score.success_rate | number: '1.0-0' }} % de réussite</span>
            </div>
          </div>
        </section>

        <section class="bt-panel badge-progress" *ngIf="badge">
          <div class="badge-progress__head">
            <mat-icon>workspace_premium</mat-icon>
            <div>
              <strong>{{ badge.earned ? 'Vous avez le badge « Vérifié »' : 'Obtenir le badge « Vérifié »' }}</strong>
              <p>Il s'affiche sur votre profil et vous place plus haut dans les suggestions faites aux clients.</p>
            </div>
          </div>
          <ul>
            <li [class.ok]="badge.p.identity_verified">
              <mat-icon>{{ badge.p.identity_verified ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              Identité et téléphone vérifiés
            </li>
            <li [class.ok]="badge.p.missions_ok">
              <mat-icon>{{ badge.p.missions_ok ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              {{ badge.p.completed_missions }} / {{ badge.p.required_missions }} missions terminées
            </li>
            <li [class.ok]="badge.p.rating_ok">
              <mat-icon>{{ badge.p.rating_ok ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              Note moyenne {{ badge.p.avg_rating != null ? (badge.p.avg_rating | number:'1.1-1') : '—' }} / 5 (minimum {{ badge.p.required_rating }})
            </li>
            <li [class.ok]="badge.p.penalties_ok">
              <mat-icon>{{ badge.p.penalties_ok ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              Aucune sanction sur les {{ badge.p.penalty_window_days }} derniers jours
            </li>
          </ul>
        </section>

        <div class="bt-kpis">
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>inventory_2</mat-icon> Missions</div>
            <div class="bt-kpi__value">{{ score.total_missions }}</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>task_alt</mat-icon> Réussies</div>
            <div class="bt-kpi__value">{{ score.successful_missions }}</div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>star_outline</mat-icon> Note moyenne</div>
            <div class="bt-kpi__value">{{ score.average_rating | number: '1.1-1' }}<small>/5</small></div>
          </div>
          <div class="bt-kpi">
            <div class="bt-kpi__label"><mat-icon>gavel</mat-icon> Litiges</div>
            <div class="bt-kpi__value">{{ score.dispute_count }}</div>
          </div>
        </div>

        <div class="grid">
          <section class="bt-panel">
            <h3 class="bt-panel__title">Historique du score</h3>
            <ol class="bt-timeline" *ngIf="history.length; else noHistory">
              <li *ngFor="let h of history" [class.is-done]="h.change_amount >= 0" [class.is-danger]="h.change_amount < 0">
                <span class="bt-timeline__dot"><mat-icon>{{ h.change_amount >= 0 ? 'arrow_upward' : 'arrow_downward' }}</mat-icon></span>
                <div class="hist">
                  <div>
                    <strong>{{ h.description }}</strong>
                    <small>{{ h.created_at | date: 'd MMM y, HH:mm' }}<ng-container *ngIf="h.mission_title"> · {{ h.mission_title }}</ng-container></small>
                  </div>
                  <span class="delta" [class.is-up]="h.change_amount >= 0">{{ h.change_amount >= 0 ? '+' : '' }}{{ h.change_amount }}</span>
                </div>
              </li>
            </ol>
            <ng-template #noHistory><p class="muted">Aucun événement pour le moment.</p></ng-template>
          </section>

          <aside class="side">
            <section class="bt-panel" *ngIf="penalties.length">
              <h3 class="bt-panel__title">Pénalités</h3>
              <div class="penalty" *ngFor="let p of penalties">
                <span class="bt-badge bt-badge--danger is-plain">-{{ p.points_deducted }} pts</span>
                <div>
                  <strong>{{ p.penalty_type }}</strong>
                  <p>{{ p.description }}</p>
                  <small>{{ p.created_at | date: 'd MMM y' }}</small>
                </div>
              </div>
            </section>

            <section class="bt-panel">
              <h3 class="bt-panel__title">Comment progresser</h3>
              <ul class="tips">
                <li><mat-icon>schedule</mat-icon> Respectez les créneaux et échéances annoncés.</li>
                <li><mat-icon>add_a_photo</mat-icon> Ajoutez des preuves claires à chaque étape.</li>
                <li><mat-icon>chat_bubble_outline</mat-icon> Prévenez le client en cas d'imprévu.</li>
                <li><mat-icon>verified_user</mat-icon> Gardez votre identité et vos moyens de paiement à jour.</li>
              </ul>
            </section>
          </aside>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .badge-progress { margin: 16px 0; }
    .badge-progress__head { display: flex; gap: 12px; align-items: flex-start; }
    .badge-progress__head > mat-icon { color: #C98A00; font-size: 32px; width: 32px; height: 32px; }
    .badge-progress__head p { margin: 4px 0 0; color: #667085; font-size: 13px; }
    .badge-progress ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 6px; }
    .badge-progress li { display: flex; align-items: center; gap: 8px; color: #475467; font-size: 14px; }
    .badge-progress li mat-icon { font-size: 18px; width: 18px; height: 18px; color: #98A2B3; }
    .badge-progress li.ok mat-icon { color: #12B76A; }

    :host { display: block; }

    .rep-hero { display: flex; align-items: center; gap: 28px; flex-wrap: wrap; }
    .rep-hero__ring { position: relative; width: 132px; height: 132px; flex-shrink: 0; }
    .rep-hero__ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    .rep-hero__ring circle { fill: none; stroke-width: 10; }
    .rep-hero__ring .track { stroke: rgba(255, 255, 255, 0.12); }
    .rep-hero__ring .value { stroke: #7FA6FF; stroke-linecap: round; transition: stroke-dasharray 0.6s var(--bt-ease); }
    .rep-hero__score { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .rep-hero__score strong { font-size: 34px; font-weight: 650; letter-spacing: -0.03em; color: #fff; line-height: 1; }
    .rep-hero__score span { font-size: 12px; color: rgba(255, 255, 255, 0.6); margin-top: 2px; }

    .rep-hero__body { flex: 1; min-width: 240px; }
    .rep-hero__body h2 { margin: 8px 0 0; font-size: 20px; font-weight: 650; }
    .rep-hero__body p { margin: 4px 0 0; font-size: 13.5px; color: rgba(255, 255, 255, 0.7); max-width: 52ch; }
    .rep-level {
      display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px; border-radius: 999px;
      background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.16); font-size: 12px; font-weight: 600;
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: #FEC84B; }
    }
    .rep-hero__facts { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 14px; font-size: 13px; color: rgba(255, 255, 255, 0.85);
      span { display: inline-flex; align-items: center; gap: 6px; }
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #7FA6FF; } }

    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
    .side { display: flex; flex-direction: column; gap: 16px; }

    .hist { display: flex; justify-content: space-between; gap: 12px; }
    .delta { font-size: 13px; font-weight: 650; color: var(--bt-danger-strong); font-variant-numeric: tabular-nums; white-space: nowrap;
      &.is-up { color: var(--bt-success-strong); } }

    .penalty { display: flex; gap: 10px; padding: 10px 0; border-top: 1px solid var(--bt-border);
      &:first-of-type { border-top: none; padding-top: 0; }
      strong { display: block; font-size: 13.5px; color: var(--bt-ink); }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--bt-muted); }
      small { font-size: 11.5px; color: var(--bt-subtle); } }

    .tips { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px;
      li { display: flex; gap: 10px; font-size: 13px; line-height: 1.45; color: var(--bt-text); }
      mat-icon { font-size: 17px; width: 17px; height: 17px; color: var(--bt-blue); flex-shrink: 0; margin-top: 1px; } }

    .muted { margin: 0; font-size: 13px; color: var(--bt-muted); }

    @media (max-width: 1000px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class ProviderReputationComponent implements OnInit {
  private apiUrl = environment.apiUrl;
  score: ReputationScore | null = null;
  history: RepHistory[] = [];
  penalties: Penalty[] = [];
  loading = true;
  scoreId = '';

  constructor(private http: HttpClient) {}

  /** Avancement vers le badge « Vérifié » (champ verified_badge_progress de /users/me/). */
  badge: { earned: boolean; p: any } | null = null;

  ngOnInit(): void {
    this.load();
    this.http.get<any>(`${environment.apiUrl}/users/me/`, { headers: this.h() }).subscribe({
      next: (me) => {
        if (me?.verified_badge_progress) this.badge = { earned: !!me.verified_badge, p: me.verified_badge_progress };
      },
      error: () => {},
    });
  }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    this.http.get<any>(`${this.apiUrl}/reputation/scores/`, { headers: this.h() }).subscribe({
      next: (r) => {
        const list = Array.isArray(r) ? r : r?.results ?? [];
        if (list.length) {
          this.score = list[0];
          this.scoreId = list[0].id;
          this.loadHistory();
        }
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
    this.http.get<Penalty[]>(`${this.apiUrl}/reputation/penalties/`, { headers: this.h() }).subscribe({
      next: (p) => { this.penalties = (Array.isArray(p) ? p : (p as any)?.results ?? []) as Penalty[]; },
    });
  }

  loadHistory(): void {
    if (!this.scoreId) return;
    this.http.get<RepHistory[]>(`${this.apiUrl}/reputation/scores/${this.scoreId}/history/`, { headers: this.h() }).subscribe({
      next: (h) => { this.history = h; },
    });
  }

  ringDash(score: number): string {
    const c = 2 * Math.PI * 52;
    const pct = Math.max(0, Math.min(100, Number(score) || 0)) / 100;
    return `${pct * c} ${c}`;
  }

  levelLabel(level: string): string {
    const m: Record<string, string> = { bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine' };
    return m[level] || level;
  }
}

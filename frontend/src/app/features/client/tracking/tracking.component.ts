import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MissionService } from '../../../core/services/mission.service';
import { GpsTrackingComponent } from '../../../shared/components/gps-tracking/gps-tracking.component';
import { MissionThumbComponent } from '../../../shared/components/premium/premium.components';
import { statusMeta } from '../../../core/utils/category-visual';

interface MissionOption {
  id: string;
  title: string;
  status: string;
  category?: { name: string };
  delivery_address?: string;
  pickup_address?: string;
  provider?: { first_name: string; last_name: string };
}

@Component({
  selector: 'app-client-tracking',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, GpsTrackingComponent, MissionThumbComponent],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow"><span class="live-dot"></span> En direct</span>
          <h1>Suivi des missions</h1>
          <p>Position du prestataire, progression et trajet de vos missions acceptées ou en cours.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="loadMissions()" [disabled]="loading">
            <mat-icon>refresh</mat-icon> Actualiser
          </button>
        </div>
      </header>

      <div class="layout" *ngIf="!loading; else loadingTpl">
        <ng-container *ngIf="missions.length; else noMissions">
          <nav class="list" aria-label="Missions suivies">
            <button
              type="button"
              *ngFor="let m of missions"
              class="item"
              [class.is-active]="m.id === selectedMissionId"
              [attr.aria-current]="m.id === selectedMissionId ? 'true' : null"
              (click)="selectedMissionId = m.id"
            >
              <bt-mission-thumb [category]="m.category?.name" [title]="m.title" [size]="40"></bt-mission-thumb>
              <span class="item__body">
                <strong>{{ m.title }}</strong>
                <small *ngIf="m.provider">{{ m.provider.first_name }} {{ m.provider.last_name }}</small>
                <small *ngIf="!m.provider">Prestataire en attente</small>
              </span>
              <span class="bt-badge bt-badge--{{ meta(m.status).tone }}">{{ meta(m.status).label }}</span>
            </button>
          </nav>

          <section class="map" *ngIf="selectedMission as m">
            <div class="map__head">
              <div>
                <strong>{{ m.title }}</strong>
                <small *ngIf="m.pickup_address || m.delivery_address">
                  {{ m.pickup_address || '—' }} <mat-icon>arrow_forward</mat-icon> {{ m.delivery_address || '—' }}
                </small>
              </div>
              <a class="bt-btn bt-btn--sm" [routerLink]="['/client/missions', m.id]"><mat-icon>open_in_new</mat-icon> Détail</a>
            </div>
            <ng-container *ngFor="let id of [m.id]">
              <app-gps-tracking [missionId]="id"></app-gps-tracking>
            </ng-container>
          </section>
        </ng-container>
      </div>

      <ng-template #noMissions>
        <div class="bt-panel empty-wrap">
          <div class="bt-empty">
            <div class="bt-empty__icon"><mat-icon>near_me</mat-icon></div>
            <strong>Aucune mission à suivre</strong>
            <p>Le suivi en direct s'active dès qu'un prestataire accepte votre mission.</p>
            <a class="bt-btn" routerLink="/client/missions" style="margin-top: 8px">Voir mes missions</a>
          </div>
        </div>
      </ng-template>

      <ng-template #loadingTpl>
        <div class="layout">
          <div class="list">
            <div class="bt-skeleton" *ngFor="let i of [1, 2, 3]" style="height: 60px; border-radius: 12px"></div>
          </div>
          <div class="bt-skeleton" style="height: 420px; border-radius: 14px"></div>
        </div>
      </ng-template>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .live-dot {
      width: 7px; height: 7px; border-radius: 50%; background: var(--bt-success);
      box-shadow: 0 0 0 3px #D1FADF; display: inline-block;
    }

    .layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 20px; align-items: start; }

    .list { display: flex; flex-direction: column; gap: 8px; position: sticky; top: calc(var(--bt-topbar-h) + 16px); }

    .item {
      display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px; text-align: left;
      border-radius: 12px; border: 1px solid var(--bt-border); background: #fff; cursor: pointer; font: inherit;
      box-shadow: var(--bt-shadow-xs);
      transition: border-color var(--bt-fast) var(--bt-ease), box-shadow var(--bt-fast) var(--bt-ease);
      &:hover { border-color: var(--bt-border-strong); }
      &.is-active { border-color: var(--bt-blue); box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.12); }
      .bt-badge { flex-shrink: 0; }
    }
    .item__body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .item__body strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .item__body small { font-size: 12px; color: var(--bt-muted); }

    .map { min-width: 0; }
    .map__head {
      display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px;
      strong { display: block; font-size: 15px; font-weight: 600; color: var(--bt-ink); }
      small { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; color: var(--bt-muted); flex-wrap: wrap; }
      small mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }

    @media (max-width: 960px) {
      .layout { grid-template-columns: minmax(0, 1fr); }
      .list { position: static; flex-direction: row; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x mandatory; }
      .item { min-width: 260px; scroll-snap-align: start; }
    }
  `],
})
export class ClientTrackingComponent implements OnInit {
  missions: MissionOption[] = [];
  selectedMissionId = '';
  loading = true;

  get selectedMission(): MissionOption | undefined {
    return this.missions.find((m) => m.id === this.selectedMissionId);
  }

  constructor(private missionService: MissionService) {}

  ngOnInit(): void { this.loadMissions(); }

  loadMissions(): void {
    this.loading = true;
    this.missionService.getMyMissionsByStatuses(['accepted', 'in_progress'], 'client').subscribe({
      next: (list) => {
        this.missions = list as MissionOption[];
        if (!this.missions.some((m) => m.id === this.selectedMissionId)) {
          this.selectedMissionId = this.missions[0]?.id || '';
        }
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  meta(status: string) {
    return statusMeta(status);
  }
}

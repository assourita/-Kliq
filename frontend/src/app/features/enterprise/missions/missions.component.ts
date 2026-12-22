import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatBadgeModule } from '@angular/material/badge';
import {
  EnterpriseService,
  EnterpriseEmployee,
  EnterpriseTeam,
  EmployeeAssignment,
} from '../../../core/services/enterprise.service';
import { Mission, MissionService } from '../../../core/services/mission.service';
import { EnterpriseMissionsNavComponent } from '../enterprise-missions-nav.component';

@Component({
  selector: 'app-enterprise-missions',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatProgressSpinnerModule, MatProgressBarModule, MatSnackBarModule,
    MatBadgeModule,
    EnterpriseMissionsNavComponent,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Opérations</span>
          <h1>Missions</h1>
          <p>{{ missionTab === 'ordered' ? 'Missions que vous avez commandées' : 'Missions confiées à votre entreprise' }}</p>
        </div>
      </header>

      <app-enterprise-missions-nav [showRefresh]="true" (refresh)="load()" />

      <div class="stats-grid" *ngIf="!loading">
        <button type="button" class="stat-card" *ngFor="let stat of stats"
                [class.is-active]="activeFilter === stat.filter"
                [style.--tone]="stat.color" [style.--tone-bg]="stat.bg"
                (click)="activeFilter = stat.filter">
          <div class="stat-icon">
            <mat-icon>{{ stat.icon }}</mat-icon>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ stat.value }}</span>
            <span class="stat-label">{{ stat.label }}</span>
          </div>
        </button>
      </div>

      <div class="filters-bar" *ngIf="!loading && missions.length">
        <button
          class="filter-chip"
          *ngFor="let f of filters"
          [class.active]="activeFilter === f.id"
          (click)="activeFilter = f.id"
        >
          {{ f.label }}
          <span class="count" *ngIf="countByFilter(f.id)">{{ countByFilter(f.id) }}</span>
        </button>
      </div>

      <mat-progress-bar mode="indeterminate" *ngIf="loading"></mat-progress-bar>

      <mat-card class="assign-card" *ngIf="showAssignForm && missionTab === 'received'">
        <div class="assign-header">
          <mat-icon>groups</mat-icon>
          <h3>Affecter un employé ou une équipe</h3>
        </div>
        <div class="mode-toggle">
          <button type="button" [class.active]="assignMode === 'employee'" (click)="assignMode = 'employee'">Employé</button>
          <button type="button" [class.active]="assignMode === 'team'" (click)="assignMode = 'team'">Équipe</button>
        </div>
        <div class="form-grid">
          <select class="field" [(ngModel)]="assignForm.mission">
            <option value="">Choisir une mission</option>
            <option *ngFor="let m of assignableMissions" [value]="m.id">{{ m.title }} ({{ statusLabel(m.status) }})</option>
          </select>
          <ng-container *ngIf="assignMode === 'employee'">
            <select class="field" [(ngModel)]="assignForm.employee">
              <option value="">Choisir un employé</option>
              <option *ngFor="let e of employees" [value]="e.id">{{ e.first_name }} {{ e.last_name }}</option>
            </select>
            <label class="check"><input type="checkbox" [(ngModel)]="assignForm.is_lead" /> Chef de mission</label>
          </ng-container>
          <ng-container *ngIf="assignMode === 'team'">
            <select class="field" [(ngModel)]="assignForm.team" (ngModelChange)="onTeamPick($event)">
              <option value="">Choisir une équipe</option>
              <option *ngFor="let t of teams" [value]="t.id">{{ t.name }} ({{ t.members_count || t.members?.length || 0 }})</option>
            </select>
            <select class="field" [(ngModel)]="assignForm.lead_employee">
              <option value="">Chef (défaut : manager équipe)</option>
              <option *ngFor="let m of selectedTeamMembers" [value]="m.employee_id">{{ m.first_name }} {{ m.last_name }}</option>
            </select>
          </ng-container>
          <input class="field" [(ngModel)]="assignForm.notes" placeholder="Notes (optionnel)" />
        </div>
        <div class="form-actions">
          <button mat-button (click)="showAssignForm = false">Annuler</button>
          <button mat-flat-button color="primary" (click)="createAssignment()" [disabled]="assigning">
            {{ assigning ? 'Affectation...' : 'Confirmer l\'affectation' }}
          </button>
        </div>
      </mat-card>

      <div class="toolbar" *ngIf="!loading && missionTab === 'received'">
        <button mat-stroked-button (click)="showAssignForm = !showAssignForm" [disabled]="!assignableMissions.length || (!employees.length && !teams.length)">
          <mat-icon>person_add</mat-icon>
          Affecter employé / équipe
        </button>
      </div>

      <section class="missions-section" *ngIf="!loading">
        <h2 class="section-title">
          {{ missionTab === 'ordered' ? 'Missions commandées' : 'Missions reçues' }}
          <span class="section-count">{{ filteredMissions.length }}</span>
        </h2>

        <div class="missions-list" *ngIf="filteredMissions.length; else emptyMissions">
          <article *ngFor="let m of filteredMissions" [class]="'mission-card tone-' + statusTone(m.status)"
                   tabindex="0" (click)="openMission(m)" (keydown.enter)="openMission(m)">
            <div class="mc-top">
              <span class="status-badge">
                <mat-icon>{{ statusIcon(m.status) }}</mat-icon>
                {{ statusLabel(m.status) }}
              </span>
              <span class="tag" *ngIf="m.category?.name"><mat-icon>sell</mat-icon>{{ m.category?.name }}</span>
              <span class="tag apps" *ngIf="missionTab === 'ordered' && m.application_count">
                <mat-icon>group</mat-icon>
                {{ m.application_count }} candidat{{ m.application_count > 1 ? 's' : '' }}
              </span>
              <span class="mc-created"><mat-icon>schedule</mat-icon>Créée le {{ m.created_at | date:'dd/MM/yyyy' }}</span>
            </div>

            <div class="card-body">
              <div class="card-main">
                <h3>{{ m.title }}</h3>
                <p class="desc" *ngIf="m.description">
                  {{ m.description | slice:0:160 }}{{ (m.description.length || 0) > 160 ? '…' : '' }}
                </p>

                <div class="route" *ngIf="m.pickup_address || m.delivery_address">
                  <div class="route-line" *ngIf="m.pickup_address">
                    <span class="dot pickup"></span>
                    <small>Départ</small>
                    <span class="addr">{{ m.pickup_address }}</span>
                  </div>
                  <div class="route-line" *ngIf="m.delivery_address">
                    <span class="dot delivery"></span>
                    <small>Arrivée</small>
                    <span class="addr">{{ m.delivery_address }}</span>
                  </div>
                </div>
              </div>

              <div class="card-meta">
                <div class="budget-box">
                  <span class="budget-label">Budget</span>
                  <span class="amount">{{ m.budget | number:'1.0-0' }} <em>{{ m.currency || 'XOF' }}</em></span>
                </div>
                <div class="meta-line" *ngIf="m.deadline">
                  <mat-icon>event</mat-icon>
                  <span>Échéance {{ m.deadline | date:'dd MMM yyyy, HH:mm' }}</span>
                </div>
                <div class="meta-line client" *ngIf="missionTab === 'received' && m.client">
                  <mat-icon>person</mat-icon>
                  <span>{{ m.client.first_name }} {{ m.client.last_name }}</span>
                </div>
              </div>
            </div>

            <div class="card-footer">
              <div class="footer-left">
                <ng-container *ngIf="missionTab === 'ordered'">
                  <div class="counterparty" *ngIf="m.provider; else noProvider">
                    <span class="cp-avatar">{{ initials(m.provider.first_name, m.provider.last_name) }}</span>
                    <span class="cp-text"><small>Prestataire</small>{{ m.provider.first_name }} {{ m.provider.last_name }}</span>
                  </div>
                  <ng-template #noProvider>
                    <div class="counterparty pending">
                      <span class="cp-avatar"><mat-icon>hourglass_empty</mat-icon></span>
                      <span class="cp-text"><small>Prestataire</small>En attente d'attribution</span>
                    </div>
                  </ng-template>
                </ng-container>
                <ng-container *ngIf="missionTab === 'received'">
                  <div class="counterparty ok" *ngIf="paymentDirect">
                    <span class="cp-avatar"><mat-icon>handshake</mat-icon></span>
                    <span class="cp-text"><small>Paiement</small>Direct, par le client</span>
                  </div>
                  <div class="counterparty ok" *ngIf="!paymentDirect && m.deposit_paid; else depositPending">
                    <span class="cp-avatar"><mat-icon>verified</mat-icon></span>
                    <span class="cp-text"><small>Caution</small>Versée</span>
                  </div>
                  <ng-template #depositPending>
                    <div class="counterparty warn" *ngIf="!paymentDirect">
                      <span class="cp-avatar"><mat-icon>warning</mat-icon></span>
                      <span class="cp-text"><small>Caution</small>À verser</span>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
              <button class="mc-open" type="button" (click)="openMission(m, $event)">
                Voir la mission
                <mat-icon>arrow_forward</mat-icon>
              </button>
            </div>
          </article>
        </div>

        <ng-template #emptyMissions>
          <div class="empty-state">
            <mat-icon>assignment</mat-icon>
            <h3>Aucune mission</h3>
            <p *ngIf="missionTab === 'ordered'">Publiez une mission pour trouver un prestataire ou une entreprise.</p>
            <p *ngIf="missionTab === 'received'">Postulez aux missions ou acceptez une sollicitation pour commencer.</p>
            <a mat-flat-button color="primary" routerLink="/enterprise/missions/create" *ngIf="missionTab === 'ordered'">
              <mat-icon>add</mat-icon>
              Créer une mission
            </a>
          </div>
        </ng-template>
      </section>

      <section class="assignments-section" *ngIf="!loading && missionTab === 'received'">
        <h2 class="section-title">
          Affectations employés
          <span class="section-count">{{ assignments.length }}</span>
        </h2>

        <div class="assignments-grid" *ngIf="assignments.length; else emptyAssignments">
          <article class="assignment-card" *ngFor="let a of assignments">
            <div class="assignment-top">
              <mat-icon class="assignment-icon">badge</mat-icon>
              <div>
                <h4>{{ a.mission_title || ('Mission ' + (a.mission | slice:0:8)) }}</h4>
                <span class="assignment-employee">{{ a.employee_name || 'Employé non assigné' }}</span>
              </div>
              <span class="assignment-status" [class]="'st-' + a.assignment_status">
                {{ assignmentLabel(a.assignment_status) }}
              </span>
            </div>
            <div class="assignment-footer">
              <span class="assignment-date">
                <mat-icon>calendar_today</mat-icon>
                {{ a.assigned_at | date:'dd MMM yyyy HH:mm' }}
              </span>
              <button
                mat-flat-button
                color="primary"
                *ngIf="a.assignment_status === 'pending'"
                (click)="acceptAssignment(a.id)"
              >
                Confirmer
              </button>
            </div>
          </article>
        </div>

        <ng-template #emptyAssignments>
          <p class="empty-inline">Aucune affectation en cours</p>
        </ng-template>
      </section>
    </div>
  `,
  styles: [`
    :host {
      --ink: #0B1B3F;
      --accent: #2F6BFF;
      --muted: #64748b;
      --line: rgba(11, 27, 63, 0.08);
    }
    .bt-page { gap: 16px; }

    /* Statistiques = filtres */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .stat-card {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
      border-radius: 16px;
      border: 1px solid var(--line);
      background: #fff;
      font: inherit;
      text-align: left;
      cursor: pointer;
      box-shadow: 0 10px 24px -22px rgba(11, 27, 63, 0.45);
      transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
      &::after {
        content: '';
        position: absolute;
        right: -26px; top: -26px;
        width: 84px; height: 84px;
        border-radius: 50%;
        background: var(--tone-bg);
        opacity: 0.7;
        transition: transform 0.25s;
      }
      &:hover { transform: translateY(-2px); box-shadow: 0 16px 30px -22px rgba(11, 27, 63, 0.5); }
      &:hover::after { transform: scale(1.15); }
      &:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.22); }
      &.is-active { border-color: var(--tone); box-shadow: 0 0 0 1px var(--tone), 0 16px 30px -24px var(--tone); }
    }
    .stat-icon {
      position: relative;
      z-index: 1;
      width: 44px; height: 44px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      background: var(--tone-bg);
      mat-icon { font-size: 22px; width: 22px; height: 22px; color: var(--tone); }
    }
    .stat-info { position: relative; z-index: 1; min-width: 0; }
    .stat-value { display: block; font-size: 24px; font-weight: 800; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
    .stat-label { font-size: 12.5px; color: var(--muted); }

    /* Filtres */
    .filters-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .filter-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: #fff;
      font: inherit; font-size: 13px; font-weight: 600;
      color: var(--muted);
      cursor: pointer;
      transition: all 0.18s;
      &:hover { border-color: rgba(47, 107, 255, 0.4); color: var(--accent); }
      &.active { background: var(--ink); color: #fff; border-color: var(--ink); }
      .count { background: rgba(11, 27, 63, 0.08); padding: 1px 7px; border-radius: 999px; font-size: 11px; }
      &.active .count { background: rgba(255, 255, 255, 0.2); }
    }

    /* Formulaire d'affectation */
    .assign-card {
      padding: 20px;
      margin-bottom: 16px;
      border-radius: 16px;
      border: 1px solid rgba(47, 107, 255, 0.18);
      background: linear-gradient(180deg, #F5F8FF, #fff 70%);
      .assign-header {
        display: flex; align-items: center; gap: 10px; margin-bottom: 14px;
        h3 { margin: 0; font-size: 16px; font-weight: 700; color: var(--ink); }
        mat-icon { color: var(--accent); }
      }
    }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-bottom: 12px; }
    .field {
      height: 42px;
      padding: 0 12px;
      border: 1px solid rgba(11, 27, 63, 0.14);
      border-radius: 12px;
      font: inherit; font-size: 14px;
      background: #fff;
      &:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.15); }
    }
    .form-actions, .toolbar { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 16px; }
    .toolbar { justify-content: flex-start; }
    .mode-toggle {
      display: flex; gap: 8px; margin-bottom: 12px;
      button {
        border: 1px solid var(--line); background: #fff; border-radius: 999px;
        padding: 6px 14px; font: inherit; font-weight: 600; cursor: pointer; color: var(--muted);
        &.active { background: #EEF3FF; border-color: #C9D8FF; color: #163FB0; }
      }
    }
    .check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #475569; }

    /* Titres de section */
    .section-title {
      display: flex; align-items: center; gap: 8px;
      margin: 0 0 14px;
      font-size: 17px; font-weight: 750; color: var(--ink); letter-spacing: -0.01em;
    }
    .section-count {
      font-size: 12px; font-weight: 700;
      background: #EEF3FF; color: var(--accent);
      padding: 2px 10px; border-radius: 999px;
    }

    /* Cartes mission */
    .missions-list { display: flex; flex-direction: column; gap: 14px; }
    .mission-card {
      --tone: #F79009; --tone-bg: #FFF6E8; --tone-ink: #93370D;
      position: relative;
      overflow: hidden;
      padding: 18px 22px 0 26px;
      border-radius: 18px;
      border: 1px solid var(--line);
      background: #fff;
      cursor: pointer;
      box-shadow: 0 12px 26px -24px rgba(11, 27, 63, 0.5);
      transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
      &::before {
        content: '';
        position: absolute;
        left: 0; top: 0; bottom: 0;
        width: 5px;
        background: var(--tone);
      }
      &:hover {
        transform: translateY(-2px);
        border-color: rgba(47, 107, 255, 0.22);
        box-shadow: 0 20px 36px -26px rgba(11, 27, 63, 0.55);
      }
      &:hover .mc-open { background: var(--accent); color: #fff; border-color: var(--accent); }
      &:hover .mc-open mat-icon { transform: translateX(3px); }
      &:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.22); }
      &.tone-active { --tone: #7A5AF8; --tone-bg: #F4F1FF; --tone-ink: #4A1FB8; }
      &.tone-success { --tone: #12B76A; --tone-bg: #ECFDF3; --tone-ink: #05603A; }
      &.tone-danger { --tone: #F04438; --tone-bg: #FEF3F2; --tone-ink: #912018; }
      &.tone-muted { --tone: #98A2B3; --tone-bg: #F2F4F7; --tone-ink: #475467; }
    }
    .mc-top {
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
      margin-bottom: 12px;
    }
    .status-badge {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11.5px; font-weight: 700;
      background: var(--tone-bg); color: var(--tone-ink);
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
    .tag {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11.5px; font-weight: 600;
      background: #F3F5F9; color: #344054;
      mat-icon { font-size: 13px; width: 13px; height: 13px; color: #98A2B3; }
      &.apps { background: #EEF3FF; color: #163FB0; mat-icon { color: var(--accent); } }
    }
    .mc-created {
      margin-left: auto;
      display: inline-flex; align-items: center; gap: 4px;
      font-size: 12px; color: #98A2B3;
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }

    .card-body { display: flex; gap: 24px; padding: 0; }
    .card-main { flex: 1; min-width: 0; }
    .card-main h3 {
      margin: 0 0 6px;
      font-size: 18px; font-weight: 750; letter-spacing: -0.015em;
      color: var(--ink);
      text-align: left;
    }
    .desc {
      margin: 0 0 14px;
      color: var(--muted);
      font-size: 14px; line-height: 1.55;
      text-align: left;
    }
    .route {
      position: relative;
      display: grid; gap: 10px;
      padding: 12px 14px;
      border-radius: 14px;
      background: #F7F8FA;
      border: 1px solid var(--line);
    }
    .route-line {
      position: relative;
      display: grid;
      grid-template-columns: 10px 52px minmax(0, 1fr);
      align-items: center;
      gap: 8px;
      font-size: 13px; color: #344054;
      text-align: left;
      small { font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #98A2B3; }
      .addr { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    }
    .route-line + .route-line::before {
      content: '';
      position: absolute;
      left: 4px; top: -16px;
      height: 20px;
      border-left: 2px dashed #C9D3E6;
    }
    .dot {
      width: 10px; height: 10px; border-radius: 50%;
      &.pickup { background: #fff; border: 3px solid var(--accent); box-sizing: border-box; }
      &.delivery { background: var(--ink); }
    }

    .card-meta {
      display: flex; flex-direction: column; gap: 10px;
      min-width: 190px;
      align-items: stretch;
    }
    .budget-box {
      display: flex; flex-direction: column; gap: 2px;
      padding: 14px 16px;
      border-radius: 14px;
      background: linear-gradient(135deg, #13254D, #0B1B3F);
      color: #fff;
      box-shadow: 0 14px 26px -20px rgba(11, 27, 63, 0.8);
      .budget-label { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #8FB0FF; }
      .amount { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
      em { font-style: normal; font-size: 12px; font-weight: 700; color: rgba(255, 255, 255, 0.7); }
    }
    .meta-line {
      display: flex; align-items: center; gap: 6px;
      font-size: 12.5px; color: var(--muted);
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: #98A2B3; }
      &.client { color: #344054; font-weight: 600; }
    }

    .card-footer {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      margin: 16px -22px 0 -26px;
      padding: 12px 22px 12px 26px;
      border-top: 1px dashed rgba(11, 27, 63, 0.1);
      background: #FBFCFE;
    }
    .counterparty {
      display: flex; align-items: center; gap: 10px;
      --cp: var(--accent); --cp-bg: #EEF3FF;
      &.pending { --cp: #F79009; --cp-bg: #FFF6E8; }
      &.ok { --cp: #12B76A; --cp-bg: #ECFDF3; }
      &.warn { --cp: #F04438; --cp-bg: #FEF3F2; }
    }
    .cp-avatar {
      width: 34px; height: 34px; border-radius: 50%;
      display: inline-flex; align-items: center; justify-content: center;
      background: var(--cp-bg); color: var(--cp);
      font-size: 12.5px; font-weight: 800;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }
    .cp-text {
      display: flex; flex-direction: column;
      font-size: 13.5px; font-weight: 650; color: var(--ink);
      small { font-size: 11px; font-weight: 600; color: #98A2B3; }
    }
    .mc-open {
      display: inline-flex; align-items: center; gap: 6px;
      height: 36px; padding: 0 14px;
      border-radius: 999px;
      border: 1px solid rgba(47, 107, 255, 0.3);
      background: #fff; color: var(--accent);
      font: inherit; font-size: 13px; font-weight: 650;
      cursor: pointer;
      transition: background 0.18s, color 0.18s, border-color 0.18s;
      mat-icon { font-size: 16px; width: 16px; height: 16px; transition: transform 0.18s; }
    }

    /* Affectations */
    .assignments-section { margin-top: 32px; }
    .assignments-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }
    .assignment-card {
      padding: 16px 18px;
      border-radius: 16px;
      border: 1px solid var(--line);
      background: #fff;
      box-shadow: 0 10px 24px -22px rgba(11, 27, 63, 0.45);
      transition: transform 0.18s, box-shadow 0.18s;
      &:hover { transform: translateY(-2px); box-shadow: 0 16px 30px -22px rgba(11, 27, 63, 0.5); }
    }
    .assignment-top { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .assignment-icon {
      flex-shrink: 0;
      width: 38px !important; height: 38px !important;
      padding: 9px; box-sizing: border-box;
      border-radius: 10px;
      background: #EEF3FF; color: var(--accent);
      font-size: 20px;
    }
    .assignment-top h4 { margin: 0 0 4px; font-size: 14px; font-weight: 700; color: var(--ink); text-align: left; }
    .assignment-employee { font-size: 12.5px; color: var(--muted); }
    .assignment-status {
      margin-left: auto;
      font-size: 11px; font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      white-space: nowrap;
      &.st-pending { background: #FFF6E8; color: #93370D; }
      &.st-accepted { background: #ECFDF3; color: #05603A; }
      &.st-rejected { background: #FEF3F2; color: #912018; }
      &.st-completed { background: #EEF3FF; color: #163FB0; }
    }
    .assignment-footer {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding-top: 12px;
      border-top: 1px dashed rgba(11, 27, 63, 0.1);
    }
    .assignment-date {
      display: flex; align-items: center; gap: 4px;
      font-size: 12px; color: #98A2B3;
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }

    /* États vides */
    .empty-state {
      text-align: center;
      padding: 56px 24px;
      border-radius: 18px;
      border: 1px dashed rgba(47, 107, 255, 0.3);
      background: radial-gradient(420px 160px at 50% 0%, rgba(47, 107, 255, 0.08), transparent 70%), #fff;
      mat-icon {
        font-size: 30px; width: 64px; height: 64px;
        display: inline-flex !important; align-items: center; justify-content: center;
        border-radius: 18px;
        background: #EEF3FF; color: var(--accent);
        margin-bottom: 14px;
      }
      a mat-icon { width: auto; height: auto; font-size: 18px; background: none; color: inherit; margin: 0; }
      h3 { margin: 0 0 8px; font-size: 18px; font-weight: 750; color: var(--ink); }
      p { margin: 0 0 20px; color: var(--muted); font-size: 14px; }
    }
    .empty-inline {
      text-align: center; color: #98A2B3; padding: 22px; font-size: 14px;
      border: 1px dashed var(--line); border-radius: 14px; background: #fff;
    }

    @media (max-width: 900px) {
      .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .card-body { flex-direction: column; gap: 14px; }
      .card-meta { min-width: 0; }
      .form-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 480px) {
      .bt-page { gap: 12px; }
      .mission-card { padding: 16px 16px 0 20px; }
      .card-footer { margin: 14px -16px 0 -20px; padding: 12px 16px 12px 20px; }
      .mc-created { margin-left: 0; width: 100%; }
      .mc-open span, .mc-open { padding: 0 12px; }
      .stat-card { padding: 12px; gap: 10px; }
      .stat-icon { width: 36px; height: 36px; }
      .stat-value { font-size: 20px; }
    }
  `]
})
export class EnterpriseMissionsComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  missions: Mission[] = [];
  assignments: EmployeeAssignment[] = [];
  employees: EnterpriseEmployee[] = [];
  teams: EnterpriseTeam[] = [];
  loading = true;
  missionTab: 'ordered' | 'received' = 'ordered';
  activeFilter = 'all';
  showAssignForm = false;
  assigning = false;
  assignMode: 'employee' | 'team' = 'employee';
  assignForm = { mission: '', employee: '', team: '', lead_employee: '', notes: '', is_lead: true };
  selectedTeamMembers: { employee_id: string; first_name: string; last_name: string }[] = [];

  stats = [
    { icon: 'assignment', label: 'Toutes les missions', value: 0, color: '#2F6BFF', bg: '#EEF3FF', filter: 'all' },
    { icon: 'directions_run', label: 'En cours', value: 0, color: '#7A5AF8', bg: '#F4F1FF', filter: 'active' },
    { icon: 'hourglass_empty', label: 'En attente', value: 0, color: '#F79009', bg: '#FFF6E8', filter: 'pending' },
    { icon: 'check_circle', label: 'Terminées', value: 0, color: '#12B76A', bg: '#ECFDF3', filter: 'completed' },
  ];

  filters = [
    { id: 'all', label: 'Toutes' },
    { id: 'active', label: 'En cours' },
    { id: 'pending', label: 'En attente' },
    { id: 'completed', label: 'Terminées' },
  ];

  constructor(
    private enterpriseService: EnterpriseService,
    private missionService: MissionService,
    private snack: MatSnackBar,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const tab = params.get('tab');
      this.missionTab = tab === 'received' ? 'received' : 'ordered';
      this.activeFilter = 'all';
      this.load();
    });
  }

  countByFilter(id: string): number {
    return this.filterMissions(id).length;
  }

  private filterMissions(id: string): Mission[] {
    switch (id) {
      case 'active':
        return this.missions.filter(m => ['accepted', 'in_progress', 'submitted'].includes(m.status));
      case 'pending':
        return this.missions.filter(m => ['draft', 'pending', 'funded'].includes(m.status));
      case 'completed':
        return this.missions.filter(m => m.status === 'completed');
      default:
        return this.missions;
    }
  }

  get filteredMissions(): Mission[] {
    return this.filterMissions(this.activeFilter);
  }

  get assignableMissions(): Mission[] {
    return this.missions.filter(
      (m) => m.deposit_paid && ['accepted', 'in_progress'].includes(m.status),
    );
  }

  load(): void {
    this.loading = true;
    const scope = this.missionTab === 'received' ? 'received' as const : undefined;
    this.missionService.getMyMissions('enterprise', scope).subscribe({
      next: (m) => {
        this.missions = m;
        this.updateStats();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Erreur chargement missions', 'Fermer', { duration: 3000 });
      },
    });
    this.enterpriseService.getEmployees().subscribe({
      next: (e) => { this.employees = e.filter((x) => x.is_active); },
    });
    this.enterpriseService.getTeams().subscribe({
      next: (t) => { this.teams = (t || []).filter((x) => x.is_active !== false); },
    });
    if (this.missionTab === 'received') {
      this.enterpriseService.getAssignments().subscribe({
        next: (a) => { this.assignments = a; },
      });
    } else {
      this.assignments = [];
    }
  }

  onTeamPick(teamId: string): void {
    const team = this.teams.find((t) => t.id === teamId);
    this.selectedTeamMembers = (team?.members || []).map((m) => ({
      employee_id: m.employee_id,
      first_name: m.first_name,
      last_name: m.last_name,
    }));
    if (team?.manager) {
      this.assignForm.lead_employee = String(team.manager);
    }
  }

  updateStats(): void {
    this.stats[0].value = this.missions.length;
    this.stats[1].value = this.missions.filter(m =>
      ['accepted', 'in_progress', 'submitted'].includes(m.status)
    ).length;
    this.stats[2].value = this.missions.filter(m =>
      ['draft', 'pending', 'funded'].includes(m.status)
    ).length;
    this.stats[3].value = this.missions.filter(m => m.status === 'completed').length;
  }

  openMission(m: Mission, event?: Event): void {
    event?.stopPropagation();
    if (this.missionTab === 'received') {
      this.router.navigate(['/enterprise/missions/received', m.id]);
    } else {
      this.router.navigate(['/enterprise/missions', m.id]);
    }
  }

  createAssignment(): void {
    if (!this.assignForm.mission) {
      this.snack.open('Sélectionnez une mission', 'Fermer', { duration: 3000 });
      return;
    }
    if (this.assignMode === 'employee' && !this.assignForm.employee) {
      this.snack.open('Sélectionnez un employé', 'Fermer', { duration: 3000 });
      return;
    }
    if (this.assignMode === 'team' && !this.assignForm.team) {
      this.snack.open('Sélectionnez une équipe', 'Fermer', { duration: 3000 });
      return;
    }
    this.assigning = true;
    const payload = this.assignMode === 'team'
      ? {
          mission: this.assignForm.mission,
          team: this.assignForm.team,
          lead_employee: this.assignForm.lead_employee || undefined,
          notes: this.assignForm.notes,
        }
      : {
          mission: this.assignForm.mission,
          employee: this.assignForm.employee,
          is_lead: this.assignForm.is_lead,
          notes: this.assignForm.notes,
        };
    this.enterpriseService.createAssignment(payload).subscribe({
      next: () => {
        this.assigning = false;
        this.showAssignForm = false;
        this.assignForm = { mission: '', employee: '', team: '', lead_employee: '', notes: '', is_lead: true };
        this.snack.open(
          this.assignMode === 'team' ? 'Équipe affectée à la mission' : 'Employé affecté à la mission',
          'Fermer',
          { duration: 3000 },
        );
        this.load();
      },
      error: (err) => {
        this.assigning = false;
        this.snack.open(err.error?.detail || 'Erreur affectation', 'Fermer', { duration: 4000 });
      },
    });
  }

  acceptAssignment(id: string): void {
    this.enterpriseService.acceptAssignment(id).subscribe({
      next: () => {
        this.snack.open('Affectation confirmée', 'Fermer', { duration: 2000 });
        this.load();
      },
      error: () => this.snack.open('Erreur', 'Fermer', { duration: 3000 }),
    });
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      draft: 'Brouillon', pending: 'En attente', funded: 'Financée',
      accepted: 'Acceptée', in_progress: 'En cours', submitted: 'Soumise',
      completed: 'Terminée', cancelled: 'Annulée', disputed: 'Litige',
    };
    return m[s] || s;
  }

  statusIcon(s: string): string {
    const m: Record<string, string> = {
      draft: 'edit_note', pending: 'hourglass_empty', funded: 'account_balance_wallet',
      accepted: 'handshake', in_progress: 'directions_run', submitted: 'upload_file',
      completed: 'check_circle', cancelled: 'cancel', disputed: 'gavel',
    };
    return m[s] || 'info';
  }

  statusTone(s: string): string {
    if (s === 'completed') return 'success';
    if (['accepted', 'in_progress', 'submitted'].includes(s)) return 'active';
    if (['cancelled', 'disputed'].includes(s)) return 'danger';
    if (s === 'draft') return 'muted';
    return 'pending';
  }

  initials(first?: string, last?: string): string {
    return `${(first || '').charAt(0)}${(last || '').charAt(0)}`.toUpperCase() || '?';
  }

  assignmentLabel(s: string): string {
    const m: Record<string, string> = {
      pending: 'En attente', accepted: 'Confirmée', rejected: 'Refusée', completed: 'Terminée',
    };
    return m[s] || s;
  }
}

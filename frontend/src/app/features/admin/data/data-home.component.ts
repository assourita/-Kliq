import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AdminAppGroup, AdminDataService } from '../../../core/services/admin-data.service';

/** Catalogue de tous les modèles de l'admin Django (équivalent de la page d'accueil /admin/). */
@Component({
  selector: 'app-admin-data-home',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MatIconModule],
  template: `
    <div class="bt-page dh">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Administration</span>
          <h1>Base de données</h1>
          <p>Toutes les tables gérées par l'admin Django, avec les mêmes droits : consulter, ajouter, modifier, supprimer et actions groupées.</p>
        </div>
        <div class="bt-page-head__actions">
          <label class="bt-search">
            <mat-icon>search</mat-icon>
            <input type="search" [(ngModel)]="filter" placeholder="Rechercher une table…" aria-label="Rechercher une table">
          </label>
        </div>
      </header>

      <div class="bt-panel" *ngIf="loading">
        <div class="bt-skeleton dh-skel" *ngFor="let i of [1,2,3,4]"></div>
      </div>

      <div class="bt-panel bt-empty" *ngIf="error">
        <mat-icon>lock</mat-icon>
        <strong>Accès impossible</strong>
        <p>{{ error }}</p>
      </div>

      <div class="dh-grid" *ngIf="!loading && !error">
        <section class="bt-panel dh-app" *ngFor="let app of visibleApps()">
          <h2 class="dh-app__title">{{ app.name }}</h2>
          <ul>
            <li *ngFor="let m of app.models">
              <a class="dh-model" [routerLink]="['/admin/data', m.app_label, m.model_name]">
                <span class="dh-model__name">{{ m.name }}</span>
                <span class="dh-model__perms">
                  <mat-icon *ngIf="m.perms.add" title="Ajout autorisé">add</mat-icon>
                  <mat-icon *ngIf="m.perms.change" title="Modification autorisée">edit</mat-icon>
                  <mat-icon *ngIf="!m.perms.change" title="Lecture seule">visibility</mat-icon>
                  <mat-icon *ngIf="m.perms.delete" title="Suppression autorisée">delete_outline</mat-icon>
                </span>
              </a>
            </li>
          </ul>
        </section>
        <p class="dh-none" *ngIf="!visibleApps().length">Aucune table ne correspond à « {{ filter }} ».</p>
      </div>
    </div>
  `,
  styles: [`
    .dh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; align-items: start; }
    .dh-app__title { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: var(--bt-muted); margin: 0 0 8px; }
    .dh-app ul { list-style: none; margin: 0; padding: 0; }
    .dh-model { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; margin: 0 -10px;
      border-radius: 8px; color: var(--bt-ink); text-decoration: none; font-weight: 500; }
    .dh-model:hover { background: var(--bt-surface-sunken); }
    .dh-model__perms { display: inline-flex; gap: 2px; color: var(--bt-subtle); }
    .dh-model__perms mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .dh-skel { height: 18px; margin: 10px 0; }
    .dh-none { color: var(--bt-muted); }
  `],
})
export class AdminDataHomeComponent implements OnInit {
  apps: AdminAppGroup[] = [];
  loading = true;
  error = '';
  filter = '';

  constructor(private api: AdminDataService) {}

  ngOnInit(): void {
    this.api.models().subscribe({
      next: (apps) => { this.apps = apps; this.loading = false; },
      error: (err) => {
        this.loading = false;
        this.error = err?.status === 403
          ? 'Votre compte doit être « staff » dans l\'admin Django pour accéder aux données.'
          : 'Impossible de charger la liste des tables.';
      },
    });
  }

  visibleApps(): AdminAppGroup[] {
    const q = this.filter.trim().toLowerCase();
    if (!q) return this.apps;
    return this.apps
      .map((a) => ({
        ...a,
        models: a.name.toLowerCase().includes(q)
          ? a.models
          : a.models.filter((m) => m.name.toLowerCase().includes(q) || m.key.includes(q)),
      }))
      .filter((a) => a.models.length);
  }
}

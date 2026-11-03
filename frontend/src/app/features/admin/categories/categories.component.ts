import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  description?: string;
  order: number;
  is_active: boolean;
  mission_count?: number;
}

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatSlideToggleModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Catalogue</span>
          <h1>Catégories de missions</h1>
          <p>Catégories proposées aux clients lors de la publication et aux prestataires dans le marché des missions.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn bt-btn--primary" (click)="startCreate()" *ngIf="!editing"><mat-icon>add</mat-icon> Nouvelle catégorie</button>
        </div>
      </header>

      <section class="bt-panel ct-form" *ngIf="editing">
        <div class="ct-form__head">
          <h2>{{ form.slug ? 'Modifier la catégorie' : 'Nouvelle catégorie' }}</h2>
          <button type="button" class="ct-close" (click)="cancelEdit()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
        </div>
        <div class="ct-grid">
          <label class="ct-f">
            <span>Nom</span>
            <input class="ct-input" [(ngModel)]="form.name" placeholder="Ex. Ménage" />
          </label>
          <label class="ct-f">
            <span>Icône <em>(nom Material Symbols)</em></span>
            <div class="ct-icon-field">
              <span class="ct-ico"><mat-icon>{{ form.icon || 'category' }}</mat-icon></span>
              <input class="ct-input" [(ngModel)]="form.icon" placeholder="cleaning_services" />
            </div>
          </label>
          <label class="ct-f is-wide">
            <span>Description</span>
            <textarea class="ct-input" rows="2" [(ngModel)]="form.description" placeholder="Ce que couvre cette catégorie"></textarea>
          </label>
          <label class="ct-f">
            <span>Ordre d'affichage</span>
            <input class="ct-input" type="number" [(ngModel)]="form.order" />
          </label>
          <div class="ct-f ct-toggle">
            <span>Visibilité</span>
            <mat-slide-toggle [(ngModel)]="form.is_active" color="primary">{{ form.is_active ? 'Visible' : 'Masquée' }}</mat-slide-toggle>
          </div>
        </div>
        <div class="ct-form__foot">
          <button type="button" class="bt-btn" (click)="cancelEdit()">Annuler</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="save()" [disabled]="saving || !form.name">
            <mat-icon>check</mat-icon> {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </section>

      <div class="bt-table-wrap" *ngIf="loading">
        <div class="ct-skel" *ngFor="let i of [1,2,3,4]">
          <div class="bt-skeleton ct-skel__ico"></div>
          <div class="ct-skel__lines"><div class="bt-skeleton"></div><div class="bt-skeleton"></div></div>
        </div>
      </div>

      <ng-container *ngIf="!loading">
        <div class="bt-table-wrap" *ngIf="categories.length; else empty">
          <table class="bt-table">
            <thead>
              <tr>
                <th>Catégorie</th>
                <th>Identifiant</th>
                <th class="is-num">Missions</th>
                <th class="is-num">Ordre</th>
                <th>Visibilité</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of categories" [class.is-off]="!c.is_active">
                <td>
                  <div class="ct-who">
                    <span class="ct-ico"><mat-icon>{{ c.icon || 'category' }}</mat-icon></span>
                    <div>
                      <strong>{{ c.name }}</strong>
                      <small>{{ c.description || 'Aucune description' }}</small>
                    </div>
                  </div>
                </td>
                <td><code class="ct-slug">{{ c.slug }}</code></td>
                <td class="is-num">{{ c.mission_count || 0 }}</td>
                <td class="is-num">{{ c.order }}</td>
                <td>
                  <span class="bt-badge" [ngClass]="c.is_active ? 'bt-badge--success' : 'bt-badge--neutral'">{{ c.is_active ? 'Visible' : 'Masquée' }}</span>
                </td>
                <td class="ct-actions">
                  <button type="button" class="bt-btn bt-btn--sm" (click)="toggleActive(c)">{{ c.is_active ? 'Masquer' : 'Afficher' }}</button>
                  <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" (click)="edit(c)"><mat-icon>edit</mat-icon> Modifier</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #empty>
          <div class="bt-panel">
            <div class="bt-empty">
              <div class="bt-empty__icon"><mat-icon>category</mat-icon></div>
              <strong>Aucune catégorie</strong>
              <p>Créez une première catégorie pour permettre la publication de missions.</p>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
  styles: [`
    :host .bt-page { gap: 16px; }
    .ct-form__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;
      h2 { margin: 0; font-size: 15px; font-weight: 650; color: var(--bt-ink); } }
    .ct-close { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--bt-border); background: #fff; color: var(--bt-muted);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      mat-icon { font-size: 18px; width: 18px; height: 18px; } &:hover { color: var(--bt-ink); } }
    .ct-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 14px; }
    .ct-f { display: flex; flex-direction: column; gap: 6px; min-width: 0;
      &.is-wide { grid-column: 1 / -1; }
      > span { font-size: 12.5px; font-weight: 600; color: var(--bt-ink); }
      em { font-style: normal; font-weight: 400; color: var(--bt-subtle); } }
    .ct-input { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink);
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); } }
    textarea.ct-input { height: auto; padding: 10px 12px; resize: vertical; }
    .ct-icon-field { display: flex; gap: 8px; align-items: center; }
    .ct-toggle { justify-content: flex-end; }
    .ct-form__foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--bt-border); }

    .ct-who { display: flex; align-items: center; gap: 12px; min-width: 0;
      strong { display: block; font-weight: 600; color: var(--bt-ink); }
      small { display: block; font-size: 12px; color: var(--bt-muted); margin-top: 1px; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .ct-ico { width: 36px; height: 36px; border-radius: 10px; background: var(--bt-blue-soft); border: 1px solid var(--bt-blue-border); color: var(--bt-navy-900);
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 19px; width: 19px; height: 19px; } }
    tr.is-off .ct-ico { background: var(--bt-surface-sunken); border-color: var(--bt-border); color: var(--bt-subtle); }
    tr.is-off strong { color: var(--bt-muted); }
    .ct-slug { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--bt-muted);
      background: var(--bt-surface-sunken); border: 1px solid var(--bt-border); border-radius: 6px; padding: 1px 6px; }
    .ct-actions { text-align: right; white-space: nowrap; .bt-btn + .bt-btn { margin-left: 6px; } }
    .ct-skel { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--bt-border); &:last-child { border-bottom: none; } }
    .ct-skel__ico { width: 36px; height: 36px; border-radius: 10px; }
    .ct-skel__lines { flex: 1; display: flex; flex-direction: column; gap: 6px; .bt-skeleton { height: 10px; width: 30%; } .bt-skeleton + .bt-skeleton { width: 50%; } }
    @media (max-width: 720px) { .ct-grid { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class AdminCategoriesComponent implements OnInit {
  categories: CategoryRow[] = [];
  loading = true;
  saving = false;
  editing = false;
  form: Partial<CategoryRow> = { name: '', icon: 'category', description: '', order: 0, is_active: true };

  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient, private snack: MatSnackBar) {}

  ngOnInit(): void { this.load(); }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    this.http.get<any>(`${this.apiUrl}/missions/categories/`, { headers: this.headers() }).subscribe({
      next: (res) => {
        this.categories = Array.isArray(res) ? res : (res?.results ?? []);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Impossible de charger les catégories', 'Fermer', { duration: 3000 });
      }
    });
  }

  startCreate(): void {
    this.editing = true;
    this.form = { name: '', icon: 'category', description: '', order: this.categories.length, is_active: true };
  }

  edit(c: CategoryRow): void {
    this.editing = true;
    this.form = { ...c };
  }

  cancelEdit(): void {
    this.editing = false;
    this.form = { name: '', icon: 'category', description: '', order: 0, is_active: true };
  }

  save(): void {
    this.saving = true;
    const payload = {
      name: this.form.name,
      icon: this.form.icon || 'category',
      description: this.form.description || '',
      order: Number(this.form.order) || 0,
      is_active: !!this.form.is_active,
    };
    const req = this.form.slug
      ? this.http.patch(`${this.apiUrl}/missions/categories/${this.form.slug}/`, payload, { headers: this.headers() })
      : this.http.post(`${this.apiUrl}/missions/categories/`, payload, { headers: this.headers() });

    req.subscribe({
      next: () => {
        this.saving = false;
        this.cancelEdit();
        this.load();
        this.snack.open('Catégorie enregistrée', 'OK', { duration: 2500 });
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err?.error?.error || 'Erreur enregistrement', 'Fermer', { duration: 3500 });
      }
    });
  }

  toggleActive(c: CategoryRow): void {
    this.http.patch(`${this.apiUrl}/missions/categories/${c.slug}/`, { is_active: !c.is_active }, { headers: this.headers() }).subscribe({
      next: () => this.load(),
      error: () => this.snack.open('Erreur mise à jour', 'Fermer', { duration: 3000 }),
    });
  }
}

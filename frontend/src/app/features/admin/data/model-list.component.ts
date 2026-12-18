import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subscription, combineLatest } from 'rxjs';
import {
  AdminChangeList,
  AdminColumn,
  AdminDataService,
  AdminFilter,
  AdminFilterChoice,
  AdminRow,
} from '../../../core/services/admin-data.service';

/** Liste d'une table (ChangeList Django) : recherche, filtres, tri, pagination, actions groupées. */
@Component({
  selector: 'app-admin-model-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="bt-page ml">
      <a class="ml-back" routerLink="/admin/data"><mat-icon>arrow_back</mat-icon> Base de données</a>

      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">{{ data?.model?.app_name || '…' }}</span>
          <h1>{{ data?.model?.name || 'Chargement…' }}</h1>
          <p *ngIf="data">
            {{ data.count }} résultat(s)<ng-container *ngIf="data.count !== data.full_count"> sur {{ data.full_count }}</ng-container>
          </p>
        </div>
        <div class="bt-page-head__actions" *ngIf="data?.perms?.add">
          <a class="bt-btn bt-btn--primary" [routerLink]="['/admin/data', app, model, 'add']">
            <mat-icon>add</mat-icon> Ajouter {{ data?.model?.verbose_name }}
          </a>
        </div>
      </header>

      <div class="bt-panel bt-empty" *ngIf="error">
        <mat-icon>error_outline</mat-icon>
        <p>{{ error }}</p>
      </div>

      <ng-container *ngIf="data && !error">
        <div class="bt-toolbar ml-toolbar">
          <form class="bt-search" *ngIf="data.search_enabled" (ngSubmit)="search()">
            <mat-icon>search</mat-icon>
            <input type="search" name="q" [(ngModel)]="query" placeholder="Rechercher…" aria-label="Rechercher">
          </form>

          <select class="ml-select" *ngFor="let f of data.filters" [ngModel]="selectedIndex(f)" (ngModelChange)="applyFilter(f, $event)" [attr.aria-label]="f.title">
            <option *ngFor="let c of f.choices; let i = index" [ngValue]="i">{{ f.title }} : {{ c.label }}</option>
          </select>

          <button class="bt-btn bt-btn--ghost bt-btn--sm" type="button" *ngIf="hasActiveFilters()" (click)="resetFilters()">
            <mat-icon>filter_alt_off</mat-icon> Réinitialiser
          </button>
        </div>
        <p class="ml-help" *ngIf="data.search_help">{{ data.search_help }}</p>

        <div class="ml-actions" *ngIf="data.actions.length">
          <select class="ml-select" [(ngModel)]="action" aria-label="Action groupée">
            <option value="">Action groupée…</option>
            <option *ngFor="let a of data.actions" [value]="a.name">{{ a.description }}</option>
          </select>
          <button class="bt-btn bt-btn--sm" type="button" [disabled]="!action || !selected.size || running" (click)="runAction()">
            <mat-icon>play_arrow</mat-icon> Exécuter
          </button>
          <span class="ml-sel">{{ selected.size }} sélectionné(s) sur {{ data.rows.length }}</span>
        </div>

        <div class="bt-table-wrap">
          <table class="bt-table ml-table">
            <thead>
              <tr>
                <th class="ml-check" *ngIf="data.actions.length">
                  <input type="checkbox" [checked]="allSelected()" (change)="toggleAll($event)" aria-label="Tout sélectionner">
                </th>
                <th *ngFor="let c of data.columns" [class.ml-sortable]="c.sortable" (click)="sort(c)">
                  {{ c.label }}
                  <mat-icon *ngIf="c.sorted" class="ml-sort">{{ c.sorted === 'asc' ? 'arrow_upward' : 'arrow_downward' }}</mat-icon>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of data.rows" (click)="open(r)" class="ml-row">
                <td class="ml-check" *ngIf="data.actions.length" (click)="$event.stopPropagation()">
                  <input type="checkbox" [checked]="selected.has(r.pk)" (change)="toggle(r)" [attr.aria-label]="'Sélectionner ' + r.repr">
                </td>
                <td *ngFor="let cell of r.cells">
                  <ng-container [ngSwitch]="cellType(cell)">
                    <mat-icon *ngSwitchCase="'true'" class="ml-yes">check_circle</mat-icon>
                    <mat-icon *ngSwitchCase="'false'" class="ml-no">cancel</mat-icon>
                    <span *ngSwitchDefault class="ml-text" [title]="cell">{{ cell }}</span>
                  </ng-container>
                </td>
              </tr>
              <tr *ngIf="!data.rows.length">
                <td [attr.colspan]="data.columns.length + 1" class="ml-empty">Aucun élément.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <nav class="ml-pager" *ngIf="data.num_pages > 1" aria-label="Pagination">
          <button class="bt-btn bt-btn--sm" type="button" [disabled]="data.page <= 1" (click)="goPage(data.page - 1)">
            <mat-icon>chevron_left</mat-icon> Précédent
          </button>
          <span>Page {{ data.page }} / {{ data.num_pages }}</span>
          <button class="bt-btn bt-btn--sm" type="button" [disabled]="data.page >= data.num_pages" (click)="goPage(data.page + 1)">
            Suivant <mat-icon>chevron_right</mat-icon>
          </button>
        </nav>
      </ng-container>

      <div class="ml-loading" *ngIf="loading"><div class="bt-skeleton"></div></div>
    </div>
  `,
  styles: [`
    .ml-back { display: inline-flex; align-items: center; gap: 4px; color: var(--bt-muted); text-decoration: none; font-size: 13px; margin-bottom: 8px; }
    .ml-back mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .ml-toolbar { margin-bottom: 8px; }
    .ml-select { height: 36px; border-radius: 10px; border: 1px solid var(--bt-border-strong); background: #fff; padding: 0 10px; font: inherit; font-size: 13px; color: var(--bt-ink); max-width: 280px; }
    .ml-help { color: var(--bt-muted); font-size: 12.5px; margin: 0 0 8px; }
    .ml-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 12px; }
    .ml-sel { color: var(--bt-muted); font-size: 12.5px; }
    .ml-table th { white-space: nowrap; }
    .ml-sortable { cursor: pointer; user-select: none; }
    .ml-sortable:hover { color: var(--bt-blue); }
    .ml-sort { font-size: 14px; width: 14px; height: 14px; vertical-align: middle; }
    .ml-check { width: 36px; }
    .ml-row { cursor: pointer; }
    .ml-row:hover td { background: var(--bt-surface-muted); }
    .ml-text { display: inline-block; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
    .ml-yes { color: var(--bt-success); font-size: 18px; width: 18px; height: 18px; }
    .ml-no { color: var(--bt-danger); font-size: 18px; width: 18px; height: 18px; }
    .ml-empty { text-align: center; color: var(--bt-muted); padding: 24px; }
    .ml-pager { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 16px; color: var(--bt-muted); font-size: 13px; }
    .ml-loading .bt-skeleton { height: 4px; margin-top: 8px; }
  `],
})
export class AdminModelListComponent implements OnInit, OnDestroy {
  private ui = inject(UiDialogService);
  app = '';
  model = '';
  params: Record<string, string> = {};
  data: AdminChangeList | null = null;
  loading = false;
  error = '';
  query = '';
  action = '';
  running = false;
  selected = new Set<string | number>();
  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: AdminDataService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.sub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([pm, qm]) => {
      const app = pm.get('app') || '';
      const model = pm.get('model') || '';
      if (app !== this.app || model !== this.model) {
        this.data = null;
        this.action = '';
      }
      this.app = app;
      this.model = model;
      this.params = {};
      qm.keys.forEach((k) => (this.params[k] = qm.get(k) as string));
      this.query = this.params['q'] || '';
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.list(this.app, this.model, this.params).subscribe({
      next: (d) => {
        this.data = d;
        this.loading = false;
        this.selected.clear();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.status === 403
          ? 'Vous n\'avez pas le droit de consulter cette table.'
          : err?.error?.detail || 'Impossible de charger les données.';
      },
    });
  }

  private navigate(params: Record<string, string>): void {
    const clean: Record<string, string> = {};
    Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) clean[k] = v; });
    this.router.navigate(['/admin/data', this.app, this.model], { queryParams: clean });
  }

  search(): void {
    const p: Record<string, string> = { ...this.params, q: this.query.trim() };
    delete p['p'];
    this.navigate(p);
  }

  selectedIndex(f: AdminFilter): number {
    const i = f.choices.findIndex((c) => c.selected);
    return i < 0 ? 0 : i;
  }

  applyFilter(f: AdminFilter, index: number): void {
    const choice: AdminFilterChoice | undefined = f.choices[index];
    if (choice) this.navigate({ ...choice.params });
  }

  hasActiveFilters(): boolean {
    return Object.keys(this.params).some((k) => !['p', 'o'].includes(k));
  }

  resetFilters(): void {
    this.query = '';
    this.navigate(this.params['o'] ? { o: this.params['o'] } : {});
  }

  sort(c: AdminColumn): void {
    if (!c.sortable) return;
    const next = c.sorted === 'asc' ? `-${c.index}` : `${c.index}`;
    const p: Record<string, string> = { ...this.params, o: next };
    delete p['p'];
    this.navigate(p);
  }

  goPage(page: number): void {
    this.navigate({ ...this.params, p: String(page) });
  }

  open(r: AdminRow): void {
    this.router.navigate(['/admin/data', this.app, this.model, String(r.pk)]);
  }

  cellType(cell: unknown): string {
    if (cell === true) return 'true';
    if (cell === false) return 'false';
    return 'text';
  }

  toggle(r: AdminRow): void {
    this.selected.has(r.pk) ? this.selected.delete(r.pk) : this.selected.add(r.pk);
  }

  allSelected(): boolean {
    return !!this.data?.rows.length && this.data.rows.every((r) => this.selected.has(r.pk));
  }

  toggleAll(ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    this.selected.clear();
    if (checked) this.data?.rows.forEach((r) => this.selected.add(r.pk));
  }

  async runAction(): Promise<void> {
    if (!this.action || !this.selected.size) return;
    const label = this.data?.actions.find((a) => a.name === this.action)?.description || this.action;
    if (!(await this.ui.confirm(`${label}\n\nAppliquer à ${this.selected.size} élément(s) ?`))) return;
    this.running = true;
    this.api.runAction(this.app, this.model, this.action, Array.from(this.selected)).subscribe({
      next: (res) => {
        this.running = false;
        this.snack.open(res.detail, 'Fermer', { duration: 5000 });
        this.action = '';
        this.load();
      },
      error: (err) => {
        this.running = false;
        const extra = (err?.error?.protected || []).slice(0, 5).join(', ');
        this.snack.open(`${err?.error?.detail || 'Action impossible.'}${extra ? ' ' + extra : ''}`, 'Fermer', { duration: 8000 });
      },
    });
  }
}

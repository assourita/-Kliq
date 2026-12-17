import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import {
  AdminDataService,
  AdminField,
  AdminLookupItem,
  AdminObjectForm,
  adminErrors,
} from '../../../core/services/admin-data.service';

/** Formulaire d'un objet (change_view / add_view Django) généré à partir de l'admin Django. */
@Component({
  selector: 'app-admin-model-form',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="bt-page mf">
      <a class="mf-back" [routerLink]="['/admin/data', app, model]"><mat-icon>arrow_back</mat-icon> {{ form?.model?.name || 'Retour' }}</a>

      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">{{ form?.model?.verbose_name }}</span>
          <h1>{{ isAdd ? 'Ajouter ' + (form?.model?.verbose_name || '') : (form?.repr || 'Chargement…') }}</h1>
          <p *ngIf="form && !canEdit()">Lecture seule : vous n'avez pas le droit de modifier cet élément.</p>
        </div>
        <div class="bt-page-head__actions" *ngIf="form && !isAdd">
          <button class="bt-btn bt-btn--sm" type="button" (click)="toggleHistory()"><mat-icon>history</mat-icon> Historique</button>
          <button class="bt-btn bt-btn--sm bt-btn--danger" type="button" *ngIf="form.perms.delete" (click)="askDelete()">
            <mat-icon>delete_outline</mat-icon> Supprimer
          </button>
        </div>
      </header>

      <div class="bt-panel bt-empty" *ngIf="loadError">
        <mat-icon>error_outline</mat-icon><p>{{ loadError }}</p>
      </div>

      <!-- Confirmation de suppression (comme l'écran Django) -->
      <section class="bt-panel mf-danger" *ngIf="deleteInfo">
        <h2>Supprimer « {{ form?.repr }} » ?</h2>
        <ng-container *ngIf="deleteInfo.protected.length || deleteInfo.perms_needed.length; else canDelete">
          <p>Suppression impossible : des éléments liés sont protégés ou vous manquez de permissions.</p>
          <ul><li *ngFor="let p of deleteInfo.protected">{{ p }}</li><li *ngFor="let p of deleteInfo.perms_needed">Permission requise : {{ p }}</li></ul>
          <button class="bt-btn" type="button" (click)="deleteInfo = null">Fermer</button>
        </ng-container>
        <ng-template #canDelete>
          <p>Les éléments suivants seront supprimés définitivement :</p>
          <ul><li *ngFor="let s of summaryEntries()">{{ s[0] }} : {{ s[1] }}</li></ul>
          <div class="mf-row-actions">
            <button class="bt-btn bt-btn--danger" type="button" [disabled]="saving" (click)="confirmDelete()">Oui, supprimer</button>
            <button class="bt-btn" type="button" (click)="deleteInfo = null">Annuler</button>
          </div>
        </ng-template>
      </section>

      <section class="bt-panel mf-history" *ngIf="showHistory">
        <h2>Historique</h2>
        <p *ngIf="!history.length" class="mf-muted">Aucune modification enregistrée.</p>
        <ul>
          <li *ngFor="let h of history">
            <strong>{{ h.time | date:'d MMM y HH:mm' }}</strong> — {{ h.user }} — {{ h.action }}<span *ngIf="h.message"> : {{ h.message }}</span>
          </li>
        </ul>
      </section>

      <form *ngIf="form" (ngSubmit)="save(false)" class="mf-form" autocomplete="off">
        <div class="mf-alert" *ngIf="errors['__all__']">{{ errors['__all__'] }}</div>

        <section class="bt-panel mf-set" *ngFor="let fs of form.fieldsets; let si = index">
          <button type="button" class="mf-set__head" *ngIf="fs.title" (click)="toggleSet(si)">
            <h2>{{ fs.title }}</h2>
            <mat-icon>{{ isCollapsed(si, fs.collapsed) ? 'expand_more' : 'expand_less' }}</mat-icon>
          </button>
          <p class="mf-muted" *ngIf="fs.description">{{ fs.description }}</p>

          <div class="mf-fields" *ngIf="!isCollapsed(si, fs.collapsed)">
            <div class="mf-field" *ngFor="let f of fs.fields" [class.mf-field--wide]="isWide(f)" [class.mf-field--error]="errors[f.name]">
              <label [for]="'f_' + f.name">{{ f.label }}<span class="mf-req" *ngIf="f.required && !f.readonly"> *</span></label>

              <ng-container *ngIf="f.readonly || f.type === 'readonly'; else editable">
                <div class="mf-readonly">{{ displayReadonly(f) }}</div>
              </ng-container>

              <ng-template #editable>
                <ng-container [ngSwitch]="f.type">
                  <textarea *ngSwitchCase="'text'" [id]="'f_' + f.name" [name]="f.name" rows="4" [(ngModel)]="values[f.name]"></textarea>
                  <textarea *ngSwitchCase="'json'" class="mf-mono" [id]="'f_' + f.name" [name]="f.name" rows="6" [(ngModel)]="values[f.name]"></textarea>

                  <label *ngSwitchCase="'boolean'" class="mf-check">
                    <input type="checkbox" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]"> Oui
                  </label>

                  <select *ngSwitchCase="'nullboolean'" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                    <option [ngValue]="null">Inconnu</option><option [ngValue]="true">Oui</option><option [ngValue]="false">Non</option>
                  </select>

                  <select *ngSwitchCase="'choice'" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                    <option *ngFor="let c of f.choices" [ngValue]="c.value">{{ c.label }}</option>
                  </select>

                  <select *ngSwitchCase="'multichoice'" multiple [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                    <option *ngFor="let c of f.choices" [ngValue]="c.value">{{ c.label }}</option>
                  </select>

                  <input *ngSwitchCase="'integer'" type="number" step="1" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'number'" type="number" step="any" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'date'" type="date" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'time'" type="time" step="1" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'datetime'" type="datetime-local" step="1" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'email'" type="email" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'url'" type="url" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">
                  <input *ngSwitchCase="'password'" type="password" autocomplete="new-password" [id]="'f_' + f.name" [name]="f.name" [(ngModel)]="values[f.name]">

                  <!-- Fichiers / images -->
                  <div *ngSwitchCase="isFile(f.type) ? f.type : ''" class="mf-file">
                    <a *ngIf="f.value && !clears[f.name]" [href]="f.value" target="_blank" rel="noopener" class="mf-file__current">
                      <img *ngIf="f.type === 'image'" [src]="f.value" alt="">
                      <span>Fichier actuel</span>
                    </a>
                    <input type="file" [id]="'f_' + f.name" [attr.accept]="f.type === 'image' ? 'image/*' : null" (change)="onFile(f, $event)">
                    <label class="mf-check" *ngIf="f.value && !f.required">
                      <input type="checkbox" [name]="f.name + '_clear'" [(ngModel)]="clears[f.name]"> Effacer
                    </label>
                  </div>

                  <!-- Clé étrangère : recherche -->
                  <div *ngSwitchCase="'fk'" class="mf-lookup">
                    <div class="mf-lookup__value" *ngIf="values[f.name] !== null && values[f.name] !== '' && values[f.name] !== undefined">
                      <span>{{ fkLabels[f.name] || values[f.name] }}</span>
                      <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" (click)="clearFk(f)" aria-label="Retirer"><mat-icon>close</mat-icon></button>
                    </div>
                    <input type="search" [id]="'f_' + f.name" [name]="f.name + '_search'" placeholder="Rechercher…"
                           [(ngModel)]="searchText[f.name]" (ngModelChange)="lookup(f)" (focus)="lookup(f)" (blur)="closeLookup(f)">
                    <ul class="mf-lookup__list" *ngIf="openLookup === f.name && results[f.name]?.length">
                      <li *ngFor="let r of results[f.name]" (mousedown)="pickFk(f, r)">{{ r.label }}</li>
                    </ul>
                  </div>

                  <!-- Many-to-many -->
                  <div *ngSwitchCase="'m2m'" class="mf-lookup">
                    <div class="mf-chips">
                      <span class="bt-badge" *ngFor="let id of values[f.name] || []">
                        {{ m2mLabels[f.name][id] || id }}
                        <button type="button" (click)="removeM2m(f, id)" aria-label="Retirer"><mat-icon>close</mat-icon></button>
                      </span>
                    </div>
                    <input type="search" [id]="'f_' + f.name" [name]="f.name + '_search'" placeholder="Ajouter…"
                           [(ngModel)]="searchText[f.name]" (ngModelChange)="lookup(f)" (focus)="lookup(f)" (blur)="closeLookup(f)">
                    <ul class="mf-lookup__list" *ngIf="openLookup === f.name && results[f.name]?.length">
                      <li *ngFor="let r of results[f.name]" (mousedown)="addM2m(f, r)">{{ r.label }}</li>
                    </ul>
                  </div>

                  <input *ngSwitchDefault type="text" [id]="'f_' + f.name" [name]="f.name" [attr.maxlength]="f.max_length || null" [(ngModel)]="values[f.name]">
                </ng-container>
              </ng-template>

              <small class="mf-help" *ngIf="f.help_text">{{ f.help_text }}</small>
              <small class="mf-err" *ngIf="errors[f.name]">{{ errors[f.name] }}</small>
            </div>
          </div>
        </section>

        <div class="mf-submit" *ngIf="canEdit()">
          <button class="bt-btn bt-btn--primary" type="submit" [disabled]="saving"><mat-icon>save</mat-icon> Enregistrer</button>
          <button class="bt-btn" type="button" [disabled]="saving" (click)="save(true)">Enregistrer et revenir à la liste</button>
        </div>
      </form>

      <section class="bt-panel mf-set" *ngIf="form?.can_change_password">
        <h2>Mot de passe</h2>
        <p class="mf-muted">Définir un nouveau mot de passe pour ce compte.</p>
        <div class="mf-fields">
          <div class="mf-field">
            <label for="pw1">Nouveau mot de passe</label>
            <input id="pw1" type="password" autocomplete="new-password" [(ngModel)]="pw1" name="pw1">
            <small class="mf-err" *ngIf="pwErrors['password1']">{{ pwErrors['password1'] }}</small>
          </div>
          <div class="mf-field">
            <label for="pw2">Confirmation</label>
            <input id="pw2" type="password" autocomplete="new-password" [(ngModel)]="pw2" name="pw2">
            <small class="mf-err" *ngIf="pwErrors['password2']">{{ pwErrors['password2'] }}</small>
          </div>
        </div>
        <button class="bt-btn" type="button" [disabled]="!pw1 || !pw2 || saving" (click)="changePassword()"><mat-icon>key</mat-icon> Changer le mot de passe</button>
      </section>
    </div>
  `,
  styles: [`
    .mf-back { display: inline-flex; align-items: center; gap: 4px; color: var(--bt-muted); text-decoration: none; font-size: 13px; margin-bottom: 8px; }
    .mf-back mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .mf-set { margin-bottom: 16px; }
    .mf-set h2 { font-size: 15px; margin: 0; }
    .mf-set__head { display: flex; width: 100%; align-items: center; justify-content: space-between; background: none; border: 0; padding: 0 0 8px; cursor: pointer; color: var(--bt-ink); font: inherit; }
    .mf-fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px 18px; margin-top: 8px; }
    .mf-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; position: relative; }
    .mf-field--wide { grid-column: 1 / -1; }
    .mf-field > label { font-size: 12.5px; font-weight: 600; color: var(--bt-text); }
    .mf-req { color: var(--bt-danger); }
    .mf-field input:not([type=checkbox]):not([type=file]), .mf-field select, .mf-field textarea {
      width: 100%; min-height: 36px; border-radius: 10px; border: 1px solid var(--bt-border-strong); background: #fff;
      padding: 6px 10px; font: inherit; font-size: 13.5px; color: var(--bt-ink); box-sizing: border-box; }
    .mf-field select[multiple] { min-height: 120px; }
    .mf-field input:focus, .mf-field select:focus, .mf-field textarea:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    .mf-field--error input, .mf-field--error select, .mf-field--error textarea { border-color: var(--bt-danger); }
    .mf-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important; font-size: 12.5px !important; }
    .mf-readonly { min-height: 36px; padding: 8px 10px; border-radius: 10px; background: var(--bt-surface-sunken); color: var(--bt-text); font-size: 13.5px; white-space: pre-wrap; word-break: break-word; }
    .mf-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 500; }
    .mf-help { color: var(--bt-muted); font-size: 12px; }
    .mf-err { color: var(--bt-danger-strong); font-size: 12px; }
    .mf-alert { background: var(--bt-danger-soft); border: 1px solid var(--bt-danger-border); color: var(--bt-danger-strong); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }
    .mf-muted { color: var(--bt-muted); font-size: 13px; }
    .mf-file { display: flex; flex-direction: column; gap: 6px; }
    .mf-file__current { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; }
    .mf-file__current img { width: 48px; height: 48px; object-fit: cover; border-radius: 8px; border: 1px solid var(--bt-border); }
    .mf-lookup { position: relative; display: flex; flex-direction: column; gap: 6px; }
    .mf-lookup__value { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 4px 4px 10px; border-radius: 10px; background: var(--bt-blue-soft); border: 1px solid var(--bt-blue-border); font-size: 13.5px; }
    .mf-lookup__list { position: absolute; top: 100%; left: 0; right: 0; z-index: 20; list-style: none; margin: 4px 0 0; padding: 4px; background: #fff;
      border: 1px solid var(--bt-border-strong); border-radius: 10px; box-shadow: var(--bt-shadow-md, 0 8px 24px rgba(16,24,40,.12)); max-height: 260px; overflow: auto; }
    .mf-lookup__list li { padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .mf-lookup__list li:hover { background: var(--bt-surface-sunken); }
    .mf-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .mf-chips .bt-badge button { border: 0; background: none; padding: 0; cursor: pointer; display: inline-flex; color: inherit; }
    .mf-chips .bt-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .mf-submit { display: flex; gap: 8px; flex-wrap: wrap; position: sticky; bottom: 0; padding: 12px 0; background: linear-gradient(transparent, var(--bt-bg) 30%); }
    .mf-danger { border-color: var(--bt-danger-border); background: var(--bt-danger-soft); margin-bottom: 16px; }
    .mf-danger h2, .mf-history h2 { font-size: 15px; margin: 0 0 8px; }
    .mf-row-actions { display: flex; gap: 8px; }
    .mf-history { margin-bottom: 16px; }
    .mf-history ul { margin: 0; padding-left: 18px; font-size: 13px; }
  `],
})
export class AdminModelFormComponent implements OnInit, OnDestroy {
  app = '';
  model = '';
  pk = '';
  form: AdminObjectForm | null = null;
  loadError = '';
  saving = false;
  errors: Record<string, string> = {};
  values: Record<string, any> = {};
  fkLabels: Record<string, string> = {};
  m2mLabels: Record<string, Record<string, string>> = {};
  files: Record<string, File> = {};
  clears: Record<string, boolean> = {};
  searchText: Record<string, string> = {};
  results: Record<string, AdminLookupItem[]> = {};
  openLookup = '';
  collapsedState: Record<number, boolean> = {};
  deleteInfo: { summary: Record<string, number>; perms_needed: string[]; protected: string[] } | null = null;
  showHistory = false;
  history: { time: string; user: string; action: string; message: string }[] = [];
  pw1 = '';
  pw2 = '';
  pwErrors: Record<string, string> = {};
  private timers: Record<string, any> = {};
  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: AdminDataService,
    private snack: MatSnackBar,
  ) {}

  get isAdd(): boolean {
    return this.pk === 'add';
  }

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe((pm) => {
      this.app = pm.get('app') || '';
      this.model = pm.get('model') || '';
      this.pk = pm.get('pk') || 'add';
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    Object.values(this.timers).forEach((t) => clearTimeout(t));
  }

  load(): void {
    this.form = null;
    this.loadError = '';
    this.errors = {};
    this.deleteInfo = null;
    this.showHistory = false;
    this.api.form(this.app, this.model, this.pk).subscribe({
      next: (f) => this.initForm(f),
      error: (err) => {
        this.loadError = err?.status === 403
          ? 'Vous n\'avez pas le droit d\'accéder à cet élément.'
          : err?.status === 404 ? 'Élément introuvable.' : 'Impossible de charger le formulaire.';
      },
    });
  }

  private initForm(f: AdminObjectForm): void {
    this.form = f;
    this.values = {};
    this.fkLabels = {};
    this.m2mLabels = {};
    this.files = {};
    this.clears = {};
    this.searchText = {};
    this.collapsedState = {};
    for (const fs of f.fieldsets) {
      for (const field of fs.fields) {
        if (field.type === 'readonly') continue;
        let v = field.value;
        if (field.type === 'json') {
          v = v === null || v === undefined ? '' : JSON.stringify(v, null, 2);
        } else if (field.type === 'datetime' && typeof v === 'string') {
          v = v.slice(0, 19);
        } else if (field.type === 'm2m') {
          v = (v || []).map((x: any) => String(x));
          const labels = (field.value_label as Record<string, string>) || {};
          this.m2mLabels[field.name] = { ...labels };
        } else if (field.type === 'fk') {
          this.fkLabels[field.name] = (field.value_label as string) || '';
        } else if (field.type === 'password') {
          v = '';
        }
        this.values[field.name] = v;
      }
    }
  }

  canEdit(): boolean {
    if (!this.form) return false;
    return this.isAdd ? this.form.perms.add : this.form.perms.change;
  }

  isFile(type: string): boolean {
    return type === 'file' || type === 'image';
  }

  isWide(f: AdminField): boolean {
    return ['text', 'json', 'm2m', 'multichoice'].includes(f.type) || (f.type === 'readonly' && String(f.value || '').length > 80);
  }

  isCollapsed(i: number, def: boolean): boolean {
    return this.collapsedState[i] ?? def;
  }

  toggleSet(i: number): void {
    const fs = this.form?.fieldsets[i];
    this.collapsedState[i] = !this.isCollapsed(i, !!fs?.collapsed);
  }

  displayReadonly(f: AdminField): string {
    if (f.type !== 'readonly') {
      if (f.type === 'fk') return (f.value_label as string) || '—';
      if (f.type === 'boolean') return f.value ? 'Oui' : 'Non';
      if (f.type === 'm2m') return Object.values((f.value_label as Record<string, string>) || {}).join(', ') || '—';
      if (f.type === 'choice') return f.choices?.find((c) => c.value === f.value)?.label || '—';
      if (f.type === 'json') return f.value == null ? '—' : JSON.stringify(f.value, null, 2);
    }
    return f.value === null || f.value === undefined || f.value === '' ? '—' : String(f.value);
  }

  // ── Relations ───────────────────────────────
  lookup(f: AdminField): void {
    if (!f.related) return;
    this.openLookup = f.name;
    clearTimeout(this.timers[f.name]);
    this.timers[f.name] = setTimeout(() => {
      this.api.lookup(f.related as string, this.searchText[f.name] || '').subscribe({
        next: (items) => (this.results[f.name] = items),
        error: () => (this.results[f.name] = []),
      });
    }, 250);
  }

  closeLookup(f: AdminField): void {
    setTimeout(() => { if (this.openLookup === f.name) this.openLookup = ''; }, 150);
  }

  pickFk(f: AdminField, r: AdminLookupItem): void {
    this.values[f.name] = r.value;
    this.fkLabels[f.name] = r.label;
    this.searchText[f.name] = '';
    this.openLookup = '';
  }

  clearFk(f: AdminField): void {
    this.values[f.name] = null;
    this.fkLabels[f.name] = '';
  }

  addM2m(f: AdminField, r: AdminLookupItem): void {
    const id = String(r.value);
    const list: string[] = this.values[f.name] || [];
    if (!list.includes(id)) this.values[f.name] = [...list, id];
    this.m2mLabels[f.name] = { ...(this.m2mLabels[f.name] || {}), [id]: r.label };
    this.searchText[f.name] = '';
    this.openLookup = '';
  }

  removeM2m(f: AdminField, id: string): void {
    this.values[f.name] = (this.values[f.name] || []).filter((x: string) => x !== id);
  }

  onFile(f: AdminField, ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (file) this.files[f.name] = file;
    else delete this.files[f.name];
  }

  // ── Enregistrement ──────────────────────────
  private payload(): Record<string, any> {
    const out: Record<string, any> = {};
    for (const fs of this.form?.fieldsets || []) {
      for (const f of fs.fields) {
        if (f.type === 'readonly' || f.readonly) continue;
        let v = this.values[f.name];
        if (this.isFile(f.type)) {
          if (this.clears[f.name]) out[f.name] = false;
          continue;
        }
        if ((f.type === 'integer' || f.type === 'number') && (v === '' || v === undefined)) v = null;
        out[f.name] = v;
      }
    }
    return out;
  }

  save(backToList: boolean): void {
    if (!this.form || this.saving) return;
    this.saving = true;
    this.errors = {};
    this.api.save(this.app, this.model, this.isAdd ? null : this.pk, this.payload(), this.files).subscribe({
      next: (res) => {
        this.saving = false;
        this.snack.open(`« ${res.repr} » enregistré.`, 'Fermer', { duration: 4000 });
        if (backToList) {
          this.router.navigate(['/admin/data', this.app, this.model]);
        } else if (this.isAdd) {
          this.router.navigate(['/admin/data', this.app, this.model, String(res.pk)]);
        } else {
          this.load();
        }
      },
      error: (err) => {
        this.saving = false;
        this.errors = adminErrors(err);
        if (err?.status === 403) this.errors['__all__'] = 'Action non autorisée.';
        const firstField = Object.keys(this.errors).find((k) => k !== '__all__');
        if (!this.errors['__all__'] && firstField) this.errors['__all__'] = 'Corrigez les champs en erreur.';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  // ── Suppression ─────────────────────────────
  askDelete(): void {
    this.api.deletePreview(this.app, this.model, this.pk).subscribe({
      next: (info) => (this.deleteInfo = info),
      error: () => this.snack.open('Impossible de préparer la suppression.', 'Fermer', { duration: 5000 }),
    });
  }

  summaryEntries(): [string, number][] {
    return Object.entries(this.deleteInfo?.summary || {});
  }

  confirmDelete(): void {
    this.saving = true;
    this.api.delete(this.app, this.model, this.pk).subscribe({
      next: (res) => {
        this.saving = false;
        this.snack.open(res.detail, 'Fermer', { duration: 4000 });
        this.router.navigate(['/admin/data', this.app, this.model]);
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err?.error?.detail || 'Suppression impossible.', 'Fermer', { duration: 6000 });
      },
    });
  }

  // ── Historique / mot de passe ───────────────
  toggleHistory(): void {
    this.showHistory = !this.showHistory;
    if (this.showHistory) {
      this.api.history(this.app, this.model, this.pk).subscribe({ next: (h) => (this.history = h) });
    }
  }

  changePassword(): void {
    this.saving = true;
    this.pwErrors = {};
    this.api.changePassword(this.app, this.model, this.pk, this.pw1, this.pw2).subscribe({
      next: (res) => {
        this.saving = false;
        this.pw1 = this.pw2 = '';
        this.snack.open(res.detail, 'Fermer', { duration: 4000 });
      },
      error: (err) => {
        this.saving = false;
        this.pwErrors = adminErrors(err);
        if (this.pwErrors['__all__']) this.snack.open(this.pwErrors['__all__'], 'Fermer', { duration: 5000 });
      },
    });
  }
}

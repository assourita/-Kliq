import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpClient } from '@angular/common/http';
import {
  CatalogService,
  CatalogServiceItem,
  CatalogServiceWrite,
} from '../../../core/services/catalog.service';
import { formatXOF } from '../../../core/constants/africa.constants';
import { environment } from '../../../../environments/environment';

interface CategoryItem {
  id: string;
  name: string;
}

@Component({
  selector: 'app-provider-catalog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, RouterModule,
    MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">{{ isEnterprise ? 'Catalogue collectif' : 'Mon catalogue' }}</span>
          <h1>{{ isEnterprise ? 'Services entreprise' : 'Services publiés' }}</h1>
          <p>{{ isEnterprise
            ? 'Publiez les prestations de votre entreprise et recevez des commandes directes.'
            : 'Fixez vos tarifs, publiez vos prestations et recevez des commandes directes.' }}</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon></button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="showForm = !showForm">
            <mat-icon>{{ showForm ? 'close' : 'add' }}</mat-icon>
            {{ showForm ? 'Fermer' : 'Nouveau service' }}
          </button>
        </div>
      </header>

      <section class="form-card" *ngIf="showForm">
        <h2>{{ editingId ? 'Modifier le service' : 'Créer un service à prix fixe' }}</h2>
        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="grid-2">
            <mat-form-field appearance="outline">
              <mat-label>Titre</mat-label>
              <input matInput formControlName="title" required>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Catégorie</mat-label>
              <mat-select formControlName="category">
                <mat-option [value]="null">—</mat-option>
                <mat-option *ngFor="let c of categories" [value]="c.id">{{ c.name }}</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Type de tarif</mat-label>
              <mat-select formControlName="pricing_type">
                <mat-option value="fixed">Prix fixe</mat-option>
                <mat-option value="negotiable">Négociable</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Prix affiché (FCFA)</mat-label>
              <input matInput type="number" formControlName="price" required>
            </mat-form-field>
            <mat-form-field appearance="outline" *ngIf="form.value.pricing_type === 'negotiable'">
              <mat-label>Prix minimum privé (FCFA)</mat-label>
              <input matInput type="number" formControlName="min_price">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Durée estimée (min)</mat-label>
              <input matInput type="number" formControlName="estimated_duration_minutes">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Ville</mat-label>
              <input matInput formControlName="city">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Zone d'intervention</mat-label>
              <input matInput formControlName="service_area">
            </mat-form-field>
          </div>
          <mat-form-field appearance="outline" class="full">
            <mat-label>Description</mat-label>
            <textarea matInput rows="3" formControlName="description" required></textarea>
          </mat-form-field>
          <mat-form-field appearance="outline" class="full">
            <mat-label>Inclus</mat-label>
            <textarea matInput rows="2" formControlName="includes"></textarea>
          </mat-form-field>
          <div class="form-actions">
            <button type="submit" class="bt-btn bt-btn--primary" [disabled]="form.invalid || saving">
              {{ saving ? 'Enregistrement…' : (editingId ? 'Enregistrer' : 'Créer en brouillon') }}
            </button>
          </div>
        </form>
      </section>

      <div *ngIf="loading" class="center"><mat-spinner diameter="40"></mat-spinner></div>

      <div class="svc-grid" *ngIf="!loading">
        <article class="svc-card" *ngFor="let s of services">
          <div class="svc-card__top">
            <span class="badge" [class.active]="s.status === 'active'" [class.draft]="s.status === 'draft'" [class.paused]="s.status === 'paused'">
              {{ statusLabel(s.status) }}
            </span>
            <span class="price">{{ xof(s.price) }}</span>
          </div>
          <h3>{{ s.title }}</h3>
          <p class="muted">{{ s.category_name || 'Sans catégorie' }} · {{ s.city || '—' }}</p>
          <p class="desc">{{ s.description }}</p>
          <div class="meta">
            <span><mat-icon>visibility</mat-icon> {{ s.views_count || 0 }}</span>
            <span><mat-icon>shopping_bag</mat-icon> {{ s.orders_count || 0 }}</span>
            <span>{{ pricingLabel(s.pricing_type) }}</span>
          </div>
          <div class="actions">
            <button type="button" class="bt-btn" *ngIf="s.status !== 'active'" (click)="publish(s)"><mat-icon>publish</mat-icon> Publier</button>
            <button type="button" class="bt-btn" *ngIf="s.status === 'active'" (click)="pause(s)"><mat-icon>pause</mat-icon> Pause</button>
            <button type="button" class="bt-btn" (click)="edit(s)"><mat-icon>edit</mat-icon></button>
            <button type="button" class="bt-btn" (click)="duplicate(s)"><mat-icon>content_copy</mat-icon></button>
          </div>
        </article>
        <div class="empty" *ngIf="!services.length">
          <mat-icon>storefront</mat-icon>
          <p>Aucun service pour l’instant. Créez votre première prestation à prix fixe.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .form-card { background: var(--bt-surface, #fff); border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1.25rem; margin-bottom: 1.5rem; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
    .full { width: 100%; }
    .form-actions { display: flex; justify-content: flex-end; margin-top: .5rem; }
    .svc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
    .svc-card { border: 1px solid rgba(0,0,0,.08); border-radius: 16px; padding: 1rem; background: #fff; display: flex; flex-direction: column; gap: .5rem; }
    .svc-card__top { display: flex; justify-content: space-between; align-items: center; }
    .badge { font-size: .75rem; padding: .2rem .55rem; border-radius: 999px; background: #eee; }
    .badge.active { background: #d1fae5; color: #065f46; }
    .badge.draft { background: #e5e7eb; color: #374151; }
    .badge.paused { background: #fef3c7; color: #92400e; }
    .price { font-weight: 700; }
    .muted { color: #6b7280; font-size: .875rem; margin: 0; }
    .desc { margin: 0; font-size: .9rem; color: #374151; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .meta { display: flex; gap: .75rem; align-items: center; color: #6b7280; font-size: .8rem; }
    .meta mat-icon { font-size: 16px; width: 16px; height: 16px; vertical-align: middle; }
    .actions { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: auto; }
    .center { display: flex; justify-content: center; padding: 2rem; }
    .empty { grid-column: 1 / -1; text-align: center; padding: 2rem; color: #6b7280; }
    .empty mat-icon { font-size: 40px; width: 40px; height: 40px; }
    @media (max-width: 720px) { .grid-2 { grid-template-columns: 1fr; } }
  `],
})
export class ProviderCatalogComponent implements OnInit {
  services: CatalogServiceItem[] = [];
  categories: CategoryItem[] = [];
  loading = false;
  saving = false;
  showForm = false;
  editingId: string | null = null;
  isEnterprise = false;

  form = this.fb.group({
    title: ['', Validators.required],
    description: ['', Validators.required],
    category: [null as string | null],
    pricing_type: ['fixed' as 'fixed' | 'negotiable'],
    price: [15000, [Validators.required, Validators.min(1)]],
    min_price: [null as number | null],
    estimated_duration_minutes: [60],
    city: ['Bamako'],
    service_area: [''],
    includes: [''],
  });

  constructor(
    private catalog: CatalogService,
    private http: HttpClient,
    private fb: FormBuilder,
    private snack: MatSnackBar,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.isEnterprise = !!this.route.snapshot.data['enterpriseContext'];
    this.load();
    this.http.get<any>(`${environment.apiUrl}/categories/`).subscribe({
      next: (res) => {
        this.categories = Array.isArray(res) ? res : (res.results || []);
      },
    });
  }

  xof = formatXOF;

  load(): void {
    this.loading = true;
    this.catalog.mine().subscribe({
      next: (list) => { this.services = list; this.loading = false; },
      error: () => { this.loading = false; this.snack.open('Impossible de charger le catalogue', 'OK', { duration: 3000 }); },
    });
  }

  statusLabel(s: string): string {
    return ({ draft: 'Brouillon', active: 'Publié', paused: 'En pause', archived: 'Archivé' } as Record<string, string>)[s] || s;
  }

  pricingLabel(t: string): string {
    return ({ fixed: 'Prix fixe', negotiable: 'Négociable', quote: 'Sur devis' } as Record<string, string>)[t] || t;
  }

  edit(s: CatalogServiceItem): void {
    this.editingId = s.id;
    this.showForm = true;
    this.form.patchValue({
      title: s.title,
      description: s.description,
      category: s.category || null,
      pricing_type: (s.pricing_type === 'negotiable' ? 'negotiable' : 'fixed'),
      price: Number(s.price),
      min_price: s.min_price != null ? Number(s.min_price) : null,
      estimated_duration_minutes: s.estimated_duration_minutes || 60,
      city: s.city || 'Bamako',
      service_area: s.service_area || '',
      includes: s.includes || '',
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving = true;
    const raw = this.form.getRawValue();
    const pricingType = (raw.pricing_type || 'fixed') as 'fixed' | 'negotiable';
    const payload: CatalogServiceWrite = {
      title: raw.title!,
      description: raw.description!,
      category: raw.category,
      pricing_type: pricingType,
      price: Number(raw.price),
      min_price: pricingType === 'negotiable' && raw.min_price != null ? Number(raw.min_price) : null,
      currency: 'XOF',
      estimated_duration_minutes: Number(raw.estimated_duration_minutes) || 60,
      city: raw.city || 'Bamako',
      service_area: raw.service_area || '',
      includes: raw.includes || '',
      status: 'draft',
    };

    const req = this.editingId
      ? this.catalog.update(this.editingId, payload)
      : this.catalog.create(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.showForm = false;
        this.editingId = null;
        this.form.reset({ price: 15000, estimated_duration_minutes: 60, city: 'Bamako' });
        this.snack.open('Service enregistré', 'OK', { duration: 2500 });
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err?.error?.detail || 'Erreur enregistrement', 'OK', { duration: 4000 });
      },
    });
  }

  publish(s: CatalogServiceItem): void {
    this.catalog.publish(s.id).subscribe({
      next: () => { this.snack.open('Service publié', 'OK', { duration: 2500 }); this.load(); },
      error: (err) => this.snack.open(err?.error?.detail || 'Publication impossible', 'OK', { duration: 4000 }),
    });
  }

  pause(s: CatalogServiceItem): void {
    this.catalog.pause(s.id).subscribe({
      next: () => { this.snack.open('Service en pause', 'OK', { duration: 2500 }); this.load(); },
      error: (err) => this.snack.open(err?.error?.detail || 'Action impossible', 'OK', { duration: 4000 }),
    });
  }

  duplicate(s: CatalogServiceItem): void {
    this.catalog.duplicate(s.id).subscribe({
      next: () => { this.snack.open('Copie créée', 'OK', { duration: 2500 }); this.load(); },
      error: (err) => this.snack.open(err?.error?.detail || 'Duplication impossible', 'OK', { duration: 4000 }),
    });
  }
}

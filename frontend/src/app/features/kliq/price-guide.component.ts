import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { formatXOF } from '../../core/constants/africa.constants';
import { KliqService, PriceGuideEntry } from '../../core/services/kliq.service';

/** Tarifs indicatifs par catégorie, calculés sur les missions réalisées sur Kliq. */
@Component({
  selector: 'app-price-guide',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="page">
      <header>
        <h1>Tarifs indicatifs</h1>
        <p>Ces prix viennent des missions réalisées sur Kliq. Ce sont des repères : le prix final se fixe entre vous avant de commencer.</p>
      </header>

      <label class="search">
        <mat-icon>search</mat-icon>
        <input [(ngModel)]="query" placeholder="Plomberie, ménage, coiffure…" aria-label="Rechercher une catégorie" />
      </label>

      <p class="state" *ngIf="loading">Chargement…</p>
      <p class="state" *ngIf="error">{{ error }}</p>

      <div class="grid" *ngIf="!loading">
        <article class="card" *ngFor="let r of known()">
          <div class="head">
            <h2>{{ r.name }}</h2>
            <span>{{ r.sample_size }} mission{{ r.sample_size > 1 ? 's' : '' }}</span>
          </div>
          <p class="median">{{ xof(r.median) }}</p>
          <p class="label">prix habituel</p>
          <div class="track"><span class="dot" [style.left.%]="pos(r) * 100"></span></div>
          <div class="head edges"><span>{{ xof(r.low) }}</span><span>{{ xof(r.high) }}</span></div>
        </article>
      </div>

      <article class="card muted" *ngIf="!loading && unknown().length">
        <h2><mat-icon>schedule</mat-icon> Pas encore assez de missions</h2>
        <p>{{ unknownNames() }}</p>
      </article>
    </div>
  `,
  styles: [`
    .page { max-width: 1100px; margin: 0 auto; padding: 24px 16px 48px; }
    header h1 { margin: 0 0 6px; font-size: 28px; font-weight: 800; color: #0B1B3F; letter-spacing: -.02em; }
    header p { margin: 0 0 18px; color: #5B6785; max-width: 640px; }
    .search { display: flex; align-items: center; gap: 10px; background: #fff; border-radius: 16px; padding: 0 16px; height: 52px; box-shadow: 0 2px 8px rgba(11,27,63,.06); max-width: 480px; color: #5B6785; }
    .search input { flex: 1; border: 0; outline: 0; font: inherit; font-size: 15px; background: transparent; color: #0B1B3F; }
    .state { color: #5B6785; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; margin-top: 18px; }
    .card { background: #fff; border-radius: 20px; padding: 18px; box-shadow: 0 2px 8px rgba(11,27,63,.06); }
    .card.muted { margin-top: 14px; }
    .card.muted h2 { display: flex; align-items: center; gap: 8px; font-size: 15px; margin: 0 0 6px; color: #0B1B3F; }
    .card.muted p { margin: 0; color: #5B6785; line-height: 1.5; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .head h2 { margin: 0; font-size: 15px; font-weight: 800; color: #0B1B3F; }
    .head span { font-size: 12px; color: #5B6785; }
    .median { margin: 10px 0 0; font-size: 26px; font-weight: 800; color: #0B1B3F; letter-spacing: -.02em; }
    .label { margin: 0 0 12px; font-size: 12px; color: #5B6785; }
    .track { position: relative; height: 8px; border-radius: 4px; background: #EEF3FF; margin-bottom: 6px; }
    .dot { position: absolute; top: -4px; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%; background: #2F6BFF; border: 3px solid #fff; box-shadow: 0 1px 4px rgba(11,27,63,.2); }
    .edges span { font-weight: 600; }
  `],
})
export class PriceGuideComponent implements OnInit {
  rows: PriceGuideEntry[] = [];
  query = '';
  loading = true;
  error = '';

  constructor(private kliq: KliqService) {}

  ngOnInit(): void {
    this.kliq.priceGuide().subscribe({
      next: (g) => { this.rows = g.categories; this.loading = false; },
      error: () => { this.error = 'Impossible de charger les tarifs pour le moment.'; this.loading = false; },
    });
  }

  private filtered(): PriceGuideEntry[] {
    const q = this.query.trim().toLowerCase();
    return q ? this.rows.filter((r) => r.name.toLowerCase().includes(q)) : this.rows;
  }

  known(): PriceGuideEntry[] {
    return this.filtered().filter((r) => r.median != null).sort((a, b) => b.sample_size - a.sample_size);
  }

  unknown(): PriceGuideEntry[] {
    return this.filtered().filter((r) => r.median == null);
  }

  unknownNames(): string {
    return this.unknown().map((r) => r.name).join(' · ');
  }

  pos(r: PriceGuideEntry): number {
    const span = Math.max(1, (r.high ?? 0) - (r.low ?? 0));
    return Math.min(1, Math.max(0, ((r.median ?? 0) - (r.low ?? 0)) / span));
  }

  xof(v: number | null): string {
    return v == null ? '—' : formatXOF(v);
  }
}

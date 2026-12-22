import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { LandingService, LandingProvider } from '../../../core/services/landing.service';
import { mediaUrl } from '../../../core/utils/media-url';
import {
  ProviderProfileDialogComponent,
  ProviderProfileDialogData,
} from '../provider-profile-dialog/provider-profile-dialog.component';
import { VerifiedBadgeComponent } from '../../../shared/components/verified-badge/verified-badge.component';

export interface ProvidersListDialogData {
  totalCount: number;
}

@Component({
  selector: 'app-providers-list-dialog',
  standalone: true,
  imports: [VerifiedBadgeComponent, 
    CommonModule, FormsModule,
    MatDialogModule, MatButtonModule, MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="dlg">
      <header class="dlg__head">
        <div>
          <p class="dlg__eyebrow">Réseau</p>
          <h2>Tous nos prestataires</h2>
          <p class="dlg__sub">{{ filtered.length }} prestataire{{ filtered.length > 1 ? 's' : '' }} sur {{ data.totalCount }}</p>
        </div>
        <button type="button" class="dlg__close" (click)="close()" aria-label="Fermer">
          <mat-icon>close</mat-icon>
        </button>
      </header>

      <label class="dlg__search">
        <mat-icon>search</mat-icon>
        <input
          type="search"
          [(ngModel)]="filterText"
          (ngModelChange)="applyFilter()"
          placeholder="Rechercher par nom ou ville"
          aria-label="Rechercher par nom ou ville"
        />
      </label>

      <div class="dlg__loading" *ngIf="loading">
        <mat-spinner diameter="36"></mat-spinner>
      </div>

      <div class="dlg__list" *ngIf="!loading">
        <button
          type="button"
          class="dlg__row"
          *ngFor="let p of filtered; let i = index"
          (click)="openProfile(p, i)">
          <div class="dlg__avatar" [style.background]="gradient(i)">
            <img *ngIf="photo(p) as src" [src]="src" [alt]="name(p)" />
            <span *ngIf="!photo(p)">{{ initial(p) }}</span>
          </div>
          <div class="dlg__info">
            <strong>
              {{ name(p) }}
              <mat-icon class="dlg__verified" *ngIf="p.identity_verified">verified</mat-icon>
              <bt-verified-badge [show]="p.verified_badge" [compact]="true"></bt-verified-badge>
            </strong>
            <span class="dlg__meta">
              <mat-icon>star</mat-icon>
              {{ rating(p) }} · {{ p.completed_missions }} mission{{ p.completed_missions > 1 ? 's' : '' }}
            </span>
            <span class="dlg__city" *ngIf="p.city">{{ p.city }}</span>
          </div>
          <mat-icon class="dlg__chev">chevron_right</mat-icon>
        </button>
        <p class="dlg__empty" *ngIf="!filtered.length">Aucun prestataire ne correspond à votre recherche.</p>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      font-family: 'DM Sans', 'Segoe UI', sans-serif;
      color: #1f2937;
    }

    .dlg {
      padding: 22px 22px 18px;
      max-height: 80vh;
      background:
        radial-gradient(420px 160px at 100% 0%, rgba(47, 107, 255, 0.10), transparent 60%),
        #fff;
    }

    .dlg__head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 16px;
    }

    .dlg__eyebrow {
      margin: 0 0 4px;
      font-size: 11.5px;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #2F6BFF;
    }

    .dlg__head h2 {
      margin: 0;
      font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1.45rem;
      font-weight: 750;
      letter-spacing: -0.03em;
      color: #0B1B3F;
    }

    .dlg__sub {
      margin: 4px 0 0;
      font-size: 13.5px;
      color: #6b7280;
    }

    .dlg__close {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid rgba(11, 27, 63, 0.1);
      background: #fff;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .dlg__close:hover { background: #F3F4F6; color: #0B1B3F; }

    .dlg__search {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
      padding: 0 12px;
      height: 46px;
      border-radius: 12px;
      border: 1px solid rgba(11, 27, 63, 0.12);
      background: #F7F8FA;
    }

    .dlg__search mat-icon { color: #94a3b8; font-size: 20px; width: 20px; height: 20px; }

    .dlg__search input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font: inherit;
      font-size: 14.5px;
      color: #0B1B3F;
    }

    .dlg__search:focus-within {
      border-color: #2F6BFF;
      background: #fff;
      box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.15);
    }

    .dlg__loading {
      display: flex;
      justify-content: center;
      padding: 40px;
    }

    .dlg__list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 52vh;
      overflow-y: auto;
      padding-right: 2px;
    }

    .dlg__row {
      display: flex;
      align-items: center;
      gap: 14px;
      width: 100%;
      padding: 12px;
      border: 1px solid rgba(11, 27, 63, 0.08);
      border-radius: 14px;
      background: #fff;
      cursor: pointer;
      text-align: left;
      font: inherit;
      transition: border-color 0.18s, box-shadow 0.18s, transform 0.18s;
    }

    .dlg__row:hover {
      border-color: rgba(47, 107, 255, 0.35);
      box-shadow: 0 12px 24px -18px rgba(11, 27, 63, 0.35);
      transform: translateY(-1px);
    }

    .dlg__avatar {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 700;
      flex-shrink: 0;
      overflow: hidden;
    }

    .dlg__avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .dlg__info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .dlg__info strong {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 15px;
      color: #0B1B3F;
    }

    .dlg__verified {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #2F6BFF;
    }

    .dlg__meta, .dlg__city {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: 13px;
      color: #6b7280;
    }

    .dlg__meta mat-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
      color: #F59E0B;
    }

    .dlg__chev { color: #94a3b8; }

    .dlg__empty {
      text-align: center;
      color: #6b7280;
      padding: 24px;
      margin: 0;
    }
    /* Finitions des lignes de liste */
    .dlg__row { position: relative; }
    .dlg__row:hover { background: linear-gradient(90deg, rgba(47, 107, 255, 0.04), #fff 60%); }
    .dlg__chev { transition: transform 0.18s, color 0.18s; }
    .dlg__row:hover .dlg__chev { transform: translateX(3px); color: #2F6BFF; }
    .dlg__avatar, .dlg__logo { box-shadow: 0 0 0 3px #fff, 0 0 0 4px rgba(47, 107, 255, 0.18); }
    .dlg__meta mat-icon { color: #F79009 !important; }
    .dlg__list::-webkit-scrollbar { width: 8px; }
    .dlg__list::-webkit-scrollbar-thumb { background: #dbe3f3; border-radius: 8px; }
  `]
})
export class ProvidersListDialogComponent implements OnInit {
  providers: LandingProvider[] = [];
  filtered: LandingProvider[] = [];
  loading = true;
  filterText = '';

  private readonly gradients = [
    'linear-gradient(135deg, #13254D 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #1D3466 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #334155 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #1849D6 0%, #0B1B3F 100%)',
  ];

  constructor(
    private landingService: LandingService,
    private dialog: MatDialog,
    private dialogRef: MatDialogRef<ProvidersListDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ProvidersListDialogData,
  ) {}

  ngOnInit(): void {
    this.landingService.getAllProviders().subscribe({
      next: (list: LandingProvider[]) => {
        this.providers = list || [];
        this.filtered = this.providers;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  applyFilter(): void {
    const q = this.filterText.trim().toLowerCase();
    if (!q) {
      this.filtered = this.providers;
      return;
    }
    this.filtered = this.providers.filter((p) => {
      const full = `${p.first_name || ''} ${p.last_name || ''} ${p.city || ''}`.toLowerCase();
      return full.includes(q);
    });
  }

  name(p: LandingProvider): string {
    const initial = p.last_name ? ` ${p.last_name.charAt(0)}.` : '';
    return `${p.first_name || ''}${initial}`.trim() || 'Prestataire';
  }

  initial(p: LandingProvider): string {
    return (p.first_name?.charAt(0) || p.last_name?.charAt(0) || 'P').toUpperCase();
  }

  rating(p: LandingProvider): string {
    if (p.avg_rating) return p.avg_rating.toFixed(1);
    return ((p.reputation_score || 0) / 20).toFixed(1);
  }

  gradient(index: number): string {
    return this.gradients[index % this.gradients.length];
  }

  openProfile(provider: LandingProvider, index: number): void {
    this.dialog.open(ProviderProfileDialogComponent, {
      data: {
        provider,
        gradient: this.gradient(index),
      } as ProviderProfileDialogData,
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-provider-dialog',
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  photo(p: LandingProvider): string | null {
    return mediaUrl(p.profile_picture);
  }
}

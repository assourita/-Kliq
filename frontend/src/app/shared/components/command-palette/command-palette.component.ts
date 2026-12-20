import { Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../core/services/auth.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { SPACES, SpaceRole, spaceForPaymentMode, spaceFromUrl } from '../../../core/constants/navigation';
import { MarketService } from '../../../core/services/market.service';

interface PaletteEntry {
  label: string;
  group: string;
  icon: string;
  path: string;
  haystack: string;
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="cp-backdrop" *ngIf="open" (click)="close()">
      <div class="cp" role="dialog" aria-modal="true" aria-label="Rechercher une page" (click)="$event.stopPropagation()">
        <div class="cp-input">
          <mat-icon>search</mat-icon>
          <input
            #input
            type="text"
            [(ngModel)]="query"
            (ngModelChange)="onQuery()"
            (keydown)="onKey($event)"
            placeholder="Aller à une page, une action…"
            autocomplete="off"
            aria-label="Rechercher"
          />
          <kbd>Échap</kbd>
        </div>
        <div class="cp-list" role="listbox">
          <ng-container *ngFor="let entry of results; let i = index">
            <div class="cp-group" *ngIf="i === 0 || results[i - 1].group !== entry.group">{{ entry.group }}</div>
            <button
              type="button"
              class="cp-item"
              role="option"
              [class.is-active]="i === activeIndex"
              [attr.aria-selected]="i === activeIndex"
              (mouseenter)="activeIndex = i"
              (click)="go(entry)"
            >
              <mat-icon>{{ entry.icon }}</mat-icon>
              <span>{{ entry.label }}</span>
              <mat-icon class="cp-enter" *ngIf="i === activeIndex">keyboard_return</mat-icon>
            </button>
          </ng-container>
          <div class="cp-empty" *ngIf="!results.length">Aucun résultat pour « {{ query }} »</div>
        </div>
        <div class="cp-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span>
          <span><kbd>Entrée</kbd> ouvrir</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .cp-backdrop {
      position: fixed; inset: 0; z-index: 2000;
      background: rgba(7, 19, 48, 0.36);
      backdrop-filter: blur(2px);
      display: flex; justify-content: center; align-items: flex-start;
      padding: 12vh 16px 16px;
      animation: cpFade 120ms var(--bt-ease);
    }

    .cp {
      width: 100%; max-width: 560px;
      background: #fff; border-radius: 14px; border: 1px solid var(--bt-border);
      box-shadow: 0 24px 64px rgba(16, 24, 40, 0.24);
      overflow: hidden;
      animation: cpIn 160ms var(--bt-ease);
    }

    .cp-input {
      display: flex; align-items: center; gap: 10px; padding: 0 14px; height: 52px;
      border-bottom: 1px solid var(--bt-border);
      mat-icon { color: var(--bt-subtle); font-size: 20px; width: 20px; height: 20px; }
      input { flex: 1; border: none; outline: none; font: inherit; font-size: 15px; color: var(--bt-ink); background: transparent; }
      input::placeholder { color: var(--bt-subtle); }
    }

    kbd {
      font-family: var(--font-sans); font-size: 10.5px; font-weight: 600; padding: 1px 5px; border-radius: 5px;
      border: 1px solid var(--bt-border); color: var(--bt-subtle); background: var(--bt-surface-muted);
    }

    .cp-list { max-height: min(56vh, 420px); overflow-y: auto; padding: 6px; }
    .cp-group { padding: 8px 10px 4px; font-size: 11.5px; font-weight: 500; color: var(--bt-subtle); }

    .cp-item {
      width: 100%; display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px;
      border: none; border-radius: 8px; background: transparent; font: inherit; font-size: 13.5px;
      color: var(--bt-text); cursor: pointer; text-align: left;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      span { flex: 1; }
      &.is-active { background: var(--bt-surface-sunken); color: var(--bt-ink); mat-icon { color: var(--bt-blue); } }
      .cp-enter { color: var(--bt-subtle) !important; }
    }

    .cp-empty { padding: 28px 12px; text-align: center; color: var(--bt-muted); font-size: 13px; }

    .cp-foot {
      display: flex; gap: 16px; padding: 8px 14px; border-top: 1px solid var(--bt-border);
      background: #FAFBFC; font-size: 12px; color: var(--bt-subtle);
      kbd { margin-right: 3px; }
    }

    @keyframes cpFade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes cpIn { from { opacity: 0; transform: translateY(-6px) scale(0.99); } to { opacity: 1; transform: none; } }

    @media (max-width: 640px) {
      .cp-backdrop { padding-top: 8vh; }
      .cp-foot { display: none; }
    }
  `],
})
export class CommandPaletteComponent implements OnDestroy {
  @ViewChild('input') inputRef?: ElementRef<HTMLInputElement>;

  open = false;
  query = '';
  results: PaletteEntry[] = [];
  activeIndex = 0;
  private entries: PaletteEntry[] = [];
  private directPayment = false;
  private sub: Subscription;

  constructor(
    private palette: CommandPaletteService,
    private router: Router,
    private auth: AuthService,
    private market: MarketService,
  ) {
    this.market.isDirectPayment().subscribe((direct) => { this.directPayment = direct; });
    this.sub = this.palette.isOpen$.subscribe((open) => {
      this.open = open;
      if (open) {
        this.buildEntries();
        this.query = '';
        this.onQuery();
        setTimeout(() => this.inputRef?.nativeElement.focus(), 0);
      }
    });
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      if (!this.auth.getCurrentUser()) return;
      event.preventDefault();
      this.palette.toggle();
    } else if (event.key === 'Escape' && this.open) {
      this.close();
    }
  }

  close(): void {
    this.palette.close();
  }

  onQuery(): void {
    const q = this.normalize(this.query.trim());
    this.results = q
      ? this.entries.filter((e) => q.split(/\s+/).every((part) => e.haystack.includes(part)))
      : this.entries;
    this.activeIndex = 0;
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex = Math.min(this.results.length - 1, this.activeIndex + 1);
      this.scrollActive();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex = Math.max(0, this.activeIndex - 1);
      this.scrollActive();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const entry = this.results[this.activeIndex];
      if (entry) this.go(entry);
    }
  }

  go(entry: PaletteEntry): void {
    this.close();
    this.router.navigateByUrl(entry.path);
  }

  private scrollActive(): void {
    setTimeout(() => {
      document.querySelector('.cp-item.is-active')?.scrollIntoView({ block: 'nearest' });
    });
  }

  private buildEntries(): void {
    const role = (spaceFromUrl(this.router.url) || this.auth.getActiveRole()) as SpaceRole;
    const space = spaceForPaymentMode(SPACES[role] || SPACES.client, this.directPayment);
    const entries: PaletteEntry[] = [];

    if (space.primaryAction) {
      entries.push(this.entry(space.primaryAction.label, 'Actions', space.primaryAction.icon, space.primaryAction.path));
    }
    for (const group of space.groups) {
      for (const item of group.items) {
        entries.push(this.entry(item.label, group.label || space.label, item.icon, item.path, item.keywords));
      }
    }
    entries.push(this.entry('Aide & Support', 'Général', 'help_outline', '/help', 'faq question'));
    entries.push(this.entry('Sécurité & confidentialité', 'Général', 'verified_user', '/security', 'kyc 2fa privacy'));
    entries.push(this.entry('Politique de confidentialité', 'Général', 'policy', '/privacy', 'rgpd données'));
    entries.push(this.entry('Conditions d’utilisation', 'Général', 'description', '/terms', 'cgu cgv'));
    entries.push(this.entry('Site BlockTask', 'Général', 'open_in_new', '/', 'accueil landing'));
    this.entries = entries;
  }

  private entry(label: string, group: string, icon: string, path: string, keywords = ''): PaletteEntry {
    return { label, group, icon, path, haystack: this.normalize(`${label} ${group} ${keywords}`) };
  }

  private normalize(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
}

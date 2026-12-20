import { Component, HostListener, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { Observable, Subscription, combineLatest, filter, map, startWith } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';

import { AuthService, User } from '../../../core/services/auth.service';
import { SidebarService } from '../../../core/services/sidebar.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { NavItem, SPACES, SpaceConfig, SpaceRole, findNavItem, spaceForPaymentMode, spaceFromUrl } from '../../../core/constants/navigation';
import { MarketService } from '../../../core/services/market.service';
import { BrandMarkComponent } from '../brand/brand-mark.component';
import { mediaUrl } from '../../../core/utils/media-url';

interface SidebarVm {
  user: User;
  space: SpaceConfig;
  roles: SpaceRole[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, BrandMarkComponent],
  template: `
    <aside
      class="sb"
      *ngIf="vm$ | async as vm"
      [class.open]="sidebarService.isOpen$ | async"
      [class.is-console]="vm.space.role === 'admin'"
      [attr.data-space]="vm.space.role"
      aria-label="Navigation principale"
    >
      <div class="sb-head">
        <a class="sb-brand" [routerLink]="['/', vm.space.role, 'dashboard']" (click)="onNavClick()">
          <bt-brand-mark [size]="26"></bt-brand-mark>
          <span>BlockTask</span>
        </a>
        <button type="button" class="sb-icon-btn sb-close" (click)="sidebarService.setOpen(false)" aria-label="Fermer le menu">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <!-- Espace de travail -->
      <div class="sb-space-wrap">
        <button
          type="button"
          class="sb-space"
          [class.is-static]="vm.roles.length < 2"
          (click)="vm.roles.length > 1 && (spaceMenuOpen = !spaceMenuOpen)"
          [attr.aria-expanded]="spaceMenuOpen"
        >
          <span class="sb-space__icon"><mat-icon>{{ vm.space.icon }}</mat-icon></span>
          <span class="sb-space__text">
            <strong>{{ vm.space.label }}</strong>
            <small>{{ vm.space.tagline }}</small>
          </span>
          <mat-icon class="sb-space__chevron" *ngIf="vm.roles.length > 1">unfold_more</mat-icon>
        </button>
        <div class="sb-space-menu" *ngIf="spaceMenuOpen">
          <div class="sb-space-menu__label">Changer d'espace</div>
          <button
            type="button"
            *ngFor="let role of vm.roles"
            class="sb-space-menu__item"
            [class.is-current]="role === vm.space.role"
            (click)="switchSpace(role, vm.space.role)"
          >
            <mat-icon>{{ spaces[role].icon }}</mat-icon>
            <span>{{ spaces[role].label }}</span>
            <mat-icon class="check" *ngIf="role === vm.space.role">check</mat-icon>
          </button>
        </div>
      </div>

      <div class="sb-tools">
        <a *ngIf="vm.space.primaryAction as action" class="sb-cta" [routerLink]="action.path" (click)="onNavClick()">
          <mat-icon>{{ action.icon }}</mat-icon>
          <span>{{ action.label }}</span>
        </a>
        <button type="button" class="sb-search" (click)="openPalette()">
          <mat-icon>search</mat-icon>
          <span>Rechercher</span>
          <kbd>Ctrl K</kbd>
        </button>
      </div>

      <nav class="sb-nav">
        <div class="sb-group" *ngFor="let group of vm.space.groups">
          <div class="sb-group__label" *ngIf="group.label">{{ group.label }}</div>
          <a
            *ngFor="let item of group.items"
            class="sb-item"
            [class.active]="isActive(vm.space.role, item)"
            [attr.aria-current]="isActive(vm.space.role, item) ? 'page' : null"
            [routerLink]="item.path"
            (click)="onNavClick()"
          >
            <mat-icon>{{ item.icon }}</mat-icon>
            <span>{{ item.label }}</span>
          </a>
        </div>
      </nav>

      <div class="sb-foot">
        <a class="sb-item" routerLink="/help" (click)="onNavClick()" [class.active]="currentUrl.startsWith('/help')">
          <mat-icon>help_outline</mat-icon>
          <span>Aide & Support</span>
        </a>
        <a class="sb-item" routerLink="/security" (click)="onNavClick()" [class.active]="currentUrl.startsWith('/security') || currentUrl.startsWith('/privacy') || currentUrl.startsWith('/terms')">
          <mat-icon>verified_user</mat-icon>
          <span>Sécurité</span>
        </a>
        <a class="sb-item" routerLink="/" (click)="onNavClick()">
          <mat-icon>open_in_new</mat-icon>
          <span>Site BlockTask</span>
        </a>
        <a class="sb-user" [routerLink]="['/', vm.space.role, 'profile']" (click)="onNavClick()">
          <span class="sb-user__avatar">
            <img *ngIf="avatar(vm.user) as src; else initialsTpl" [src]="src" alt="" />
            <ng-template #initialsTpl>{{ initials(vm.user) }}</ng-template>
          </span>
          <span class="sb-user__text">
            <strong>{{ vm.user.first_name }} {{ vm.user.last_name }}</strong>
            <small>{{ vm.user.email }}</small>
          </span>
        </a>
      </div>
    </aside>
  `,
  styles: [`
    :host { display: contents; }

    .sb {
      --sb-bg: #FBFBFC;
      --sb-border: var(--bt-border);
      --sb-text: #3C4555;
      --sb-muted: var(--bt-subtle);
      --sb-hover: #F1F3F6;
      --sb-active-bg: #FFFFFF;
      --sb-active-text: var(--bt-ink);
      --sb-icon: #8A93A5;

      position: fixed;
      inset: 0 auto 0 0;
      width: var(--bt-sidebar-w);
      background: var(--sb-bg);
      border-right: 1px solid var(--sb-border);
      display: flex;
      flex-direction: column;
      z-index: 1100;
      transform: translateX(-100%);
      transition: transform 220ms var(--bt-ease);
      box-sizing: border-box;
      font-size: 13.5px;
    }

    .sb.open { transform: translateX(0); }

    /* Console admin : surface bleu nuit */
    .sb.is-console {
      --sb-bg: #0B1B3F;
      --sb-border: #13254D;
      --sb-text: #C9D3E6;
      --sb-muted: #6F80A3;
      --sb-hover: rgba(255, 255, 255, 0.06);
      --sb-active-bg: rgba(255, 255, 255, 0.1);
      --sb-active-text: #FFFFFF;
      --sb-icon: #8296BD;
    }

    .sb-head {
      height: var(--bt-topbar-h);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px 0 16px;
      flex-shrink: 0;
    }

    .sb-brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      font-weight: 700;
      font-size: 15.5px;
      letter-spacing: -0.02em;
      color: var(--sb-active-text);
    }

    .sb.is-console .sb-brand { color: #fff; }

    .sb-icon-btn {
      width: 32px; height: 32px; border-radius: 8px; border: none; background: transparent;
      color: var(--sb-icon); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
      &:hover { background: var(--sb-hover); color: var(--sb-active-text); }
    }

    .sb-close { display: none; }

    /* Espace de travail */
    .sb-space-wrap { position: relative; padding: 0 10px; }

    .sb-space {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px;
      border-radius: 10px;
      border: 1px solid var(--sb-border);
      background: var(--sb-active-bg);
      color: var(--sb-active-text);
      cursor: pointer;
      font: inherit;
      text-align: left;
      box-shadow: var(--bt-shadow-xs);
      transition: border-color var(--bt-fast) var(--bt-ease);

      &:hover:not(.is-static) { border-color: var(--bt-border-strong); }
      &.is-static { cursor: default; }
    }

    .sb.is-console .sb-space { background: rgba(255, 255, 255, 0.06); box-shadow: none; }

    .sb-space__icon {
      width: 30px; height: 30px; border-radius: 8px; flex-shrink: 0;
      background: var(--bt-navy-900); color: #fff;
      display: inline-flex; align-items: center; justify-content: center;
      mat-icon { font-size: 17px; width: 17px; height: 17px; }
    }

    .sb.is-console .sb-space__icon { background: var(--bt-blue); }
    .sb[data-space='provider'] .sb-space__icon { background: #13254D; }
    .sb[data-space='enterprise'] .sb-space__icon { background: #1D3466; }

    .sb-space__text { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
    .sb-space__text strong { font-size: 13.5px; font-weight: 600; }
    .sb-space__text small { font-size: 11.5px; color: var(--sb-muted); }
    .sb-space__chevron { font-size: 18px; width: 18px; height: 18px; color: var(--sb-icon); }

    .sb-space-menu {
      position: absolute;
      top: calc(100% + 6px);
      left: 10px;
      right: 10px;
      z-index: 5;
      padding: 6px;
      border-radius: 12px;
      background: #fff;
      border: 1px solid var(--bt-border);
      box-shadow: var(--bt-shadow-pop);
      animation: sbPop 140ms var(--bt-ease);
    }

    .sb-space-menu__label { padding: 6px 8px 4px; font-size: 11.5px; color: var(--bt-subtle); font-weight: 500; }

    .sb-space-menu__item {
      width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 8px;
      border: none; background: transparent; font: inherit; font-size: 13.5px; color: var(--bt-text); cursor: pointer; text-align: left;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      span { flex: 1; }
      .check { color: var(--bt-blue); }
      &:hover { background: var(--bt-surface-sunken); }
      &.is-current { font-weight: 600; color: var(--bt-ink); }
    }

    @keyframes sbPop { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

    /* Outils */
    .sb-tools { display: flex; flex-direction: column; gap: 6px; padding: 12px 10px 4px; }

    .sb-cta {
      display: flex; align-items: center; justify-content: center; gap: 6px;
      height: 34px; border-radius: 9px; text-decoration: none;
      background: var(--bt-blue); color: #fff; font-weight: 600; font-size: 13.5px;
      box-shadow: 0 1px 2px rgba(16, 24, 40, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.1);
      transition: background var(--bt-fast) var(--bt-ease);
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:hover { background: var(--bt-blue-hover); color: #fff; }
    }

    .sb-search {
      display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 8px 0 10px;
      border-radius: 9px; border: 1px solid var(--sb-border); background: transparent;
      color: var(--sb-muted); font: inherit; font-size: 13px; cursor: pointer; text-align: left;
      mat-icon { font-size: 17px; width: 17px; height: 17px; }
      span { flex: 1; }
      kbd { font-family: var(--font-sans); font-size: 10.5px; font-weight: 600; padding: 1px 5px; border-radius: 5px;
        border: 1px solid var(--sb-border); color: var(--sb-muted); background: transparent; }
      &:hover { background: var(--sb-hover); color: var(--sb-text); }
    }

    /* Navigation */
    .sb-nav {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 6px 10px 12px;
    }

    .sb-group { margin-top: 10px; }
    .sb-group:first-child { margin-top: 4px; }

    .sb-group__label {
      padding: 6px 10px 4px;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--sb-muted);
    }

    .sb-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      height: 32px;
      padding: 0 10px;
      border-radius: 8px;
      color: var(--sb-text);
      text-decoration: none;
      font-weight: 500;
      white-space: nowrap;
      transition: background var(--bt-fast) var(--bt-ease), color var(--bt-fast) var(--bt-ease);

      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--sb-icon); flex-shrink: 0; }
      span { overflow: hidden; text-overflow: ellipsis; }

      &:hover { background: var(--sb-hover); color: var(--sb-active-text); }

      &.active {
        background: var(--sb-active-bg);
        color: var(--sb-active-text);
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(16, 24, 40, 0.06), 0 0 0 1px var(--sb-border);
        mat-icon { color: var(--bt-blue); }
      }
    }

    .sb.is-console .sb-item.active { box-shadow: none; mat-icon { color: #7FA6FF; } }

    /* Pied */
    .sb-foot {
      flex-shrink: 0;
      padding: 8px 10px 10px;
      border-top: 1px solid var(--sb-border);
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .sb-user {
      margin-top: 6px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px;
      border-radius: 10px;
      text-decoration: none;
      color: var(--sb-active-text);
      transition: background var(--bt-fast) var(--bt-ease);
      &:hover { background: var(--sb-hover); }
    }

    .sb-user__avatar {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; overflow: hidden;
      background: var(--bt-blue-soft); color: var(--bt-navy-900);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 650; text-transform: uppercase;
      img { width: 100%; height: 100%; object-fit: cover; }
    }

    .sb.is-console .sb-user__avatar { background: rgba(255, 255, 255, 0.12); color: #fff; }

    .sb-user__text { min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
    .sb-user__text strong { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sb-user__text small { font-size: 11.5px; color: var(--sb-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    @media (max-width: 1023px) {
      .sb { width: min(300px, 86vw); box-shadow: var(--bt-shadow-pop); }
      .sb-close { display: inline-flex; }
      .sb-item { height: 40px; }
    }

    @media (prefers-reduced-motion: reduce) {
      .sb { transition: none; }
    }
  `],
})
export class SidebarComponent implements OnDestroy {
  readonly spaces = SPACES;
  vm$: Observable<SidebarVm>;
  currentUrl = '';
  spaceMenuOpen = false;
  private sub: Subscription;

  constructor(
    private authService: AuthService,
    private router: Router,
    public sidebarService: SidebarService,
    private palette: CommandPaletteService,
    private market: MarketService,
  ) {
    this.currentUrl = this.router.url;
    const url$ = this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects || e.url),
      startWith(this.router.url),
    );
    this.sub = url$.subscribe((url) => {
      this.currentUrl = url;
      this.spaceMenuOpen = false;
    });

    const direct$ = this.market.isDirectPayment().pipe(startWith(false));
    this.vm$ = combineLatest([this.authService.currentUser$, this.authService.activeRole$, url$, direct$]).pipe(
      filter(([user]) => !!user),
      map(([user, activeRole, url, direct]) => {
        const u = user as User;
        const fromUrl = spaceFromUrl(url);
        const role = (fromUrl || activeRole || u.active_role || u.user_type || 'client') as SpaceRole;
        const roles = this.authService.getAvailableRoles().filter((r): r is SpaceRole => r in SPACES);
        return { user: u, space: spaceForPaymentMode(SPACES[role] || SPACES.client, direct), roles };
      }),
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest?.('.sb-space-wrap')) {
      this.spaceMenuOpen = false;
    }
  }

  isActive(role: SpaceRole, item: NavItem): boolean {
    return findNavItem(role, this.currentUrl)?.path === item.path;
  }

  onNavClick(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.sidebarService.setOpen(false);
    }
  }

  openPalette(): void {
    this.onNavClick();
    this.palette.open();
  }

  switchSpace(role: SpaceRole, current: SpaceRole): void {
    this.spaceMenuOpen = false;
    if (role === current) return;
    this.authService.switchRole(role).subscribe();
  }

  avatar(user: User): string | null {
    return mediaUrl(user.profile_picture);
  }

  initials(user: User): string {
    return ((user.first_name?.[0] || '') + (user.last_name?.[0] || '')) || (user.email?.[0] || 'U');
  }
}

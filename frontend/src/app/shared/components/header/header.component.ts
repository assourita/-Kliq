import { Component, OnInit, OnDestroy, HostListener, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { Router, NavigationEnd } from '@angular/router';
import { Observable, filter, map } from 'rxjs';
import { AuthService, User } from '../../../core/services/auth.service';
import { Web3Service, WalletInfo } from '../../../core/services/web3.service';
import { NotificationService, AppNotification } from '../../../core/services/notification.service';
import { SidebarService } from '../../../core/services/sidebar.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { SPACES, SpaceRole, findNavItem, spaceFromUrl } from '../../../core/constants/navigation';
import { interval, Subscription } from 'rxjs';

import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { mediaUrl } from '../../../core/utils/media-url';
import { BrandMarkComponent } from '../brand/brand-mark.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatTooltipModule, BrandMarkComponent],
  template: `
    <header class="tb" *ngIf="currentUser$ | async as user">
      <button
        type="button"
        class="tb-icon"
        *ngIf="showSidebarToggle"
        (click)="sidebarService.toggle()"
        [attr.aria-label]="sidebarService.isOpen ? 'Masquer le menu' : 'Afficher le menu'"
        [matTooltip]="sidebarService.isOpen ? 'Masquer le menu' : 'Afficher le menu'"
      >
        <mat-icon>{{ sidebarService.isOpen ? 'menu_open' : 'menu' }}</mat-icon>
      </button>

      <a *ngIf="!showSidebarToggle" [routerLink]="dashboardLink" class="tb-brand">
        <bt-brand-mark [size]="26"></bt-brand-mark>
        <span>BlockTask</span>
      </a>

      <nav class="tb-crumbs" aria-label="Fil d'Ariane" *ngIf="showSidebarToggle">
        <a [routerLink]="dashboardLink" class="tb-crumbs__space">{{ spaceLabel }}</a>
        <ng-container *ngIf="pageLabel">
          <mat-icon>chevron_right</mat-icon>
          <span class="tb-crumbs__page">{{ pageLabel }}</span>
        </ng-container>
      </nav>

      <span class="tb-spacer"></span>

      <button type="button" class="tb-search" (click)="palette.open()" aria-label="Rechercher (Ctrl K)">
        <mat-icon>search</mat-icon>
        <span>Rechercher…</span>
        <kbd>Ctrl K</kbd>
      </button>

      <div class="tb-actions">
        <!-- Notifications -->
        <div class="dropdown-wrap">
          <button type="button" class="tb-icon" (click)="toggleNotif($event)" aria-label="Notifications" [class.is-on]="notifOpen">
            <mat-icon>notifications_none</mat-icon>
            <span class="tb-badge" *ngIf="notifCount > 0">{{ notifCount > 99 ? '99+' : notifCount }}</span>
          </button>
          <div class="dd notif-panel" *ngIf="notifOpen" (click)="$event.stopPropagation()" role="dialog" aria-label="Notifications">
            <div class="dd-head">
              <strong>Notifications</strong>
              <button type="button" class="dd-link" *ngIf="notifCount > 0" (click)="markAllRead()">Tout marquer comme lu</button>
            </div>
            <div class="notif-list" *ngIf="notifications.length; else noNotif">
              <button type="button" class="notif-item" *ngFor="let n of notifications"
                      [class.unread]="!n.is_read" (click)="openNotification(n)">
                <span class="notif-dot" [class.is-on]="!n.is_read"></span>
                <span class="notif-body">
                  <span class="notif-title">{{ n.title }}</span>
                  <span class="notif-msg">{{ n.message }}</span>
                  <span class="notif-time">{{ n.created_at | date:'d MMM, HH:mm' }}</span>
                </span>
              </button>
            </div>
            <ng-template #noNotif>
              <div class="dd-empty">
                <mat-icon>notifications_none</mat-icon>
                <strong>Vous êtes à jour</strong>
                <span>Les mises à jour de vos missions et paiements apparaîtront ici.</span>
              </div>
            </ng-template>
          </div>
        </div>

        <!-- Compte -->
        <div class="dropdown-wrap">
          <button type="button" class="tb-avatar" (click)="toggleProfile($event)" aria-label="Mon compte">
            <img *ngIf="mediaSrc(user.profile_picture); else initials"
                 [src]="mediaSrc(user.profile_picture)" [alt]="user.first_name"
                 (error)="user.profile_picture = undefined" />
            <ng-template #initials>
              <span>{{ ((user.first_name[0] || '') + (user.last_name[0] || '')) | uppercase }}</span>
            </ng-template>
          </button>

          <div class="dd profile-panel" *ngIf="profileOpen" (click)="$event.stopPropagation()">
            <div class="dd-user">
              <strong>{{ user.first_name }} {{ user.last_name }}</strong>
              <span>{{ user.email }}</span>
              <span class="dd-space">Espace {{ getRoleLabel(currentSpace$) }}</span>
            </div>
            <div class="dd-sep"></div>
            <a class="dd-item" [routerLink]="['/', currentSpace$, 'profile']" (click)="closeDropdowns()">
              <mat-icon>person_outline</mat-icon><span>Mon profil</span>
            </a>
            <a class="dd-item" [routerLink]="['/', currentSpace$, 'dashboard']" (click)="closeDropdowns()">
              <mat-icon>space_dashboard</mat-icon><span>Tableau de bord</span>
            </a>
            <a class="dd-item" [routerLink]="['/admin/settings']" (click)="closeDropdowns()" *ngIf="user.user_type === 'admin'">
              <mat-icon>tune</mat-icon><span>Paramètres</span>
            </a>

            <ng-container *ngIf="user.secondary_role">
              <div class="dd-sep"></div>
              <div class="dd-label">Changer d'espace</div>
              <button type="button" class="dd-item"
                *ngIf="currentSpace$ !== user.user_type"
                (click)="switchRole(user.user_type); closeDropdowns()">
                <mat-icon>swap_horiz</mat-icon>
                <span>Espace {{ getRoleLabel(user.user_type) }}</span>
                <em>Principal</em>
              </button>
              <button type="button" class="dd-item"
                *ngIf="currentSpace$ !== user.secondary_role"
                (click)="switchRole(user.secondary_role!); closeDropdowns()">
                <mat-icon>swap_horiz</mat-icon>
                <span>Espace {{ getRoleLabel(user.secondary_role!) }}</span>
                <em>Secondaire</em>
              </button>
            </ng-container>

            <div class="dd-sep"></div>
            <button type="button" class="dd-item is-danger" (click)="logout()">
              <mat-icon>logout</mat-icon><span>Se déconnecter</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  `,
  styles: [`
    :host { display: block; position: sticky; top: 0; z-index: 900; }

    .tb {
      height: var(--bt-topbar-h);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 20px 0 14px;
      background: rgba(247, 248, 250, 0.82);
      backdrop-filter: saturate(180%) blur(12px);
      -webkit-backdrop-filter: saturate(180%) blur(12px);
      border-bottom: 1px solid var(--bt-border);
      color: var(--bt-ink);
    }

    .tb-icon {
      position: relative;
      width: 34px; height: 34px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--bt-muted);
      display: inline-flex; align-items: center; justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: background var(--bt-fast) var(--bt-ease), color var(--bt-fast) var(--bt-ease);
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
      &:hover, &.is-on { background: #fff; border-color: var(--bt-border); color: var(--bt-ink); }
    }

    .tb-badge {
      position: absolute; top: 3px; right: 2px;
      min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px;
      background: var(--bt-danger); color: #fff; font-size: 10px; font-weight: 700; line-height: 16px; text-align: center;
      box-shadow: 0 0 0 2px var(--bt-bg);
    }

    .tb-brand {
      display: inline-flex; align-items: center; gap: 10px; text-decoration: none;
      font-weight: 700; font-size: 15.5px; letter-spacing: -0.02em; color: var(--bt-ink);
      margin-left: 4px;
    }

    .tb-crumbs {
      display: flex; align-items: center; gap: 2px; min-width: 0;
      font-size: 13.5px; margin-left: 4px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--bt-subtle); flex-shrink: 0; }
    }

    .tb-crumbs__space { color: var(--bt-muted); text-decoration: none; white-space: nowrap; padding: 4px 6px; border-radius: 6px;
      &:hover { color: var(--bt-ink); background: #fff; } }
    .tb-crumbs__page { color: var(--bt-ink); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 4px 6px; }

    .tb-spacer { flex: 1; }

    .tb-search {
      display: flex; align-items: center; gap: 8px;
      width: 260px; height: 34px; padding: 0 8px 0 10px;
      border-radius: 9px; border: 1px solid var(--bt-border); background: #fff;
      color: var(--bt-subtle); font: inherit; font-size: 13px; cursor: pointer; text-align: left;
      box-shadow: var(--bt-shadow-xs);
      transition: border-color var(--bt-fast) var(--bt-ease);
      mat-icon { font-size: 17px; width: 17px; height: 17px; }
      span { flex: 1; }
      kbd { font-family: var(--font-sans); font-size: 10.5px; font-weight: 600; padding: 1px 5px; border-radius: 5px;
        border: 1px solid var(--bt-border); color: var(--bt-subtle); background: var(--bt-surface-muted); }
      &:hover { border-color: var(--bt-border-strong); color: var(--bt-muted); }
    }

    .tb-actions { display: flex; align-items: center; gap: 6px; margin-left: 6px; }

    .dropdown-wrap { position: relative; display: flex; align-items: center; }

    .tb-avatar {
      width: 32px; height: 32px; border-radius: 50%; padding: 0; border: none; cursor: pointer; overflow: hidden;
      background: var(--bt-navy-900); color: #fff; font-size: 12px; font-weight: 650;
      display: inline-flex; align-items: center; justify-content: center;
      box-shadow: 0 0 0 1px var(--bt-border), 0 0 0 3px #fff;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
      &:focus-visible { outline: none; box-shadow: var(--bt-ring); }
    }

    /* Menus déroulants */
    .dd {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      background: #fff;
      border-radius: 12px;
      border: 1px solid var(--bt-border);
      box-shadow: var(--bt-shadow-pop);
      z-index: 9999;
      overflow: hidden;
      animation: ddIn 140ms var(--bt-ease);
    }

    @keyframes ddIn { from { opacity: 0; transform: translateY(-4px) scale(0.99); } to { opacity: 1; transform: none; } }

    .profile-panel { width: 260px; padding: 6px; }
    .notif-panel { width: 360px; }

    .dd-user { padding: 8px 10px 6px; display: flex; flex-direction: column; gap: 1px; }
    .dd-user strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
    .dd-user span { font-size: 12.5px; color: var(--bt-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dd-user .dd-space { margin-top: 6px; align-self: flex-start; font-size: 11.5px; font-weight: 600; color: var(--bt-blue-strong);
      background: var(--bt-blue-soft); padding: 1px 8px; border-radius: 6px; }

    .dd-sep { height: 1px; background: var(--bt-border); margin: 6px -6px; }
    .dd-label { padding: 4px 10px; font-size: 11.5px; color: var(--bt-subtle); font-weight: 500; }

    .dd-item {
      width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px;
      border: none; background: transparent; font: inherit; font-size: 13.5px; color: var(--bt-text);
      text-decoration: none; cursor: pointer; text-align: left;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      span { flex: 1; }
      em { font-style: normal; font-size: 11px; color: var(--bt-subtle); }
      &:hover { background: var(--bt-surface-sunken); color: var(--bt-ink); }
      &.is-danger { color: var(--bt-danger-strong); mat-icon { color: var(--bt-danger); } }
      &.is-danger:hover { background: var(--bt-danger-soft); }
    }

    .dd-head {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 14px; border-bottom: 1px solid var(--bt-border);
      strong { font-size: 13.5px; font-weight: 600; }
    }

    .dd-link { border: none; background: none; color: var(--bt-blue-strong); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; }

    .notif-list { max-height: 380px; overflow-y: auto; }

    .notif-item {
      width: 100%; display: flex; gap: 10px; padding: 12px 14px; text-align: left;
      border: none; border-bottom: 1px solid var(--bt-border); background: #fff; cursor: pointer; font: inherit;
      &:last-child { border-bottom: none; }
      &:hover { background: #FAFBFC; }
    }

    .notif-dot { width: 7px; height: 7px; margin-top: 6px; border-radius: 50%; flex-shrink: 0; background: transparent;
      &.is-on { background: var(--bt-blue); } }
    .notif-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .notif-title { font-size: 13px; font-weight: 600; color: var(--bt-ink); }
    .notif-item:not(.unread) .notif-title { font-weight: 500; color: var(--bt-text); }
    .notif-msg { font-size: 12.5px; color: var(--bt-muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .notif-time { font-size: 11.5px; color: var(--bt-subtle); }

    .dd-empty {
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 32px 24px;
      mat-icon { font-size: 26px; width: 26px; height: 26px; color: var(--bt-subtle); margin-bottom: 4px; }
      strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
      span { font-size: 12.5px; color: var(--bt-muted); }
    }

    @media (max-width: 900px) {
      .tb-search { width: 34px; padding: 0; justify-content: center; span, kbd { display: none; } }
    }

    @media (max-width: 640px) {
      .tb { padding: 0 10px; gap: 4px; }
      .tb-crumbs__space, .tb-crumbs mat-icon { display: none; }
      .dd.notif-panel, .dd.profile-panel {
        position: fixed; top: calc(var(--bt-topbar-h) + 6px); left: 8px; right: 8px; width: auto;
        max-height: min(72vh, 480px); overflow-y: auto;
      }
    }
  `]
})
export class HeaderComponent implements OnInit, OnDestroy {
  private ui = inject(UiDialogService);
  currentUser$: Observable<User | null>;
  wallet$: Observable<WalletInfo | null>;
  notifCount = 0;
  notifications: AppNotification[] = [];
  profileOpen = false;
  notifOpen = false;
  showSidebarToggle = false;
  spaceLabel = '';
  pageLabel = '';
  private notifSub?: Subscription;
  private subs = new Subscription();

  /** Espace actif détecté depuis l'URL (client, provider, enterprise, admin) */
  currentSpace$ = 'client';

  get dashboardLink(): string[] {
    return ['/', this.currentSpace$, 'dashboard'];
  }

  mediaSrc(path: string | null | undefined): string | null {
    return mediaUrl(path);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('.dropdown-wrap')) {
      return;
    }
    this.profileOpen = false;
    this.notifOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeDropdowns();
  }

  constructor(
    private authService: AuthService,
    private web3Service: Web3Service,
    private notificationService: NotificationService,
    private router: Router,
    public sidebarService: SidebarService,
    public palette: CommandPaletteService,
  ) {
    this.currentUser$ = this.authService.currentUser$;
    this.wallet$ = this.web3Service.wallet$;

    this.subs.add(
      this.router.events.pipe(
        filter(event => event instanceof NavigationEnd),
        map((event: any) => event.urlAfterRedirects || event.url),
      ).subscribe((url: string) => this.onUrl(url)),
    );
  }

  ngOnInit(): void {
    this.onUrl(this.router.url);

    this.subs.add(this.authService.currentUser$.subscribe(user => {
      if (user) {
        this.loadNotifications();
        this.notifSub?.unsubscribe();
        this.notifSub = interval(60000).subscribe(() => this.loadNotifications());
      }
    }));
  }

  ngOnDestroy(): void {
    this.notifSub?.unsubscribe();
    this.subs.unsubscribe();
  }

  private onUrl(url: string): void {
    this.updateSidebarToggle(url);
    const space = spaceFromUrl(url);
    if (space) {
      this.currentSpace$ = space;
      this.authService.syncActiveRoleFromRoute(space);
    } else {
      this.currentSpace$ = (this.authService.getActiveRole() as SpaceRole) || 'client';
    }
    const role = this.currentSpace$ as SpaceRole;
    this.spaceLabel = SPACES[role]?.label || 'BlockTask';
    this.pageLabel = url.startsWith('/help') ? 'Aide & support' : (findNavItem(role, url)?.label || '');
    this.closeDropdowns();
  }

  loadNotifications(): void {
    this.notificationService.getUnreadCount().subscribe({
      next: (r: { count: number }) => this.notifCount = r.count
    });
    if (this.notifOpen) {
      this.notificationService.getNotifications().subscribe({
        next: (list: AppNotification[]) => this.notifications = list.slice(0, 20)
      });
    }
  }

  toggleNotif(e: Event): void {
    e.stopPropagation();
    this.notifOpen = !this.notifOpen;
    this.profileOpen = false;
    if (this.notifOpen) {
      this.notificationService.getNotifications().subscribe({
        next: (list: AppNotification[]) => this.notifications = list.slice(0, 20)
      });
    }
  }

  openNotification(n: AppNotification): void {
    if (!n.is_read) {
      this.notificationService.markRead(n.id).subscribe(() => {
        n.is_read = true;
        this.notifCount = Math.max(0, this.notifCount - 1);
      });
    }
    if (n.mission_id) {
      const space = this.currentSpace$ || 'client';
      if (space === 'provider' && n.notification_type === 'mission_accepted') {
        this.router.navigate(['/provider/missions'], {
          queryParams: { deposit: n.mission_id },
        });
      } else {
        this.router.navigate([`/${space}/missions`, n.mission_id]);
      }
      this.closeDropdowns();
    }
  }

  markAllRead(): void {
    this.notificationService.markAllRead().subscribe(() => {
      this.notifications = this.notifications.map(n => ({ ...n, is_read: true }));
      this.notifCount = 0;
    });
  }

  toggleProfile(e: Event): void {
    e.stopPropagation();
    this.profileOpen = !this.profileOpen;
    this.notifOpen = false;
  }

  closeDropdowns(): void {
    this.profileOpen = false;
    this.notifOpen = false;
  }

  private updateSidebarToggle(url: string): void {
    const sidebarRoutes = ['/client', '/provider', '/enterprise', '/admin', '/help'];
    this.showSidebarToggle = sidebarRoutes.some(route => url.startsWith(route));
  }

  async connectWallet(): Promise<void> {
    try {
      await this.web3Service.connectWallet();
    } catch (error: any) {
      console.error('Failed to connect wallet:', error);
      void this.ui.alert(error.message || 'Impossible de connecter le wallet');
    }
  }

  async disconnectWallet(): Promise<void> {
    if ((await this.ui.confirm('Déconnecter le wallet ?', { danger: true }))) {
      this.web3Service.disconnectWallet();
    }
  }

  logout(): void {
    this.authService.logout();
  }

  switchRole(role: string): void {
    this.authService.switchRole(role).subscribe();
  }

  getRoleLabel(role: string): string {
    const labels: { [key: string]: string } = {
      client: 'Client',
      provider: 'Prestataire',
      enterprise: 'Entreprise',
      admin: 'Administrateur'
    };
    return labels[role] || role;
  }
}

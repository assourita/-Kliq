import { Component, OnInit } from '@angular/core';
import { Router, NavigationEnd, NavigationError } from '@angular/router';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HeaderComponent } from './shared/components/header/header.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { CommandPaletteComponent } from './shared/components/command-palette/command-palette.component';
import { SidebarService } from './core/services/sidebar.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule, HeaderComponent, SidebarComponent, CommandPaletteComponent],
  template: `
    <div
      class="shell"
      [attr.data-space]="space"
      [class.has-sidebar]="showSidebar"
      [class.sidebar-open]="showSidebar && (sidebarService.isOpen$ | async)"
    >
      <app-sidebar *ngIf="showSidebar"></app-sidebar>
      <div
        class="sidebar-overlay"
        *ngIf="showSidebar && (sidebarService.isOpen$ | async)"
        (click)="sidebarService.setOpen(false)"
      ></div>

      <div class="shell-main">
        <app-header *ngIf="showHeader"></app-header>
        <main class="content" [class.bare-content]="!showHeader && !showSidebar">
          <router-outlet></router-outlet>
        </main>
      </div>

      <app-command-palette></app-command-palette>
    </div>
  `,
  styles: [`
    .shell {
      min-height: 100vh;
      background: var(--bt-bg);
    }

    .shell-main {
      min-width: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      transition: margin-left 220ms var(--bt-ease);
    }

    .content {
      flex: 1;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 28px 32px 48px;
      overflow-x: hidden;
    }

    .content.bare-content {
      padding: 0;
      min-height: 100vh;
    }

    .sidebar-overlay { display: none; }

    /* Entrée de page discrète */
    .content ::ng-deep > *:not(router-outlet) {
      animation: pageEnter 220ms var(--bt-ease);
    }

    @keyframes pageEnter {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: none; }
    }

    /* Desktop : menu latéral ancré */
    @media (min-width: 1024px) {
      .shell.has-sidebar.sidebar-open .shell-main {
        margin-left: var(--bt-sidebar-w);
      }
    }

    @media (min-width: 1600px) {
      .content { padding: 32px 48px 56px; }
    }

    /* Tablette et mobile : tiroir par-dessus le contenu */
    @media (max-width: 1023px) {
      .sidebar-overlay {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(7, 19, 48, 0.4);
        backdrop-filter: blur(2px);
        z-index: 1050;
        animation: fadeIn 160ms var(--bt-ease);
      }

      .content { padding: 22px 20px 40px; }
    }

    @media (max-width: 640px) {
      .content { padding: 16px 12px 32px; }
    }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

    @media (prefers-reduced-motion: reduce) {
      .shell-main { transition: none; }
      .content ::ng-deep > * { animation: none !important; }
    }

    @media print {
      .shell-main { margin-left: 0 !important; }
      .content { padding: 0; }
      .sidebar-overlay { display: none !important; }
    }
  `]
})
export class AppComponent implements OnInit {
  /** Masqué par défaut : la landing / auth ont leur propre chrome. */
  showHeader = false;
  showSidebar = false;
  /** Espace courant (client, provider…) : sert au thème propre à chaque espace. */
  space: string | null = null;

  /**
   * Header global uniquement sur les espaces connectés (évite le double header
   * quand un hash type #/taskers laisse un path inconnu tout en affichant la landing).
   */
  private headerRoutes = ['/client', '/provider', '/enterprise', '/admin', '/help', '/security', '/privacy', '/terms', '/providers'];
  private sidebarRoutes = ['/client', '/provider', '/enterprise', '/admin', '/help', '/security', '/privacy', '/terms'];

  constructor(
    private router: Router,
    public sidebarService: SidebarService,
  ) {}

  ngOnInit(): void {
    this.updateChrome(this.router.url);
    this.router.events
      .pipe(filter((event): event is NavigationError => event instanceof NavigationError))
      .subscribe((event) => this.recoverFromStaleBundle(event));
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.updateChrome(event.urlAfterRedirects || event.url);
      });
  }

  /**
   * Après un nouveau déploiement, les anciens fichiers JS (pages chargées à la demande)
   * n'existent plus : un onglet resté ouvert ne peut plus naviguer. On recharge alors
   * la page cible une seule fois pour récupérer la nouvelle version.
   */
  private recoverFromStaleBundle(event: NavigationError): void {
    const message = String(event.error?.message || event.error || '');
    const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed|error loading dynamically imported module/i.test(message);
    if (!isChunkError) return;
    const key = 'bt_chunk_reload';
    const last = Number(sessionStorage.getItem(key) || 0);
    if (Date.now() - last < 15000) return;
    sessionStorage.setItem(key, String(Date.now()));
    window.location.assign(event.url || '/');
  }

  private updateChrome(url: string): void {
    // Ignore fragments (#/taskers, #missions…) — ils ne doivent pas activer le chrome app.
    const withoutHash = (url || '/').split('#')[0];
    const path = (withoutHash.split('?')[0] || '/').replace(/\/+$/, '') || '/';
    const seg = path.split('/')[1] || '';
    // Le profil public d'un prestataire (/providers/:id) est consulté par les clients.
    this.space = ['client', 'provider', 'enterprise', 'admin'].includes(seg) ? seg : seg === 'providers' ? 'client' : null;
    // Les fenêtres (dialogues) s'ouvrent hors de .shell : on reporte l'espace sur <body>.
    if (this.space) document.body.setAttribute('data-space', this.space);
    else document.body.removeAttribute('data-space');
    this.showHeader = this.headerRoutes.some(
      (route) => path === route || path.startsWith(route + '/')
    );
    this.showSidebar = this.sidebarRoutes.some(
      (route) => path === route || path.startsWith(route + '/')
    );
  }
}

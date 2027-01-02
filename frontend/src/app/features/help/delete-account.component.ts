import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { environment } from '../../../environments/environment';
import { SUPPORT_CONTACT } from '../../core/constants/help-content';
import { AuthService } from '../../core/services/auth.service';

/** Page publique : explique la suppression et permet de la faire une fois connecté. */
@Component({
  selector: 'app-delete-account',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatButtonModule],
  template: `
    <main class="page">
      <h1>Supprimer mon compte Kliq</h1>

      <ng-container *ngIf="!done; else doneTpl">
        <section class="card">
          <h2>Ce qui est effacé</h2>
          <p>Votre nom, e-mail, téléphone, adresse, photo, pièces d'identité, position, moyens de paiement et notifications.
            La suppression est immédiate et définitive.</p>
          <h2>Ce qui est conservé</h2>
          <p>Les missions, paiements et avis déjà échangés restent visibles pour l'autre partie et pour la comptabilité,
            sous le nom « Compte supprimé ».</p>
        </section>

        <section class="card" *ngIf="!loggedIn">
          <p>Connectez-vous, puis revenez sur cette page pour supprimer votre compte.</p>
          <a mat-flat-button color="primary" routerLink="/login">Se connecter</a>
          <p class="muted">Vous n'arrivez plus à vous connecter ? Écrivez à
            <a href="mailto:{{ contact.email }}">{{ contact.email }}</a> depuis l'adresse e-mail de votre compte.</p>
        </section>

        <section class="card" *ngIf="loggedIn && blockers.length">
          <h2>Suppression impossible pour le moment</h2>
          <ul><li *ngFor="let b of blockers">{{ b }}</li></ul>
        </section>

        <form class="card" *ngIf="loggedIn && ready && !blockers.length" (ngSubmit)="submit()">
          <label *ngIf="passwordRequired">Mot de passe
            <input type="password" name="password" autocomplete="current-password" [(ngModel)]="password" />
          </label>
          <label>Écrivez SUPPRIMER pour confirmer
            <input name="confirm" autocomplete="off" [(ngModel)]="confirm" />
          </label>
          <p class="error" role="alert" *ngIf="error">{{ error }}</p>
          <button mat-flat-button color="warn" type="submit" [disabled]="busy || !canSubmit">
            {{ busy ? 'Suppression…' : 'Supprimer définitivement mon compte' }}
          </button>
        </form>
      </ng-container>

      <ng-template #doneTpl>
        <section class="card">
          <h2>Compte supprimé</h2>
          <p>Vos données personnelles ont été effacées.</p>
          <a mat-stroked-button routerLink="/">Retour à l'accueil</a>
        </section>
      </ng-template>
    </main>
  `,
  styles: [`
    .page { max-width: 640px; margin: 0 auto; padding: 24px 16px 48px; }
    h1 { font-size: 26px; line-height: 1.25; color: #0B1B3F; }
    h2 { font-size: 16px; margin: 0 0 4px; color: #0B1B3F; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px 18px; margin-top: 14px; }
    .card p { margin: 0 0 14px; line-height: 1.55; color: #334155; }
    label { display: block; font-weight: 600; font-size: 14px; margin-bottom: 14px; }
    input { display: block; box-sizing: border-box; width: 100%; height: 42px; margin-top: 6px; padding: 0 12px;
      border: 1px solid #cbd5e1; border-radius: 10px; font: inherit; }
    .error { color: #b42318 !important; }
    .muted { margin-top: 14px !important; font-size: 13px; }
  `],
})
export class DeleteAccountComponent implements OnInit {
  readonly contact = SUPPORT_CONTACT;
  loggedIn = !!localStorage.getItem('access_token');
  ready = false;
  blockers: string[] = [];
  passwordRequired = true;
  password = '';
  confirm = '';
  error = '';
  busy = false;
  done = false;
  private readonly url = `${environment.apiUrl}/users/me/delete/`;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canSubmit(): boolean {
    return this.confirm.trim().toUpperCase() === 'SUPPRIMER' && (!this.passwordRequired || !!this.password);
  }

  ngOnInit(): void {
    if (!this.loggedIn) return;
    this.http.get<{ blockers: string[]; password_required: boolean }>(this.url).subscribe({
      next: (r) => { this.blockers = r.blockers; this.passwordRequired = r.password_required; this.ready = true; },
      error: () => (this.loggedIn = false),
    });
  }

  submit(): void {
    if (!this.canSubmit) return;
    this.busy = true;
    this.error = '';
    this.http.post(this.url, { password: this.password, confirm: this.confirm }).subscribe({
      next: () => { this.done = true; this.auth.clearSession({ redirectToLogin: false }); },
      error: (e) => { this.busy = false; this.error = e.error?.error || 'Suppression impossible. Réessayez.'; },
    });
  }
}

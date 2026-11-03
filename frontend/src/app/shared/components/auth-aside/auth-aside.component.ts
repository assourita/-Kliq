import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

/** Panneau de confiance des pages d'authentification (illustration du fonctionnement). */
@Component({
  selector: 'bt-auth-aside',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <aside class="au-aside" aria-label="Pourquoi BlockTask">
      <h2>{{ title }}</h2>
      <p>{{ lead }}</p>

      <ul class="au-points">
        <li>
          <mat-icon>lock</mat-icon>
          <div><strong>Paiement protégé par escrow</strong><span>Bloqué à la publication, versé après validation des preuves.</span></div>
        </li>
        <li>
          <mat-icon>verified_user</mat-icon>
          <div><strong>Prestataires vérifiés</strong><span>Identité contrôlée et réputation calculée sur les missions réalisées.</span></div>
        </li>
        <li>
          <mat-icon>near_me</mat-icon>
          <div><strong>Suivi en direct</strong><span>Position, progression et preuves de chaque intervention.</span></div>
        </li>
      </ul>

      <div class="au-mock" aria-hidden="true">
        <div class="au-mock__head">
          <span>Exemple de mission</span>
          <em>Fonds bloqués</em>
        </div>
        <div class="au-mock__flow">
          <div class="au-mock__node"><span>Client</span><strong>25 000</strong></div>
          <mat-icon>arrow_forward</mat-icon>
          <div class="au-mock__node is-active"><span>Escrow</span><strong>25 000</strong></div>
          <mat-icon>arrow_forward</mat-icon>
          <div class="au-mock__node"><span>Prestataire</span><strong>—</strong></div>
        </div>
      </div>
    </aside>
  `,
  styles: [`:host { display: contents; }`],
})
export class AuthAsideComponent {
  @Input() title = 'Le paiement reste bloqué jusqu\'à votre validation.';
  @Input() lead = 'BlockTask met en relation clients, prestataires et entreprises au Mali, avec un cadre de confiance à chaque étape de la mission.';
}

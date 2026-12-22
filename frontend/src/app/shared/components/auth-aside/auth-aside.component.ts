import { Component, Input, OnInit } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

/** Panneau de confiance des pages d'authentification — photo terrain + preuves. */
@Component({
  selector: 'bt-auth-aside',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <aside class="au-aside" aria-label="Pourquoi BlockTask">
      <div class="au-aside__media" aria-hidden="true">
        <img [src]="image" alt="" width="1200" height="1600" />
        <div class="au-aside__veil"></div>
      </div>

      <div class="au-aside__content">
        <p class="au-aside__eyebrow">{{ eyebrow }}</p>
        <h2>{{ direct && title === defaultTitle ? directTitle : title }}</h2>
        <p class="au-aside__lead">{{ lead }}</p>

        <ul class="au-points">
          <li *ngFor="let point of points">
            <span class="au-points__icon"><mat-icon>{{ point.icon }}</mat-icon></span>
            <div>
              <strong>{{ point.title }}</strong>
              <span>{{ point.text }}</span>
            </div>
          </li>
        </ul>

        <div class="au-mock" aria-hidden="true" *ngIf="!direct">
          <div class="au-mock__head">
            <span>Mission · Livraison Hamdallaye</span>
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
      </div>
    </aside>
  `,
  styles: [`:host { display: contents; }`],
})
export class AuthAsideComponent implements OnInit {
  readonly defaultTitle = 'Le paiement reste bloqué jusqu’à votre validation.';
  readonly directTitle = 'Des prestataires vérifiés, payés directement.';
  @Input() title = this.defaultTitle;
  direct = false;

  constructor(private market: MarketService) {}

  ngOnInit(): void {
    this.market.isDirectPayment().subscribe((d) => (this.direct = d));
  }
  @Input() lead =
    'BlockTask met en relation clients, prestataires et entreprises au Mali, avec un cadre de confiance à chaque étape de la mission.';
  @Input() eyebrow = 'Plateforme de missions';
  @Input() image = 'assets/images/landing/hero-mission.jpg';

  get points() {
    if (!this.direct) return this.escrowPoints;
    return [
      {
        icon: 'handshake',
        title: 'Paiement direct, sans commission',
        text: 'Le client paie le prestataire à la fin, en espèces ou Mobile Money.',
      },
      ...this.escrowPoints.slice(1),
    ];
  }

  private readonly escrowPoints = [
    {
      icon: 'lock',
      title: 'Paiement protégé par escrow',
      text: 'Bloqué à la publication, versé après validation des preuves.',
    },
    {
      icon: 'verified_user',
      title: 'Prestataires vérifiés',
      text: 'Identité contrôlée et réputation calculée sur les missions.',
    },
    {
      icon: 'near_me',
      title: 'Suivi en direct',
      text: 'Position, progression et preuves de chaque intervention.',
    },
  ];
}

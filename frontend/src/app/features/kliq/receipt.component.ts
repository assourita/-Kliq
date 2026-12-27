import { Component, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { formatXOF } from '../../core/constants/africa.constants';
import { KliqService, MissionReceipt } from '../../core/services/kliq.service';
import { BrandMarkComponent } from '../../shared/components/brand/brand-mark.component';

/** Reçu d'un paiement direct : à imprimer, enregistrer en PDF ou partager. */
@Component({
  selector: 'app-receipt',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, BrandMarkComponent],
  template: `
    <div class="page">
      <button mat-button class="back no-print" (click)="back()"><mat-icon>arrow_back</mat-icon> Retour</button>
      <p class="state" *ngIf="loading">Chargement…</p>
      <p class="state" *ngIf="error">{{ error }}</p>

      <article class="ticket" *ngIf="r">
        <div class="top">
          <div class="brand"><bt-brand-mark [size]="32"></bt-brand-mark><strong>Kliq</strong><span>{{ r.number }}</span></div>
          <p class="amount">{{ r.amount != null ? xof(r.amount) : '—' }}</p>
          <span class="state-pill" [class.ok]="r.status === 'confirmed'">
            <mat-icon>{{ r.status === 'confirmed' ? 'verified' : 'schedule' }}</mat-icon>
            {{ r.status === 'confirmed' ? 'Paiement confirmé' : 'En attente de confirmation' }}
          </span>
        </div>
        <dl>
          <div><dt>Mission</dt><dd>{{ r.mission.title }}</dd></div>
          <div *ngIf="r.mission.category"><dt>Catégorie</dt><dd>{{ r.mission.category }}</dd></div>
          <div><dt>Client</dt><dd>{{ r.client?.name || '—' }}</dd></div>
          <div><dt>Prestataire</dt><dd>{{ r.provider?.name || '—' }}</dd></div>
          <div><dt>Moyen de paiement</dt><dd>{{ r.method_label || '—' }}</dd></div>
          <div><dt>Payé le</dt><dd>{{ r.declared_at ? (r.declared_at | date:'d MMMM y, HH:mm') : '—' }}</dd></div>
          <div><dt>Reçu confirmé le</dt><dd>{{ r.confirmed_at ? (r.confirmed_at | date:'d MMMM y, HH:mm') : '—' }}</dd></div>
        </dl>
        <p class="note">{{ r.note }}</p>
      </article>

      <div class="actions no-print" *ngIf="r">
        <button mat-flat-button color="primary" (click)="print()"><mat-icon>print</mat-icon> Imprimer ou enregistrer en PDF</button>
        <button mat-stroked-button (click)="copy()"><mat-icon>content_copy</mat-icon> {{ copied ? 'Copié' : 'Copier le texte' }}</button>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 560px; margin: 0 auto; padding: 16px 16px 48px; }
    .state { color: #5B6785; }
    .ticket { background: #fff; border-radius: 24px; overflow: hidden; box-shadow: 0 6px 24px rgba(11,27,63,.10); }
    .top { background: linear-gradient(135deg, #1D3466, #0B1B3F); color: #fff; padding: 22px; display: grid; gap: 10px; }
    .brand { display: flex; align-items: center; gap: 8px; }
    .brand strong { font-size: 18px; flex: 1; }
    .brand span { font-size: 12px; color: #C9D3EA; font-weight: 700; }
    .amount { margin: 0; font-size: 34px; font-weight: 800; letter-spacing: -.02em; }
    .state-pill { justify-self: start; display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; background: #FFF1E6; color: #C2410C; font-size: 12px; font-weight: 800; }
    .state-pill.ok { background: #E8F7EE; color: #15803D; }
    .state-pill mat-icon { font-size: 16px; width: 16px; height: 16px; }
    dl { margin: 0; padding: 8px 22px; }
    dl div { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px dashed #E6EBF5; }
    dl div:last-child { border-bottom: 0; }
    dt { color: #5B6785; font-size: 13px; }
    dd { margin: 0; color: #0B1B3F; font-weight: 700; text-align: right; }
    .note { margin: 0; padding: 0 22px 22px; color: #5B6785; font-size: 12px; line-height: 1.5; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    @media print { .no-print { display: none !important; } .ticket { box-shadow: none; } }
  `],
})
export class ReceiptComponent implements OnInit {
  r: MissionReceipt | null = null;
  loading = true;
  error = '';
  copied = false;

  constructor(private route: ActivatedRoute, private kliq: KliqService, private location: Location) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') || '';
    this.kliq.receipt(id).subscribe({
      next: (r) => { this.r = r; this.loading = false; },
      error: (e) => { this.error = e?.error?.error || 'Reçu indisponible.'; this.loading = false; },
    });
  }

  xof(v: number): string {
    return formatXOF(v);
  }

  back(): void {
    this.location.back();
  }

  print(): void {
    window.print();
  }

  copy(): void {
    if (!this.r) return;
    const r = this.r;
    const text = [
      `Reçu Kliq ${r.number}`,
      `Mission : ${r.mission.title}`,
      `Client : ${r.client?.name ?? '—'}`,
      `Prestataire : ${r.provider?.name ?? '—'}`,
      `Montant : ${r.amount != null ? formatXOF(r.amount) : '—'}`,
      `Moyen : ${r.method_label || '—'}`,
      r.status === 'confirmed' ? 'Paiement confirmé par le prestataire.' : 'En attente de confirmation du prestataire.',
      r.note,
    ].join('\n');
    navigator.clipboard?.writeText(text).then(() => (this.copied = true));
  }
}

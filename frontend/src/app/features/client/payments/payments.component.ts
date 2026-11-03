import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PaymentService, Payment, PaymentMethod } from '../../../core/services/payment.service';
import { formatXOF } from '../../../core/constants/africa.constants';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

@Component({
  selector: 'app-client-payments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Argent</span>
          <h1>Paiements & escrow</h1>
          <p>Chaque paiement est bloqué en escrow puis versé au prestataire après votre validation.</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading">
            <mat-icon>refresh</mat-icon> Actualiser
          </button>
        </div>
      </header>

      <div class="bt-kpis" *ngIf="!loading; else kpiSkeleton">
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>payments</mat-icon> Total payé</div>
          <div class="bt-kpi__value">{{ xof(totals.paid) }}</div>
          <div class="bt-kpi__hint">{{ counts.completed }} paiement(s) confirmé(s)</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>person_outline</mat-icon> Part prestataires</div>
          <div class="bt-kpi__value">{{ xof(totals.provider) }}</div>
          <div class="bt-kpi__hint">Versée après validation</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>percent</mat-icon> Frais BlockTask</div>
          <div class="bt-kpi__value">{{ xof(totals.fees) }}</div>
          <div class="bt-kpi__hint">Commission de service</div>
        </div>
        <div class="bt-kpi">
          <div class="bt-kpi__label"><mat-icon>hourglass_top</mat-icon> En attente</div>
          <div class="bt-kpi__value">{{ xof(totals.pending) }}</div>
          <div class="bt-kpi__hint">{{ counts.pending }} paiement(s) à finaliser</div>
        </div>
      </div>
      <ng-template #kpiSkeleton><div class="bt-skeleton" style="height: 92px; border-radius: 14px"></div></ng-template>

      <div class="grid">
        <!-- Transactions -->
        <section>
          <div class="bt-section-head">
            <h2>Transactions</h2>
            <div class="bt-chips" style="margin: 0" role="tablist" aria-label="Filtrer les transactions">
              <button *ngFor="let f of filters" role="tab" [attr.aria-selected]="filter === f.id"
                      [class.is-active]="filter === f.id" (click)="filter = f.id; openId = null">{{ f.label }}</button>
            </div>
          </div>

          <div class="bt-table-wrap">
            <table class="bt-table" *ngIf="!loading && visible.length">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Mission</th>
                  <th class="hide-sm">Moyen</th>
                  <th>Statut</th>
                  <th class="is-num">Montant</th>
                  <th aria-label="Détails"></th>
                </tr>
              </thead>
              <tbody>
                <ng-container *ngFor="let p of visible">
                  <tr class="row" [class.is-open]="openId === p.id" (click)="toggle(p)">
                    <td class="nowrap">{{ p.created_at | date: 'd MMM y' }}<small>{{ p.created_at | date: 'HH:mm' }}</small></td>
                    <td><a class="mono-link" [routerLink]="missionLink(p)" (click)="$event.stopPropagation()">#{{ p.mission | slice: 0:8 }}</a></td>
                    <td class="hide-sm">
                      <span class="method" *ngIf="p.operator; else noOp">
                        <span class="op" [attr.data-op]="p.operator">{{ (p.operator || '').slice(0, 2) | uppercase }}</span>
                        {{ mask(p.phone_number) }}
                      </span>
                      <ng-template #noOp><span class="muted">Mobile Money</span></ng-template>
                    </td>
                    <td><span class="bt-badge bt-badge--{{ tone(p.status) }}">{{ statusLabel(p.status) }}</span></td>
                    <td class="is-num strong">{{ xof(p.amount) }}</td>
                    <td class="chev"><mat-icon>{{ openId === p.id ? 'expand_less' : 'expand_more' }}</mat-icon></td>
                  </tr>
                  <tr class="detail" *ngIf="openId === p.id">
                    <td colspan="6">
                      <div class="receipt">
                        <dl class="bt-dl">
                          <dt>Montant payé</dt><dd>{{ xof(p.amount) }}</dd>
                          <dt>Bloqué en escrow</dt><dd>{{ xof(p.escrow_amount || p.amount) }}</dd>
                          <dt>Frais BlockTask</dt><dd>{{ xof(p.platform_fee) }}</dd>
                          <dt class="is-total">Versé au prestataire après validation</dt><dd class="is-total">{{ xof(p.provider_amount) }}</dd>
                        </dl>
                        <div class="receipt__side">
                          <div class="ref" *ngIf="p.escrow_tx_hash">
                            <span>Référence escrow</span>
                            <code [title]="p.escrow_tx_hash">{{ short(p.escrow_tx_hash) }}</code>
                          </div>
                          <div class="ref">
                            <span>Identifiant paiement</span>
                            <code>{{ short(p.id) }}</code>
                          </div>
                          <a class="bt-btn bt-btn--sm" [routerLink]="missionLink(p)"><mat-icon>open_in_new</mat-icon> Voir la mission</a>
                          <button type="button" class="bt-btn bt-btn--sm bt-btn--danger" *ngIf="p.status === 'completed' && refundFor !== p.id"
                                  (click)="openRefund(p)">
                            <mat-icon>undo</mat-icon> Demander un remboursement
                          </button>
                        </div>
                      </div>

                      <form class="refund" *ngIf="refundFor === p.id" (submit)="$event.preventDefault(); submitRefund(p)">
                        <div class="refund__head">
                          <strong>Demande de remboursement</strong>
                          <small>Possible tant que la mission n'a pas démarré. La demande est examinée avant tout remboursement.</small>
                        </div>
                        <label>
                          Motif
                          <select [(ngModel)]="refundReason" name="reason" class="input">
                            <option value="mission_cancelled">Mission annulée</option>
                            <option value="no_provider">Aucun prestataire</option>
                            <option value="other">Autre motif</option>
                          </select>
                        </label>
                        <label>
                          Précisions
                          <textarea [(ngModel)]="refundDetails" name="details" class="input" rows="2"
                                    placeholder="Expliquez brièvement la situation"></textarea>
                        </label>
                        <div class="refund__actions">
                          <button type="button" class="bt-btn bt-btn--ghost" (click)="refundFor = null">Annuler</button>
                          <button type="submit" class="bt-btn bt-btn--primary" [disabled]="refundSending">
                            {{ refundSending ? 'Envoi…' : 'Envoyer la demande' }}
                          </button>
                        </div>
                      </form>
                    </td>
                  </tr>
                </ng-container>
              </tbody>
            </table>

            <div class="bt-empty" *ngIf="!loading && !visible.length">
              <div class="bt-empty__icon"><mat-icon>receipt_long</mat-icon></div>
              <strong>{{ filter === 'all' ? 'Aucune transaction' : 'Aucune transaction dans ce filtre' }}</strong>
              <p>Vos paiements de missions apparaîtront ici, avec le détail de l'escrow et des frais.</p>
            </div>

            <div class="table-skeleton" *ngIf="loading">
              <div class="bt-skeleton" *ngFor="let i of [1, 2, 3, 4]" style="height: 14px; margin: 18px 16px"></div>
            </div>
          </div>
        </section>

        <!-- Moyens de paiement -->
        <aside class="side">
          <section class="bt-panel">
            <h3 class="bt-panel__title">Moyens de paiement</h3>
            <div class="methods" *ngIf="methods.length; else noMethod">
              <div class="method-row" *ngFor="let m of methods">
                <span class="op" [attr.data-op]="m.operator">{{ (m.operator || 'MM').slice(0, 2) | uppercase }}</span>
                <div class="method-info">
                  <strong>{{ operatorName(m.operator) }}</strong>
                  <small>{{ m.phone_number }}</small>
                </div>
                <span class="bt-badge bt-badge--neutral is-plain" *ngIf="m.is_default">Par défaut</span>
                <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" *ngIf="!m.is_default" (click)="setDefault(m)">Par défaut</button>
              </div>
            </div>
            <ng-template #noMethod><p class="muted">Aucun numéro enregistré.</p></ng-template>

            <form class="add" (submit)="$event.preventDefault(); addMethod()">
              <span class="add__label">Ajouter un numéro Mobile Money</span>
              <select class="input" [(ngModel)]="newOperator" name="operator" aria-label="Opérateur">
                <option *ngFor="let op of operators" [value]="op.id">{{ op.name }}</option>
              </select>
              <input class="input" [(ngModel)]="newPhone" name="phone" placeholder="+223 70 00 00 00" aria-label="Numéro de téléphone" />
              <button type="submit" class="bt-btn bt-btn--primary" [disabled]="!newPhone.trim()">Ajouter</button>
            </form>
          </section>

          <section class="bt-panel info">
            <h3 class="bt-panel__title">Comment fonctionne l'escrow</h3>
            <ul>
              <li><mat-icon>lock</mat-icon> Votre paiement est bloqué dès la publication de la mission.</li>
              <li><mat-icon>fact_check</mat-icon> Il n'est versé qu'après votre validation des preuves.</li>
              <li><mat-icon>gavel</mat-icon> En cas de litige, les fonds restent gelés jusqu'à la décision.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }

    .row { cursor: pointer; }
    .row.is-open td { background: #FAFBFC; }
    .nowrap { white-space: nowrap; }
    .nowrap small { display: block; font-size: 11.5px; color: var(--bt-subtle); }
    .strong { font-weight: 600; color: var(--bt-ink) !important; }
    .muted { color: var(--bt-muted); font-size: 13px; margin: 0; }
    .chev { width: 36px; color: var(--bt-subtle); mat-icon { font-size: 18px; width: 18px; height: 18px; } }

    .mono-link { font-family: var(--font-mono); font-size: 12.5px; color: var(--bt-blue-strong); text-decoration: none; }
    .mono-link:hover { text-decoration: underline; }

    .method { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .op {
      width: 24px; height: 24px; border-radius: 6px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 9.5px; font-weight: 700; color: #fff; background: var(--bt-navy-900);
      &[data-op='orange'] { background: #FF7900; }
      &[data-op='moov'] { background: #0055A5; }
      &[data-op='wave'] { background: #1DC4FF; }
      &[data-op='mtn'] { background: #FFCB05; color: #0B1B3F; }
    }

    .detail td { padding: 0 !important; background: #FAFBFC; }
    .receipt { display: grid; grid-template-columns: minmax(0, 1fr) 240px; gap: 24px; padding: 16px 18px; }
    .receipt__side { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
    .ref span { display: block; font-size: 11.5px; color: var(--bt-subtle); }
    .ref code { font-family: var(--font-mono); font-size: 12px; color: var(--bt-text); }

    .refund {
      margin: 0 18px 16px; padding: 14px; border-radius: 12px; border: 1px solid var(--bt-danger-border); background: #fff;
      display: grid; gap: 10px;
      label { display: grid; gap: 4px; font-size: 12.5px; font-weight: 500; color: var(--bt-muted); }
    }
    .refund__head strong { display: block; font-size: 13.5px; color: var(--bt-ink); }
    .refund__head small { font-size: 12px; color: var(--bt-muted); }
    .refund__actions { display: flex; justify-content: flex-end; gap: 8px; }

    .input {
      width: 100%; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 13.5px; color: var(--bt-ink); box-sizing: border-box;
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }

    .side { display: flex; flex-direction: column; gap: 16px; }
    .methods { display: flex; flex-direction: column; }
    .method-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid var(--bt-border);
      &:first-child { border-top: none; padding-top: 0; } }
    .method-info { flex: 1; min-width: 0; }
    .method-info strong { display: block; font-size: 13.5px; font-weight: 600; color: var(--bt-ink); }
    .method-info small { font-size: 12.5px; color: var(--bt-muted); font-variant-numeric: tabular-nums; }

    .add { display: grid; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--bt-border); }
    .add__label { font-size: 12.5px; font-weight: 500; color: var(--bt-muted); }

    .info ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .info li { display: flex; gap: 10px; font-size: 13px; color: var(--bt-text); line-height: 1.45; }
    .info mat-icon { font-size: 17px; width: 17px; height: 17px; color: var(--bt-blue); flex-shrink: 0; margin-top: 1px; }

    .table-skeleton { padding: 4px 0; }

    @media (max-width: 1100px) {
      .grid { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 760px) {
      .hide-sm { display: none; }
      .receipt { grid-template-columns: minmax(0, 1fr); }
      .bt-section-head { flex-direction: column; align-items: flex-start; }
    }
  `],
})
export class ClientPaymentsComponent implements OnInit {
  payments: Payment[] = [];
  methods: PaymentMethod[] = [];
  loading = true;
  counts = { completed: 0, pending: 0 };
  totals = { paid: 0, provider: 0, fees: 0, pending: 0 };
  filter: 'all' | 'completed' | 'pending' | 'refunded' = 'all';
  filters: { id: 'all' | 'completed' | 'pending' | 'refunded'; label: string }[] = [
    { id: 'all', label: 'Toutes' },
    { id: 'completed', label: 'Payées' },
    { id: 'pending', label: 'En attente' },
    { id: 'refunded', label: 'Remboursées' },
  ];
  openId: string | null = null;
  refundFor: string | null = null;
  refundReason = 'mission_cancelled';
  refundDetails = '';
  refundSending = false;

  operators = this.paymentService.getMobileMoneyOperators('ML');
  newPhone = '';
  newOperator = 'orange';

  constructor(
    private paymentService: PaymentService,
    private snack: MatSnackBar,
    private router: Router,
  ) {}

  ngOnInit(): void { this.load(); }

  get visible(): Payment[] {
    if (this.filter === 'completed') return this.payments.filter((p) => p.status === 'completed');
    if (this.filter === 'pending') return this.payments.filter((p) => ['pending', 'processing'].includes(p.status));
    if (this.filter === 'refunded') return this.payments.filter((p) => p.status === 'refunded');
    return this.payments;
  }

  load(): void {
    this.loading = true;
    this.paymentService.getPayments().subscribe({
      next: (r) => {
        this.payments = (Array.isArray(r) ? r : (r as any)?.results ?? []) as Payment[];
        const n = (v: unknown) => Number(v || 0);
        const done = this.payments.filter((p) => p.status === 'completed');
        const pending = this.payments.filter((p) => ['pending', 'processing'].includes(p.status));
        this.counts = { completed: done.length, pending: pending.length };
        this.totals = {
          paid: done.reduce((s, p) => s + n(p.amount), 0),
          provider: done.reduce((s, p) => s + n(p.provider_amount), 0),
          fees: done.reduce((s, p) => s + n(p.platform_fee), 0),
          pending: pending.reduce((s, p) => s + n(p.amount), 0),
        };
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snack.open('Impossible de charger les paiements', 'Fermer', { duration: 4000 });
      },
    });
    this.paymentService.getPaymentMethods().subscribe({
      next: (r) => { this.methods = (Array.isArray(r) ? r : (r as any)?.results ?? []) as PaymentMethod[]; },
    });
  }

  toggle(p: Payment): void {
    this.openId = this.openId === p.id ? null : p.id;
    this.refundFor = null;
  }

  missionLink(p: Payment): string[] {
    const space = this.router.url.startsWith('/enterprise') ? 'enterprise' : 'client';
    return [`/${space}/missions`, p.mission];
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      completed: 'Payé', pending: 'En attente', processing: 'En traitement',
      failed: 'Échoué', refunded: 'Remboursé', cancelled: 'Annulé',
    };
    return m[s] || s;
  }

  tone(s: string): Tone {
    if (s === 'completed') return 'success';
    if (s === 'pending' || s === 'processing') return 'warning';
    if (s === 'failed') return 'danger';
    if (s === 'refunded') return 'info';
    return 'neutral';
  }

  operatorName(op?: string): string {
    return this.operators.find((o) => o.id === op)?.name || (op ? op.toUpperCase() : 'Mobile Money');
  }

  mask(phone?: string): string {
    if (!phone) return '';
    const digits = phone.replace(/\s+/g, '');
    return digits.length > 6 ? `${digits.slice(0, 4)} •• ${digits.slice(-2)}` : digits;
  }

  short(v?: string): string {
    if (!v) return '';
    return v.length > 18 ? `${v.slice(0, 8)}…${v.slice(-6)}` : v;
  }

  xof(v: number | string | null | undefined): string {
    return formatXOF(Number(v || 0));
  }

  openRefund(p: Payment): void {
    this.refundFor = p.id;
    this.refundReason = 'mission_cancelled';
    this.refundDetails = '';
  }

  submitRefund(p: Payment): void {
    this.refundSending = true;
    this.paymentService.requestRefund(p.id, this.refundReason, this.refundDetails.trim()).subscribe({
      next: () => {
        this.refundSending = false;
        this.refundFor = null;
        this.snack.open('Demande de remboursement envoyée', 'Fermer', { duration: 3500 });
        this.load();
      },
      error: (e) => {
        this.refundSending = false;
        this.snack.open(e.error?.detail || 'Demande refusée', 'Fermer', { duration: 4500 });
      },
    });
  }

  addMethod(): void {
    const phone = this.newPhone.trim();
    if (!phone) return;
    this.paymentService.createPaymentMethod({
      type: 'mobile_money', phone_number: phone, operator: this.newOperator as any, is_default: !this.methods.length,
    }).subscribe({
      next: () => { this.snack.open('Numéro ajouté', 'Fermer', { duration: 3000 }); this.newPhone = ''; this.load(); },
      error: (e) => this.snack.open(e.error?.non_field_errors?.[0] || e.error?.detail || 'Numéro invalide', 'Fermer', { duration: 4000 }),
    });
  }

  setDefault(m: PaymentMethod): void {
    if (!m.id) return;
    this.paymentService.setDefaultPaymentMethod(m.id).subscribe({
      next: () => this.load(),
      error: () => this.snack.open('Erreur lors de la mise à jour', 'Fermer', { duration: 3000 }),
    });
  }
}

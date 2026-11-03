import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { formatXOF } from '../../../core/constants/africa.constants';
import { ESCROW_STAGE, EscrowStage, escrowStage } from '../../../core/utils/category-visual';

type Perspective = 'client' | 'provider';
type NodeState = 'todo' | 'active' | 'done' | 'hold';

interface FlowNode {
  label: string;
  value: string;
  hint: string;
  state: NodeState;
}

/**
 * Flux de l'argent d'une mission : client → escrow BlockTask → prestataire.
 * L'état est déduit du statut de la mission ; aucun montant n'est inventé.
 */
@Component({
  selector: 'bt-escrow-flow',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <section class="bt-escrow" aria-label="Suivi des fonds de la mission">
      <div class="bt-escrow__head">
        <span class="bt-escrow__shield"><mat-icon>shield</mat-icon></span>
        <div>
          <strong>{{ perspective === 'client' ? 'Où est votre argent' : 'Votre paiement' }}</strong>
          <small>{{ headline }}</small>
        </div>
        <span class="bt-badge bt-badge--{{ stageMeta.tone }}">{{ stageMeta.label }}</span>
      </div>

      <div class="bt-escrow__flow">
        <ng-container *ngFor="let node of nodes; let last = last; let i = index">
          <div class="bt-escrow__node"
               [class.is-active]="node.state === 'active'"
               [class.is-done]="node.state === 'done'"
               [class.is-hold]="node.state === 'hold'">
            <span>{{ node.label }}</span>
            <strong>{{ node.value }}</strong>
            <small>{{ node.hint }}</small>
          </div>
          <div class="bt-escrow__arrow" *ngIf="!last" [class.is-done]="arrowDone(i)">
            <mat-icon>arrow_forward</mat-icon>
          </div>
        </ng-container>
      </div>

      <div class="bt-escrow__foot" *ngIf="hasDeposit || txHash || blockchainStatus">
        <span *ngIf="hasDeposit">
          <mat-icon>shield</mat-icon>
          Caution prestataire {{ money(depositAmount) }} · {{ depositPaid ? 'déposée' : 'non déposée' }}
        </span>
        <span *ngIf="txHash" [title]="txHash">
          <mat-icon>receipt_long</mat-icon> Référence <code>{{ shortHash }}</code>
        </span>
        <span *ngIf="blockchainStatus">
          <mat-icon>link</mat-icon> Ancrage blockchain : {{ blockchainLabel }}
        </span>
      </div>
    </section>
  `,
  styles: [`:host { display: block; }`],
})
export class EscrowFlowComponent {
  @Input() status = '';
  @Input() amount: number | string | null | undefined = 0;
  @Input() currency = 'XOF';
  @Input() perspective: Perspective = 'client';
  @Input() providerName = '';
  @Input() depositAmount: number | string | null | undefined = 0;
  @Input() depositPaid = false;
  @Input() txHash: string | null | undefined = '';
  @Input() blockchainStatus: string | null | undefined = '';

  get hasDeposit(): boolean {
    return Number(this.depositAmount || 0) > 0;
  }

  get stage(): EscrowStage {
    return escrowStage(this.status);
  }

  get stageMeta() {
    return ESCROW_STAGE[this.stage];
  }

  get headline(): string {
    const client = this.perspective === 'client';
    switch (this.stage) {
      case 'unfunded':
        return client ? 'Payez la mission pour la publier : les fonds seront bloqués, pas versés.' : 'Le client n\'a pas encore financé cette mission.';
      case 'locked':
        if (this.status === 'submitted') {
          return client ? 'Vérifiez les preuves : votre validation déclenche le paiement.' : 'Preuves envoyées : paiement dès la validation du client.';
        }
        return client ? 'Les fonds sont bloqués par BlockTask jusqu\'à votre validation.' : 'Le montant est déjà bloqué : vous serez payé après validation.';
      case 'frozen':
        return 'Un litige est ouvert : les fonds restent gelés jusqu\'à la décision.';
      case 'released':
        return client ? 'Mission validée : le paiement a été libéré au prestataire.' : 'Mission validée : le paiement vous a été libéré.';
      default:
        return 'Mission clôturée : les fonds bloqués sont restitués selon la politique d\'annulation.';
    }
  }

  get nodes(): FlowNode[] {
    const amount = this.money(this.amount);
    const client = this.perspective === 'client';
    const stage = this.stage;

    const payer: FlowNode = {
      label: client ? 'Vous' : 'Client',
      value: amount,
      hint: stage === 'unfunded' ? 'Paiement requis' : stage === 'closed' ? 'Mission clôturée' : 'Paiement effectué',
      state: stage === 'unfunded' ? 'active' : stage === 'closed' ? 'todo' : 'done',
    };

    const escrow: FlowNode = {
      label: 'Escrow BlockTask',
      value: stage === 'unfunded' ? '—' : amount,
      hint: {
        unfunded: 'En attente du paiement',
        locked: 'Fonds bloqués',
        frozen: 'Gelés pendant le litige',
        released: 'Libérés',
        closed: 'Clôturé',
      }[stage],
      state: stage === 'locked' ? 'active' : stage === 'frozen' ? 'hold' : stage === 'released' ? 'done' : 'todo',
    };

    const payee: FlowNode = {
      label: client ? (this.providerName || 'Prestataire') : 'Vous',
      value: stage === 'released' ? amount : '—',
      hint: stage === 'released'
        ? 'Paiement versé'
        : this.status === 'submitted'
          ? 'En attente de validation'
          : stage === 'frozen'
            ? 'Selon la décision du litige'
            : stage === 'closed'
              ? 'Aucun versement'
              : 'Versé après validation',
      state: stage === 'released' ? 'done' : 'todo',
    };

    return [payer, escrow, payee];
  }

  arrowDone(index: number): boolean {
    const stage = this.stage;
    if (index === 0) return stage !== 'unfunded' && stage !== 'closed';
    return stage === 'released';
  }

  get shortHash(): string {
    const h = this.txHash || '';
    return h.length > 16 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h;
  }

  get blockchainLabel(): string {
    const labels: Record<string, string> = {
      pending: 'en attente',
      funded: 'fonds ancrés',
      accepted: 'mission acceptée',
      completed: 'mission clôturée',
      refunded: 'remboursement ancré',
    };
    return labels[this.blockchainStatus || ''] || (this.blockchainStatus || '');
  }

  money(v: number | string | null | undefined): string {
    if (this.currency && this.currency !== 'XOF') {
      return `${Number(v || 0).toLocaleString('fr-FR')} ${this.currency}`;
    }
    return formatXOF(Number(v || 0));
  }
}

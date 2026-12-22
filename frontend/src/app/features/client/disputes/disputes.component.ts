import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { environment } from '../../../../environments/environment';
import { MissionService } from '../../../core/services/mission.service';
import { statusMeta } from '../../../core/utils/category-visual';
import { formatXOF } from '../../../core/constants/africa.constants';

interface UserInfo { id?: string; first_name: string; last_name: string; email?: string; }

interface DisputeEvidence {
  id: string;
  evidence_type: string;
  title: string;
  description?: string;
  file?: string | null;
  is_accepted?: boolean;
  submitted_by?: UserInfo;
  created_at: string;
}

interface DisputeMessage {
  id: string;
  message: string;
  is_internal: boolean;
  sender: UserInfo;
  created_at: string;
}

interface Dispute {
  id: string;
  mission_id: string;
  mission_title: string;
  mission_budget?: number;
  mission_currency?: string;
  reason: string;
  description: string;
  status: string;
  decision?: string;
  decision_reason?: string;
  requested_resolution: string;
  defendant_response?: string;
  defendant_responded_at?: string;
  created_at: string;
  resolved_at?: string;
  client_refund_amount?: number;
  provider_payment_amount?: number;
  plaintiff: UserInfo;
  defendant: UserInfo;
  evidence?: DisputeEvidence[];
  messages?: DisputeMessage[];
  evidence_count?: number;
}

interface MissionOption { id: string; title: string; status: string; }

@Component({
  selector: 'app-client-disputes',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDividerModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Argent</span>
          <h1>Litiges</h1>
          <p>Ouvrez, documentez et suivez vos litiges.{{ paymentDirect ? ' L’équipe BlockTask examine le dossier avec les deux parties.' : ' Pendant un litige, le paiement reste gelé en escrow.' }}</p>
        </div>
        <div class="bt-page-head__actions">
          <button type="button" class="bt-btn" (click)="load()" [disabled]="loading"><mat-icon>refresh</mat-icon> Actualiser</button>
          <button type="button" class="bt-btn bt-btn--primary" (click)="showForm = !showForm; selected = null">
            <mat-icon>{{ showForm ? 'close' : 'add' }}</mat-icon> {{ showForm ? 'Fermer' : 'Ouvrir un litige' }}
          </button>
        </div>
      </header>

      <!-- Nouveau litige -->
      <section class="bt-panel new" *ngIf="showForm">
        <div class="new__head">
          <div>
            <h2>Ouvrir un litige</h2>
            <p>Décrivez précisément le problème. L'administration examinera les preuves des deux parties avant toute décision.</p>
          </div>
          <span class="bt-badge bt-badge--danger is-plain"><mat-icon>ac_unit</mat-icon> Gèle le paiement</span>
        </div>
        <form [formGroup]="form" (ngSubmit)="submit()" class="form">
          <label class="f">
            <span>Mission concernée</span>
            <select class="input" formControlName="mission_id">
              <option value="">Sélectionnez une mission</option>
              <option *ngFor="let m of eligibleMissions" [value]="m.id">{{ m.title }} — {{ missionStatus(m.status) }}</option>
            </select>
          </label>
          <label class="f">
            <span>Motif</span>
            <select class="input" formControlName="reason">
              <option value="non_delivery">Non livraison</option>
              <option value="late_delivery">Livraison en retard</option>
              <option value="damaged_item">Article endommagé</option>
              <option value="wrong_item">Mauvais article</option>
              <option value="poor_quality">Mauvaise qualité</option>
              <option value="incomplete_work">Travail incomplet</option>
              <option value="fake_proof">Fausse preuve</option>
              <option value="payment_issue">Problème de paiement</option>
              <option value="behavior">Comportement inapproprié</option>
              <option value="other">Autre</option>
            </select>
          </label>
          <label class="f f--full">
            <span>Description</span>
            <textarea class="input" formControlName="description" rows="4" placeholder="Que s'est-il passé ? Dates, lieu, échanges… (20 caractères minimum)"></textarea>
          </label>
          <label class="f f--full">
            <span>Résolution souhaitée <em>facultatif</em></span>
            <input class="input" formControlName="requested_resolution" placeholder="Remboursement, nouvelle exécution…" />
          </label>
          <div class="form__actions f--full">
            <button type="button" class="bt-btn bt-btn--ghost" (click)="showForm = false">Annuler</button>
            <button type="submit" class="bt-btn bt-btn--dark" [disabled]="form.invalid || submitting">
              {{ submitting ? 'Envoi…' : 'Ouvrir le litige' }}
            </button>
          </div>
        </form>
      </section>

      <div class="inbox" [class.has-detail]="!!selected">
        <!-- Liste -->
        <section class="list">
          <div class="bt-panel is-flush">
            <ng-container *ngIf="loading">
              <div class="row skeleton" *ngFor="let i of [1, 2, 3]">
                <div class="bt-skeleton" style="height: 12px; width: 60%"></div>
                <div class="bt-skeleton" style="height: 10px; width: 40%; margin-top: 8px"></div>
              </div>
            </ng-container>

            <ng-container *ngIf="!loading">
              <button type="button" class="row" *ngFor="let d of disputes" [class.is-active]="selected?.id === d.id" (click)="openDispute(d)">
                <span class="row__dot" [attr.data-tone]="statusTone(d.status)"></span>
                <span class="row__body">
                  <strong>{{ d.mission_title }}</strong>
                  <small>{{ reasonLabel(d.reason) }} · {{ d.created_at | date: 'd MMM y' }}</small>
                </span>
                <span class="row__side">
                  <span class="bt-badge bt-badge--{{ statusTone(d.status) }}">{{ statusLabel(d.status) }}</span>
                  <small *ngIf="d.evidence_count"><mat-icon>attach_file</mat-icon>{{ d.evidence_count }}</small>
                </span>
              </button>

              <div class="bt-empty" *ngIf="!disputes.length">
                <div class="bt-empty__icon"><mat-icon>gavel</mat-icon></div>
                <strong>Aucun litige</strong>
                <p>Si une mission se passe mal, ouvrez un litige : le paiement sera gelé jusqu'à la décision.</p>
              </div>
            </ng-container>
          </div>
        </section>

        <!-- Détail -->
        <aside class="detail" *ngIf="selected">
          <div class="bt-panel detail__card">
            <div class="detail__head">
              <div>
                <span class="bt-eyebrow">Litige</span>
                <h2>{{ selected.mission_title }}</h2>
                <div class="detail__badges">
                  <span class="bt-badge bt-badge--{{ statusTone(selected.status) }}">{{ statusLabel(selected.status) }}</span>
                  <span class="bt-badge bt-badge--navy is-plain" *ngIf="selected.decision && selected.decision !== 'pending'">
                    {{ decisionLabel(selected.decision) }}
                  </span>
                </div>
              </div>
              <button type="button" class="bt-btn bt-btn--ghost bt-btn--sm" (click)="closeDetail()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
            </div>

            <div *ngIf="detailLoading" style="padding: 8px 0">
              <div class="bt-skeleton" *ngFor="let i of [1, 2, 3]" style="height: 14px; margin: 14px 0"></div>
            </div>

            <ng-container *ngIf="!detailLoading && selected">
              <!-- Argent -->
              <div class="funds" [class.is-resolved]="isResolved(selected.status)" *ngIf="!paymentDirect">
                <mat-icon>{{ isResolved(selected.status) ? 'task_alt' : 'ac_unit' }}</mat-icon>
                <div>
                  <strong *ngIf="!isResolved(selected.status)">
                    {{ money(selected.mission_budget, selected.mission_currency) }} gelés en escrow
                  </strong>
                  <strong *ngIf="isResolved(selected.status)">Décision appliquée</strong>
                  <span *ngIf="!isResolved(selected.status)">Aucun versement tant que le litige n'est pas tranché.</span>
                  <span *ngIf="isResolved(selected.status)">
                    <ng-container *ngIf="(selected.client_refund_amount || 0) > 0">Remboursement client {{ money(selected.client_refund_amount, selected.mission_currency) }}</ng-container>
                    <ng-container *ngIf="(selected.client_refund_amount || 0) > 0 && (selected.provider_payment_amount || 0) > 0"> · </ng-container>
                    <ng-container *ngIf="(selected.provider_payment_amount || 0) > 0">Paiement prestataire {{ money(selected.provider_payment_amount, selected.mission_currency) }}</ng-container>
                  </span>
                </div>
              </div>

              <!-- Étapes -->
              <ol class="stages" aria-label="Étapes du litige">
                <li *ngFor="let s of stages; let i = index" [class.is-done]="i < stageIndex(selected)" [class.is-current]="i === stageIndex(selected)">
                  <span class="stages__bar"></span>
                  <span class="stages__label">{{ s }}</span>
                </li>
              </ol>

              <!-- Plainte -->
              <section class="block">
                <h3>Plainte</h3>
                <dl class="bt-dl">
                  <dt>Motif</dt><dd>{{ reasonLabel(selected.reason) }}</dd>
                  <dt>Ouvert le</dt><dd>{{ selected.created_at | date: 'd MMM y, HH:mm' }}</dd>
                  <dt>Plaignant</dt><dd>{{ selected.plaintiff.first_name }} {{ selected.plaintiff.last_name }}</dd>
                  <dt>Défendeur</dt><dd>{{ selected.defendant.first_name }} {{ selected.defendant.last_name }}</dd>
                </dl>
                <p class="quote">{{ selected.description }}</p>
                <p class="note" *ngIf="selected.requested_resolution"><strong>Résolution demandée :</strong> {{ selected.requested_resolution }}</p>
              </section>

              <!-- Défense -->
              <section class="block">
                <h3>Défense</h3>
                <p class="quote" *ngIf="selected.defendant_response">{{ selected.defendant_response }}</p>
                <p class="muted" *ngIf="!selected.defendant_response">Le défendeur n'a pas encore répondu.</p>
                <form class="sub-form" *ngIf="canDefend" [formGroup]="defenseForm" (ngSubmit)="submitDefense()">
                  <label class="f f--full">
                    <span>{{ selected.defendant_response ? 'Mettre à jour votre défense' : 'Répondre à la plainte' }}</span>
                    <textarea class="input" formControlName="defendant_response" rows="4" placeholder="Votre version des faits (20 caractères minimum)"></textarea>
                  </label>
                  <button type="submit" class="bt-btn bt-btn--primary" [disabled]="defenseForm.invalid || defenseSubmitting">
                    {{ defenseSubmitting ? 'Envoi…' : 'Envoyer ma défense' }}
                  </button>
                </form>
              </section>

              <!-- Verdict -->
              <section class="block verdict" *ngIf="selected.decision && selected.decision !== 'pending'">
                <h3>Décision</h3>
                <strong>{{ decisionLabel(selected.decision) }}</strong>
                <p *ngIf="selected.decision_reason">{{ selected.decision_reason }}</p>
              </section>

              <!-- Preuves -->
              <section class="block">
                <h3>Preuves <span class="count">{{ (selected.evidence || []).length }}</span></h3>
                <div class="evidence" *ngFor="let e of selected.evidence">
                  <span class="evidence__icon"><mat-icon>{{ evidenceIcon(e.evidence_type) }}</mat-icon></span>
                  <div class="evidence__body">
                    <strong>{{ e.title }}</strong>
                    <small>{{ evidenceTypeLabel(e.evidence_type) }} · {{ e.created_at | date: 'd MMM, HH:mm' }}</small>
                    <p *ngIf="e.description">{{ e.description }}</p>
                  </div>
                  <a *ngIf="e.file" [href]="e.file" target="_blank" rel="noopener" class="bt-btn bt-btn--sm">Ouvrir</a>
                </div>
                <p class="muted" *ngIf="!(selected.evidence || []).length">Aucune preuve pour le moment.</p>

                <form class="sub-form" *ngIf="canAddEvidence" [formGroup]="evidenceForm" (ngSubmit)="submitEvidence()">
                  <div class="sub-form__grid">
                    <label class="f">
                      <span>Type</span>
                      <select class="input" formControlName="evidence_type">
                        <option value="photo">Photo</option>
                        <option value="document">Document</option>
                        <option value="screenshot">Capture d'écran</option>
                        <option value="chat_log">Historique de conversation</option>
                        <option value="gps_data">Données GPS</option>
                        <option value="receipt">Reçu</option>
                        <option value="witness">Témoignage</option>
                        <option value="expert">Rapport d'expert</option>
                      </select>
                    </label>
                    <label class="f">
                      <span>Titre</span>
                      <input class="input" formControlName="title" placeholder="Ex. Photo du colis à la livraison" />
                    </label>
                  </div>
                  <label class="f f--full">
                    <span>Description <em>facultatif</em></span>
                    <textarea class="input" formControlName="description" rows="2"></textarea>
                  </label>
                  <label class="file">
                    <mat-icon>upload_file</mat-icon>
                    <span>{{ evidenceFile?.name || 'Joindre un fichier (image ou PDF)' }}</span>
                    <input type="file" (change)="onEvidenceFile($event)" />
                  </label>
                  <button type="submit" class="bt-btn" [disabled]="evidenceForm.invalid || evidenceSubmitting">
                    {{ evidenceSubmitting ? 'Envoi…' : 'Ajouter la preuve' }}
                  </button>
                </form>
              </section>

              <!-- Échanges -->
              <section class="block" *ngIf="selected.messages?.length">
                <h3>Échanges</h3>
                <div class="msg" *ngFor="let m of selected.messages">
                  <span class="msg__avatar">{{ (m.sender.first_name || '?')[0] }}</span>
                  <div>
                    <strong>{{ m.sender.first_name }} {{ m.sender.last_name }}</strong>
                    <small>{{ m.created_at | date: 'd MMM, HH:mm' }}</small>
                    <p>{{ m.message }}</p>
                  </div>
                </div>
              </section>
            </ng-container>
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .new__head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 16px;
      h2 { margin: 0; font-size: 16px; font-weight: 600; color: var(--bt-ink); }
      p { margin: 4px 0 0; font-size: 13px; color: var(--bt-muted); max-width: 60ch; }
      .bt-badge mat-icon { font-size: 14px; width: 14px; height: 14px; } }

    .form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .f { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .f > span { font-size: 13px; font-weight: 600; color: var(--bt-ink); }
    .f em { font-style: normal; font-weight: 400; color: var(--bt-subtle); margin-left: 4px; }
    .f--full { grid-column: 1 / -1; }
    .input {
      width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--bt-border-strong);
      background: #fff; font: inherit; font-size: 14px; color: var(--bt-ink); box-shadow: var(--bt-shadow-xs); resize: vertical;
      &:focus { outline: none; border-color: var(--bt-blue); box-shadow: var(--bt-ring); }
    }
    select.input { height: 40px; padding-top: 0; padding-bottom: 0; }
    .form__actions { display: flex; justify-content: flex-end; gap: 8px; }

    .inbox { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-items: start; }
    .inbox.has-detail { grid-template-columns: minmax(280px, 380px) minmax(0, 1fr); }

    .row {
      width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border: none; border-radius: 10px;
      background: transparent; font: inherit; text-align: left; cursor: pointer;
      transition: background var(--bt-fast) var(--bt-ease);
      & + & { border-top: 1px solid var(--bt-border); border-radius: 0; }
      &:hover { background: #FAFBFC; }
      &.is-active { background: var(--bt-blue-soft); }
      &.skeleton { display: block; cursor: default; }
    }
    .row__dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: var(--bt-subtle);
      &[data-tone='danger'] { background: var(--bt-danger); }
      &[data-tone='warning'] { background: var(--bt-warning); }
      &[data-tone='success'] { background: var(--bt-success); }
      &[data-tone='info'] { background: var(--bt-blue); } }
    .row__body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .row__body strong { font-size: 13.5px; font-weight: 600; color: var(--bt-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row__body small { font-size: 12.5px; color: var(--bt-muted); }
    .row__side { display: flex; flex-direction: column; align-items: flex-end; gap: 4px;
      small { display: inline-flex; align-items: center; gap: 2px; font-size: 12px; color: var(--bt-subtle); }
      mat-icon { font-size: 14px; width: 14px; height: 14px; } }

    .detail__card { position: sticky; top: calc(var(--bt-topbar-h) + 16px); max-height: calc(100vh - var(--bt-topbar-h) - 40px); overflow-y: auto; padding: 20px 22px; }
    .detail__head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start;
      h2 { margin: 2px 0 0; font-size: 18px; font-weight: 650; letter-spacing: -0.02em; color: var(--bt-ink); } }
    .detail__badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }

    .funds {
      display: flex; gap: 12px; margin-top: 16px; padding: 12px 14px; border-radius: 12px;
      background: var(--bt-navy-900); color: #fff;
      mat-icon { font-size: 20px; width: 20px; height: 20px; color: #B7CCFF; flex-shrink: 0; margin-top: 1px; }
      strong { display: block; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
      span { display: block; margin-top: 2px; font-size: 12.5px; color: rgba(255, 255, 255, 0.72); }
      &.is-resolved { background: var(--bt-success-soft); color: var(--bt-success-strong); border: 1px solid var(--bt-success-border);
        mat-icon { color: var(--bt-success); } span { color: var(--bt-success-strong); opacity: 0.85; } }
    }

    .stages { list-style: none; margin: 16px 0 4px; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px;
      li { display: flex; flex-direction: column; gap: 6px; min-width: 0; } }
    .stages__bar { height: 4px; border-radius: 999px; background: #EEF0F3; }
    .stages__label { font-size: 11.5px; color: var(--bt-subtle); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stages li.is-done .stages__bar { background: var(--bt-success); }
    .stages li.is-done .stages__label { color: var(--bt-muted); }
    .stages li.is-current .stages__bar { background: var(--bt-blue); }
    .stages li.is-current .stages__label { color: var(--bt-ink); font-weight: 600; }

    .block { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--bt-border);
      h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: var(--bt-ink); display: flex; align-items: center; gap: 6px; } }
    .count { font-size: 12px; font-weight: 500; color: var(--bt-subtle); }
    .quote { margin: 12px 0 0; padding: 10px 12px; border-left: 3px solid var(--bt-border-strong); background: #FAFBFC; border-radius: 0 8px 8px 0;
      font-size: 13.5px; line-height: 1.55; color: var(--bt-text); white-space: pre-wrap; }
    .note { margin: 10px 0 0; font-size: 13px; color: var(--bt-text); }
    .muted { margin: 0; font-size: 13px; color: var(--bt-muted); }

    .verdict { strong { display: block; font-size: 15px; color: var(--bt-ink); } p { margin: 6px 0 0; font-size: 13.5px; color: var(--bt-text); line-height: 1.5; } }

    .evidence { display: flex; gap: 10px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid var(--bt-border); }
    .evidence__icon { width: 32px; height: 32px; border-radius: 8px; background: var(--bt-surface-sunken); color: var(--bt-muted); flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center; mat-icon { font-size: 17px; width: 17px; height: 17px; } }
    .evidence__body { flex: 1; min-width: 0;
      strong { display: block; font-size: 13.5px; color: var(--bt-ink); }
      small { font-size: 12px; color: var(--bt-subtle); }
      p { margin: 4px 0 0; font-size: 13px; color: var(--bt-text); } }

    .sub-form { display: flex; flex-direction: column; gap: 12px; margin-top: 14px; padding: 14px; border-radius: 12px; background: #FAFBFC; border: 1px solid var(--bt-border);
      .bt-btn { align-self: flex-start; } }
    .sub-form__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .file { position: relative; display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 10px; border: 1px dashed var(--bt-border-strong);
      background: #fff; font-size: 13px; color: var(--bt-muted); cursor: pointer;
      mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--bt-subtle); }
      input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
      &:hover { border-color: var(--bt-blue); color: var(--bt-ink); } }

    .msg { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--bt-border);
      strong { font-size: 13px; color: var(--bt-ink); }
      small { margin-left: 6px; font-size: 12px; color: var(--bt-subtle); }
      p { margin: 2px 0 0; font-size: 13.5px; color: var(--bt-text); } }
    .msg__avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--bt-navy-900); color: #fff; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 650; text-transform: uppercase; }

    @media (max-width: 1000px) {
      .inbox.has-detail { grid-template-columns: minmax(0, 1fr); }
      .detail__card { position: static; max-height: none; }
    }
    @media (max-width: 640px) {
      .form, .sub-form__grid { grid-template-columns: minmax(0, 1fr); }
      .stages__label { font-size: 10.5px; }
    }
  `]
})
export class ClientDisputesComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  private apiUrl = environment.apiUrl;
  disputes: Dispute[] = [];
  eligibleMissions: MissionOption[] = [];
  selected: Dispute | null = null;
  loading = true;
  detailLoading = false;
  showForm = false;
  submitting = false;
  evidenceSubmitting = false;
  defenseSubmitting = false;
  evidenceFile: File | null = null;
  form: FormGroup;
  evidenceForm: FormGroup;
  defenseForm: FormGroup;
  currentUserId = '';
  private missionRole: 'client' | 'provider' = 'client';

  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private snack: MatSnackBar,
    private missionService: MissionService,
    private route: ActivatedRoute,
  ) {
    try {
      const raw = localStorage.getItem('user') || localStorage.getItem('current_user') || '';
      const u = raw ? JSON.parse(raw) : null;
      this.currentUserId = String(u?.id || '');
    } catch {
      this.currentUserId = '';
    }
    this.form = this.fb.group({
      mission_id: ['', Validators.required],
      reason: ['non_delivery', Validators.required],
      description: ['', [Validators.required, Validators.minLength(20)]],
      requested_resolution: [''],
    });
    this.evidenceForm = this.fb.group({
      evidence_type: ['photo', Validators.required],
      title: ['', Validators.required],
      description: [''],
    });
    this.defenseForm = this.fb.group({
      defendant_response: ['', [Validators.required, Validators.minLength(20)]],
    });
  }

  ngOnInit(): void {
    const path = this.route.snapshot.routeConfig?.path || '';
    // Réutilisé aussi sous /provider/disputes
    this.missionRole = window.location.pathname.includes('/provider/') ? 'provider' : 'client';
    this.load();
    this.loadMissions();
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.openDispute({ id: params['id'] } as Dispute);
      }
      if (params['mission'] || params['open'] === '1') {
        this.showForm = true;
        if (params['mission']) {
          this.form.patchValue({ mission_id: params['mission'] });
        }
      }
    });
  }

  get canAddEvidence(): boolean {
    if (!this.selected) return false;
    return !['resolved', 'closed'].includes(this.selected.status);
  }

  get canDefend(): boolean {
    if (!this.selected || !this.currentUserId) return false;
    if (['resolved', 'closed'].includes(this.selected.status)) return false;
    return String(this.selected.defendant?.id || '') === this.currentUserId;
  }

  private h(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
  }

  load(): void {
    this.loading = true;
    this.http.get<Dispute[]>(`${this.apiUrl}/disputes/mine/`, { headers: this.h() }).subscribe({
      next: (d) => { this.disputes = d; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  loadMissions(): void {
    this.missionService.getMyMissionsByStatuses(
      ['in_progress', 'submitted', 'completed', 'disputed'],
      this.missionRole,
    ).subscribe({
      next: (list) => { this.eligibleMissions = list as MissionOption[]; },
    });
  }

  openDispute(d: Dispute): void {
    this.showForm = false;
    this.selected = d;
    this.detailLoading = true;
    this.http.get<Dispute>(`${this.apiUrl}/disputes/${d.id}/`, { headers: this.h() }).subscribe({
      next: (full) => {
        this.selected = full;
        this.detailLoading = false;
        const idx = this.disputes.findIndex(x => x.id === full.id);
        if (idx >= 0) {
          this.disputes = [...this.disputes];
          this.disputes[idx] = { ...this.disputes[idx], ...full };
        }
      },
      error: () => {
        this.detailLoading = false;
        this.snack.open('Impossible de charger le litige', 'Fermer', { duration: 4000 });
      },
    });
  }

  closeDetail(): void {
    this.selected = null;
  }

  onEvidenceFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.evidenceFile = input.files?.[0] || null;
  }

  submitEvidence(): void {
    if (!this.selected || this.evidenceForm.invalid) return;
    this.evidenceSubmitting = true;
    const fd = new FormData();
    const v = this.evidenceForm.value;
    fd.append('evidence_type', v.evidence_type);
    fd.append('title', v.title);
    if (v.description) fd.append('description', v.description);
    if (this.evidenceFile) fd.append('file', this.evidenceFile);

    this.http.post(`${this.apiUrl}/disputes/${this.selected.id}/add_evidence/`, fd, {
      headers: new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` }),
    }).subscribe({
      next: () => {
        this.evidenceSubmitting = false;
        this.evidenceForm.reset({ evidence_type: 'photo', title: '', description: '' });
        this.evidenceFile = null;
        this.snack.open('Preuve ajoutée', 'Fermer', { duration: 3000 });
        this.openDispute(this.selected!);
      },
      error: (e) => {
        this.evidenceSubmitting = false;
        this.snack.open(e.error?.error || e.error?.detail || 'Erreur envoi preuve', 'Fermer', { duration: 4000 });
      },
    });
  }

  submitDefense(): void {
    if (!this.selected || this.defenseForm.invalid) return;
    this.defenseSubmitting = true;
    this.http.post<Dispute>(`${this.apiUrl}/disputes/${this.selected.id}/submit_defense/`, this.defenseForm.value, {
      headers: this.h(),
    }).subscribe({
      next: (updated) => {
        this.defenseSubmitting = false;
        this.selected = updated;
        this.defenseForm.reset({ defendant_response: '' });
        this.snack.open('Défense enregistrée', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (e) => {
        this.defenseSubmitting = false;
        const msg = e.error?.defendant_response?.[0] || e.error?.error || 'Erreur envoi défense';
        this.snack.open(msg, 'Fermer', { duration: 4000 });
      },
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    this.submitting = true;
    this.http.post(`${this.apiUrl}/disputes/`, this.form.value, { headers: this.h() }).subscribe({
      next: (created: any) => {
        this.submitting = false;
        this.showForm = false;
        this.form.reset({ reason: 'non_delivery' });
        this.snack.open('Litige ouvert', 'Fermer', { duration: 3000 });
        this.load();
        if (created?.id) this.openDispute(created);
      },
      error: (e) => {
        this.submitting = false;
        this.snack.open(e.error?.detail || e.error?.mission_id?.[0] || e.error?.error || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }

  readonly stages = ['Ouvert', 'Défense', 'Examen', 'Décision'];

  stageIndex(d: Dispute): number {
    if (['resolved', 'closed'].includes(d.status)) return 4;
    if (['under_review', 'arbitration', 'appealed'].includes(d.status)) return 2;
    if (d.defendant_response) return 2;
    return 1;
  }

  isResolved(status: string): boolean {
    return ['resolved', 'closed'].includes(status);
  }

  statusTone(s: string): string {
    if (s === 'open') return 'danger';
    if (['under_review', 'pending_evidence', 'arbitration', 'appealed'].includes(s)) return 'warning';
    if (['resolved', 'closed'].includes(s)) return 'success';
    return 'neutral';
  }

  missionStatus(s: string): string {
    return statusMeta(s).label;
  }

  money(v: number | string | null | undefined, currency?: string): string {
    if (currency && currency !== 'XOF') return `${Number(v || 0).toLocaleString('fr-FR')} ${currency}`;
    return formatXOF(Number(v || 0));
  }

  evidenceIcon(t: string): string {
    const m: Record<string, string> = {
      photo: 'photo_camera', document: 'description', screenshot: 'screenshot_monitor', chat_log: 'forum',
      gps_data: 'near_me', receipt: 'receipt_long', witness: 'record_voice_over', expert: 'engineering', video: 'videocam',
    };
    return m[t] || 'attach_file';
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      open: 'Ouvert', under_review: 'En examen', pending_evidence: 'Preuves requises',
      resolved: 'Résolu', closed: 'Fermé', arbitration: 'Arbitrage', appealed: 'En appel',
    };
    return m[s] || s;
  }

  reasonLabel(r: string): string {
    const m: Record<string, string> = {
      non_delivery: 'Non livraison', late_delivery: 'Livraison en retard', damaged_item: 'Article endommagé',
      wrong_item: 'Mauvais article', poor_quality: 'Mauvaise qualité', incomplete_work: 'Travail incomplet',
      fake_proof: 'Fausse preuve', payment_issue: 'Problème de paiement', behavior: 'Comportement inapproprié',
      other: 'Autre', damage: 'Dommages', fraud: 'Fraude',
    };
    return m[r] || r;
  }

  decisionLabel(d: string): string {
    const m: Record<string, string> = {
      client_wins: 'Client gagne', provider_wins: 'Prestataire gagne', split: 'Partage 50/50',
      partial_client: 'Remboursement partiel client', partial_provider: 'Paiement partiel prestataire',
    };
    return m[d] || d;
  }

  evidenceTypeLabel(t: string): string {
    const m: Record<string, string> = {
      photo: 'Photo', document: 'Document', screenshot: "Capture d'écran", chat_log: 'Conversation',
      gps_data: 'GPS', receipt: 'Reçu', witness: 'Témoignage', video: 'Vidéo', other: 'Autre',
    };
    return m[t] || t;
  }
}

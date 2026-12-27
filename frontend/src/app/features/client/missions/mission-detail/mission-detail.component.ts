import { Component, OnInit, inject } from '@angular/core';
import { CurrencyLabelPipe } from '../../../../shared/pipes/currency-label.pipe';
import { UiDialogService } from '../../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MissionService, Mission, DIRECT_PAYMENT_METHODS, DirectPaymentMethod } from '../../../../core/services/mission.service';
import { MatSelectModule } from '@angular/material/select';
import { MissionThumbComponent } from '../../../../shared/components/premium/premium.components';
import { EscrowFlowComponent } from '../../../../shared/components/escrow-flow/escrow-flow.component';
import { MissionMediaComponent } from '../../../../shared/components/mission-media/mission-media.component';
import { MarketService } from '../../../../core/services/market.service';
import { PaymentService } from '../../../../core/services/payment.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ProofService, MissionProof } from '../../../../core/services/proof.service';
import { MissionApplicationsComponent } from '../mission-applications/mission-applications.component';
import { ChatComponent } from '../../../../shared/components/chat/chat.component';
import { GpsTrackingComponent } from '../../../../shared/components/gps-tracking/gps-tracking.component';
import { RatingDialogComponent } from '../../../../shared/components/rating/rating-dialog.component';
import { environment } from '../../../../../environments/environment';
import { mediaUrl } from '../../../../core/utils/media-url';
import { VerifiedBadgeComponent } from '../../../../shared/components/verified-badge/verified-badge.component';
import { ReportDialogComponent, ReportDialogData } from '../../../../shared/components/report-dialog/report-dialog.component';
import { BuyDialogComponent, BuyDialogData } from '../../../../shared/components/buy-dialog/buy-dialog.component';
import { SubscriptionsService } from '../../../../core/services/subscriptions.service';

@Component({
  selector: 'app-mission-detail',
  standalone: true,
  imports: [VerifiedBadgeComponent, CurrencyLabelPipe, 
    MissionThumbComponent,
    EscrowFlowComponent,
    MissionMediaComponent,
    CommonModule, RouterModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule, MatSelectModule,
    MatProgressBarModule, MatSnackBarModule, MatFormFieldModule, MatInputModule,
    MatDialogModule, MatProgressSpinnerModule,
    MissionApplicationsComponent, ChatComponent, GpsTrackingComponent,
  ],
  template: `
    <div class="md" *ngIf="!loading; else loadingTpl">
      <ng-container *ngIf="mission">
        <header class="md-top">
          <button type="button" class="md-back" (click)="goBack()">
            <mat-icon>arrow_back</mat-icon> Mes missions
          </button>
          <span class="status-badge" [class]="'status-' + mission.status">
            <mat-icon>{{ getStatusIcon(mission.status) }}</mat-icon>
            {{ getStatusLabel(mission.status) }}
          </span>
        </header>

        <section class="md-hero" [class]="'hero-' + mission.status">
          <div class="md-hero__main">
            <span class="md-hero__thumb">
              <bt-mission-thumb [category]="mission.category?.name" [title]="mission.title" [size]="72"></bt-mission-thumb>
            </span>
            <div class="md-hero__copy">
              <div class="md-hero__meta">
                <span class="category-badge" *ngIf="mission.category">
                  <mat-icon>{{ mission.category.icon || 'category' }}</mat-icon>
                  {{ mission.category.name }}
                </span>
                <span class="md-hero__eyebrow">Détail de la mission</span>
              </div>
              <h1>{{ mission.title }}</h1>
              <p class="md-hero__desc" *ngIf="mission.description">{{ mission.description }}</p>
            </div>
          </div>

          <div class="md-kpis">
            <div class="md-kpi highlight">
              <span class="md-kpi__label">Budget</span>
              <strong>{{ mission.budget | number:'1.0-0' }} <small>{{ mission.currency | cur }}</small></strong>
            </div>
            <div class="md-kpi" *ngIf="!directPayment && (mission.deposit_amount || mission.required_deposit || mission.deposit_policy?.required_deposit)">
              <span class="md-kpi__label">Caution</span>
              <strong>{{ (mission.deposit_amount || mission.required_deposit || mission.deposit_policy?.required_deposit) | number:'1.0-0' }} <small>{{ mission.currency | cur }}</small></strong>
            </div>
            <div class="md-kpi" *ngIf="merchandiseValue != null">
              <span class="md-kpi__label">Marchandise</span>
              <strong>{{ merchandiseValue | number:'1.0-0' }} <small>{{ mission.currency | cur }}</small></strong>
            </div>
            <div class="md-kpi" *ngIf="mission.deadline" [class.is-overdue]="isDeadlineOverdue()">
              <span class="md-kpi__label">Échéance</span>
              <strong>{{ mission.deadline | date:'dd MMM yyyy HH:mm' }}</strong>
              <em *ngIf="isDeadlineOverdue()">Dépassée</em>
            </div>
            <div class="md-kpi" *ngIf="scheduleLabel">
              <span class="md-kpi__label">Créneau</span>
              <strong class="is-soft">{{ scheduleLabel }}</strong>
            </div>
            <div class="md-kpi" *ngIf="estimatedDuration">
              <span class="md-kpi__label">Durée</span>
              <strong>{{ estimatedDuration }} min</strong>
            </div>
          </div>
        </section>

        <div class="md-progress">
          <div class="timeline">
            <div class="step" *ngFor="let step of timelineSteps; let i = index" [class.done]="step.done" [class.active]="step.active">
              <div class="step-dot">
                <mat-icon *ngIf="step.done">check</mat-icon>
                <span *ngIf="!step.done">{{ i + 1 }}</span>
              </div>
              <span class="step-label">{{ step.label }}</span>
            </div>
          </div>
        </div>

        <bt-escrow-flow *ngIf="!directPayment"
          class="escrow-main"
          [status]="mission.status"
          [amount]="mission.final_price ?? mission.budget"
          [currency]="mission.currency"
          perspective="client"
          [providerName]="mission.provider ? (mission.provider.first_name + ' ' + mission.provider.last_name) : ''"
          [depositAmount]="mission.deposit_amount || mission.required_deposit || mission.deposit_policy?.required_deposit"
          [depositPaid]="!!mission.deposit_paid"
          [txHash]="mission.escrow_tx_hash"
          [blockchainStatus]="mission.blockchain_status"
        ></bt-escrow-flow>

        <mat-card class="section-card enterprise-progress" *ngIf="showEnterpriseProgress()">
          <mat-card-header>
            <mat-card-title><mat-icon>business</mat-icon> Suivi entreprise prestataire</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <div class="ep-steps">
              <div class="ep-step done">
                <mat-icon>check_circle</mat-icon>
                <span>Mission acceptée par l'entreprise</span>
              </div>
              <div class="ep-step" [class.done]="mission.deposit_paid">
                <mat-icon>{{ mission.deposit_paid ? 'check_circle' : 'hourglass_empty' }}</mat-icon>
                <span>Caution entreprise {{ mission.deposit_paid ? 'déposée' : 'en attente' }}</span>
              </div>
              <div class="ep-step" [class.done]="!!mission.executing_employee">
                <mat-icon>{{ mission.executing_employee ? 'check_circle' : 'hourglass_empty' }}</mat-icon>
                <span>
                  <ng-container *ngIf="mission.executing_employee; else noEmployee">
                    Intervenant : {{ mission.executing_employee.first_name }} {{ mission.executing_employee.last_name }}
                    <ng-container *ngIf="mission.executing_employee.position">
                      · {{ mission.executing_employee.position }}
                    </ng-container>
                    <ng-container *ngIf="mission.executing_employee.role">
                      · {{ mission.executing_employee.role }}
                    </ng-container>
                    <ng-container *ngIf="mission.executing_employee.phone">
                      · {{ mission.executing_employee.phone }}
                    </ng-container>
                    <ng-container *ngIf="mission.assigned_team_name">
                      · équipe {{ mission.assigned_team_name }}
                    </ng-container>
                  </ng-container>
                  <ng-template #noEmployee>Assignation employé en cours</ng-template>
                </span>
              </div>
              <div class="ep-team" *ngIf="mission.executing_employees?.length">
                <span class="ep-team-label">Équipe terrain</span>
                <ul>
                  <li *ngFor="let e of mission.executing_employees">
                    {{ e.first_name }} {{ e.last_name }}
                    <span *ngIf="e.position"> · {{ e.position }}</span>
                    <span *ngIf="e.is_lead"> (chef)</span>
                  </li>
                </ul>
              </div>
              <p class="ep-hint" *ngIf="mission.assigned_enterprise_name">
                Entreprise : {{ mission.assigned_enterprise_name }}
              </p>
              <div class="ep-step" [class.done]="mission.status === 'in_progress' || mission.status === 'submitted' || mission.status === 'completed'">
                <mat-icon>{{ ['in_progress','submitted','completed'].includes(mission.status) ? 'check_circle' : 'hourglass_empty' }}</mat-icon>
                <span>Mission démarrée sur le terrain</span>
              </div>
            </div>
            <p class="ep-hint" *ngIf="mission.deposit_paid && !mission.executing_employee">
              L'entreprise prépare l'assignation d'un agent. Vous serez notifié au démarrage.
            </p>
          </mat-card-content>
        </mat-card>

        <div class="bt-banner is-alert refund-banner" *ngIf="mission.refund_pending">
          <span class="bt-banner__icon"><mat-icon>sync</mat-icon></span>
          <div>
            <strong>Remboursement en cours</strong>
            <span>Le remboursement Mobile Money n'a pas encore abouti. Une nouvelle tentative est faite automatiquement.</span>
          </div>
        </div>

        <mat-card class="expiry-alert" *ngIf="expiryMode() as mode">
          <mat-card-content>
            <div class="expiry-alert-inner">
              <mat-icon>{{ mode === 'late' ? 'running_with_errors' : 'schedule' }}</mat-icon>
              <div>
                <ng-container [ngSwitch]="mode">
                  <ng-container *ngSwitchCase="'no_provider'">
                    <strong>Échéance dépassée sans prestataire</strong>
                    <p>
                      Prolongez la mission pour garder les candidatures, ou demandez le remboursement.
                      Sans décision, vos fonds vous sont remboursés automatiquement.
                    </p>
                  </ng-container>
                  <ng-container *ngSwitchCase="'not_started'">
                    <strong>Mission non démarrée à l'échéance</strong>
                    <p>
                      Prolongez-la ou annulez-la : vous êtes remboursé intégralement, et la caution du prestataire
                      lui est restituée moins une pénalité de 20 %.
                    </p>
                  </ng-container>
                  <ng-container *ngSwitchCase="'late'">
                    <strong>Mission en retard</strong>
                    <p>
                      L'échéance est dépassée alors que la mission est en cours. Prolongez-la, ou demandez son
                      annulation : le prestataire est consulté, et un litige est ouvert s'il refuse ou ne répond pas.
                    </p>
                  </ng-container>
                  <ng-container *ngSwitchCase="'cancel_pending'">
                    <strong>Demande d'annulation envoyée</strong>
                    <p>
                      Le prestataire doit répondre avant le
                      {{ mission.cancel_request_due_at | date:'dd/MM/yyyy HH:mm' }}. Sans réponse, un litige est ouvert.
                      Vous pouvez encore prolonger la mission à la place.
                    </p>
                  </ng-container>
                </ng-container>
                <p class="expiry-due" *ngIf="mission.expiry_decision_due_at && (mode === 'no_provider' || mode === 'not_started')">
                  Décision avant le {{ mission.expiry_decision_due_at | date:'dd/MM/yyyy HH:mm' }}
                </p>
              </div>
            </div>

            <div class="expiry-extend" *ngIf="showExtendForm">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Nouvelle échéance</mat-label>
                <input matInput type="datetime-local" [(ngModel)]="extendDeadlineLocal" [min]="minDeadlineLocal">
              </mat-form-field>
              <button mat-raised-button color="primary" class="full-width"
                [disabled]="expiryLoading || !extendDeadlineLocal" (click)="continueMission()">
                Confirmer la prolongation
              </button>
              <button mat-button type="button" (click)="showExtendForm = false">Retour</button>
            </div>

            <div class="expiry-actions" *ngIf="!showExtendForm">
              <button mat-raised-button color="primary" [disabled]="expiryLoading" (click)="openExtendForm()">
                <mat-icon>update</mat-icon> Prolonger la mission
              </button>
              <button mat-stroked-button color="warn" *ngIf="mode !== 'cancel_pending'"
                [disabled]="expiryLoading" (click)="cancelAfterExpiry(mode)">
                <mat-icon>{{ mode === 'late' ? 'gavel' : 'cancel' }}</mat-icon>
                {{ mode === 'late' ? 'Demander l\\'annulation' : mode === 'no_provider' ? 'Être remboursé' : 'Annuler et rembourser' }}
              </button>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="expiry-alert expired-info" *ngIf="mission.status === 'expired'">
          <mat-card-content>
            <div class="expiry-alert-inner">
              <mat-icon>check_circle</mat-icon>
              <div>
                <strong>Mission expirée</strong>
                <p *ngIf="!mission.refund_pending">L'échéance est passée sans prestataire. Les fonds éventuellement versés vous ont été remboursés.</p>
                <p *ngIf="mission.refund_pending">L'échéance est passée sans prestataire. Votre remboursement est en cours.</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <div class="md-layout">
          <div class="md-main">
            <mat-card class="section-card" *ngIf="mission.pickup_address || mission.delivery_address">
              <mat-card-header>
                <mat-card-title><mat-icon>route</mat-icon> Itinéraire &amp; contacts</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="route">
                  <div class="route-point pickup" *ngIf="mission.pickup_address">
                    <div class="route-icon"><mat-icon>trip_origin</mat-icon></div>
                    <div>
                      <strong>Point de retrait</strong>
                      <p>{{ mission.pickup_address }}</p>
                      <small *ngIf="pickupContact">Contact : {{ pickupContact }}</small>
                    </div>
                  </div>
                  <div class="route-connector" *ngIf="mission.pickup_address && mission.delivery_address"></div>
                  <div class="route-point delivery" *ngIf="mission.delivery_address">
                    <div class="route-icon"><mat-icon>place</mat-icon></div>
                    <div>
                      <strong>{{ deliveryOrServiceLabel }}</strong>
                      <p>{{ mission.delivery_address }}</p>
                      <small *ngIf="deliveryContact">Contact : {{ deliveryContact }}</small>
                    </div>
                  </div>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card" *ngIf="mission.custom_details?.length">
              <mat-card-header>
                <mat-card-title><mat-icon>list_alt</mat-icon> Détails renseignés à la création</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="detail-grid">
                  <div class="detail-row" *ngFor="let d of mission.custom_details">
                    <span class="detail-label">{{ d.label }}</span>
                    <span class="detail-value">{{ formatDetailValue(d) }}</span>
                  </div>
                </div>
              </mat-card-content>
            </mat-card>

            <bt-mission-media [mission]="mission" [editable]="true" (changed)="loadMission()"></bt-mission-media>

            <mat-card class="section-card" *ngIf="specialInstructions && !customDetailHas('special_instructions')">
              <mat-card-header>
                <mat-card-title><mat-icon>info</mat-icon> Instructions spéciales</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <p class="instructions">{{ specialInstructions }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card" *ngIf="hasRequirements()">
              <mat-card-header>
                <mat-card-title><mat-icon>rule</mat-icon> Exigences</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <mat-chip-set>
                  <mat-chip *ngIf="mission.enterprise_only"><mat-icon>business</mat-icon> Entreprises uniquement</mat-chip>
                  <mat-chip *ngIf="mission.requires_verified_provider"><mat-icon>verified_user</mat-icon> Identité vérifiée</mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_id_verification')"><mat-icon>badge</mat-icon> Vérif. pièce d'identité</mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_vehicle')"><mat-icon>local_shipping</mat-icon> Véhicule</mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_photo')"><mat-icon>photo_camera</mat-icon> Photo</mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_signature')"><mat-icon>draw</mat-icon> Signature</mat-chip>
                  <mat-chip *ngIf="mission.requires_gps_tracking"><mat-icon>gps_fixed</mat-icon> Suivi GPS</mat-chip>
                  <mat-chip *ngIf="mission.min_reputation_score"><mat-icon>star</mat-icon> Réputation min. {{ mission.min_reputation_score }}</mat-chip>
                </mat-chip-set>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card waiting-card" *ngIf="!mission.provider && mission.status === 'funded'">
              <mat-card-content>
                <mat-icon>hourglass_empty</mat-icon>
                <div>
                  <h4>En attente de prestataire</h4>
                  <p>Consultez les candidatures ou sollicitez directement un prestataire / une entreprise.</p>
                  <button mat-raised-button color="primary" class="assign-btn" (click)="openAssignDialog()">
                    <mat-icon>assignment_ind</mat-icon> Attribuer la mission
                  </button>
                </div>
              </mat-card-content>
            </mat-card>

            <app-mission-applications
              *ngIf="mission.status === 'funded' || mission.status === 'accepted'"
              [missionId]="missionId"
              (applicationAccepted)="loadMission()">
            </app-mission-applications>

            <mat-card class="section-card proofs-card" id="proofs-section"
              *ngIf="showProofsSection">
              <mat-card-header>
                <mat-card-title><mat-icon>photo_camera</mat-icon> Preuves du prestataire</mat-card-title>
                <mat-card-subtitle *ngIf="mission.status === 'submitted'">
                  Vérifiez les preuves, puis validez le paiement ou ouvrez un litige
                </mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <div class="proofs-loading" *ngIf="proofsLoading">
                  <mat-progress-spinner diameter="32" mode="indeterminate"></mat-progress-spinner>
                </div>
                <ng-container *ngIf="!proofsLoading">
                  <div class="proofs-grid" *ngIf="proofs.length; else noProofs">
                    <a
                      class="proof-tile"
                      *ngFor="let p of proofs"
                      [href]="proofFileUrl(p)"
                      target="_blank"
                      rel="noopener"
                    >
                      <img *ngIf="isProofImage(p)" [src]="proofFileUrl(p)" [alt]="p.title || p.file_name || 'Preuve'" />
                      <div class="proof-doc" *ngIf="!isProofImage(p)">
                        <mat-icon>description</mat-icon>
                        <span>{{ p.file_name || p.title || 'Document' }}</span>
                      </div>
                      <div class="proof-meta">
                        <strong>{{ p.title || proofTypeLabel(p.proof_type) }}</strong>
                        <span *ngIf="p.created_at">{{ p.created_at | date:'dd/MM/yyyy HH:mm' }}</span>
                      </div>
                    </a>
                  </div>
                  <ng-template #noProofs>
                    <p class="empty-proofs">Aucune preuve disponible pour le moment.</p>
                  </ng-template>
                </ng-container>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card decision-card" *ngIf="mission.status === 'submitted'" id="decision-section">
              <mat-card-header>
                <mat-card-title><mat-icon>gavel</mat-icon> Décision client</mat-card-title>
                <mat-card-subtitle *ngIf="!directPayment">
                  Valider libère le paiement au prestataire. Si quelque chose ne va pas, demandez d’abord une correction ; le litige bloque le paiement jusqu’à résolution.
                </mat-card-subtitle>
                <mat-card-subtitle *ngIf="directPayment">
                  Validez si le travail est conforme, puis payez le prestataire directement. Si quelque chose ne va pas, demandez d’abord une correction, ou signalez le problème.
                </mat-card-subtitle>
              </mat-card-header>
              <mat-card-content class="decision-actions">
                <button mat-raised-button color="primary" class="decision-btn"
                  (click)="validateMission()" [disabled]="validating || !proofs.length">
                  <mat-icon>check_circle</mat-icon>
                  {{ validating ? 'Validation…' : (directPayment ? 'Valider le travail' : 'Valider et libérer le paiement') }}
                </button>
                <button mat-stroked-button class="decision-btn" (click)="requestRevision()" [disabled]="validating">
                  <mat-icon>edit_note</mat-icon>
                  Demander une correction
                </button>
                <button mat-stroked-button color="warn" class="decision-btn" (click)="openDispute()">
                  <mat-icon>report_problem</mat-icon>
                  Ouvrir un litige
                </button>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card dispute-banner" *ngIf="mission.status === 'disputed'">
              <mat-card-content>
                <mat-icon>pause_circle</mat-icon>
                <div>
                  <strong>{{ directPayment ? 'Signalement en cours' : 'Litige en cours — paiement bloqué' }}</strong>
                  <p *ngIf="!directPayment">Les fonds restent en escrow jusqu’à la résolution du litige par l’administration.</p>
                  <p *ngIf="directPayment">L’administration examine le dossier avec les deux parties.</p>
                  <a mat-button color="primary" [routerLink]="['/client/disputes']" [queryParams]="{ mission: missionId }">
                    Suivre le litige
                  </a>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card" *ngIf="showGps()">
              <mat-card-header>
                <mat-card-title><mat-icon>gps_fixed</mat-icon> Suivi en direct</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <app-gps-tracking [missionId]="missionId"></app-gps-tracking>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card" *ngIf="showChat()">
              <mat-card-header>
                <mat-card-title><mat-icon>chat</mat-icon> Messagerie</mat-card-title>
              </mat-card-header>
              <mat-card-content class="chat-wrap">
                <app-chat [missionId]="missionId" [showSidebar]="false" [embedded]="true"></app-chat>
              </mat-card-content>
            </mat-card>

            <mat-card class="section-card" *ngIf="mission.status_history?.length">
              <mat-card-header>
                <mat-card-title><mat-icon>history</mat-icon> Historique</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="history-list">
                  <div class="history-item" *ngFor="let h of mission.status_history">
                    <div class="history-dot"></div>
                    <div>
                      <strong>{{ getStatusLabel(h.new_status) }}</strong>
                      <p *ngIf="h.reason">{{ h.reason }}</p>
                      <small>{{ h.created_at | date:'dd/MM/yyyy HH:mm' }}</small>
                    </div>
                  </div>
                </div>
              </mat-card-content>
            </mat-card>
          </div>

          <aside class="md-side">
            <mat-card class="action-card">
              <mat-card-header>
                <mat-card-title>Actions</mat-card-title>
                <mat-card-subtitle>Gérez cette mission</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content class="action-list">
                <mat-card class="payment-inline" *ngIf="directPayment && mission.provider && ['submitted', 'completed'].includes(mission.status)">
                  <ng-container [ngSwitch]="mission.direct_payment_status || 'none'">
                    <ng-container *ngSwitchCase="'none'">
                      <p><mat-icon>handshake</mat-icon> Payez le prestataire directement, puis indiquez-le ici.</p>
                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Moyen de paiement</mat-label>
                        <mat-select [(ngModel)]="directPaymentMethod">
                          <mat-option *ngFor="let m of directPaymentMethods" [value]="m.value">{{ m.label }}</mat-option>
                        </mat-select>
                      </mat-form-field>
                      <button mat-raised-button color="primary" class="full-width"
                        (click)="declareDirectPayment()" [disabled]="declaringPayment">
                        <mat-icon>check</mat-icon> J’ai payé le prestataire
                      </button>
                    </ng-container>
                    <p *ngSwitchCase="'declared'"><mat-icon>hourglass_top</mat-icon> Paiement déclaré. En attente de la confirmation du prestataire.</p>
                    <p *ngSwitchCase="'confirmed'"><mat-icon>verified</mat-icon> Paiement confirmé par le prestataire.</p>
                  </ng-container>
                  <a mat-stroked-button class="full-width" *ngIf="mission.direct_payment_status === 'declared' || mission.direct_payment_status === 'confirmed'"
                    [routerLink]="['/client/receipt', mission.id]">
                    <mat-icon>receipt_long</mat-icon> Voir le reçu
                  </a>
                </mat-card>

                <mat-card class="payment-inline" *ngIf="!directPayment && mission.status === 'pending' && mission.payment_id">
                  <p><mat-icon>payments</mat-icon> Paiement Mobile Money requis</p>
                  <mat-form-field appearance="outline" class="full-width" *ngIf="!phoneValidation">
                    <mat-label>Code OTP</mat-label>
                    <input matInput [(ngModel)]="paymentOtp" placeholder="1234">
                    <mat-hint>Mode test : 1234</mat-hint>
                  </mat-form-field>
                  <p *ngIf="phoneValidation && !paymentWaiting">La page de paiement sécurisée Jɛmɛnipay va s'ouvrir.</p>
                  <p *ngIf="paymentWaiting"><mat-icon>hourglass_top</mat-icon> En attente du paiement sur la page Jɛmɛnipay…
                    <a *ngIf="checkoutUrl" [href]="checkoutUrl" target="_blank" rel="noopener">Ouvrir la page de paiement</a>
                  </p>
                  <button mat-raised-button color="primary" class="full-width" (click)="confirmPayment()" [disabled]="paymentWaiting">
                    <mat-icon>lock</mat-icon> Confirmer le paiement
                  </button>
                </mat-card>

                <button mat-stroked-button color="warn" class="full-width" *ngIf="canCancel()" (click)="cancelMission()">
                  <mat-icon>cancel</mat-icon> Annuler la mission
                </button>
                <button mat-raised-button color="primary" class="full-width"
                  *ngIf="!mission.provider && mission.status === 'funded'"
                  (click)="openAssignDialog()">
                  <mat-icon>assignment_ind</mat-icon> Attribuer la mission
                </button>
                <a mat-stroked-button class="full-width" [routerLink]="solicitationsLink"
                  *ngIf="!mission.provider && mission.status === 'funded'">
                  <mat-icon>send</mat-icon> Sollicitations envoyées
                </a>

                <div class="side-decision" *ngIf="mission.status === 'submitted'">
                  <p class="side-decision-hint">Preuves à vérifier</p>
                  <button mat-stroked-button class="full-width" type="button" (click)="scrollToDecision()">
                    <mat-icon>photo_camera</mat-icon>
                    Voir preuves et décider
                  </button>
                  <p class="side-decision-note" *ngIf="!directPayment">
                    Validez pour payer le prestataire, ou ouvrez un litige pour bloquer le paiement.
                  </p>
                </div>

                <a mat-stroked-button class="full-width"
                  *ngIf="mission.status === 'disputed'"
                  [routerLink]="['/client/disputes']" [queryParams]="{ mission: missionId }">
                  <mat-icon>gavel</mat-icon> Suivre le litige
                </a>

                <ng-container *ngIf="directPayment && !mission.provider && mission.status === 'funded'">
                  <p class="side-decision-note" *ngIf="mission.boosted_until">
                    <mat-icon>trending_up</mat-icon> Mise en avant jusqu’au {{ mission.boosted_until | date:'dd/MM/yyyy HH:mm' }}
                  </p>
                  <button mat-stroked-button color="primary" class="full-width" type="button" (click)="boostMission()">
                    <mat-icon>trending_up</mat-icon> {{ mission.boosted_until ? 'Prolonger la mise en avant' : 'Mettre en avant' }}
                  </button>
                </ng-container>
                <button mat-raised-button color="accent" class="full-width" *ngIf="mission.status === 'completed' && mission.provider && !rated" (click)="openRating()">
                  <mat-icon>star</mat-icon> Noter le prestataire
                </button>
                <button mat-stroked-button color="warn" class="full-width" type="button" *ngIf="reportTargetId()" (click)="openReport()">
                  <mat-icon>flag</mat-icon> Signaler le prestataire
                </button>
                <a mat-stroked-button class="full-width" [routerLink]="trackingLink" [queryParams]="{ missionId: missionId }" *ngIf="showGps()">
                  <mat-icon>map</mat-icon> Voir sur la carte
                </a>
              </mat-card-content>
            </mat-card>

            <mat-card class="side-card" *ngIf="mission.counterparty && mission.can_view_counterparty">
              <mat-card-header>
                <img mat-card-avatar [src]="counterpartyPhoto() || 'assets/default-avatar.png'" [alt]="mission.counterparty.first_name" />
                <mat-card-title>{{ mission.counterparty.first_name }} {{ mission.counterparty.last_name }}
                  <bt-verified-badge [show]="mission.counterparty.verified_badge" [compact]="true"></bt-verified-badge>
                </mat-card-title>
                <mat-card-subtitle>Prestataire · {{ getStatusLabel(mission.status) }}</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content class="counterparty-profile">
                <p *ngIf="mission.counterparty.phone_number"><mat-icon>phone</mat-icon> {{ mission.counterparty.phone_number }}</p>
                <p *ngIf="mission.counterparty.email"><mat-icon>email</mat-icon> {{ mission.counterparty.email }}</p>
                <p *ngIf="mission.counterparty.city"><mat-icon>location_on</mat-icon> {{ mission.counterparty.city }}{{ mission.counterparty.country ? ', ' + mission.counterparty.country : '' }}</p>
                <p *ngIf="mission.counterparty.reputation_score != null"><mat-icon>star</mat-icon> Réputation {{ mission.counterparty.reputation_score | number:'1.0-0' }}/100</p>
                <p *ngIf="mission.counterparty.bio" class="bio">{{ mission.counterparty.bio }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="side-card" *ngIf="mission.provider && !mission.can_view_counterparty">
              <mat-card-header>
                <img mat-card-avatar [src]="mission.provider.profile_picture || 'assets/default-avatar.png'" />
                <mat-card-title>{{ mission.provider.first_name }} {{ mission.provider.last_name }}</mat-card-title>
                <mat-card-subtitle>Prestataire assigné</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <p class="contact-row" *ngIf="showProviderContact() && providerPhone">
                  <mat-icon>phone</mat-icon> {{ providerPhone }}
                </p>
                <p class="contact-lock" *ngIf="!showProviderContact()">
                  <mat-icon>lock</mat-icon> Coordonnées au démarrage de la mission
                </p>
              </mat-card-content>
            </mat-card>

          </aside>
        </div>
      </ng-container>
    </div>

    <ng-template #loadingTpl>
      <div class="loading-page">
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
        <p>Chargement…</p>
      </div>
    </ng-template>
  `,
  styles: [`
    :host { display: block; }

    .md {
      --md-ink: #0B1B3F;
      --md-accent: #2F6BFF;
      font-family: 'DM Sans', 'Segoe UI', sans-serif;
      padding: 0 0 48px;
      max-width: 1180px;
      margin: 0 auto;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      overflow-x: hidden;
    }
    .loading-page { padding: 80px 24px; text-align: center; color: #6b7280; }

    .md-top {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      margin-bottom: 16px; flex-wrap: wrap;
    }
    .md-back {
      display: inline-flex; align-items: center; gap: 4px;
      height: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid rgba(11,27,63,0.1);
      background: #fff; color: #475569; font: inherit; font-size: 13.5px; font-weight: 550; cursor: pointer;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &:hover { color: var(--md-ink); border-color: rgba(47,107,255,0.35); }
    }

    .status-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 650;
      background: #F1F5F9; color: #64748b; border: 1px solid #E2E8F0;
    }
    .status-badge mat-icon { font-size: 15px; width: 15px; height: 15px; }
    .status-funded, .status-accepted, .status-in_progress, .status-published {
      background: #EEF3FF; color: #1849D6; border-color: #C7D7FE;
    }
    .status-pending, .status-submitted {
      background: #FFFAEB; color: #B54708; border-color: #FEDF89;
    }
    .status-completed { background: #ECFDF3; color: #067647; border-color: #A6F4C5; }
    .status-cancelled, .status-disputed { background: #FEF3F2; color: #B42318; border-color: #FECDCA; }
    .status-expired { background: #F1F5F9; color: #475569; border-color: #E2E8F0; }

    .md-hero {
      position: relative; overflow: hidden; color: #fff;
      border-radius: 20px; padding: 26px 28px 22px; margin-bottom: 14px;
      background:
        radial-gradient(640px 260px at 100% 0%, rgba(47, 107, 255, 0.38), transparent 58%),
        linear-gradient(145deg, #0B1B3F 0%, #13254D 55%, #1D3466 100%);
      box-shadow: 0 22px 48px -28px rgba(11, 27, 63, 0.55);
    }
    .md-hero__main { display: flex; align-items: flex-start; gap: 18px; }
    .md-hero__thumb {
      display: inline-flex; padding: 3px; border-radius: 20px;
      background: rgba(255,255,255,0.14); flex-shrink: 0;
    }
    .md-hero__copy { min-width: 0; flex: 1; }
    .md-hero__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .md-hero__eyebrow {
      font-size: 11.5px; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; color: #8FB0FF;
    }
    .category-badge {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 650;
      background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.18); color: rgba(255, 255, 255, 0.92);
    }
    .category-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .md-hero h1 {
      margin: 0; font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: clamp(1.45rem, 2.6vw, 1.95rem); font-weight: 750; letter-spacing: -0.035em;
      line-height: 1.15; color: #fff; text-wrap: balance;
    }
    .md-hero__desc {
      margin: 12px 0 0; max-width: 62ch;
      color: rgba(255, 255, 255, 0.76); line-height: 1.55; font-size: 14.5px;
    }

    .md-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(138px, 1fr));
      gap: 10px;
      margin-top: 20px;
    }
    .md-kpi {
      padding: 12px 14px; border-radius: 14px;
      background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.1);
    }
    .md-kpi.highlight {
      background: rgba(47, 107, 255, 0.22); border-color: rgba(143, 176, 255, 0.35);
    }
    .md-kpi__label {
      display: block; margin-bottom: 4px;
      font-size: 11.5px; font-weight: 650; letter-spacing: 0.04em; text-transform: uppercase;
      color: rgba(255,255,255,0.58);
    }
    .md-kpi strong {
      display: block; font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1.15rem; font-weight: 700; letter-spacing: -0.02em; color: #fff;
      font-variant-numeric: tabular-nums;
    }
    .md-kpi strong small { font-size: 0.72em; font-weight: 600; opacity: 0.8; }
    .md-kpi strong.is-soft { font-size: 0.95rem; font-weight: 650; }
    .md-kpi.is-overdue strong { color: #FEC84B; }
    .md-kpi em {
      display: block; margin-top: 2px; font-style: normal;
      font-size: 11.5px; font-weight: 650; color: #FEC84B;
    }

    .md-progress {
      background: #fff; border: 1px solid rgba(11,27,63,0.08); border-radius: 16px;
      padding: 16px 18px; margin-bottom: 16px; overflow-x: auto;
      box-shadow: 0 10px 28px -22px rgba(11,27,63,0.3);
    }
    .escrow-main { display: block; margin-bottom: 16px; }

    .refund-banner { margin-bottom: 16px; }
    .expiry-alert {
      margin-bottom: 24px;
      border-radius: 18px;
      border: 1px solid #f59e0b;
      background: #fffbeb;
    }
    .expiry-alert-inner { display: flex; gap: 16px; align-items: flex-start; margin-bottom: 16px; }
    .expiry-alert-inner mat-icon { font-size: 36px; width: 36px; height: 36px; color: #d97706; flex-shrink: 0; }
    .expiry-alert strong { display: block; font-size: 16px; color: #92400e; margin-bottom: 6px; }
    .expiry-alert p { margin: 0; font-size: 14px; color: #92400e; line-height: 1.5; }
    .expiry-due { margin-top: 8px !important; font-weight: 600; }
    .expiry-actions { display: flex; flex-wrap: wrap; gap: 12px; }
    .expiry-extend { display: flex; flex-direction: column; gap: 8px; }
    .expired-info { border-color: #6b7280; background: #F7F8FA; }
    .expired-info mat-icon { color: #059669 !important; }
    .funded-overdue { border-color: #3b82f6; background: #eff6ff; }
    .funded-overdue mat-icon { color: #2563eb !important; }
    .funded-overdue strong, .funded-overdue p { color: #1e40af !important; }

    .timeline { display: flex; justify-content: space-between; min-width: 480px; }
    .step { display: flex; flex-direction: column; align-items: center; flex: 1; position: relative; }
    .step:not(:last-child)::after { content: ''; position: absolute; top: 12px; left: calc(50% + 14px); width: calc(100% - 28px); height: 2px; border-radius: 2px; background: var(--bt-border); }
    .step.done:not(:last-child)::after { background: var(--bt-success); }
    .step-dot {
      width: 24px; height: 24px; border-radius: 50%; background: #fff; border: 1.5px solid var(--bt-border-strong);
      display: flex; align-items: center; justify-content: center; z-index: 1; position: relative;
      font-size: 11px; font-weight: 650; color: var(--bt-subtle);
    }
    .step.done .step-dot { background: var(--bt-success); border-color: var(--bt-success); color: #fff; }
    .step.active .step-dot { border-color: var(--bt-blue); color: var(--bt-blue); box-shadow: 0 0 0 4px rgba(47, 107, 255, 0.14); }
    .step-dot mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .step-label { font-size: 12px; color: var(--bt-subtle); margin-top: 8px; text-align: center; }
    .step.done .step-label { color: var(--bt-muted); }
    .step.active .step-label { color: var(--bt-ink); font-weight: 600; }

    .md-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(280px, 320px);
      gap: 18px;
      min-width: 0;
      align-items: start;
    }
    .section-card {
      margin-bottom: 14px;
      border-radius: 16px !important;
      max-width: 100%;
      min-width: 0;
      overflow: hidden;
      border: 1px solid rgba(11, 27, 63, 0.08) !important;
      box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.28) !important;
      background: #fff;
    }
    .section-card mat-card-header { padding: 16px 18px 0; }
    .section-card mat-card-content { padding: 12px 18px 18px !important; }
    .section-card mat-card-title {
      display: flex; align-items: center; gap: 8px;
      font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1rem; font-weight: 700; letter-spacing: -0.02em; color: var(--md-ink);
    }
    .section-card mat-card-title mat-icon { color: var(--md-accent); }
    .section-card mat-card-subtitle { color: #64748b; }
    .route { background: #F7F8FA; border-radius: 18px; padding: 12px 14px; }
    .route-point { display: flex; gap: 12px; }
    .route-icon {
      width: 36px; height: 36px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .pickup .route-icon { background: #ecfdf3; color: #2F6BFF; }
    .delivery .route-icon { background: #dbeafe; color: #2563eb; }
    .route-point strong { font-size: 13px; color: #374151; }
    .route-point p { margin: 4px 0 0; font-size: 14px; color: #6b7280; }
    .route-point small { display: block; margin-top: 4px; font-size: 12px; color: #475569; }
    .route-connector { width: 2px; height: 24px; background: #e5e7eb; margin: 4px 0 4px 17px; }
    .detail-grid { display: flex; flex-direction: column; gap: 10px; }
    .detail-row {
      display: grid; grid-template-columns: minmax(120px, 40%) 1fr; gap: 12px;
      padding: 8px 0; border-bottom: 1px solid #f3f4f6;
    }
    .detail-row:last-child { border-bottom: none; }
    .detail-label { font-size: 13px; color: #6b7280; font-weight: 500; }
    .detail-value { font-size: 14px; color: #111827; white-space: pre-wrap; }
    .proofs-card mat-card-subtitle { margin-top: 4px; color: #0f766e; font-weight: 500; }
    .proofs-loading { display: flex; justify-content: center; padding: 24px; }
    .empty-proofs { margin: 0; color: #6b7280; font-size: 14px; }
    .proofs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 14px;
    }
    .proof-tile {
      display: flex; flex-direction: column; gap: 8px;
      text-decoration: none; color: inherit;
      border: 1px solid #E6E8EE; border-radius: 18px; overflow: hidden;
      background: #fff; transition: box-shadow 0.15s, border-color 0.15s;
    }
    .proof-tile:hover { border-color: #2F6BFF; box-shadow: 0 4px 14px rgba(47, 107, 255, 0.12); }
    .proof-tile img {
      width: 100%; height: 160px; object-fit: cover; display: block; background: #f3f4f6;
    }
    .proof-doc {
      height: 160px; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 8px; padding: 12px; text-align: center; background: #F7F8FA; color: #4b5563; font-size: 13px;
    }
    .proof-meta { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 2px; }
    .proof-meta strong { font-size: 13px; color: #111827; }
    .proof-meta span { font-size: 12px; color: #6b7280; }

    .decision-card {
      border: 1px solid #A6F4C5 !important;
      background: linear-gradient(180deg, #ECFDF3 0%, #fff 55%) !important;
    }
    .decision-card mat-card-subtitle { color: #163FB0; margin-top: 4px; line-height: 1.4; }
    .decision-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 4px;
    }
    .decision-btn {
      width: 100%;
      height: auto !important;
      min-height: 48px;
      white-space: normal;
      line-height: 1.3;
      padding: 10px 14px !important;
    }
    .dispute-banner mat-card-content {
      display: flex; gap: 14px; align-items: flex-start; padding-top: 8px !important;
    }
    .dispute-banner mat-icon { color: #d97706; font-size: 32px; width: 32px; height: 32px; flex-shrink: 0; }
    .dispute-banner strong { display: block; color: #92400e; margin-bottom: 4px; }
    .dispute-banner p { margin: 0 0 8px; color: #92400e; font-size: 14px; line-height: 1.45; }

    .side-decision {
      display: flex; flex-direction: column; gap: 10px;
      padding: 12px; border-radius: 14px; background: #f0fdf4; border: 1px solid #bbf7d0;
    }
    .side-decision-hint { margin: 0; font-size: 12px; font-weight: 700; color: #163FB0; text-transform: uppercase; letter-spacing: 0.03em; }
    .side-decision-note { margin: 0; font-size: 12px; color: #3f6212; line-height: 1.4; }
    .counterparty-profile p {
      display: flex; align-items: center; gap: 8px; margin: 6px 0; font-size: 13px; color: #374151;
      word-break: break-word;
    }
    .counterparty-profile mat-icon { font-size: 16px; width: 16px; height: 16px; color: #6b7280; flex-shrink: 0; }
    .counterparty-profile .bio { display: block; margin-top: 8px; color: #6b7280; font-size: 13px; line-height: 1.4; }
    .stat-value.schedule { font-size: 15px; }
    .enterprise-progress .ep-steps { display: flex; flex-direction: column; gap: 10px; }
    .ep-step { display: flex; align-items: center; gap: 10px; color: #94a3b8; font-size: 14px; padding: 8px 12px; border-radius: 12px; background: #F7F8FA; }
    .ep-step.done { color: #059669; background: #ecfdf5; }
    .ep-step mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .ep-hint { margin: 12px 0 0; font-size: 13px; color: #64748b; }
    .ep-team {
      margin-top: 8px;
      padding: 10px 12px;
      background: #F7F8FA;
      border-radius: 14px;
      border: 1px solid #E6E8EE;
    }
    .ep-team-label {
      display: block;
      font-size: 11px;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 4px;
    }
    .ep-team ul { margin: 0; padding-left: 18px; font-size: 13px; color: #334155; }

    .route { background: #F7F8FA; border-radius: 18px; padding: 16px; }
    .route-point { display: flex; gap: 12px; }
    .route-icon { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
    .pickup .route-icon { background: #E8EFFF; color: #2F6BFF; }
    .delivery .route-icon { background: #d1fae5; color: #059669; }
    .route-point p { margin: 4px 0; color: #6b7280; font-size: 14px; }
    .route-point small { font-size: 12px; color: #9ca3af; }
    .route-connector { width: 2px; height: 24px; background: #e5e7eb; margin: 4px 0 4px 17px; }

    .instructions { background: #fef3c7; padding: 12px 16px; border-radius: 12px; color: #92400e; margin: 0; }
    .waiting-card mat-card-content {
      display: flex; gap: 16px; align-items: center;
      background: linear-gradient(135deg, #FFFAEB, #fff) !important;
      border-radius: 12px;
    }
    .waiting-card mat-icon { font-size: 40px; width: 40px; height: 40px; color: #f59e0b; }
    .waiting-card h4 { margin: 0 0 4px; font-family: 'Syne', 'Segoe UI', sans-serif; color: var(--md-ink); }
    .waiting-card p { margin: 0 0 12px; font-size: 14px; color: #6b7280; }
    .assign-btn { margin-top: 4px; }

    .history-list { display: flex; flex-direction: column; gap: 16px; }
    .history-item { display: flex; gap: 12px; }
    .history-dot { width: 8px; height: 8px; border-radius: 50%; background: #2F6BFF; margin-top: 6px; }
    .history-item p { margin: 2px 0; font-size: 13px; color: #6b7280; }
    .history-item small { font-size: 12px; color: #9ca3af; }

    .action-card {
      border-radius: 16px !important; position: sticky; top: calc(var(--bt-topbar-h, 64px) + 16px);
      border: 1px solid rgba(11, 27, 63, 0.08) !important;
      box-shadow: 0 16px 36px -24px rgba(11, 27, 63, 0.35) !important;
      overflow: hidden;
    }
    .action-card mat-card-header {
      padding: 16px 16px 0;
      background: linear-gradient(180deg, #F7F8FA 0%, #fff 100%);
    }
    .action-card mat-card-title {
      font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1.05rem; font-weight: 750; letter-spacing: -0.02em; color: var(--md-ink);
    }
    .action-card mat-card-subtitle { margin-top: 2px !important; color: #64748b; }
    .action-list { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
    .full-width { width: 100%; }
    .payment-inline {
      padding: 14px !important; border-radius: 14px !important;
      background: linear-gradient(135deg, #EEF3FF, #F7F8FA) !important;
      box-shadow: none !important; border: 1px solid rgba(47,107,255,0.18) !important;
    }
    .payment-inline p { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-weight: 650; color: var(--md-ink); }

    .side-card {
      border-radius: 16px !important; margin-bottom: 14px;
      border: 1px solid rgba(11, 27, 63, 0.08) !important;
      box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.28) !important;
    }
    .contact-row { display: flex; align-items: center; gap: 8px; margin: 0; }
    .contact-lock { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #6b7280; margin: 0; }
    .escrow-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
    .escrow-row .ok { color: #059669; }
    .chat-wrap {
      min-height: clamp(280px, 45vh, 520px);
      height: clamp(280px, 50vh, 560px);
      max-height: min(560px, 70dvh);
      overflow: hidden;
      padding: 0;
      min-width: 0;
      max-width: 100%;
      display: flex;
      flex-direction: column;
    }
    .chat-wrap app-chat {
      flex: 1;
      min-height: 0;
      height: 100%;
    }

    @media (max-width: 960px) {
      .md-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
      .action-card { position: static; }
      .md { padding: 0 0 32px; max-width: 100%; }
      .md-hero { padding: 18px 16px; border-radius: 16px; }
      .md-hero__main { gap: 12px; }
      .md-hero h1 { font-size: 1.35rem; word-break: break-word; }
      .md-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .md-kpi { padding: 10px 12px; min-width: 0; }
      .md-kpi strong { font-size: 1rem; word-break: break-word; }
      .md-progress { padding: 12px; margin-bottom: 14px; }
      .timeline { min-width: 320px; }
      .detail-row { grid-template-columns: 1fr; gap: 4px; }
      .section-card { margin-bottom: 12px; }
      .decision-actions { grid-template-columns: 1fr; }
      .proofs-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
      .chat-wrap {
        min-height: 260px;
        height: min(55dvh, 420px);
        max-height: 55dvh;
      }
      .expiry-actions { flex-direction: column; align-items: stretch; }
      .full-width, button.full-width { width: 100%; }
      .history-item { min-width: 0; }
      .history-item p, .history-item small { word-break: break-word; }
      .waiting-card mat-card-content {
        flex-direction: column;
        align-items: flex-start;
      }
    }

    @media (max-width: 420px) {
      .md-kpis { grid-template-columns: 1fr 1fr; }
      .md-hero__thumb { display: none; }
    }
    /* Finitions : fiche du contact et exigences */
    .side-card { border-radius: 18px !important; border: 1px solid rgba(11, 27, 63, 0.08); box-shadow: 0 12px 26px -24px rgba(11, 27, 63, 0.5) !important; }
    .side-card .mat-mdc-card-header { align-items: center; gap: 4px; }
    .side-card .mat-mdc-card-title { font-size: 15.5px !important; font-weight: 700 !important; line-height: 1.3 !important; color: #0B1B3F; }
    .side-card .mat-mdc-card-subtitle { font-size: 12.5px !important; color: #64748b !important; }
    .side-card [mat-card-avatar] { width: 44px; height: 44px; object-fit: cover; box-shadow: 0 0 0 3px #fff, 0 0 0 4px rgba(47, 107, 255, 0.2); }
    .counterparty-profile p { display: flex; align-items: center; gap: 8px; margin: 0; padding: 7px 0; font-size: 13px; color: #344054; border-bottom: 1px dashed rgba(11, 27, 63, 0.08); }
    .counterparty-profile p:last-child { border-bottom: none; }
    .counterparty-profile p mat-icon { flex-shrink: 0; width: 28px !important; height: 28px !important; padding: 6px; box-sizing: border-box; border-radius: 8px; background: #EEF3FF; color: #2F6BFF; font-size: 16px !important; }
    .mat-mdc-chip-set .mat-mdc-chip { --mdc-chip-container-height: 30px; --mdc-chip-elevated-container-color: #EEF3FF; --mdc-chip-label-text-color: #163FB0; border: 1px solid rgba(47, 107, 255, 0.18); font-weight: 600; }
    .mat-mdc-chip-set .mat-mdc-chip mat-icon { font-size: 16px; width: 16px; height: 16px; margin-right: 4px; vertical-align: -3px; color: #2F6BFF; }
  `]
})
export class MissionDetailComponent implements OnInit {
  private ui = inject(UiDialogService);
  private subscriptionsService = inject(SubscriptionsService);
  mission: (Mission & {
    pickup_contact_name?: string;
    pickup_contact_phone?: string;
    delivery_contact_name?: string;
    delivery_contact_phone?: string;
    special_instructions?: string;
    requires_vehicle?: boolean;
    requires_photo?: boolean;
    requires_signature?: boolean;
    rated?: boolean;
    deposit_amount?: number;
  }) | null = null;
  loading = true;
  missionId = '';
  paymentOtp = '1234';
  /** PAYMENT_MODE=direct : ni escrow ni caution, le client paie le prestataire en direct. */
  directPayment = false;
  readonly directPaymentMethods = DIRECT_PAYMENT_METHODS;
  directPaymentMethod: DirectPaymentMethod = 'cash';
  declaringPayment = false;
  phoneValidation = false;
  paymentWaiting = false;
  checkoutUrl = '';
  rated = false;
  showExtendForm = false;
  extendDeadlineLocal = '';
  minDeadlineLocal = '';
  expiryLoading = false;
  timelineSteps: Array<{ key: string; label: string; done: boolean; active: boolean }> = [];
  proofs: MissionProof[] = [];
  proofsLoading = false;
  validating = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private missionService: MissionService,
    private snackBar: MatSnackBar,
    private paymentService: PaymentService,
    private proofService: ProofService,
    private dialog: MatDialog,
    private authService: AuthService,
    private market: MarketService,
  ) {}

  ngOnInit(): void {
    this.market.loadConfig().subscribe((cfg) => {
      this.phoneValidation = cfg.payment_gateway === 'jemenipay';
      this.directPayment = cfg.payment_mode === 'direct';
      if (this.mission) this.buildTimeline();
    });
    this.missionId = this.route.snapshot.paramMap.get('id') || '';
    this.loadMission();
  }

  get showProofsSection(): boolean {
    const s = this.mission?.status || '';
    return ['in_progress', 'submitted', 'completed', 'disputed'].includes(s);
  }

  loadMission(): void {
    this.loading = true;
    this.missionService.getMission(this.missionId).subscribe({
      next: (m) => {
        this.mission = m as typeof this.mission;
        this.rated = !!(m as { rated?: boolean }).rated;
        this.buildTimeline();
        this.loading = false;
        this.loadProofs();
        if (this.route.snapshot.queryParamMap.get('section') === 'proofs') {
          setTimeout(() => this.scrollToDecision(), 200);
        }
      },
      error: () => {
        this.snackBar.open('Erreur chargement mission', 'Fermer', { duration: 3000 });
        this.loading = false;
      },
    });
  }

  private loadProofs(): void {
    if (!this.showProofsSection) {
      this.proofs = [];
      return;
    }
    this.proofsLoading = true;
    this.proofService.getProofs(this.missionId).subscribe({
      next: (list) => {
        this.proofs = list || [];
        this.proofsLoading = false;
      },
      error: () => {
        this.proofs = [];
        this.proofsLoading = false;
      },
    });
  }

  proofFileUrl(p: MissionProof): string {
    const file = p.file || '';
    if (!file) return '#';
    if (/^https?:\/\//i.test(file)) return file;
    const base = environment.apiUrl.replace(/\/api\/?$/, '');
    return file.startsWith('/') ? `${base}${file}` : `${base}/${file}`;
  }

  isProofImage(p: MissionProof): boolean {
    const name = (p.file_name || p.file || '').toLowerCase();
    return /\.(jpe?g|png|gif|webp|bmp)$/i.test(name) || /image\//i.test(name);
  }

  proofTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      photo_before: 'Photo avant',
      photo_during: 'Photo pendant',
      photo_after: 'Photo après',
      video: 'Vidéo',
      signature_client: 'Signature client',
      signature_provider: 'Signature prestataire',
      receipt: 'Reçu',
      document: 'Document',
      qr_code: 'QR code',
    };
    return labels[type] || type || 'Preuve';
  }

  scrollToProofs(): void {
    document.getElementById('proofs-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  scrollToDecision(): void {
    const el = document.getElementById('decision-section') || document.getElementById('proofs-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  openDispute(): void {
    this.router.navigate(['/client/disputes'], {
      queryParams: { mission: this.missionId, open: '1' },
    });
  }

  private buildTimeline(): void {
    const order = this.directPayment
      ? ['funded', 'accepted', 'in_progress', 'submitted', 'completed']
      : ['pending', 'funded', 'accepted', 'in_progress', 'submitted', 'completed'];
    const labels: Record<string, string> = {
      pending: 'Paiement', funded: 'Publiée', accepted: 'Acceptée',
      in_progress: 'En cours', submitted: 'Validation', completed: 'Terminée',
    };
    let current = this.mission?.status || 'pending';
    if (current === 'disputed') {
      current = (this.mission as any)?.status_before_dispute || 'in_progress';
    }
    const currentIdx = order.indexOf(current);
    this.timelineSteps = order.map((key, i) => ({
      key,
      label: labels[key],
      done: i < currentIdx || current === 'completed',
      active: key === current,
    }));
  }

  get pickupContact(): string {
    return this.formatContact(
      this.reqValue('pickup_contact_name') || this.mission?.pickup_contact_name,
      this.reqValue('pickup_contact_phone') || this.mission?.pickup_contact_phone,
    );
  }

  get deliveryContact(): string {
    return this.formatContact(
      this.reqValue('delivery_contact_name') || this.mission?.delivery_contact_name,
      this.reqValue('delivery_contact_phone') || this.mission?.delivery_contact_phone,
    );
  }

  get specialInstructions(): string {
    return String(
      this.mission?.special_instructions
      || this.reqValue('special_instructions')
      || '',
    );
  }

  get merchandiseValue(): number | null {
    const fromPolicy = this.mission?.deposit_policy?.merchandise_value;
    const raw = fromPolicy ?? this.reqValue('merchandise_value');
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  get scheduleLabel(): string {
    const start = String(this.reqValue('start_time') || '');
    const end = String(this.reqValue('end_time') || '');
    if (!start && !end) return '';
    if (start && end) return `${start} → ${end}`;
    return start || end;
  }

  get estimatedDuration(): number | null {
    const raw = this.reqValue('estimated_duration') || this.mission?.expected_duration;
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  get deliveryOrServiceLabel(): string {
    return this.mission?.pickup_address ? 'Point de livraison' : "Lieu d'intervention";
  }

  get providerPhone(): string {
    return this.mission?.counterparty?.phone_number || this.mission?.provider?.phone_number || '';
  }

  private formatContact(name: unknown, phone: unknown): string {
    const n = String(name || '').trim();
    const p = String(phone || '').trim();
    if (!n && !p) return '';
    if (n && p) return `${n} — ${p}`;
    return n || p;
  }

  private reqValue(key: string): unknown {
    const req = this.mission?.requirements as Record<string, unknown> | undefined;
    return req?.[key];
  }

  customDetailHas(name: string): boolean {
    return !!this.mission?.custom_details?.some((d) => d.name === name);
  }

  formatDetailValue(d: { name?: string; type: string; value: unknown }): string {
    const v = d.value;
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    if (v == null || v === '') return '—';
    if (d.name === 'merchandise_value' || d.type === 'number') {
      const n = Number(v);
      if (Number.isFinite(n)) {
        return d.name === 'estimated_duration' ? `${n} min` : n.toLocaleString('fr-FR');
      }
    }
    if (d.name === 'estimated_duration') return `${v} min`;
    return String(v);
  }


  get isEnterpriseContext(): boolean {
    return !!this.route.snapshot.data['enterpriseContext'] || this.router.url.includes('/enterprise/');
  }

  get providersLink(): string {
    return this.isEnterpriseContext ? '/enterprise/providers' : '/client/providers';
  }

  get solicitationsLink(): string {
    return this.isEnterpriseContext ? '/enterprise/solicitations/sent' : '/client/solicitations';
  }

  get trackingLink(): string {
    return this.isEnterpriseContext ? '/enterprise/tracking' : '/client/tracking';
  }

  goBack(): void {
    const url = this.router.url;
    if (url.includes('/enterprise/')) {
      this.router.navigate(['/enterprise/missions']);
      return;
    }
    this.router.navigate(['/client/missions']);
  }

  getStatusIcon(status: string | undefined): string {
    const icons: Record<string, string> = {
      pending: 'payments', funded: 'campaign', accepted: 'person',
      in_progress: 'local_shipping', submitted: 'task', completed: 'check_circle', cancelled: 'cancel',
    };
    return icons[status || ''] || 'help';
  }

  counterpartyPhoto(): string | null {
    return mediaUrl((this.mission as any)?.counterparty?.profile_picture || null);
  }

  getStatusLabel(status: string | undefined): string {
    const labels: Record<string, string> = {
      pending: this.directPayment ? 'En attente' : 'En attente paiement',
      funded: this.directPayment ? 'Publiée' : 'Financée', accepted: 'Acceptée',
      in_progress: 'En cours', submitted: 'Preuves soumises', completed: 'Terminée', cancelled: 'Annulée',
      disputed: 'En litige', expired: 'Expirée',
    };
    return labels[status || ''] || status || 'Inconnu';
  }

  hasRequirements(): boolean {
    const m = this.mission;
    return !!(
      m?.requires_vehicle || m?.requires_photo || m?.requires_signature || m?.requires_gps_tracking
      || m?.requires_verified_provider || m?.enterprise_only || m?.min_reputation_score
      || this.reqFlag('requires_vehicle') || this.reqFlag('requires_photo')
      || this.reqFlag('requires_signature') || this.reqFlag('requires_id_verification')
    );
  }

  reqFlag(key: string): boolean {
    const m = this.mission as Record<string, unknown> | null;
    if (!m) return false;
    return !!(m['requirements'] as Record<string, boolean>)?.[key] || !!m[key];
  }

  showGps(): boolean {
    return ['in_progress', 'submitted'].includes(this.mission?.status || '');
  }

  showChat(): boolean {
    const hasParty = !!(this.mission?.provider || this.mission?.assigned_enterprise_id);
    return hasParty && ['in_progress', 'submitted', 'disputed', 'completed'].includes(this.mission?.status || '');
  }

  showEnterpriseProgress(): boolean {
    if (!this.mission?.assigned_enterprise_id && !this.mission?.provider) return false;
    const isEnterprise =
      !!this.mission.assigned_enterprise_id
      || !!this.mission.assigned_enterprise_name
      || !!this.mission.counterparty?.enterprise_name;
    return isEnterprise && ['accepted', 'in_progress', 'submitted'].includes(this.mission.status || '');
  }

  showProviderContact(): boolean {
    return !!this.mission?.can_view_counterparty;
  }

  canCancel(): boolean {
    if (this.mission?.expiry_decision_pending) return false;
    return ['funded', 'accepted', 'pending'].includes(this.mission?.status || '');
  }

  /** Situation d'échéance dépassée à présenter au client (null : aucune action requise). */
  expiryMode(): 'no_provider' | 'not_started' | 'late' | 'cancel_pending' | null {
    const m = this.mission;
    if (!m) return null;
    const me = this.authService.getCurrentUser();
    if (!me || m.client?.id !== me.id) return null;
    const overdue = !!m.expiry_decision_pending || this.isDeadlineOverdue();
    if (!overdue) return null;
    const hasParty = !!(m.provider || m.assigned_enterprise_id);
    if (m.status === 'funded' && !hasParty) return 'no_provider';
    if (m.status === 'accepted' && hasParty) return 'not_started';
    if (m.status === 'in_progress') return m.cancel_request_status === 'pending' ? 'cancel_pending' : 'late';
    return null;
  }

  showExpiryDecision(): boolean {
    return this.expiryMode() !== null;
  }

  isDeadlineOverdue(): boolean {
    if (!this.mission?.deadline) return false;
    if (['completed', 'cancelled', 'expired', 'disputed'].includes(this.mission.status || '')) return false;
    return new Date(this.mission.deadline).getTime() < Date.now();
  }

  isFundedOverdueNoProvider(): boolean {
    return (
      this.mission?.status === 'funded' &&
      !this.mission?.provider &&
      this.isDeadlineOverdue()
    );
  }

  openExtendForm(): void {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(18, 0, 0, 0);
    this.extendDeadlineLocal = this.toLocalDatetimeInput(d);
    this.minDeadlineLocal = this.toLocalDatetimeInput(new Date());
    this.showExtendForm = true;
  }

  private toLocalDatetimeInput(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  continueMission(): void {
    if (!this.extendDeadlineLocal) return;
    const iso = new Date(this.extendDeadlineLocal).toISOString();
    this.expiryLoading = true;
    this.missionService.expireMissionDecision(this.missionId, 'continue', { new_deadline: iso }).subscribe({
      next: () => {
        this.snackBar.open('Mission prolongée', 'Fermer', { duration: 3000 });
        this.showExtendForm = false;
        this.expiryLoading = false;
        this.loadMission();
      },
      error: (e) => {
        this.expiryLoading = false;
        this.snackBar.open(e.error?.error || 'Erreur prolongation', 'Fermer', { duration: 4000 });
      },
    });
  }

  async cancelAfterExpiry(mode: string = 'not_started'): Promise<void> {
    const questions: Record<string, string> = {
      no_provider: 'Être remboursé et clôturer cette mission ?',
      not_started:
        'Annuler cette mission ? Vous êtes remboursé intégralement ; la caution du prestataire lui est restituée moins 20 %.',
      late:
        'Demander l\'annulation au prestataire ? S\'il refuse ou ne répond pas sous 24 h, un litige est ouvert.',
    };
    let reason = '';
    if (mode === 'late') {
      const answer = (await this.ui.prompt(`${questions['late']}\n\nMotif (optionnel) :`, '', { multiline: true }));
      if (answer === null) return;
      reason = answer.trim();
    } else if (!(await this.ui.confirm(questions[mode] || questions['not_started']))) {
      return;
    }
    this.expiryLoading = true;
    this.missionService.expireMissionDecision(this.missionId, 'cancel', reason ? { reason } : undefined).subscribe({
      next: (res: { status: string; refund_failed?: boolean }) => {
        const msg = mode === 'late'
          ? 'Demande d\'annulation envoyée au prestataire'
          : res?.refund_failed
            ? 'Mission annulée — remboursement en cours (nouvelle tentative automatique)'
            : 'Mission annulée — remboursement effectué';
        this.snackBar.open(msg, 'Fermer', { duration: 4500 });
        this.expiryLoading = false;
        this.loadMission();
      },
      error: (e) => {
        this.expiryLoading = false;
        this.snackBar.open(e.error?.error || 'Erreur annulation', 'Fermer', { duration: 4000 });
      },
    });
  }

  async cancelMission(): Promise<void> {
    if (!(await this.ui.confirm('Annuler cette mission ?', { danger: true }))) return;
    this.missionService.cancelMission(this.missionId).subscribe({
      next: () => {
        if (this.mission) this.mission.status = 'cancelled';
        this.buildTimeline();
        this.snackBar.open('Mission annulée', 'Fermer', { duration: 3000 });
      },
      error: () => this.snackBar.open('Erreur annulation', 'Fermer', { duration: 3000 }),
    });
  }

  confirmPayment(): void {
    if (!this.mission?.payment_id) return;
    this.paymentService.confirmAndWait(this.mission.payment_id, this.paymentOtp, (_detail, url) => {
      this.paymentWaiting = true;
      this.checkoutUrl = url;
    }).subscribe({
      next: () => {
        this.paymentWaiting = false;
        this.snackBar.open('Paiement confirmé — mission publiée', 'Fermer', { duration: 3000 });
        this.loadMission();
      },
      error: (e) => {
        this.paymentWaiting = false;
        const msg = e?.name === 'TimeoutError'
          ? 'Paiement non validé à temps. Réessayez.'
          : (e.error?.detail || 'Erreur paiement');
        this.snackBar.open(msg, 'Fermer', { duration: 5000 });
      },
    });
  }

  async requestRevision(): Promise<void> {
    const reason = await this.ui.prompt(
      'Expliquez au prestataire ce qu’il doit corriger. La mission repasse « en cours » et la validation automatique est suspendue.',
      '',
      { title: 'Demander une correction', required: true, multiline: true, confirmLabel: 'Envoyer la demande', placeholder: 'Ex. : la photo du colis livré est floue' },
    );
    if (reason === null) return;
    this.validating = true;
    this.missionService.requestRevision(this.missionId, reason.trim()).subscribe({
      next: (res) => {
        this.validating = false;
        this.snackBar.open(`Demande de correction envoyée (${res.revision_count}/3)`, 'Fermer', { duration: 4000 });
        this.loadMission();
      },
      error: (e) => {
        this.validating = false;
        this.snackBar.open(e?.error?.error || 'Demande impossible', 'Fermer', { duration: 4500 });
      },
    });
  }

  declareDirectPayment(): void {
    if (!this.mission || this.declaringPayment) return;
    this.declaringPayment = true;
    this.missionService.declareDirectPayment(this.missionId, this.directPaymentMethod).subscribe({
      next: (m) => {
        this.declaringPayment = false;
        if (this.mission) Object.assign(this.mission, m);
        this.snackBar.open('Paiement déclaré. Le prestataire va le confirmer.', 'Fermer', { duration: 3500 });
      },
      error: (err) => {
        this.declaringPayment = false;
        this.snackBar.open(err.error?.error || 'Déclaration impossible', 'Fermer', { duration: 4000 });
      },
    });
  }

  validateMission(): void {
    this.validating = true;
    this.missionService.validateMission(this.missionId).subscribe({
      next: () => {
        if (this.mission) this.mission.status = 'completed';
        this.buildTimeline();
        this.validating = false;
        this.snackBar.open('Mission validée — paiement libéré', 'Fermer', { duration: 3000 });
        this.loadMission();
      },
      error: (e) => {
        this.validating = false;
        this.snackBar.open(e?.error?.error || 'Erreur validation', 'Fermer', { duration: 4000 });
      },
    });
  }

  reportTargetId(): string {
    if (!this.mission) return '';
    return this.mission.counterparty?.id || this.mission.provider?.id || '';
  }

  openReport(): void {
    if (!this.mission) return;
    const name = this.mission.counterparty
      ? `${this.mission.counterparty.first_name} ${this.mission.counterparty.last_name}`
      : `${this.mission.provider?.first_name || ''} ${this.mission.provider?.last_name || ''}`;
    const data: ReportDialogData = {
      reportedUserId: this.reportTargetId(),
      reportedName: name.trim() || 'le prestataire',
      missionId: this.missionId,
      reasons: ['work_not_done', 'no_show', 'behavior', 'fraud', 'fake_profile', 'other'],
    };
    this.dialog.open(ReportDialogComponent, { data, width: '520px' }).afterClosed().subscribe((sent) => {
      if (sent) this.snackBar.open('Signalement envoyé à l’équipe Kliq', 'OK', { duration: 3500 });
    });
  }

  boostMission(): void {
    this.subscriptionsService.offers().subscribe({
      next: (o) => {
        const data: BuyDialogData = {
          kind: 'mission_boost',
          label: o.labels.mission_boost,
          price: o.prices.mission_boost,
          durationDays: o.durations.mission_boost,
          missionId: this.missionId,
        };
        this.dialog.open(BuyDialogComponent, { data, width: '440px' }).afterClosed().subscribe((paid) => {
          if (paid) this.loadMission();
        });
      },
    });
  }

  openRating(): void {
    if (!this.mission?.provider) return;
    this.dialog.open(RatingDialogComponent, {
      width: '420px',
      data: {
        missionId: this.missionId,
        ratedUserId: this.mission.provider.id,
        ratedUserName: `${this.mission.provider.first_name} ${this.mission.provider.last_name}`,
        ratedUserType: 'provider',
        missionTitle: this.mission.title,
      },
    }).afterClosed().subscribe((ok) => {
      if (ok) this.rated = true;
    });
  }

  openAssignDialog(): void {
    if (!this.mission) return;
    this.router.navigate([this.providersLink], {
      queryParams: { missionId: this.missionId },
    });
  }
}

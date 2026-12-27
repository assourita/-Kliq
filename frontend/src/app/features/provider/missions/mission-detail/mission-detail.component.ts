import { Component, OnInit, inject } from '@angular/core';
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
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ReportDialogComponent, ReportDialogData } from '../../../../shared/components/report-dialog/report-dialog.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { lastValueFrom } from 'rxjs';
import { MissionService, Mission } from '../../../../core/services/mission.service';
import { MarketService } from '../../../../core/services/market.service';
import { MissionThumbComponent } from '../../../../shared/components/premium/premium.components';
import { EnterpriseService, EnterpriseEmployee, EnterpriseTeam } from '../../../../core/services/enterprise.service';
import { ProofService } from '../../../../core/services/proof.service';
import { BlockchainService } from '../../../../core/services/blockchain.service';
import { Web3Service } from '../../../../core/services/web3.service';
import { PaymentMethodFlowService } from '../../../../core/services/payment-method-flow.service';
import { OffersService } from '../../../../core/services/offers.service';
import { ChatComponent } from '../../../../shared/components/chat/chat.component';
import { GpsTrackingComponent } from '../../../../shared/components/gps-tracking/gps-tracking.component';
import { EscrowFlowComponent } from '../../../../shared/components/escrow-flow/escrow-flow.component';
import { MissionMediaComponent } from '../../../../shared/components/mission-media/mission-media.component';

@Component({
  selector: 'app-provider-mission-detail',
  standalone: true,
  imports: [
    MissionThumbComponent,
    EscrowFlowComponent,
    MissionMediaComponent,
    CommonModule, RouterModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressBarModule, MatSnackBarModule,
    MatFormFieldModule, MatInputModule, MatDividerModule,
    MatDialogModule, MatProgressSpinnerModule,
    ChatComponent, GpsTrackingComponent,
  ],
  template: `
    <div class="pmd" *ngIf="!pageLoading; else loadingTpl">
      <ng-container *ngIf="mission">
        <header class="pmd-top">
          <button type="button" class="pmd-back" (click)="goBack()">
            <mat-icon>arrow_back</mat-icon> Retour
          </button>
          <button type="button" class="pmd-ghost" [routerLink]="availableMissionsLink" *ngIf="mission.status === 'funded'">
            <mat-icon>search</mat-icon> Autres missions
          </button>
        </header>

        <section class="pmd-hero" [class]="'hero-' + mission.status">
          <div class="pmd-hero__main">
            <span class="pmd-hero__thumb">
              <bt-mission-thumb [category]="mission.category?.name" [title]="mission.title" [size]="64"></bt-mission-thumb>
            </span>
            <div class="pmd-hero__copy">
              <div class="pmd-hero__meta">
                <span class="category-badge" *ngIf="mission.category">
                  <mat-icon>{{ mission.category.icon || 'category' }}</mat-icon>
                  {{ mission.category.name }}
                </span>
                <span class="status-badge" [class]="'status-' + mission.status">
                  <mat-icon>{{ statusIcon(mission.status) }}</mat-icon>
                  {{ statusLabel(mission.status) }}
                </span>
                <span class="priority-badge" *ngIf="mission.priority === 'urgent'">
                  <mat-icon>bolt</mat-icon> Urgent
                </span>
                <span class="pmd-hero__eyebrow">Mission prestataire</span>
              </div>
              <h1>{{ mission.title }}</h1>
              <p class="pmd-hero__desc" *ngIf="mission.description">{{ mission.description }}</p>
            </div>
          </div>
          <div class="pmd-kpis">
            <div class="pmd-kpi highlight">
              <span class="pmd-kpi__label">Rémunération</span>
              <strong>{{ displayBudget() | number:'1.0-0' }} <small>{{ mission.currency || 'XOF' }}</small></strong>
            </div>
            <div class="pmd-kpi" *ngIf="mission.deadline">
              <span class="pmd-kpi__label">Échéance</span>
              <strong class="is-soft">{{ mission.deadline | date:'dd MMM yyyy HH:mm' }}</strong>
              <em *ngIf="deadlineHint(mission)">{{ deadlineHint(mission) }}</em>
            </div>
            <div class="pmd-kpi" *ngIf="scheduleLabel">
              <span class="pmd-kpi__label">Créneau</span>
              <strong class="is-soft">{{ scheduleLabel }}</strong>
            </div>
            <div class="pmd-kpi" *ngIf="estimatedDuration">
              <span class="pmd-kpi__label">Durée</span>
              <strong>{{ estimatedDuration }} <small>min</small></strong>
            </div>
            <div class="pmd-kpi" *ngIf="merchandiseValue != null">
              <span class="pmd-kpi__label">Marchandise</span>
              <strong>{{ merchandiseValue | number:'1.0-0' }} <small>{{ mission.currency || 'XOF' }}</small></strong>
            </div>
            <div class="pmd-kpi" *ngIf="mission.status === 'funded'">
              <span class="pmd-kpi__label">Candidatures</span>
              <strong>{{ applicationsCount() }}</strong>
            </div>
          </div>
        </section>

        <div class="pmd-progress">
          <div class="timeline">
            <div
              class="step"
              *ngFor="let step of timelineSteps; let i = index"
              [class.done]="step.done"
              [class.active]="step.active">
              <div class="step-dot">
                <mat-icon *ngIf="step.done">check</mat-icon>
                <span *ngIf="!step.done">{{ i + 1 }}</span>
              </div>
              <span class="step-label">{{ step.label }}</span>
            </div>
          </div>
        </div>

        <div class="escrow-main" *ngIf="!directPayment">
          <bt-escrow-flow
            [status]="mission.status"
            [amount]="mission.final_price ?? mission.budget"
            [currency]="mission.currency"
            perspective="provider"
            [depositAmount]="mission.required_deposit || mission.deposit_amount"
            [depositPaid]="!!mission.deposit_paid"
            [txHash]="mission.escrow_tx_hash"
            [blockchainStatus]="mission.blockchain_status"
          ></bt-escrow-flow>
        </div>

        <div class="bt-panel cancel-request" *ngIf="mission.cancel_request_status === 'pending' && canAnswerCancelRequest">
          <div class="cancel-request__head">
            <mat-icon>gavel</mat-icon>
            <div>
              <strong>Le client demande l'annulation</strong>
              <p>
                L'échéance est dépassée. Répondez avant le {{ mission.cancel_request_due_at | date:'dd/MM/yyyy HH:mm' }} :
                sans réponse, un litige est ouvert automatiquement.
              </p>
              <p class="cancel-request__reason" *ngIf="mission.cancel_request_reason">« {{ mission.cancel_request_reason }} »</p>
            </div>
          </div>
          <ul class="cancel-request__terms">
            <li><b>Accepter :</b> la mission est annulée, le client est remboursé et votre caution vous est restituée moins 20 %.</li>
            <li><b>Refuser :</b> un litige est ouvert ; le paiement reste gelé jusqu'à la décision du médiateur.</li>
          </ul>
          <div class="cancel-request__actions">
            <button type="button" class="bt-btn" [disabled]="cancelResponding" (click)="respondCancel(false)">
              <mat-icon>block</mat-icon> Refuser et ouvrir un litige
            </button>
            <button type="button" class="bt-btn bt-btn--primary" [disabled]="cancelResponding" (click)="respondCancel(true)">
              <mat-icon>check</mat-icon> Accepter l'annulation
            </button>
          </div>
        </div>

        <div class="bt-banner is-alert late-banner"
          *ngIf="mission.status === 'in_progress' && mission.late_notified_at && mission.cancel_request_status !== 'pending'">
          <span class="bt-banner__icon"><mat-icon>schedule</mat-icon></span>
          <div>
            <strong>Mission en retard</strong>
            <span>L'échéance est dépassée. Terminez la mission ou demandez au client de la prolonger.</span>
          </div>
        </div>

        <div class="bt-banner is-alert late-banner"
          *ngIf="mission.cancel_request_status === 'pending' && !canAnswerCancelRequest">
          <span class="bt-banner__icon"><mat-icon>gavel</mat-icon></span>
          <div>
            <strong>Annulation demandée par le client</strong>
            <span>{{ mission.assigned_enterprise_name || "L'entreprise" }} doit accepter ou refuser (un refus ouvre un litige).</span>
          </div>
        </div>

        <div class="pmd-layout">
          <div class="pmd-main">
            <mat-card class="section-card loc-card" *ngIf="mission.pickup_address || mission.delivery_address; else noLocation">
              <mat-card-header>
                <mat-card-title><mat-icon>place</mat-icon> Localisation</mat-card-title>
                <mat-card-subtitle>
                  {{ mission.pickup_address && mission.delivery_address ? 'Itinéraire retrait → livraison' : "Lieu d'intervention" }}
                </mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <button type="button" class="loc-map" *ngIf="hasCoordinates()" (click)="openInMaps()">
                  <div class="loc-map__visual">
                    <mat-icon>map</mat-icon>
                    <span>Voir sur la carte</span>
                  </div>
                  <span class="loc-map__cta">
                    Ouvrir dans Google Maps
                    <mat-icon>open_in_new</mat-icon>
                  </span>
                </button>

                <div class="loc-route">
                  <div class="loc-stop pickup" *ngIf="mission.pickup_address">
                    <div class="loc-stop__rail">
                      <span class="loc-stop__dot"><mat-icon>trip_origin</mat-icon></span>
                      <span class="loc-stop__line" *ngIf="mission.delivery_address"></span>
                    </div>
                    <div class="loc-stop__body">
                      <span class="loc-stop__tag">Retrait</span>
                      <strong>Point de retrait</strong>
                      <p>{{ mission.pickup_address }}</p>
                      <small *ngIf="pickupContact"><mat-icon>person</mat-icon> {{ pickupContact }}</small>
                    </div>
                  </div>

                  <div class="loc-stop delivery" *ngIf="mission.delivery_address">
                    <div class="loc-stop__rail">
                      <span class="loc-stop__dot"><mat-icon>flag</mat-icon></span>
                    </div>
                    <div class="loc-stop__body">
                      <span class="loc-stop__tag">{{ mission.pickup_address ? 'Livraison' : 'Intervention' }}</span>
                      <strong>{{ deliveryOrServiceLabel() }}</strong>
                      <p>{{ mission.delivery_address }}</p>
                      <small *ngIf="deliveryContact"><mat-icon>person</mat-icon> {{ deliveryContact }}</small>
                    </div>
                  </div>
                </div>
              </mat-card-content>
            </mat-card>
            <ng-template #noLocation>
              <mat-card class="section-card loc-card loc-card--empty">
                <mat-card-content>
                  <mat-icon>public</mat-icon>
                  <div>
                    <strong>Mission à distance</strong>
                    <p>Aucun lieu physique renseigné — intervention en ligne / remote.</p>
                  </div>
                </mat-card-content>
              </mat-card>
            </ng-template>

            <mat-card class="section-card" *ngIf="mission.custom_details?.length">
              <mat-card-header>
                <mat-card-title><mat-icon>list_alt</mat-icon> Détails du client</mat-card-title>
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

            <bt-mission-media [mission]="mission" title="Photos / documents du client"></bt-mission-media>

            <mat-card class="section-card" *ngIf="hasRequirements()">
              <mat-card-header>
                <mat-card-title><mat-icon>rule</mat-icon> Exigences</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="req-chips">
                  <span class="req-chip" *ngIf="mission.enterprise_only"><mat-icon>business</mat-icon> Entreprises uniquement</span>
                  <span class="req-chip" *ngIf="mission.requires_verified_provider"><mat-icon>verified_user</mat-icon> Identité vérifiée</span>
                  <span class="req-chip" *ngIf="reqFlag('requires_id_verification')"><mat-icon>badge</mat-icon> Pièce d'identité</span>
                  <span class="req-chip" *ngIf="mission.requires_gps_tracking"><mat-icon>gps_fixed</mat-icon> Suivi GPS</span>
                  <span class="req-chip" *ngIf="mission.min_reputation_score"><mat-icon>star</mat-icon> Réputation min. {{ mission.min_reputation_score }}</span>
                  <span class="req-chip" *ngIf="reqFlag('requires_vehicle')"><mat-icon>local_shipping</mat-icon> Véhicule requis</span>
                  <span class="req-chip" *ngIf="reqFlag('requires_photo')"><mat-icon>photo_camera</mat-icon> Photo obligatoire</span>
                  <span class="req-chip" *ngIf="reqFlag('requires_signature')"><mat-icon>draw</mat-icon> Signature</span>
                </div>
              </mat-card-content>
            </mat-card>

            <!-- Deposit alert -->
            <div class="alert-card warn" *ngIf="mission.status === 'accepted' && !mission.deposit_paid">
              <mat-icon>security</mat-icon>
              <div>
                <strong>Caution requise</strong>
                <p>
                  Déposez {{ mission.required_deposit | number:'1.0-0' }} {{ mission.currency || 'XOF' }}
                  <span *ngIf="mission.deposit_deadline">avant {{ mission.deposit_deadline | date:'dd/MM HH:mm' }}</span>
                  pour démarrer la mission.
                </p>
              </div>
            </div>

            <!-- Proof section -->
            <div class="revision-banner" *ngIf="mission.status === 'in_progress' && mission.revision_requested">
              <mat-icon>edit_note</mat-icon>
              <div>
                <strong>Correction demandée par le client</strong>
                <p>{{ mission.revision_reason }}</p>
                <small>Corrigez puis soumettez à nouveau vos preuves ci-dessous.</small>
              </div>
            </div>

            <mat-card class="section-card" id="proofs-section" *ngIf="mission.status === 'in_progress'">
              <mat-card-header>
                <mat-card-title><mat-icon>photo_camera</mat-icon> Preuves de mission</mat-card-title>
                <mat-card-subtitle>Ajoutez des photos, cliquez Envoyer, puis Finaliser pour soumettre au client</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <input type="file" accept="image/*" #fileInput (change)="onFileSelected($event)" hidden>
                <div class="proof-actions">
                  <button mat-stroked-button (click)="fileInput.click()" [disabled]="actionLoading">
                    <mat-icon>add_a_photo</mat-icon> Ajouter une photo
                  </button>
                  <span class="file-hint" *ngIf="selectedFile">{{ selectedFile.name }} (pas encore envoyée)</span>
                  <button mat-raised-button color="accent" (click)="uploadProof()" [disabled]="!selectedFile || actionLoading">
                    Envoyer
                  </button>
                  <button mat-raised-button color="primary" (click)="finalizeProofs()" [disabled]="actionLoading || (!uploadedProofs.length && !selectedFile)">
                    <mat-icon>task_alt</mat-icon> Finaliser et soumettre
                  </button>
                </div>
                <ul class="uploaded-proofs" *ngIf="uploadedProofs.length">
                  <li *ngFor="let p of uploadedProofs">
                    <mat-icon>check_circle</mat-icon>
                    {{ p.title || p.file_name || p.proof_type }} — enregistrée
                  </li>
                </ul>
              </mat-card-content>
            </mat-card>

            <!-- Assignation entreprise (employé / équipe) -->
            <mat-card class="section-card" *ngIf="enterpriseReceived && showAssigneeCard()">
              <mat-card-header>
                <mat-card-title><mat-icon>groups</mat-icon> Prestataire / équipe assignés</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="assignee-card" *ngIf="mission.executing_employee || mission.assigned_team_name; else noAssigneeYet">
                  <div class="assignee-row" *ngIf="mission.assigned_team_name">
                    <mat-icon>group</mat-icon>
                    <div>
                      <span class="assignee-label">Équipe</span>
                      <strong>{{ mission.assigned_team_name }}</strong>
                    </div>
                  </div>
                  <div class="assignee-row" *ngIf="mission.executing_employee">
                    <mat-icon>person</mat-icon>
                    <div>
                      <span class="assignee-label">{{ assigneeRoleLabel() }}</span>
                      <strong>{{ mission.executing_employee.first_name }} {{ mission.executing_employee.last_name }}</strong>
                      <span class="assignee-meta" *ngIf="mission.executing_employee.position">{{ mission.executing_employee.position }}</span>
                    </div>
                  </div>
                  <div class="assignee-team" *ngIf="mission.executing_employees?.length">
                    <span class="assignee-label">Exécutants ({{ mission.executing_employees?.length }})</span>
                    <ul>
                      <li *ngFor="let e of mission.executing_employees">
                        {{ e.first_name }} {{ e.last_name }}
                        <span *ngIf="e.is_lead"> · chef</span>
                      </li>
                    </ul>
                  </div>
                </div>
                <ng-template #noAssigneeYet>
                  <p class="action-hint">Aucun employé ou équipe n'est encore assigné à cette mission.</p>
                </ng-template>
              </mat-card-content>
            </mat-card>

            <!-- GPS tracking -->
            <mat-card class="section-card" *ngIf="showGpsTracking()">
              <mat-card-header>
                <mat-card-title><mat-icon>gps_fixed</mat-icon> Suivi en direct</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <app-gps-tracking [missionId]="missionId"></app-gps-tracking>
              </mat-card-content>
            </mat-card>

            <!-- Chat -->
            <mat-card class="section-card" id="chat-section" *ngIf="showChat()">
              <mat-card-header>
                <mat-card-title><mat-icon>chat</mat-icon> Messagerie</mat-card-title>
              </mat-card-header>
              <mat-card-content class="chat-wrap">
                <app-chat [missionId]="missionId" [showSidebar]="false" [embedded]="true"></app-chat>
              </mat-card-content>
            </mat-card>

            <!-- Status history -->
            <mat-card class="section-card" *ngIf="mission.status_history?.length">
              <mat-card-header>
                <mat-card-title><mat-icon>history</mat-icon> Historique</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <div class="history-list">
                  <div class="history-item" *ngFor="let h of mission.status_history">
                    <div class="history-dot"></div>
                    <div>
                      <strong>{{ statusLabel(h.new_status) }}</strong>
                      <p *ngIf="h.reason">{{ h.reason }}</p>
                      <small>{{ h.created_at | date:'dd/MM/yyyy HH:mm' }}</small>
                    </div>
                  </div>
                </div>
              </mat-card-content>
            </mat-card>
          </div>

          <aside class="pmd-side">
            <mat-card class="action-card">
              <mat-card-header>
                <mat-card-title>Actions</mat-card-title>
                <mat-card-subtitle>Postuler ou gérer la mission</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content class="action-list">
                <!-- Funded: apply -->
                <ng-container *ngIf="missionApplicationsOpen()">
                  <div class="applied-banner" *ngIf="mission.is_applied">
                    <mat-icon>hourglass_top</mat-icon>
                    Candidature envoyée — en attente du client
                  </div>
                  <p class="action-hint multi-apply-hint" *ngIf="!mission.is_applied && applicationsCount() > 0">
                    {{ applicationsCount() }} candidature{{ applicationsCount() > 1 ? 's' : '' }} déjà reçue{{ applicationsCount() > 1 ? 's' : '' }} — vous pouvez aussi postuler.
                  </p>
                  <div class="apply-message" *ngIf="!mission.is_applied && mission.can_apply">
                    <span class="apply-message__label">Message de candidature</span>
                    <p>{{ applyMessage }}</p>
                  </div>
                  <div class="nego-block" *ngIf="!mission.is_applied && mission.can_apply">
                    <div class="nego-block__head">
                      <mat-icon>handshake</mat-icon>
                      <div>
                        <strong>Proposition de prix</strong>
                        <p>Budget client : {{ mission.budget | number:'1.0-0' }} {{ mission.currency || 'FCFA' }}</p>
                      </div>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Votre prix proposé (FCFA)</mat-label>
                      <input matInput type="number" min="1" [(ngModel)]="proposedPrice" name="proposedPrice">
                    </mat-form-field>
                    <p class="price-diff" *ngIf="priceDiffLabel() as diff">{{ diff }}</p>
                    <p class="action-hint">Le client pourra accepter, refuser ou négocier ce montant.</p>
                  </div>
                  <button
                    mat-raised-button
                    color="primary"
                    class="full-width"
                    *ngIf="!mission.is_applied && mission.can_apply"
                    (click)="applyToMission()"
                    [disabled]="actionLoading || !proposedPrice || proposedPrice <= 0">
                    <mat-icon>send</mat-icon> {{ applyButtonLabel() }}
                  </button>
                  <p class="action-hint" *ngIf="!mission.is_applied && !mission.can_apply">
                    {{ applyBlockMessage() }}
                  </p>
                </ng-container>
                <p class="action-hint" *ngIf="mission.status === 'funded' && !missionApplicationsOpen()">
                  Cette mission a déjà été assignée — candidatures fermées.
                </p>

                <!-- Accepted: deposit + start / enterprise assign -->
                <ng-container *ngIf="mission.status === 'accepted'">
                  <ng-container *ngIf="enterpriseReceived">
                    <div class="info-banner deposit-alert" *ngIf="!mission.deposit_paid">
                      <mat-icon>security</mat-icon>
                      <div>
                        <strong>Caution entreprise requise</strong>
                        <p>Déposez la caution depuis le solde entreprise avant d'assigner un employé.</p>
                      </div>
                    </div>
                    <button mat-raised-button color="warn" class="full-width" *ngIf="!mission.deposit_paid"
                      [routerLink]="['/enterprise/missions/received', missionId, 'deposit']">
                      <mat-icon>security</mat-icon> Déposer la caution
                    </button>
                    <a mat-stroked-button class="full-width" *ngIf="!mission.deposit_paid" routerLink="/enterprise/finances">
                      <mat-icon>account_balance</mat-icon> Alimenter le solde
                    </a>

                    <ng-container *ngIf="mission.deposit_paid && !mission.executing_employee">
                      <p class="action-hint">Affectez un employé ou une équipe (avec chef désigné).</p>
                      <div class="mode-toggle">
                        <button type="button" [class.active]="assignMode === 'employee'" (click)="assignMode = 'employee'">Employé</button>
                        <button type="button" [class.active]="assignMode === 'team'" (click)="assignMode = 'team'">Équipe</button>
                      </div>
                      <ng-container *ngIf="assignMode === 'employee'">
                        <select class="employee-select" [(ngModel)]="assignEmployeeId">
                          <option value="">Choisir un employé</option>
                          <option *ngFor="let e of employees" [value]="e.id">{{ e.first_name }} {{ e.last_name }}</option>
                        </select>
                      </ng-container>
                      <ng-container *ngIf="assignMode === 'team'">
                        <select class="employee-select" [(ngModel)]="assignTeamId" (ngModelChange)="onAssignTeamPick($event)">
                          <option value="">Choisir une équipe</option>
                          <option *ngFor="let t of teams" [value]="t.id">{{ t.name }}</option>
                        </select>
                        <select class="employee-select" [(ngModel)]="assignLeadId" *ngIf="assignTeamId">
                          <option value="">Chef (défaut manager)</option>
                          <option *ngFor="let m of assignTeamMembers" [value]="m.employee_id">{{ m.first_name }} {{ m.last_name }}</option>
                        </select>
                      </ng-container>
                      <button mat-raised-button color="primary" class="full-width"
                        (click)="assignEmployee()" [disabled]="actionLoading || (assignMode === 'employee' ? !assignEmployeeId : !assignTeamId)">
                        <mat-icon>person_add</mat-icon> Confirmer l'affectation
                      </button>
                    </ng-container>

                    <div class="success-banner" *ngIf="mission.deposit_paid && mission.executing_employee">
                      <mat-icon>check_circle</mat-icon>
                      Chef : {{ mission.executing_employee.first_name }} {{ mission.executing_employee.last_name }}
                      <span *ngIf="mission.executing_employees?.length">
                        · {{ mission.executing_employees?.length }} exécutant(s)
                      </span>
                      — la mission démarre automatiquement.
                    </div>
                  </ng-container>

                  <ng-container *ngIf="!enterpriseReceived">
                    <button mat-raised-button color="warn" class="full-width" *ngIf="!mission.deposit_paid" (click)="payDeposit()" [disabled]="actionLoading">
                      <mat-icon>security</mat-icon> Déposer la caution et démarrer
                    </button>
                    <div class="success-banner" *ngIf="mission.deposit_paid && !directPayment">
                      <mat-icon>check_circle</mat-icon>
                      Caution déposée — la mission démarre automatiquement.
                    </div>
                    <ng-container *ngIf="directPayment">
                      <div class="info-banner">
                        <mat-icon>handshake</mat-icon>
                        Convenez des détails avec le client, puis démarrez. Le client vous paie directement à la fin.
                      </div>
                      <button mat-raised-button color="primary" class="full-width" (click)="startMission()" [disabled]="actionLoading">
                        <mat-icon>play_arrow</mat-icon> Démarrer la mission
                      </button>
                    </ng-container>
                  </ng-container>
                </ng-container>

                <!-- In progress -->
                <button mat-raised-button color="primary" class="full-width" *ngIf="mission.status === 'in_progress'" [routerLink]="trackingLink" [queryParams]="{ missionId: missionId }">
                  <mat-icon>gps_fixed</mat-icon> Activer le suivi GPS
                </button>
                <button mat-stroked-button color="warn" class="full-width" *ngIf="mission.status === 'in_progress'"
                  (click)="providerCancelMission()" [disabled]="actionLoading">
                  <mat-icon>cancel</mat-icon> Abandonner la mission
                </button>

                <!-- Submitted -->
                <div class="info-banner" *ngIf="mission.status === 'submitted'">
                  <mat-icon>hourglass_empty</mat-icon>
                  {{ directPayment ? 'En attente de validation du client' : 'En attente de validation client (paiement auto sous 48h si aucune action)' }}
                </div>

                <!-- Completed -->
                <div class="success-banner" *ngIf="mission.status === 'completed' && !directPayment">
                  <mat-icon>check_circle</mat-icon>
                  Mission terminée — paiement libéré
                </div>

                <!-- Paiement direct : confirmation de réception -->
                <ng-container *ngIf="directPayment && ['submitted', 'completed'].includes(mission.status)">
                  <ng-container [ngSwitch]="mission.direct_payment_status || 'none'">
                    <ng-container *ngSwitchCase="'confirmed'">
                      <div class="success-banner">
                        <mat-icon>verified</mat-icon>
                        Paiement reçu et confirmé.
                      </div>
                    </ng-container>
                    <ng-container *ngSwitchDefault>
                      <div class="info-banner" *ngIf="mission.direct_payment_status === 'declared'">
                        <mat-icon>payments</mat-icon>
                        Le client indique vous avoir payé. Confirmez quand vous avez reçu l’argent.
                      </div>
                      <button mat-raised-button color="primary" class="full-width"
                        (click)="confirmDirectPayment()" [disabled]="actionLoading">
                        <mat-icon>check</mat-icon> J’ai reçu le paiement
                      </button>
                    </ng-container>
                  </ng-container>
                </ng-container>
                <a mat-stroked-button class="full-width"
                  *ngIf="directPayment && (mission.direct_payment_status === 'declared' || mission.direct_payment_status === 'confirmed')"
                  [routerLink]="['/provider/receipt', mission.id]">
                  <mat-icon>receipt_long</mat-icon> Voir le reçu
                </a>
              </mat-card-content>
            </mat-card>

            <!-- Signalement -->
            <button mat-stroked-button color="warn" class="full-width report-btn" type="button"
              *ngIf="mission.client && ['accepted', 'in_progress', 'submitted', 'completed', 'disputed'].includes(mission.status)"
              (click)="openReport()">
              <mat-icon>flag</mat-icon>
              {{ directPayment && mission.status === 'completed' && mission.direct_payment_status !== 'confirmed'
                  ? 'Signaler un impayé ou le client' : 'Signaler le client' }}
            </button>

            <!-- Client -->
            <mat-card class="side-card" *ngIf="mission.counterparty && mission.can_view_counterparty">
              <mat-card-header>
                <div mat-card-avatar class="avatar">{{ clientInitials() }}</div>
                <mat-card-title>{{ mission.counterparty.first_name }} {{ mission.counterparty.last_name }}</mat-card-title>
                <mat-card-subtitle>
                  Client · {{ statusLabel(mission.status) }}
                  <ng-container *ngIf="mission.counterparty.client_rating?.avg as avg">
                    · <mat-icon class="inline-star">star</mat-icon> {{ avg | number:'1.1-1' }}/5
                    ({{ mission.counterparty.client_rating?.count }} avis de prestataires)
                  </ng-container>
                </mat-card-subtitle>
              </mat-card-header>
              <mat-card-content class="counterparty-profile">
                <p *ngIf="mission.counterparty.phone_number"><mat-icon>phone</mat-icon> {{ mission.counterparty.phone_number }}</p>
                <p *ngIf="mission.counterparty.email"><mat-icon>email</mat-icon> {{ mission.counterparty.email }}</p>
                <p *ngIf="mission.counterparty.city"><mat-icon>location_city</mat-icon> {{ mission.counterparty.city }}</p>
                <p *ngIf="mission.counterparty.bio" class="bio">{{ mission.counterparty.bio }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="side-card" *ngIf="mission.client && !mission.can_view_counterparty">
              <mat-card-header>
                <div mat-card-avatar class="avatar">{{ clientInitials() }}</div>
                <mat-card-title>{{ mission.client.first_name }} {{ mission.client.last_name }}</mat-card-title>
                <mat-card-subtitle>Client</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <p class="client-city" *ngIf="mission.client.city">
                  <mat-icon>location_city</mat-icon> {{ mission.client.city }}
                </p>
                <p class="contact-lock" *ngIf="!showClientContact()">
                  <mat-icon>lock</mat-icon> Coordonnées visibles au démarrage
                </p>
              </mat-card-content>
            </mat-card>

            <!-- Ancrage blockchain -->
            <mat-card class="side-card escrow-card" *ngIf="mission.blockchain_enabled && mission.escrow_tx_hash?.startsWith('0x')">
              <mat-card-content>
                <div class="escrow-row" *ngIf="mission.blockchain_status">
                  <span>Blockchain</span>
                  <strong>{{ blockchainLabel(mission.blockchain_status) }}</strong>
                </div>
                <a class="tx-link" [href]="explorerUrl(mission.escrow_tx_hash || '')" target="_blank" rel="noopener">
                  <mat-icon>open_in_new</mat-icon> Voir la transaction
                </a>
              </mat-card-content>
            </mat-card>

            <!-- Meta -->
            <mat-card class="side-card meta-card">
              <mat-card-content>
                <div class="meta-row">
                  <mat-icon>tag</mat-icon>
                  <span>ID {{ mission.id | slice:0:8 }}…</span>
                </div>
                <div class="meta-row" *ngIf="mission.created_at">
                  <mat-icon>calendar_today</mat-icon>
                  <span>Créée le {{ mission.created_at | date:'dd/MM/yyyy' }}</span>
                </div>
              </mat-card-content>
            </mat-card>
          </aside>
        </div>
      </ng-container>
    </div>

    <ng-template #loadingTpl>
      <div class="loading-page">
        <mat-spinner diameter="48"></mat-spinner>
        <p>Chargement de la mission…</p>
      </div>
    </ng-template>
  `,
  styles: [`
    .report-btn { margin: .75rem 0; }
    .revision-banner { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; margin-bottom: 16px;
      border-radius: 14px; background: #FFFAEB; border: 1px solid #FEDF89; color: #7A2E0E; }
    .revision-banner mat-icon { color: #F79009; flex: none; }
    .revision-banner strong { display: block; font-weight: 800; }
    .revision-banner p { margin: 4px 0; white-space: pre-line; }
    .revision-banner small { color: #93370D; }

    :host { display: block; }
    .pmd {
      --pmd-ink: #0B1B3F;
      --pmd-accent: #2F6BFF;
      font-family: 'DM Sans', 'Segoe UI', sans-serif;
      padding: 0 0 48px;
      max-width: 1180px;
      margin: 0 auto;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      overflow-x: hidden;
    }
    .loading-page {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: 400px; gap: 16px; color: #6b7280;
    }

    .pmd-top {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      margin-bottom: 16px; flex-wrap: wrap;
    }
    .pmd-back, .pmd-ghost {
      display: inline-flex; align-items: center; gap: 4px;
      height: 36px; padding: 0 12px; border-radius: 10px;
      border: 1px solid rgba(11,27,63,0.1); background: #fff;
      color: #475569; font: inherit; font-size: 13.5px; font-weight: 550; cursor: pointer;
      text-decoration: none;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }
    .pmd-back:hover, .pmd-ghost:hover { color: var(--pmd-ink); border-color: rgba(47,107,255,0.35); }

    .status-badge, .category-badge, .priority-badge {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 650;
    }
    .status-badge mat-icon, .category-badge mat-icon, .priority-badge mat-icon {
      font-size: 14px; width: 14px; height: 14px;
    }
    .category-badge {
      background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.18); color: rgba(255,255,255,0.92);
    }
    .status-badge { background: #F1F5F9; color: #64748b; border: 1px solid #E2E8F0; }
    .status-funded, .status-accepted, .status-in_progress, .status-published {
      background: #EEF3FF; color: #1849D6; border-color: #C7D7FE;
    }
    .status-pending, .status-submitted { background: #FFFAEB; color: #B54708; border-color: #FEDF89; }
    .status-completed { background: #ECFDF3; color: #067647; border-color: #A6F4C5; }
    .status-cancelled, .status-disputed { background: #FEF3F2; color: #B42318; border-color: #FECDCA; }
    .priority-badge { background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA; }

    .pmd-hero {
      position: relative; overflow: hidden; color: #fff;
      border-radius: 20px; padding: 26px 28px 22px; margin-bottom: 14px;
      background:
        radial-gradient(640px 260px at 100% 0%, rgba(47, 107, 255, 0.38), transparent 58%),
        linear-gradient(145deg, #0B1B3F 0%, #13254D 55%, #1D3466 100%);
      box-shadow: 0 22px 48px -28px rgba(11, 27, 63, 0.55);
    }
    .pmd-hero__main { display: flex; align-items: flex-start; gap: 18px; }
    .pmd-hero__thumb {
      display: inline-flex; padding: 3px; border-radius: 20px;
      background: rgba(255,255,255,0.14); flex-shrink: 0;
    }
    .pmd-hero__copy { min-width: 0; flex: 1; }
    .pmd-hero__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .pmd-hero__eyebrow {
      font-size: 11.5px; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; color: #8FB0FF;
    }
    .pmd-hero h1 {
      margin: 0; font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: clamp(1.45rem, 2.6vw, 1.95rem); font-weight: 750; letter-spacing: -0.035em;
      line-height: 1.15; color: #fff; text-wrap: balance;
    }
    .pmd-hero__desc {
      margin: 12px 0 0; max-width: 62ch;
      color: rgba(255,255,255,0.76); line-height: 1.55; font-size: 14.5px;
    }

    .pmd-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(138px, 1fr));
      gap: 10px; margin-top: 20px;
    }
    .pmd-kpi {
      padding: 12px 14px; border-radius: 14px;
      background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.1);
    }
    .pmd-kpi.highlight {
      background: rgba(47, 107, 255, 0.22); border-color: rgba(143, 176, 255, 0.35);
    }
    .pmd-kpi__label {
      display: block; margin-bottom: 4px;
      font-size: 11.5px; font-weight: 650; letter-spacing: 0.04em; text-transform: uppercase;
      color: rgba(255,255,255,0.58);
    }
    .pmd-kpi strong {
      display: block; font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1.15rem; font-weight: 700; letter-spacing: -0.02em; color: #fff;
      font-variant-numeric: tabular-nums;
    }
    .pmd-kpi strong small { font-size: 0.72em; font-weight: 600; opacity: 0.8; }
    .pmd-kpi strong.is-soft { font-size: 0.95rem; font-weight: 650; }
    .pmd-kpi em {
      display: block; margin-top: 2px; font-style: normal;
      font-size: 11.5px; font-weight: 650; color: #FEC84B;
    }

    .pmd-progress {
      background: #fff; border: 1px solid rgba(11,27,63,0.08); border-radius: 16px;
      padding: 16px 18px; margin-bottom: 16px; overflow-x: auto;
      box-shadow: 0 10px 28px -22px rgba(11,27,63,0.3);
    }
    .timeline { display: flex; justify-content: space-between; min-width: 480px; }
    .step { display: flex; flex-direction: column; align-items: center; flex: 1; position: relative; }
    .step:not(:last-child)::after {
      content: ''; position: absolute; top: 12px; left: calc(50% + 14px);
      width: calc(100% - 28px); height: 2px; border-radius: 2px; background: #E2E8F0;
    }
    .step.done:not(:last-child)::after { background: #12B76A; }
    .step-dot {
      width: 24px; height: 24px; border-radius: 50%; background: #fff; border: 1.5px solid #CBD5E1;
      display: flex; align-items: center; justify-content: center; z-index: 1; position: relative;
      font-size: 11px; font-weight: 650; color: #94A3B8;
    }
    .step.done .step-dot { background: #12B76A; border-color: #12B76A; color: #fff; }
    .step.active .step-dot { border-color: var(--pmd-accent); color: var(--pmd-accent); box-shadow: 0 0 0 4px rgba(47,107,255,0.14); }
    .step-dot mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .step-label { font-size: 12px; color: #94A3B8; margin-top: 8px; text-align: center; }
    .step.done .step-label { color: #64748B; }
    .step.active .step-label { color: var(--pmd-ink); font-weight: 600; }

    .escrow-main { display: block; margin-bottom: 16px; }
    .cancel-request { margin-bottom: 16px; border-color: var(--bt-warning-border, #FEDF89); background: var(--bt-warning-soft, #FFFAEB); }
    .cancel-request__head { display: flex; gap: 12px; align-items: flex-start;
      > mat-icon { color: #B54708; flex-shrink: 0; }
      strong { display: block; font-size: 14.5px; font-weight: 650; color: var(--pmd-ink); }
      p { margin: 4px 0 0; font-size: 13px; color: #475569; line-height: 1.5; }
    }
    .cancel-request__reason { font-style: italic; }
    .cancel-request__terms { margin: 12px 0 0; padding-left: 18px; font-size: 13px; color: #475569; line-height: 1.6; }
    .cancel-request__actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
    .late-banner { margin-bottom: 16px; }

    .pmd-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(280px, 320px);
      gap: 18px; min-width: 0; align-items: start;
    }

    .section-card {
      margin-bottom: 14px; border-radius: 16px !important; max-width: 100%; min-width: 0; overflow: hidden;
      border: 1px solid rgba(11, 27, 63, 0.08) !important;
      box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.28) !important;
      background: #fff;
    }
    .section-card mat-card-header { padding: 16px 18px 0; }
    .section-card mat-card-content { padding: 12px 18px 18px !important; }
    .section-card mat-card-title {
      display: flex; align-items: center; gap: 8px;
      font-family: 'Syne', 'Segoe UI', sans-serif;
      font-size: 1rem; font-weight: 700; letter-spacing: -0.02em; color: var(--pmd-ink);
    }
    .section-card mat-card-title mat-icon { color: var(--pmd-accent); }
    .section-card mat-card-subtitle { color: #64748b; margin-top: 2px !important; }

    .loc-card mat-card-content { display: flex; flex-direction: column; gap: 14px; }
    .loc-map {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      width: 100%; padding: 0; border: 0; border-radius: 16px; overflow: hidden;
      cursor: pointer; text-align: left; background: transparent;
      box-shadow: inset 0 0 0 1px rgba(47,107,255,0.18);
      transition: transform .15s ease, box-shadow .15s ease;
    }
    .loc-map:hover { transform: translateY(-1px); box-shadow: inset 0 0 0 1px rgba(47,107,255,0.35), 0 12px 24px -18px rgba(47,107,255,0.45); }
    .loc-map__visual {
      flex: 1; min-height: 88px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center;
      gap: 6px; padding: 16px 18px;
      background:
        radial-gradient(120px 80px at 85% 30%, rgba(47,107,255,0.18), transparent 70%),
        linear-gradient(135deg, #EEF3FF 0%, #F8FAFC 55%, #E8EFFF 100%);
      color: var(--pmd-ink);
      mat-icon { font-size: 28px; width: 28px; height: 28px; color: var(--pmd-accent); }
      span { font-size: 13px; font-weight: 650; color: #334155; }
    }
    .loc-map__cta {
      display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0;
      margin: 12px; padding: 10px 14px; border-radius: 12px;
      background: var(--pmd-accent); color: #fff; font-size: 13px; font-weight: 650;
      mat-icon { font-size: 16px; width: 16px; height: 16px; }
    }
    .loc-route { display: flex; flex-direction: column; gap: 0; }
    .loc-stop { display: grid; grid-template-columns: 36px 1fr; gap: 12px; }
    .loc-stop__rail { display: flex; flex-direction: column; align-items: center; }
    .loc-stop__dot {
      width: 36px; height: 36px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }
    .pickup .loc-stop__dot { background: #E8EFFF; color: #2F6BFF; }
    .delivery .loc-stop__dot { background: #D1FAE5; color: #059669; }
    .loc-stop__line {
      width: 2px; flex: 1; min-height: 22px; margin: 4px 0;
      background: linear-gradient(#C7D7FE, #A6F4C5);
      border-radius: 2px;
    }
    .loc-stop__body {
      background: #F7F8FA; border: 1px solid #E6E8EE; border-radius: 14px;
      padding: 12px 14px; margin-bottom: 10px; min-width: 0;
    }
    .loc-stop:last-child .loc-stop__body { margin-bottom: 0; }
    .loc-stop__tag {
      display: inline-block; margin-bottom: 4px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: #64748b;
    }
    .loc-stop__body strong { display: block; font-size: 14px; color: var(--pmd-ink); margin-bottom: 4px; }
    .loc-stop__body p { margin: 0; font-size: 14px; color: #475569; line-height: 1.45; word-break: break-word; }
    .loc-stop__body small {
      display: inline-flex; align-items: center; gap: 4px; margin-top: 8px;
      font-size: 12.5px; color: #334155; font-weight: 550;
      mat-icon { font-size: 14px; width: 14px; height: 14px; color: #64748b; }
    }
    .loc-card--empty mat-card-content {
      display: flex; gap: 14px; align-items: flex-start; padding-top: 18px !important;
      mat-icon { color: var(--pmd-accent); font-size: 28px; width: 28px; height: 28px; }
      strong { display: block; color: var(--pmd-ink); margin-bottom: 4px; }
      p { margin: 0; color: #64748b; font-size: 14px; }
    }

    .detail-grid { display: flex; flex-direction: column; gap: 0; }
    .detail-row {
      display: grid; grid-template-columns: minmax(120px, 38%) 1fr; gap: 12px;
      padding: 11px 0; border-bottom: 1px solid #F1F5F9;
    }
    .detail-row:last-child { border-bottom: none; }
    .detail-label { font-size: 13px; color: #64748b; font-weight: 550; }
    .detail-value { font-size: 14px; color: #0f172a; white-space: pre-wrap; word-break: break-word; }

    .req-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .req-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 7px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 600;
      background: #F1F5F9; color: #334155; border: 1px solid #E2E8F0;
      mat-icon { font-size: 15px; width: 15px; height: 15px; color: var(--pmd-accent); }
    }

    .alert-card {
      display: flex; gap: 12px; padding: 16px; border-radius: 16px; margin-bottom: 14px;
    }
    .alert-card.warn { background: #FFFAEB; border: 1px solid #FEDF89; color: #92400e; }
    .alert-card mat-icon { flex-shrink: 0; }
    .alert-card p { margin: 4px 0 0; font-size: 14px; }

    .proof-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .file-hint { font-size: 13px; color: #b45309; font-weight: 500; }
    .uploaded-proofs { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .uploaded-proofs li {
      display: flex; align-items: center; gap: 8px;
      font-size: 13px; color: #163FB0; background: #ECFDF3;
      border-radius: 12px; padding: 8px 12px;
    }
    .uploaded-proofs mat-icon { font-size: 18px; width: 18px; height: 18px; color: #12B76A; }

    .assignee-card { display: flex; flex-direction: column; gap: 14px; }
    .assignee-row {
      display: flex; gap: 12px; align-items: flex-start;
      mat-icon { color: var(--pmd-accent); margin-top: 2px; }
      .assignee-label {
        display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em;
        color: #64748b; margin-bottom: 2px;
      }
      strong { display: block; color: #0f172a; font-size: 15px; }
      .assignee-meta { display: block; font-size: 12px; color: #64748b; margin-top: 2px; }
    }
    .assignee-team {
      padding-top: 8px; border-top: 1px solid #E6E8EE;
      .assignee-label { display: block; font-size: 11px; text-transform: uppercase; color: #64748b; margin-bottom: 6px; }
      ul { margin: 0; padding-left: 18px; color: #334155; font-size: 14px; }
    }

    .history-list { display: flex; flex-direction: column; gap: 16px; }
    .history-item { display: flex; gap: 12px; }
    .history-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--pmd-accent); margin-top: 6px; flex-shrink: 0; }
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
      font-size: 1.05rem; font-weight: 750; letter-spacing: -0.02em; color: var(--pmd-ink);
    }
    .action-card mat-card-subtitle { margin-top: 2px !important; color: #64748b; }
    .action-list { display: flex; flex-direction: column; gap: 12px; padding-top: 4px; }
    .full-width { width: 100%; }
    .action-hint { font-size: 13px; color: #6b7280; margin: 0; }

    .apply-message {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px;
    }
    .apply-message__label {
      display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em;
      color: #64748b; margin-bottom: 6px;
    }
    .apply-message p { margin: 0; font-size: 14px; color: #0f172a; line-height: 1.45; }
    .nego-block {
      background: #f0f7ff; border: 1px solid #cfe0ff; border-radius: 12px;
      padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
    }
    .nego-block__head { display: flex; gap: 10px; align-items: flex-start; }
    .nego-block__head mat-icon { color: var(--pmd-accent); margin-top: 2px; }
    .nego-block__head strong { display: block; font-size: 14px; color: #0f172a; }
    .nego-block__head p { margin: 2px 0 0; font-size: 12px; color: #64748b; }
    .price-diff { margin: 0; font-size: 12px; font-weight: 600; color: #163FB0; }

    .applied-banner, .info-banner, .success-banner {
      display: flex; align-items: center; gap: 8px;
      padding: 12px; border-radius: 12px; font-size: 13px;
    }
    .applied-banner { background: #FFFAEB; color: #92400e; }
    .info-banner { background: #EFF8FF; color: #175CD3; }
    .success-banner { background: #ECFDF3; color: #067647; margin-bottom: 8px; }
    .inline-star { font-size: 14px; width: 14px; height: 14px; vertical-align: -2px; color: #F5A524; }
    .deposit-alert { background: #FFFAEB; border: 1px solid #FEDF89; border-radius: 12px; padding: 12px; margin-bottom: 12px; }
    .deposit-alert mat-icon { color: #B54708; }
    .deposit-alert strong { display: block; color: #92400e; margin-bottom: 4px; }
    .deposit-alert p { margin: 0; color: #92400e; font-size: 13px; }
    .employee-select {
      width: 100%; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 12px;
      margin-bottom: 10px; font-size: 14px; background: #fff;
    }
    .mode-toggle {
      display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 10px;
      button {
        height: 36px; border-radius: 10px; border: 1px solid #E2E8F0; background: #fff;
        font: inherit; font-size: 13px; font-weight: 600; color: #64748b; cursor: pointer;
      }
      button.active { background: #EEF3FF; border-color: #C7D7FE; color: #1849D6; }
    }

    .side-card {
      border-radius: 16px !important; margin-bottom: 14px;
      border: 1px solid rgba(11, 27, 63, 0.08) !important;
      box-shadow: 0 12px 28px -22px rgba(11, 27, 63, 0.28) !important;
    }
    .avatar {
      width: 40px; height: 40px; border-radius: 50%; background: var(--pmd-ink); color: #fff;
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px;
    }
    .counterparty-profile p {
      display: flex; align-items: center; gap: 8px; margin: 6px 0; font-size: 13px; color: #374151;
      word-break: break-word;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #6b7280; flex-shrink: 0; }
    }
    .counterparty-profile .bio { display: block; margin-top: 8px; color: #6b7280; font-size: 13px; line-height: 1.4; }
    .client-city { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #6b7280; margin: 0;
      mat-icon { font-size: 16px; width: 16px; height: 16px; }
    }
    .contact-lock { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #9ca3af; margin: 8px 0 0;
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
    .escrow-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
    .escrow-row span { color: #6b7280; }
    .tx-link {
      display: inline-flex; align-items: center; gap: 4px; margin-top: 8px;
      font-size: 13px; color: var(--pmd-accent); text-decoration: none;
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
    .meta-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #6b7280; padding: 6px 0;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #9ca3af; }
    }

    .chat-wrap {
      padding: 0; min-height: clamp(280px, 45vh, 520px); height: clamp(280px, 50vh, 560px);
      max-height: min(560px, 70dvh); overflow: hidden; min-width: 0; max-width: 100%;
      display: flex; flex-direction: column;
    }
    .chat-wrap app-chat { flex: 1; min-height: 0; height: 100%; }

    @media (max-width: 960px) {
      .pmd-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
      .action-card { position: static; }
      .pmd { padding: 0 0 32px; max-width: 100%; }
      .pmd-hero { padding: 18px 16px; border-radius: 16px; }
      .pmd-hero__main { gap: 12px; }
      .pmd-hero h1 { font-size: 1.35rem; word-break: break-word; }
      .pmd-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .pmd-kpi { padding: 10px 12px; min-width: 0; }
      .pmd-kpi strong { font-size: 1rem; word-break: break-word; }
      .pmd-progress { padding: 12px; }
      .timeline { min-width: 320px; }
      .detail-row { grid-template-columns: 1fr; gap: 4px; }
      .loc-map { flex-direction: column; align-items: stretch; }
      .loc-map__cta { margin: 0 12px 12px; justify-content: center; }
      .proof-actions { flex-direction: column; align-items: stretch; }
      .full-width, button.full-width { width: 100%; }
      .chat-wrap { min-height: 260px; height: min(55dvh, 420px); max-height: 55dvh; }
      .applied-banner, .info-banner, .success-banner { align-items: flex-start; line-height: 1.4; }
    }

    @media (max-width: 420px) {
      .pmd-kpis { grid-template-columns: 1fr 1fr; }
      .pmd-hero__thumb { display: none; }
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
export class ProviderMissionDetailComponent implements OnInit {
  private ui = inject(UiDialogService);
  missionId = '';
  mission: Mission | null = null;
  pageLoading = true;
  actionLoading = false;
  selectedFile: File | null = null;
  uploadedProofs: Array<{ id: string; title?: string; file_name?: string; proof_type: string }> = [];
  applyMessage = '';
  proposedPrice: number | null = null;
  employees: EnterpriseEmployee[] = [];
  teams: EnterpriseTeam[] = [];
  assignMode: 'employee' | 'team' = 'employee';
  assignEmployeeId = '';
  assignTeamId = '';
  assignLeadId = '';
  assignTeamMembers: { employee_id: string; first_name: string; last_name: string }[] = [];

  readonly timelineSteps: Array<{ key: string; label: string; done: boolean; active: boolean }> = [];
  cancelResponding = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private missionService: MissionService,
    private enterpriseService: EnterpriseService,
    private proofService: ProofService,
    private snackBar: MatSnackBar,
    private blockchainService: BlockchainService,
    private web3Service: Web3Service,
    private paymentMethodFlow: PaymentMethodFlowService,
    private dialog: MatDialog,
    private offersService: OffersService,
    private market: MarketService,
  ) {}

  /** PAYMENT_MODE=direct : ni escrow ni caution, le client paie en direct. */
  directPayment = false;

  ngOnInit(): void {
    this.market.isDirectPayment().subscribe((direct) => { this.directPayment = direct; });
    this.missionId = this.route.snapshot.paramMap.get('id') || '';
    if (this.enterpriseReceived) {
      this.enterpriseService.getEmployees().subscribe({
        next: (list) => { this.employees = list.filter(e => e.is_active); },
      });
      this.enterpriseService.getTeams().subscribe({
        next: (list) => { this.teams = (list || []).filter(t => t.is_active !== false); },
      });
    }
    this.loadMission();
    this.route.queryParams.subscribe((params) => {
      if (!this.pageLoading && this.mission) {
        this.scrollToSection(params['section']);
      }
    });
  }

  async respondCancel(accept: boolean): Promise<void> {
    let message = '';
    if (accept) {
      if (!(await this.ui.confirm('Accepter l\'annulation ? Le client est remboursé et 20 % de votre caution sont retenus.'))) return;
    } else {
      const answer = (await this.ui.prompt('Refuser l\'annulation ? Un litige sera ouvert.\n\nExpliquez votre position (optionnel) :', '', { multiline: true }));
      if (answer === null) return;
      message = answer.trim();
    }
    this.cancelResponding = true;
    this.missionService.respondCancelRequest(this.missionId, accept, message).subscribe({
      next: (res) => {
        this.cancelResponding = false;
        this.snackBar.open(
          res.accepted ? 'Annulation acceptée' : 'Annulation refusée — litige ouvert',
          'Fermer',
          { duration: 4000 },
        );
        this.loadMission();
      },
      error: (e) => {
        this.cancelResponding = false;
        this.snackBar.open(e.error?.error || 'Réponse impossible', 'Fermer', { duration: 4000 });
      },
    });
  }

  loadMission(): void {
    this.pageLoading = true;
    this.missionService.getMission(this.missionId).subscribe({
      next: (m) => {
        this.mission = m;
        this.applyMessage = `Bonjour, je suis disponible pour cette mission « ${m.title} ».`;
        if (this.proposedPrice == null && m.budget != null) {
          this.proposedPrice = Number(m.budget);
        }
        this.buildTimeline();
        this.pageLoading = false;
        this.loadUploadedProofs();
        const section = this.route.snapshot.queryParamMap.get('section');
        if (section) {
          setTimeout(() => this.scrollToSection(section), 150);
        }
      },
      error: () => {
        this.snackBar.open('Mission introuvable', 'Fermer', { duration: 3000 });
        this.pageLoading = false;
        if (this.enterpriseReceived) {
          this.router.navigate(['/enterprise/missions'], { queryParams: { tab: 'received' } });
        } else if (this.enterpriseAvailable) {
          this.router.navigate(['/enterprise/missions/available']);
        } else {
          this.router.navigate(['/provider/missions']);
        }
      },
    });
  }

  private loadUploadedProofs(): void {
    this.proofService.getProofs(this.missionId).subscribe({
      next: (list) => {
        this.uploadedProofs = (list || []).map((p: any) => ({
          id: p.id,
          title: p.title,
          file_name: p.file_name,
          proof_type: p.proof_type,
        }));
      },
      error: () => { this.uploadedProofs = []; },
    });
  }

  private scrollToSection(section: string | null | undefined): void {
    if (!section) return;
    const ids: Record<string, string> = {
      proofs: 'proofs-section',
      chat: 'chat-section',
    };
    const el = document.getElementById(ids[section] || '');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private buildTimeline(): void {
    const order = ['funded', 'accepted', 'in_progress', 'submitted', 'completed'];
    const labels: Record<string, string> = {
      funded: 'Publiée',
      accepted: 'Acceptée',
      in_progress: 'En cours',
      submitted: 'Preuves',
      completed: 'Terminée',
    };
    let current = this.mission?.status || 'funded';
    if (current === 'disputed') {
      current = (this.mission as any)?.status_before_dispute || 'in_progress';
    }
    const currentIdx = order.indexOf(current);
    this.timelineSteps.length = 0;
    for (let i = 0; i < order.length; i++) {
      this.timelineSteps.push({
        key: order[i],
        label: labels[order[i]],
        done: i < currentIdx || current === 'completed',
        active: order[i] === current,
      });
    }
  }

  get enterpriseContext(): boolean {
    return !!this.route.snapshot.data['enterpriseContext'] || this.router.url.includes('/enterprise/');
  }

  /** Sur une mission confiée à une entreprise, seule l'entreprise répond pour l'exécutant. */
  get canAnswerCancelRequest(): boolean {
    return this.mission?.assigned_enterprise_id ? this.enterpriseReceived : true;
  }

  get enterpriseReceived(): boolean {
    return this.enterpriseContext && (
      this.route.snapshot.data['enterpriseScope'] === 'received'
      || this.router.url.includes('/missions/received/')
    );
  }

  get enterpriseAvailable(): boolean {
    return this.enterpriseContext && (
      this.route.snapshot.data['enterpriseScope'] === 'available'
      || this.router.url.includes('/missions/available/')
    );
  }

  get availableMissionsLink(): string[] {
    return this.enterpriseAvailable || this.enterpriseContext
      ? ['/enterprise/missions/available']
      : ['/provider/missions/available'];
  }

  get trackingLink(): string {
    return this.enterpriseContext ? '/enterprise/tracking' : '/provider/tracking';
  }

  goBack(): void {
    if (this.enterpriseReceived) {
      this.router.navigate(['/enterprise/missions'], { queryParams: { tab: 'received' } });
      return;
    }
    if (this.enterpriseAvailable) {
      this.router.navigate(['/enterprise/missions/available']);
      return;
    }
    if (this.router.url.includes('/enterprise/')) {
      this.router.navigate(['/enterprise/missions'], { queryParams: { tab: 'received' } });
      return;
    }
    if (this.mission?.status === 'funded') {
      this.router.navigate(['/provider/missions/available']);
      return;
    }
    this.router.navigate(['/provider/missions']);
  }

  displayBudget(): number {
    return this.mission?.final_price || this.mission?.budget || 0;
  }

  applicationsCount(): number {
    return this.mission?.pending_applications_count
      ?? this.mission?.applications_count
      ?? this.mission?.application_count
      ?? 0;
  }

  missionApplicationsOpen(): boolean {
    if (typeof this.mission?.applications_open === 'boolean') {
      return this.mission.applications_open;
    }
    return (
      this.mission?.status === 'funded'
      && !this.mission?.provider
      && !this.mission?.assigned_enterprise_id
    );
  }

  applyBlockMessage(): string {
    switch (this.mission?.apply_block_reason) {
      case 'assigned':
        return 'Cette mission a déjà été assignée. Les candidatures sont fermées.';
      case 'closed':
        return 'Cette mission n\'est plus ouverte aux candidatures.';
      case 'already_applied':
        return 'Vous avez déjà postulé à cette mission.';
      case 'kyc_incomplete':
        return 'Complétez votre profil et votre vérification (NINA, téléphone, documents) pour postuler.';
      case 'kyc_required':
        return 'Cette mission exige un KYC vérifié par l\'administration.';
      case 'unavailable':
        return 'Activez votre disponibilité dans votre profil prestataire.';
      case 'profile_incomplete':
        return 'Complétez votre profil prestataire pour postuler.';
      case 'reputation_too_low':
        return `Cette mission exige un score de réputation d'au moins ${this.mission?.min_reputation_score ?? ''}. Terminez d'autres missions pour y accéder.`;
      case 'enterprise_only':
        return 'Cette mission est réservée aux entreprises.';
      case 'invite_only':
        return 'Cette mission est sur invitation uniquement.';
      case 'own_mission':
        return 'Vous ne pouvez pas postuler à votre propre mission.';
      default:
        return 'Candidature indisponible (profil incomplet, KYC ou disponibilité).';
    }
  }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      funded: 'Disponible', accepted: 'Acceptée', in_progress: 'En cours',
      submitted: 'Preuves soumises', completed: 'Terminée', cancelled: 'Annulée',
      disputed: 'En litige', expired: 'Expirée',
    };
    return labels[status] || status;
  }

  statusIcon(status: string): string {
    const icons: Record<string, string> = {
      funded: 'campaign', accepted: 'handshake', in_progress: 'local_shipping',
      submitted: 'task', completed: 'check_circle',
    };
    return icons[status] || 'info';
  }

  blockchainLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'En attente', anchored: 'Ancrée', proof_submitted: 'Preuve ancrée',
      escrow_locked: 'Escrow verrouillé',
    };
    return labels[status] || status;
  }

  explorerUrl(txHash: string): string {
    return `https://sepolia.etherscan.io/tx/${txHash}`;
  }

  deadlineHint(missionOrDeadline: { deadline?: string; status?: string } | string): string {
    const deadline = typeof missionOrDeadline === 'string' ? missionOrDeadline : missionOrDeadline?.deadline;
    const status = typeof missionOrDeadline === 'string' ? this.mission?.status : missionOrDeadline?.status;
    if (!deadline) return '';
    if (status && ['completed', 'cancelled', 'expired', 'disputed'].includes(status)) {
      return 'Compte à rebours arrêté';
    }
    const diff = new Date(deadline).getTime() - Date.now();
    if (diff < 0) return 'Échéance dépassée';
    const hours = Math.floor(diff / 3600000);
    if (hours < 24) return `${hours}h restantes`;
    return `${Math.floor(hours / 24)}j restants`;
  }

  hasCoordinates(): boolean {
    const m = this.mission;
    if (!m) return false;
    return !!(
      (m.pickup_latitude && m.pickup_longitude) ||
      (m.delivery_latitude && m.delivery_longitude)
    );
  }

  openInMaps(): void {
    const m = this.mission;
    if (!m) return;
    const pLat = m.pickup_latitude;
    const pLng = m.pickup_longitude;
    const dLat = m.delivery_latitude;
    const dLng = m.delivery_longitude;
    if (pLat && pLng && dLat && dLng && (pLat !== dLat || pLng !== dLng)) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&origin=${pLat},${pLng}&destination=${dLat},${dLng}`,
        '_blank',
      );
      return;
    }
    const lat = pLat || dLat;
    const lng = pLng || dLng;
    if (lat && lng) {
      window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
    }
  }

  hasRequirements(): boolean {
    const m = this.mission;
    if (!m) return false;
    return !!(m.requires_verified_provider || m.requires_gps_tracking || m.min_reputation_score
      || m.enterprise_only
      || this.reqFlag('requires_vehicle') || this.reqFlag('requires_photo')
      || this.reqFlag('requires_signature') || this.reqFlag('requires_id_verification'));
  }

  reqFlag(key: string): boolean {
    return !!(this.mission?.requirements as Record<string, boolean>)?.[key];
  }

  reqValue(key: string): unknown {
    return (this.mission?.requirements as Record<string, unknown> | undefined)?.[key];
  }

  get pickupContact(): string {
    return this.formatContact(this.reqValue('pickup_contact_name'), this.reqValue('pickup_contact_phone'));
  }

  get deliveryContact(): string {
    return this.formatContact(this.reqValue('delivery_contact_name'), this.reqValue('delivery_contact_phone'));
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

  get merchandiseValue(): number | null {
    const raw = this.mission?.deposit_policy?.merchandise_value ?? this.reqValue('merchandise_value');
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  private formatContact(name: unknown, phone: unknown): string {
    const n = String(name || '').trim();
    const p = String(phone || '').trim();
    if (!n && !p) return '';
    if (n && p) return `${n} — ${p}`;
    return n || p;
  }

  deliveryOrServiceLabel(): string {
    return this.mission?.pickup_address ? 'Point de livraison' : "Lieu d'intervention";
  }

  applyButtonLabel(): string {
    return this.enterpriseAvailable ? "Postuler pour l'entreprise" : 'Postuler à cette mission';
  }

  formatDetailValue(d: { name?: string; type: string; value: unknown }): string {
    const v = d.value;
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    if (v == null || v === '') return '—';
    if (d.name === 'merchandise_value') {
      const n = Number(v);
      return Number.isFinite(n) ? n.toLocaleString('fr-FR') : String(v);
    }
    if (d.name === 'estimated_duration') return `${v} min`;
    return String(v);
  }


  showGpsTracking(): boolean {
    // Entreprise : toujours voir le suivi dès que la mission est en cours
    if (this.enterpriseReceived && ['in_progress', 'submitted'].includes(this.mission?.status || '')) {
      return true;
    }
    return ['in_progress', 'submitted'].includes(this.mission?.status || '')
      && !!this.mission?.requires_gps_tracking;
  }

  showChat(): boolean {
    return ['in_progress', 'submitted', 'disputed', 'completed'].includes(this.mission?.status || '');
  }

  showAssigneeCard(): boolean {
    return ['accepted', 'in_progress', 'submitted', 'completed', 'disputed'].includes(this.mission?.status || '');
  }

  assigneeRoleLabel(): string {
    return this.mission?.assigned_team_name ? "Chef d'équipe" : 'Agent terrain';
  }

  showClientContact(): boolean {
    return !!this.mission?.can_view_counterparty;
  }

  clientInitials(): string {
    const c = this.mission?.client;
    if (!c) return '?';
    return `${c.first_name?.[0] || ''}${c.last_name?.[0] || ''}`.toUpperCase();
  }

  priceDiffLabel(): string | null {
    if (!this.mission || this.proposedPrice == null) return null;
    const budget = Number(this.mission.budget) || 0;
    const price = Number(this.proposedPrice) || 0;
    if (!budget || !price || price === budget) return null;
    const delta = Math.abs(price - budget);
    const formatted = delta.toLocaleString('fr-FR');
    return price > budget
      ? `+${formatted} FCFA au-dessus du budget`
      : `−${formatted} FCFA en dessous du budget`;
  }

  applyToMission(): void {
    if (!this.mission?.can_apply || !this.proposedPrice || this.proposedPrice <= 0) return;
    this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
      next: (ready) => {
        if (ready) this.submitApplication();
      },
    });
  }

  private submitApplication(): void {
    this.actionLoading = true;
    const price = Number(this.proposedPrice);
    const message = this.applyMessage.trim();

    // Prestataire indépendant : offre commerciale (négociable côté client)
    if (!this.enterpriseAvailable) {
      this.offersService.submitOffer({
        mission_id: this.missionId,
        price,
        solution_description: message,
      }).subscribe({
        next: () => this.onApplicationSuccess(price),
        error: (e) => {
          // Fallback candidature classique si l'offre 2.0 est refusée
          this.missionService.applyToMission(this.missionId, message, price).subscribe({
            next: () => this.onApplicationSuccess(price),
            error: (err) => {
              this.actionLoading = false;
              this.snackBar.open(
                err?.error?.error || e?.error?.detail || e?.error?.error || 'Erreur candidature',
                'Fermer',
                { duration: 5000 },
              );
            },
          });
        },
      });
      return;
    }

    this.missionService.applyToMission(this.missionId, message, price).subscribe({
      next: () => this.onApplicationSuccess(price),
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.error || 'Erreur candidature', 'Fermer', { duration: 5000 });
      },
    });
  }

  private onApplicationSuccess(price: number): void {
    this.actionLoading = false;
    if (this.mission) {
      this.mission.is_applied = true;
      this.mission.can_apply = false;
    }
    const budget = Number(this.mission?.budget) || 0;
    const msg = budget && price !== budget
      ? `Candidature envoyée avec proposition à ${price.toLocaleString('fr-FR')} FCFA`
      : 'Candidature envoyée !';
    this.snackBar.open(msg, 'Fermer', { duration: 4000 });
  }

  payDeposit(): void {
    this.actionLoading = true;
    this.missionService.payDeposit(this.missionId).subscribe({
      next: () => {
        this.actionLoading = false;
        if (this.mission) this.mission.deposit_paid = true;
        this.snackBar.open('Caution déposée — mission démarrée', 'Fermer', { duration: 4000 });
        this.loadMission();
      },
      error: (e) => {
        this.actionLoading = false;
        const body = e.error;
        if (body?.required_deposit != null && body?.current_balance != null) {
          this.snackBar.open(
            `Solde insuffisant. Alimentez via Mobile Money.`,
            'Caution',
            { duration: 8000 },
          ).onAction().subscribe(() => this.router.navigate([
            this.enterpriseContext ? '/enterprise/finances' : '/provider/deposit',
          ]));
        } else {
          this.snackBar.open(body?.error || 'Erreur dépôt caution', 'Fermer', { duration: 5000 });
        }
      },
    });
  }

  onAssignTeamPick(teamId: string): void {
    const team = this.teams.find((t) => t.id === teamId);
    this.assignTeamMembers = (team?.members || []).map((m) => ({
      employee_id: m.employee_id,
      first_name: m.first_name,
      last_name: m.last_name,
    }));
    if (team?.manager) this.assignLeadId = String(team.manager);
  }

  assignEmployee(): void {
    this.actionLoading = true;
    const payload = this.assignMode === 'team'
      ? {
          mission: this.missionId,
          team: this.assignTeamId,
          lead_employee: this.assignLeadId || undefined,
        }
      : {
          mission: this.missionId,
          employee: this.assignEmployeeId,
          is_lead: true,
        };
    if (this.assignMode === 'employee' && !this.assignEmployeeId) {
      this.actionLoading = false;
      return;
    }
    if (this.assignMode === 'team' && !this.assignTeamId) {
      this.actionLoading = false;
      return;
    }
    this.enterpriseService.createAssignment(payload).subscribe({
      next: () => {
        this.actionLoading = false;
        this.assignEmployeeId = '';
        this.assignTeamId = '';
        this.assignLeadId = '';
        this.snackBar.open(
          this.assignMode === 'team' ? 'Équipe affectée — mission démarrée' : 'Employé assigné — mission démarrée',
          'Fermer',
          { duration: 4000 },
        );
        this.loadMission();
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.detail || 'Erreur assignation', 'Fermer', { duration: 5000 });
      },
    });
  }

  openReport(): void {
    if (!this.mission?.client) return;
    const data: ReportDialogData = {
      reportedUserId: this.mission.client.id,
      reportedName: `${this.mission.client.first_name} ${this.mission.client.last_name}`.trim(),
      missionId: this.missionId,
      reasons: ['unpaid', 'no_show', 'behavior', 'fraud', 'fake_profile', 'other'],
    };
    this.dialog.open(ReportDialogComponent, { data, width: '520px' }).afterClosed().subscribe((sent) => {
      if (sent) this.snackBar.open('Signalement envoyé à l’équipe Kliq', 'OK', { duration: 3500 });
    });
  }

  confirmDirectPayment(): void {
    this.actionLoading = true;
    this.missionService.confirmDirectPaymentReceived(this.missionId).subscribe({
      next: (m) => {
        this.actionLoading = false;
        if (this.mission) Object.assign(this.mission, m);
        this.snackBar.open('Paiement confirmé. Merci !', 'Fermer', { duration: 3000 });
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.error || 'Confirmation impossible', 'Fermer', { duration: 4000 });
      },
    });
  }

  startMission(): void {
    this.actionLoading = true;
    this.missionService.startMission(this.missionId).subscribe({
      next: () => {
        this.actionLoading = false;
        if (this.mission) this.mission.status = 'in_progress';
        this.buildTimeline();
        this.snackBar.open('Mission démarrée', 'Fermer', { duration: 3000 });
        this.loadMission();
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.error || 'Erreur', 'Fermer', { duration: 4000 });
      },
    });
  }

  async providerCancelMission(): Promise<void> {
    const ok = (await this.ui.confirm('Abandonner cette mission en cours ?\n\n'
      + 'Les fonds seront remboursés au client et votre caution sera confisquée.', { danger: true }));
    if (!ok) return;
    this.actionLoading = true;
    this.missionService.cancelMission(
      this.missionId,
      'Abandon de la mission par le prestataire',
    ).subscribe({
      next: (res: any) => {
        this.actionLoading = false;
        this.snackBar.open(
          res?.message || 'Mission annulée — caution confisquée, client remboursé',
          'Fermer',
          { duration: 5000 },
        );
        this.router.navigate([this.availableMissionsLink]);
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.error || 'Annulation impossible', 'Fermer', { duration: 5000 });
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] || null;
  }

  uploadProof(): void {
    if (!this.selectedFile) return;
    this.actionLoading = true;
    this.proofService.uploadProof(this.missionId, this.selectedFile, 'photo_after', 'Preuve mission').subscribe({
      next: () => {
        this.actionLoading = false;
        this.selectedFile = null;
        this.loadUploadedProofs();
        this.snackBar.open('Preuve enregistrée', 'Fermer', { duration: 3000 });
      },
      error: (e) => {
        this.actionLoading = false;
        const msg = e?.error?.error || e?.error?.detail || 'Échec de l’envoi de la preuve';
        this.snackBar.open(msg, 'Fermer', { duration: 5000 });
      },
    });
  }

  finalizeProofs(): void {
    // Si une photo est sélectionnée mais pas encore envoyée, l’uploader d’abord.
    if (this.selectedFile) {
      this.actionLoading = true;
      this.proofService.uploadProof(this.missionId, this.selectedFile, 'photo_after', 'Preuve mission').subscribe({
        next: () => {
          this.selectedFile = null;
          this.loadUploadedProofs();
          this.submitProofsToClient();
        },
        error: (e) => {
          this.actionLoading = false;
          const msg = e?.error?.error || e?.error?.detail || 'Impossible d’envoyer la photo avant finalisation';
          this.snackBar.open(msg, 'Fermer', { duration: 5000 });
        },
      });
      return;
    }
    this.submitProofsToClient();
  }

  private submitProofsToClient(): void {
    this.actionLoading = true;
    this.missionService.submitProof(this.missionId).subscribe({
      next: () => {
        if (this.mission) this.mission.status = 'submitted';
        this.buildTimeline();
        this.actionLoading = false;
        this.snackBar.open('Preuves soumises au client', 'Fermer', { duration: 3000 });
        this.anchorProofOnChain();
        this.loadMission();
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(
          e.error?.error || 'Ajoutez au moins une photo et cliquez Envoyer avant de finaliser',
          'Fermer',
          { duration: 5000 },
        );
      },
    });
  }

  private async anchorProofOnChain(): Promise<void> {
    if (!this.mission?.mission_contract_id) return;
    try {
      const status = await lastValueFrom(this.blockchainService.getStatus());
      if (!status.blockchain_enabled && !status.escrow_address) return;
      if (!this.web3Service.getAddress()) await this.web3Service.connectWallet();
      const proofHash = this.blockchainService.buildProofHash(this.missionId);
      const tx = await this.web3Service.submitProofOnChain(this.mission.mission_contract_id, proofHash);
      const waitResult: { receipt?: { blockNumber?: number }; blockNumber?: number } = await tx.wait();
      const blockNumber = waitResult?.receipt?.blockNumber ?? waitResult?.blockNumber;
      await lastValueFrom(this.blockchainService.recordProof({
        mission_id: this.missionId,
        tx_hash: tx.hash,
        proof_hash: proofHash,
        block_number: blockNumber,
      }));
      if (this.mission) this.mission.blockchain_status = 'proof_submitted';
      this.snackBar.open('Preuve ancrée sur Sepolia', 'Fermer', { duration: 4000 });
    } catch (err) {
      console.warn('Ancrage preuve blockchain optionnel:', err);
    }
  }
}

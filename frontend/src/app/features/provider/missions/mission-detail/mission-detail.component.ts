import { Component, OnInit } from '@angular/core';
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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { lastValueFrom } from 'rxjs';
import { MissionService, Mission } from '../../../../core/services/mission.service';
import { MissionThumbComponent } from '../../../../shared/components/premium/premium.components';
import { EnterpriseService, EnterpriseEmployee, EnterpriseTeam } from '../../../../core/services/enterprise.service';
import { ProofService } from '../../../../core/services/proof.service';
import { BlockchainService } from '../../../../core/services/blockchain.service';
import { Web3Service } from '../../../../core/services/web3.service';
import { PaymentMethodFlowService } from '../../../../core/services/payment-method-flow.service';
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
    <div class="page" *ngIf="!pageLoading; else loadingTpl">
      <ng-container *ngIf="mission">
        <!-- Header -->
        <div class="page-header">
          <button mat-button class="back-btn" (click)="goBack()">
            <mat-icon>arrow_back</mat-icon> Retour
          </button>
          <div class="header-actions">
            <button mat-stroked-button [routerLink]="availableMissionsLink" *ngIf="mission.status === 'funded'">
              <mat-icon>search</mat-icon> Autres missions
            </button>
          </div>
        </div>

        <!-- Hero -->
        <div class="hero" [class]="'hero-' + mission.status">
          <div class="hero-main">
            <span class="hero-thumb">
              <bt-mission-thumb [category]="mission.category?.name" [title]="mission.title" [size]="64"></bt-mission-thumb>
            </span>
            <div class="hero-badges">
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
            </div>
            <h1>{{ mission.title }}</h1>
            <p class="hero-desc">{{ mission.description }}</p>
          </div>
          <div class="hero-stats">
            <div class="stat-card highlight">
              <span class="stat-label">Rémunération</span>
              <span class="stat-value">{{ displayBudget() | number:'1.0-0' }} {{ mission.currency || 'XOF' }}</span>
            </div>
            <div class="stat-card" *ngIf="mission.deadline">
              <span class="stat-label">Échéance</span>
              <span class="stat-value">{{ mission.deadline | date:'dd MMM yyyy HH:mm' }}</span>
              <span class="stat-hint">{{ deadlineHint(mission) }}</span>
            </div>
            <div class="stat-card" *ngIf="scheduleLabel">
              <span class="stat-label">Créneau</span>
              <span class="stat-value">{{ scheduleLabel }}</span>
            </div>
            <div class="stat-card" *ngIf="estimatedDuration">
              <span class="stat-label">Durée estimée</span>
              <span class="stat-value">{{ estimatedDuration }} min</span>
            </div>
            <div class="stat-card" *ngIf="merchandiseValue != null">
              <span class="stat-label">Valeur marchandise</span>
              <span class="stat-value">{{ merchandiseValue | number:'1.0-0' }} {{ mission.currency || 'XOF' }}</span>
            </div>
            <div class="stat-card" *ngIf="mission.status === 'funded'">
              <span class="stat-label">Candidatures</span>
              <span class="stat-value">{{ applicationsCount() }}</span>
            </div>
          </div>
        </div>

        <!-- Progress timeline -->
        <div class="timeline-card">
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

        <div class="escrow-main">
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

        <div class="layout">
          <!-- Main column -->
          <div class="main-col">
            <!-- Route -->
            <mat-card class="section-card">
              <mat-card-header>
                <mat-card-title><mat-icon>route</mat-icon> Itinéraire</mat-card-title>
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
                      <strong>{{ deliveryOrServiceLabel() }}</strong>
                      <p>{{ mission.delivery_address }}</p>
                      <small *ngIf="deliveryContact">Contact : {{ deliveryContact }}</small>
                    </div>
                  </div>
                </div>
                <button mat-stroked-button class="map-btn" *ngIf="hasCoordinates()" (click)="openInMaps()">
                  <mat-icon>map</mat-icon> Ouvrir dans Google Maps
                </button>
              </mat-card-content>
            </mat-card>

            <!-- Détails catégorie (pour décider de postuler) -->
            <mat-card class="section-card" *ngIf="mission.custom_details?.length">
              <mat-card-header>
                <mat-card-title><mat-icon>list_alt</mat-icon> Détails renseignés par le client</mat-card-title>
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

            <!-- Photos fournies par le client -->
            <bt-mission-media [mission]="mission" title="Photos / documents du client"></bt-mission-media>

            <!-- Requirements -->
            <mat-card class="section-card" *ngIf="hasRequirements()">
              <mat-card-header>
                <mat-card-title><mat-icon>rule</mat-icon> Exigences</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <mat-chip-set>
                  <mat-chip *ngIf="mission.enterprise_only">
                    <mat-icon>business</mat-icon> Entreprises uniquement
                  </mat-chip>
                  <mat-chip *ngIf="mission.requires_verified_provider">
                    <mat-icon>verified_user</mat-icon> Identité vérifiée
                  </mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_id_verification')">
                    <mat-icon>badge</mat-icon> Vérif. pièce d'identité
                  </mat-chip>
                  <mat-chip *ngIf="mission.requires_gps_tracking">
                    <mat-icon>gps_fixed</mat-icon> Suivi GPS
                  </mat-chip>
                  <mat-chip *ngIf="mission.min_reputation_score">
                    <mat-icon>star</mat-icon> Réputation min. {{ mission.min_reputation_score }}
                  </mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_vehicle')">
                    <mat-icon>local_shipping</mat-icon> Véhicule requis
                  </mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_photo')">
                    <mat-icon>photo_camera</mat-icon> Photo obligatoire
                  </mat-chip>
                  <mat-chip *ngIf="reqFlag('requires_signature')">
                    <mat-icon>draw</mat-icon> Signature
                  </mat-chip>
                </mat-chip-set>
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

          <!-- Sidebar -->
          <aside class="side-col">
            <!-- Actions -->
            <mat-card class="action-card">
              <mat-card-header>
                <mat-card-title>Actions</mat-card-title>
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
                  <mat-form-field appearance="outline" class="full-width" *ngIf="!mission.is_applied && mission.can_apply">
                    <mat-label>Message de candidature</mat-label>
                    <textarea matInput rows="3" [(ngModel)]="applyMessage" placeholder="Présentez-vous au client..."></textarea>
                  </mat-form-field>
                  <button
                    mat-raised-button
                    color="primary"
                    class="full-width"
                    *ngIf="!mission.is_applied && mission.can_apply"
                    (click)="applyToMission()"
                    [disabled]="actionLoading">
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
                    <div class="success-banner" *ngIf="mission.deposit_paid">
                      <mat-icon>check_circle</mat-icon>
                      Caution déposée — la mission démarre automatiquement.
                    </div>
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
                  En attente de validation client (paiement auto sous 48h si aucune action)
                </div>

                <!-- Completed -->
                <div class="success-banner" *ngIf="mission.status === 'completed'">
                  <mat-icon>check_circle</mat-icon>
                  Mission terminée — paiement libéré
                </div>
              </mat-card-content>
            </mat-card>

            <!-- Client -->
            <mat-card class="side-card" *ngIf="mission.counterparty && mission.can_view_counterparty">
              <mat-card-header>
                <div mat-card-avatar class="avatar">{{ clientInitials() }}</div>
                <mat-card-title>{{ mission.counterparty.first_name }} {{ mission.counterparty.last_name }}</mat-card-title>
                <mat-card-subtitle>Client — mission en cours</mat-card-subtitle>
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
            <mat-card class="side-card escrow-card" *ngIf="mission.escrow_tx_hash">
              <mat-card-content>
                <div class="escrow-row" *ngIf="mission.blockchain_status">
                  <span>Blockchain</span>
                  <strong>{{ blockchainLabel(mission.blockchain_status) }}</strong>
                </div>
                <a class="tx-link" [href]="explorerUrl(mission.escrow_tx_hash)" target="_blank" rel="noopener">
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
    .cancel-request { margin-bottom: 16px; border-color: var(--bt-warning-border); background: var(--bt-warning-soft); }
    .cancel-request__head { display: flex; gap: 12px; align-items: flex-start;
      > mat-icon { color: var(--bt-warning-strong); flex-shrink: 0; }
      strong { display: block; font-size: 14.5px; font-weight: 650; color: var(--bt-ink); }
      p { margin: 4px 0 0; font-size: 13px; color: var(--bt-text); line-height: 1.5; } }
    .cancel-request__reason { font-style: italic; }
    .cancel-request__terms { margin: 12px 0 0; padding-left: 18px; font-size: 13px; color: var(--bt-text); line-height: 1.6; }
    .cancel-request__actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
    .late-banner { margin-bottom: 16px; }
    .page {
      padding: 24px;
      max-width: 1200px;
      margin: 0 auto;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      overflow-x: hidden;
    }
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .back-btn { color: #4b5563; }
    .loading-page { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 400px; gap: 16px; color: #6b7280; }

    .hero {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      background: var(--bt-surface-strong);
      border-radius: 28px;
      padding: 28px 32px;
      margin-bottom: 20px;
      color: #fff;
      box-shadow: var(--bt-shadow-card);
    }
    .hero::before {
      content: ''; position: absolute; z-index: -1; pointer-events: none;
      width: 320px; height: 320px; top: -140px; right: -80px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.09);
    }
    .hero-thumb { display: inline-flex; padding: 3px; border-radius: 22px; background: rgba(255, 255, 255, 0.25); margin-bottom: 12px; }

    .hero-badges { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .category-badge, .status-badge, .priority-badge {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;
    }
    .category-badge { background: rgba(255, 255, 255, 0.18); color: #fff; border: 1px solid rgba(255, 255, 255, 0.3); }
    .category-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .status-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .status-funded { background: #dbeafe; color: #1e40af; }
    .status-accepted { background: #E8EFFF; color: #5b21b6; }
    .status-in_progress { background: #fef3c7; color: #92400e; }
    .status-submitted { background: #cffafe; color: #155e75; }
    .status-completed { background: #d1fae5; color: #065f46; }
    .priority-badge { background: #fee2e2; color: #991b1b; }

    .hero h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; color: #fff; margin: 0 0 8px; line-height: 1.2; }
    .hero-desc { color: rgba(255, 255, 255, 0.85); font-size: 15px; line-height: 1.6; margin: 0; max-width: 720px; }

    .hero-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin-top: 24px;
    }
    .stat-card {
      background: rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      padding: 14px 16px;
      border: 1px solid rgba(255, 255, 255, 0.18);
    }
    .stat-card.highlight { background: rgba(255, 255, 255, 0.22); border-color: rgba(255, 255, 255, 0.35); }
    .stat-label { display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: rgba(255, 255, 255, 0.8); margin-bottom: 4px; }
    .stat-value { display: block; font-size: 20px; font-weight: 800; color: #fff; }
    .stat-card.highlight .stat-value { color: #fff; }
    .stat-hint { font-size: 11px; color: rgba(255, 255, 255, 0.75); }

    .timeline-card {
      background: white;
      border: 1px solid #E6E8EE;
      border-radius: 18px;
      padding: 20px 24px;
      margin-bottom: 24px;
      overflow-x: auto;
    }
    .timeline { display: flex; justify-content: space-between; min-width: 480px; }
    .step { display: flex; flex-direction: column; align-items: center; flex: 1; position: relative; }
    .step:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 14px;
      left: 50%;
      width: 100%;
      height: 2px;
      background: #e5e7eb;
      z-index: 0;
    }
    .step.done:not(:last-child)::after { background: #2F6BFF; }
    .step-dot {
      width: 28px; height: 28px; border-radius: 50%;
      background: #e5e7eb; color: #6b7280;
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 700; z-index: 1; position: relative;
    }
    .step-dot mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .step.done .step-dot, .step.active .step-dot { background: #2F6BFF; color: white; }
    .step-label { font-size: 11px; color: #6b7280; margin-top: 8px; text-align: center; max-width: 80px; }
    .step.active .step-label { color: #059669; font-weight: 600; }

    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 320px;
      gap: 24px;
      align-items: start;
      min-width: 0;
    }
    .section-card {
      margin-bottom: 20px;
      border-radius: 18px;
      max-width: 100%;
      min-width: 0;
      overflow: hidden;
    }
    .section-card mat-card-title { display: flex; align-items: center; gap: 8px; font-size: 16px; }
    .section-card mat-card-title mat-icon { color: #2F6BFF; }

    .route { background: #F7F8FA; border-radius: 18px; padding: 16px; }
    .route-point { display: flex; gap: 12px; }
    .route-icon {
      width: 36px; height: 36px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .pickup .route-icon { background: #E8EFFF; color: #2F6BFF; }
    .delivery .route-icon { background: #d1fae5; color: #059669; }
    .route-point strong { font-size: 13px; color: #374151; }
    .route-point p { margin: 4px 0 0; font-size: 14px; color: #6b7280; }
    .route-point small { display: block; margin-top: 4px; font-size: 12px; color: #475569; }

    .detail-grid { display: flex; flex-direction: column; gap: 10px; }
    .detail-row {
      display: grid; grid-template-columns: minmax(120px, 40%) 1fr; gap: 12px;
      padding: 8px 0; border-bottom: 1px solid #f3f4f6;
    }
    .detail-row:last-child { border-bottom: none; }
    .detail-label { font-size: 13px; color: #6b7280; font-weight: 500; }
    .detail-value { font-size: 14px; color: #111827; white-space: pre-wrap; }

    .route-connector { width: 2px; height: 24px; background: #e5e7eb; margin: 4px 0 4px 17px; }
    .map-btn { margin-top: 12px; }

    .alert-card {
      display: flex; gap: 12px; padding: 16px; border-radius: 18px; margin-bottom: 20px;
    }
    .alert-card.warn { background: #fef3c7; border: 1px solid #fde68a; color: #92400e; }
    .alert-card mat-icon { flex-shrink: 0; }
    .alert-card p { margin: 4px 0 0; font-size: 14px; }

    .proof-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .file-hint { font-size: 13px; color: #b45309; font-weight: 500; }
    .uploaded-proofs {
      list-style: none; margin: 14px 0 0; padding: 0;
      display: flex; flex-direction: column; gap: 8px;
    }
    .uploaded-proofs li {
      display: flex; align-items: center; gap: 8px;
      font-size: 13px; color: #163FB0; background: #f0fdf4;
      border-radius: 12px; padding: 8px 12px;
    }
    .uploaded-proofs mat-icon { font-size: 18px; width: 18px; height: 18px; color: #2F6BFF; }

    .history-list { display: flex; flex-direction: column; gap: 16px; }
    .history-item { display: flex; gap: 12px; }
    .history-dot { width: 8px; height: 8px; border-radius: 50%; background: #2F6BFF; margin-top: 6px; flex-shrink: 0; }
    .history-item p { margin: 2px 0; font-size: 13px; color: #6b7280; }
    .history-item small { font-size: 12px; color: #9ca3af; }

    .action-card { border-radius: 18px; position: sticky; top: 80px; }
    .action-list { display: flex; flex-direction: column; gap: 12px; }
    .full-width { width: 100%; }
    .action-hint { font-size: 13px; color: #6b7280; margin: 0; }

    .assignee-card {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .assignee-row {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      mat-icon { color: #2F6BFF; margin-top: 2px; }
      .assignee-label {
        display: block;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
        margin-bottom: 2px;
      }
      strong { display: block; color: #0f172a; font-size: 15px; }
      .assignee-meta { display: block; font-size: 12px; color: #64748b; margin-top: 2px; }
    }
    .assignee-team {
      padding-top: 8px;
      border-top: 1px solid #E6E8EE;
      .assignee-label {
        display: block;
        font-size: 11px;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 6px;
      }
      ul { margin: 0; padding-left: 18px; color: #334155; font-size: 14px; }
    }
    .applied-banner, .info-banner, .success-banner {
      display: flex; align-items: center; gap: 8px;
      padding: 12px; border-radius: 12px; font-size: 13px;
    }
    .applied-banner { background: #fef3c7; color: #92400e; }
    .info-banner { background: #e0f2fe; color: #0369a1; }
    .success-banner { background: #d1fae5; color: #065f46; }

    .side-card { border-radius: 18px; margin-bottom: 16px; }
    .avatar {
      width: 40px; height: 40px; border-radius: 50%;
      background: #2F6BFF; color: white;
      display: flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 14px;
    }
    .client-city { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #6b7280; margin: 0; }
    .client-city mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .contact-lock { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #9ca3af; margin: 8px 0 0; }
    .contact-lock mat-icon { font-size: 14px; width: 14px; height: 14px; }

    .escrow-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
    .escrow-row span { color: #6b7280; }
    .escrow-row .ok { color: #059669; }
    .tx-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 13px; color: #2F6BFF; text-decoration: none; }
    .tx-link mat-icon { font-size: 14px; width: 14px; height: 14px; }

    .meta-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #6b7280; padding: 6px 0; }
    .meta-row mat-icon { font-size: 16px; width: 16px; height: 16px; color: #9ca3af; }

    .chat-wrap {
      padding: 0;
      min-height: clamp(280px, 45vh, 520px);
      height: clamp(280px, 50vh, 560px);
      max-height: min(560px, 70dvh);
      overflow: hidden;
      border-radius: 0 0 12px 12px;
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

    .success-banner { display: flex; align-items: center; gap: 8px; padding: 12px; background: #ecfdf5; border-radius: 12px; color: #065f46; font-size: 14px; margin-bottom: 8px; }
    .deposit-alert { background: #fffbeb; border: 1px solid #fcd34d; border-radius: 12px; padding: 12px; margin-bottom: 12px; }
    .deposit-alert mat-icon { color: #d97706; }
    .deposit-alert strong { display: block; color: #92400e; margin-bottom: 4px; }
    .deposit-alert p { margin: 0; color: #92400e; font-size: 13px; }
    .employee-select { width: 100%; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 12px; margin-bottom: 10px; font-size: 14px; }

    @media (max-width: 960px) {
      .layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
      .action-card { position: static; }
      .hero { padding: 16px; }
      .hero h1 { font-size: 1.35rem; word-break: break-word; }
      .page { padding: 0; max-width: 100%; }
      .page-header { flex-wrap: wrap; gap: 8px; }
      .hero-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .stat-card { padding: 10px 12px; min-width: 0; }
      .stat-value { font-size: 16px; word-break: break-word; }
      .timeline-card { padding: 12px; margin-bottom: 16px; }
      .timeline { min-width: 320px; }
      .detail-row { grid-template-columns: 1fr; gap: 4px; }
      .proof-actions { flex-direction: column; align-items: stretch; }
      .full-width, button.full-width { width: 100%; }
      .section-card { margin-bottom: 14px; }
      .chat-wrap {
        min-height: 260px;
        height: min(55dvh, 420px);
        max-height: 55dvh;
      }
      .info-banner, .success-banner, .applied-banner {
        align-items: flex-start;
        line-height: 1.4;
      }
      .history-item { min-width: 0; }
      .history-item p, .history-item small { word-break: break-word; }
    }

    @media (max-width: 420px) {
      .hero-stats { grid-template-columns: 1fr 1fr; }
      .category-badge, .status-badge { font-size: 11px; }
    }

    /* Design system BlockTask */
    .page { padding: 0; }
    .hero {
      background:
        radial-gradient(520px 220px at 100% 0%, rgba(47, 107, 255, 0.34), transparent 62%),
        var(--bt-surface-strong);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 16px;
      box-shadow: var(--bt-shadow-hero);
    }
    .hero::before { display: none; }
    .hero-thumb { padding: 2px; border-radius: 18px; background: rgba(255, 255, 255, 0.16); }
    .category-badge, .status-badge, .priority-badge { padding: 2px 8px; border-radius: 6px; font-weight: 600; }
    .category-badge { background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.16); }
    .status-funded, .status-accepted, .status-in_progress { background: #EEF3FF; color: #1849D6; }
    .status-submitted { background: #FFFAEB; color: #B54708; }
    .status-completed { background: #ECFDF3; color: #067647; }
    .priority-badge { background: #FEF3F2; color: #B42318; }
    .hero h1 { font-size: 24px; font-weight: 650; letter-spacing: -0.025em; }
    .hero-desc { color: rgba(255, 255, 255, 0.74); font-size: 14px; }
    .hero-stats { gap: 0; margin-top: 18px; padding-top: 14px; border-top: 1px solid rgba(255, 255, 255, 0.1); }
    .stat-card, .stat-card.highlight { background: transparent; border: none; border-left: 1px solid rgba(255, 255, 255, 0.1); border-radius: 0; padding: 0 16px; }
    .stat-card:first-child { border-left: none; padding-left: 0; }
    .stat-label { font-size: 12px; font-weight: 500; text-transform: none; letter-spacing: 0; color: rgba(255, 255, 255, 0.62); }
    .stat-value { font-size: 18px; font-weight: 650; font-variant-numeric: tabular-nums; }
    .stat-hint { color: rgba(255, 255, 255, 0.6); }
    .timeline-card { border-color: var(--bt-border); border-radius: 14px; padding: 14px 16px; margin-bottom: 16px; box-shadow: var(--bt-shadow-xs); }
    .step:not(:last-child)::after { top: 12px; left: calc(50% + 14px); width: calc(100% - 28px); background: var(--bt-border); }
    .step.done:not(:last-child)::after { background: var(--bt-success); }
    .step-dot { width: 24px; height: 24px; background: #fff; border: 1.5px solid var(--bt-border-strong); color: var(--bt-subtle); font-size: 11px; }
    .step.done .step-dot { background: var(--bt-success); border-color: var(--bt-success); color: #fff; }
    .step.active .step-dot { background: #fff; border-color: var(--bt-blue); color: var(--bt-blue); box-shadow: 0 0 0 4px rgba(47, 107, 255, 0.14); }
    .escrow-main { margin-bottom: 16px; }

    @media (max-width: 640px) {
      .stat-card, .stat-card.highlight { padding: 8px 0; border-left: none; }
    }
  `]
})
export class ProviderMissionDetailComponent implements OnInit {
  missionId = '';
  mission: Mission | null = null;
  pageLoading = true;
  actionLoading = false;
  selectedFile: File | null = null;
  uploadedProofs: Array<{ id: string; title?: string; file_name?: string; proof_type: string }> = [];
  applyMessage = '';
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
  ) {}

  ngOnInit(): void {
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

  respondCancel(accept: boolean): void {
    let message = '';
    if (accept) {
      if (!confirm('Accepter l\'annulation ? Le client est remboursé et 20 % de votre caution sont retenus.')) return;
    } else {
      const answer = prompt('Refuser l\'annulation ? Un litige sera ouvert.\n\nExpliquez votre position (optionnel) :', '');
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
        if (!this.applyMessage) {
          this.applyMessage = `Bonjour, je suis disponible pour cette mission « ${m.title} ».`;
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
    return !!(this.mission?.pickup_latitude && this.mission?.pickup_longitude);
  }

  openInMaps(): void {
    const lat = this.mission?.pickup_latitude;
    const lng = this.mission?.pickup_longitude;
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

  applyToMission(): void {
    if (!this.mission?.can_apply) return;
    this.paymentMethodFlow.ensurePaymentMethod(this.dialog).subscribe({
      next: (ready) => {
        if (ready) this.submitApplication();
      },
    });
  }

  private submitApplication(): void {
    this.actionLoading = true;
    this.missionService.applyToMission(this.missionId, this.applyMessage.trim()).subscribe({
      next: () => {
        this.actionLoading = false;
        if (this.mission) {
          this.mission.is_applied = true;
          this.mission.can_apply = false;
        }
        this.snackBar.open('Candidature envoyée !', 'Fermer', { duration: 4000 });
      },
      error: (e) => {
        this.actionLoading = false;
        this.snackBar.open(e.error?.error || 'Erreur candidature', 'Fermer', { duration: 5000 });
      },
    });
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

  providerCancelMission(): void {
    const ok = confirm(
      'Abandonner cette mission en cours ?\n\n'
      + 'Les fonds seront remboursés au client et votre caution sera confisquée.',
    );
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

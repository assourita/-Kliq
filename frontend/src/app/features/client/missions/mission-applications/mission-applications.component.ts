import { Component, OnInit, Input, Output, EventEmitter, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { AuthService } from '../../../../core/services/auth.service';
import { MissionService } from '../../../../core/services/mission.service';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { VerifiedBadgeComponent } from '../../../../shared/components/verified-badge/verified-badge.component';

interface Application {
  id: string;
  mission: {
    id: string;
    title: string;
    budget: number;
    currency: string;
  };
  provider: {
    id: string;
    first_name: string;
    last_name: string;
    profile_picture?: string;
    reputation_score?: number;
    completed_missions?: number;
    level?: string;
    bio?: string;
    city?: string;
    country?: string;
    phone_number?: string;
    skills?: string[];
    is_available?: boolean;
    identity_verified?: boolean;
    /** Badge « Vérifié » calculé par le serveur. */
    verified_badge?: boolean;
  };
  message: string;
  proposed_price?: number;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

@Component({
  selector: 'app-mission-applications',
  standalone: true,
  imports: [VerifiedBadgeComponent, 
    CommonModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatSnackBarModule, MatDialogModule,
    MatDividerModule, MatProgressBarModule
  ],
  template: `
    <div class="applications-container">
      <div class="header">
        <h2><mat-icon>people</mat-icon> {{ missionId ? 'Candidatures reçues' : 'Candidatures en attente' }}</h2>
        <span class="badge" *ngIf="applications.length > 0">{{ applications.length }}</span>
      </div>

      <div class="empty-state" *ngIf="applications.length === 0 && !loading">
        <mat-icon>inbox</mat-icon>
        <p>Aucune candidature pour le moment</p>
        <span class="hint">Les prestataires intéressés apparaîtront ici</span>
      </div>

      <div class="loading" *ngIf="loading">
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      </div>

      <div class="applications-list" *ngIf="!loading && applications.length > 0">
        <mat-card class="application-card" *ngFor="let app of applications">
          <div class="provider-header">
            <div class="provider-info">
              <div class="avatar">
                <img *ngIf="app.provider.profile_picture" [src]="app.provider.profile_picture" alt="">
                <span *ngIf="!app.provider.profile_picture">
                  {{ (app.provider.first_name[0] || '') + (app.provider.last_name[0] || '') }}
                </span>
              </div>
              <div class="provider-details">
                <h4>{{ app.provider.first_name }} {{ app.provider.last_name }}</h4>
                <div class="badges">
                  <bt-verified-badge [show]="app.provider.verified_badge"></bt-verified-badge>
                  <span class="badge-verified" *ngIf="app.provider.identity_verified">
                    <mat-icon>verified_user</mat-icon> Identité vérifiée
                  </span>
                  <span class="badge-reputation" *ngIf="app.provider.reputation_score">
                    <mat-icon>star</mat-icon> {{ app.provider.reputation_score | number:'1.1-1' }}
                  </span>
                  <span class="badge-missions" *ngIf="app.provider.completed_missions">
                    {{ app.provider.completed_missions }} missions
                  </span>
                </div>
              </div>
            </div>
            <div class="price-block">
              <span class="label">Budget mission</span>
              <span class="value">{{ (app.mission.budget || app.proposed_price) | number }} {{ app.mission.currency || 'XOF' }}</span>
              <span class="price-hint">Prix fixé par vous</span>
            </div>
          </div>

          <mat-divider></mat-divider>

          <div class="application-content">
            <p class="mission-ref">Pour: <strong>{{ app.mission.title }}</strong></p>
            <div class="message-box">
              <mat-icon>format_quote</mat-icon>
              <p>{{ app.message }}</p>
            </div>
            <p class="date">Postulé le {{ app.created_at | date:'dd MMM yyyy à HH:mm' }}</p>
          </div>

          <mat-card-actions class="actions">
            <button mat-button color="primary" (click)="viewProviderProfile(app)">
              <mat-icon>person</mat-icon> Voir profil
            </button>
            <div class="action-buttons" *ngIf="app.status === 'pending'">
              <button mat-stroked-button color="warn" (click)="rejectApplication(app)" [disabled]="processing === app.id">
                <mat-icon *ngIf="processing !== app.id">close</mat-icon>
                <span *ngIf="processing === app.id">...</span>
                Refuser
              </button>
              <button mat-raised-button color="primary" (click)="acceptApplication(app)" [disabled]="processing === app.id">
                <mat-icon *ngIf="processing !== app.id">check</mat-icon>
                <span *ngIf="processing === app.id">...</span>
                Accepter
              </button>
            </div>
            <div class="status-pill" *ngIf="app.status !== 'pending'">
              {{ app.status === 'accepted' ? 'Acceptée' : app.status === 'rejected' ? 'Refusée' : app.status }}
            </div>
          </mat-card-actions>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .applications-container {
      padding: 0;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      overflow-x: hidden;

      .header {
        display: flex; align-items: center; gap: 12px; margin-bottom: 16px; flex-wrap: wrap;
        h2 {
          margin: 0; display: flex; align-items: center; gap: 8px;
          font-size: 18px; font-weight: 650; color: #0f172a;
          mat-icon { color: #2F6BFF; }
        }
        .badge {
          background: #ef4444; color: #fff; font-size: 12px; font-weight: 600;
          padding: 2px 10px; border-radius: 18px;
        }
      }
    }

    .empty-state {
      text-align: center; padding: 32px 16px; color: #9ca3af;
      mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 12px; }
      p { margin: 0 0 8px; font-size: 16px; }
      .hint { font-size: 13px; }
    }

    .applications-list {
      display: flex; flex-direction: column; gap: 12px;
      width: 100%;
      min-width: 0;
    }

    .application-card {
      border-radius: 14px;
      border: 1px solid #E6E8EE;
      overflow: hidden;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;

      .provider-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        padding: 14px 16px;
        flex-wrap: wrap;

        .provider-info {
          display: flex; align-items: flex-start; gap: 12px; min-width: 0; flex: 1 1 220px;

          .avatar {
            width: 48px; height: 48px; border-radius: 50%; flex-shrink: 0;
            background: linear-gradient(135deg, #163FB0, #2F6BFF);
            display: flex; align-items: center; justify-content: center;
            color: #fff; font-weight: 600; overflow: hidden;
            img { width: 100%; height: 100%; object-fit: cover; }
          }

          .provider-details {
            min-width: 0;
            h4 {
              margin: 0 0 6px; font-size: 15px; font-weight: 650; color: #0f172a;
              overflow-wrap: anywhere;
            }
            .badges {
              display: flex; flex-wrap: wrap; gap: 6px;
              .badge-verified, .badge-reputation, .badge-missions {
                display: inline-flex; align-items: center; gap: 4px;
                padding: 2px 8px; border-radius: 14px; font-size: 11px; font-weight: 600;
                mat-icon { font-size: 14px; width: 14px; height: 14px; }
              }
              .badge-verified { background: #d1fae5; color: #065f46; }
              .badge-reputation { background: #fef3c7; color: #92400e; }
              .badge-missions { background: #f1f5f9; color: #334155; }
            }
          }
        }

        .price-block {
          text-align: right;
          flex: 0 0 auto;
          .label { display: block; font-size: 11px; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.04em; }
          .value { font-size: 16px; font-weight: 700; color: #2F6BFF; display: block; }
          .price-hint { font-size: 10px; color: #6b7280; }
        }
      }

      .application-content {
        padding: 12px 16px 14px;
        .mission-ref {
          margin: 0 0 10px; font-size: 13px; color: #6b7280;
          strong { color: #0f172a; overflow-wrap: anywhere; }
        }
        .message-box {
          display: flex; gap: 10px;
          background: #F7F8FA; padding: 10px 12px; border-radius: 12px;
          min-width: 0;
          mat-icon { color: #94a3b8; flex-shrink: 0; }
          p {
            margin: 0; font-size: 13px; line-height: 1.45; color: #334155; font-style: italic;
            overflow-wrap: anywhere; word-break: break-word;
          }
        }
        .date { margin: 10px 0 0; font-size: 12px; color: #94a3b8; }
      }

      .actions {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        border-top: 1px solid #f1f5f9;
        align-items: center;
        flex-wrap: wrap;

        .action-buttons {
          display: flex; gap: 8px; flex-wrap: wrap; margin-left: auto;
          button { white-space: nowrap; }
        }
        .status-pill {
          font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 18px;
          background: #e5e7eb; color: #374151; margin-left: auto;
        }
      }
    }

    @media (max-width: 640px) {
      .applications-container {
        padding: 0;
      }

      .application-card {
        .provider-header {
          flex-direction: column;
          align-items: stretch;

          .provider-info {
            flex: 1 1 auto;
          }

          .price-block {
            text-align: left;
            padding-top: 4px;
            border-top: 1px dashed #E6E8EE;
            width: 100%;
            .value { font-size: 18px; }
          }
        }

        .actions {
          flex-direction: column;
          align-items: stretch;

          > button {
            width: 100%;
            justify-content: center;
          }

          .action-buttons {
            margin-left: 0;
            width: 100%;

            button {
              flex: 1 1 0;
              min-width: 0;
            }
          }

          .status-pill {
            margin-left: 0;
            text-align: center;
          }
        }
      }
    }
  `]
})
export class MissionApplicationsComponent implements OnInit {
  @Input() missionId?: string;
  @Output() applicationAccepted = new EventEmitter<void>();
  
  private apiUrl = environment.apiUrl;
  applications: Application[] = [];
  loading = true;
  processing: string | null = null;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private missionService: MissionService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  private h(): HttpHeaders {
    const token = this.authService.getToken();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadApplications(): void {
    this.loading = true;
    const request$ = this.missionId
      ? this.http.get<any>(`${this.apiUrl}/missions/${this.missionId}/applications/`, { headers: this.h() })
      : this.missionService.getMyApplications();

    request$.subscribe({
      next: (res) => {
        const list = (Array.isArray(res) ? res : res?.results ?? []) as any[];
        const mapped = list.map(a => this.normalizeApplication(a));
        this.applications = this.missionId
          ? mapped
          : mapped.filter(a => a.status === 'pending');
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Erreur chargement candidatures', 'Fermer', { duration: 3000 });
      },
    });
  }

  private normalizeApplication(raw: any): Application {
    const mission = typeof raw.mission === 'object' && raw.mission?.title
      ? raw.mission
      : {
          id: String(raw.mission),
          title: raw.mission_title || 'Mission',
          budget: Number(raw.mission_budget || 0),
          currency: raw.mission_currency || 'XOF',
        };
    return {
      id: raw.id,
      mission,
      provider: raw.provider,
      message: raw.message || '',
      proposed_price: raw.proposed_price != null ? Number(raw.proposed_price) : undefined,
      status: raw.status,
      created_at: raw.created_at,
    };
  }

  acceptApplication(app: Application): void {
    this.processing = app.id;
    const missionId = app.mission.id;
    this.missionService.acceptApplication(missionId, app.id).subscribe({
      next: () => {
        this.processing = null;
        this.snackBar.open('Candidature acceptée ! Le prestataire est assigné.', 'Fermer', { 
          duration: 4000,
          panelClass: ['snack-success']
        });
        this.applicationAccepted.emit();
        this.loadApplications();
      },
      error: (err) => {
        this.processing = null;
        const msg = err.error?.error || 'Erreur lors de l\'acceptation';
        this.snackBar.open(msg, 'Fermer', { duration: 4000 });
      }
    });
  }

  rejectApplication(app: Application): void {
    this.processing = app.id;
    this.http.post(`${this.apiUrl}/missions/applications/${app.id}/reject/`, {}, { headers: this.h() }).subscribe({
      next: () => {
        this.processing = null;
        this.snackBar.open('Candidature refusée', 'Fermer', { duration: 3000 });
        this.loadApplications();
      },
      error: (err) => {
        this.processing = null;
        const msg = err.error?.error || 'Erreur lors du refus';
        this.snackBar.open(msg, 'Fermer', { duration: 4000 });
      }
    });
  }

  viewProviderProfile(app: Application): void {
    this.dialog.open(ProviderProfileDialogComponent, {
      width: '480px',
      data: app.provider,
    });
  }
}

@Component({
  selector: 'app-provider-profile-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatChipsModule],
  template: `
    <h2 mat-dialog-title>Profil prestataire</h2>
    <mat-dialog-content>
      <div class="profile-head">
        <div class="avatar">
          <img *ngIf="data.profile_picture" [src]="data.profile_picture" alt="" />
          <span *ngIf="!data.profile_picture">{{ data.first_name[0] }}{{ data.last_name[0] }}</span>
        </div>
        <div>
          <h3>{{ data.first_name }} {{ data.last_name }}</h3>
          <p class="loc" *ngIf="data.city">{{ data.city }}<span *ngIf="data.country">, {{ data.country }}</span></p>
          <div class="stats">
            <span *ngIf="data.reputation_score != null"><mat-icon>star</mat-icon> {{ data.reputation_score | number:'1.1-1' }}/100</span>
            <span *ngIf="data.completed_missions != null">{{ data.completed_missions }} missions</span>
            <span *ngIf="data.level" class="level">{{ data.level }}</span>
          </div>
        </div>
      </div>
      <p class="bio" *ngIf="data.bio">{{ data.bio }}</p>
      <mat-chip-set *ngIf="data.skills?.length">
        <mat-chip *ngFor="let skill of data.skills">{{ skill }}</mat-chip>
      </mat-chip-set>
      <p class="contact-note">
        <mat-icon>lock</mat-icon>
        Coordonnées masquées jusqu'à l'acceptation et la confirmation des paiements des deux parties.
      </p>
      <p class="avail" [class.on]="data.is_available">
        <mat-icon>{{ data.is_available ? 'check_circle' : 'cancel' }}</mat-icon>
        {{ data.is_available ? 'Disponible' : 'Indisponible' }}
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Fermer</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .profile-head { display: flex; gap: 16px; margin-bottom: 16px; }
    .avatar {
      width: 72px; height: 72px; border-radius: 50%; overflow: hidden;
      background: #2F6BFF;
      display: flex; align-items: center; justify-content: center;
      color: #fff; font-weight: 700; font-size: 22px; flex-shrink: 0;
      img { width: 100%; height: 100%; object-fit: cover; }
    }
    h3 { margin: 0 0 4px; font-size: 18px; }
    .loc { margin: 0 0 8px; color: #6b7280; font-size: 13px; }
    .stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 13px; color: #374151;
      span { display: inline-flex; align-items: center; gap: 4px; }
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #f59e0b; }
      .level { text-transform: capitalize; background: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 12px; }
    }
    .bio { font-size: 14px; color: #4b5563; line-height: 1.5; margin: 0 0 12px; }
    .contact-note { display: flex; align-items: flex-start; gap: 6px; font-size: 12px; color: #6b7280;
      margin: 12px 0 0; padding: 10px; background: #f3f4f6; border-radius: 12px; line-height: 1.4;
      mat-icon { font-size: 16px; width: 16px; height: 16px; flex-shrink: 0; margin-top: 1px; }
    }
    .avail { display: flex; align-items: center; gap: 6px; font-size: 13px; margin: 8px 0 0; color: #9ca3af;
      &.on { color: #059669; }
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }
  `]
})
export class ProviderProfileDialogComponent {
  constructor(@Inject(MAT_DIALOG_DATA) public data: Application['provider']) {}
}

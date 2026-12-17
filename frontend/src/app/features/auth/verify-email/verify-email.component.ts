import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { AuthService } from '../../../core/services/auth.service';
import { BrandMarkComponent } from '../../../shared/components/brand/brand-mark.component';
import { AuthAsideComponent } from '../../../shared/components/auth-aside/auth-aside.component';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [
    CommonModule, RouterModule, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatProgressSpinnerModule, MatSnackBarModule,
    BrandMarkComponent, AuthAsideComponent,
  ],
  template: `
    <div class="au">
      <main class="au-main">
        <div class="au-top">
          <a class="au-brand" routerLink="/"><bt-brand-mark [size]="28"></bt-brand-mark><span>BlockTask</span></a>
          <a class="au-back" routerLink="/login"><mat-icon>arrow_back</mat-icon> Connexion</a>
        </div>

        <div class="au-body">
          <div class="au-card">
            <span class="au-badge"><mat-icon>mark_email_read</mat-icon></span>
            <ng-container *ngIf="verifying">
              <h1 class="au-title">Vérification en cours…</h1>
              <div class="bt-skeleton" style="height: 42px; margin-top: 28px; border-radius: 10px"></div>
            </ng-container>

            <ng-container *ngIf="verified">
              <h1 class="au-title">Email confirmé</h1>
              <div class="au-alert au-alert--success">
                <mat-icon>check_circle</mat-icon>
                <span>Votre compte est activé. Vous pouvez vous connecter.</span>
              </div>
              <div class="au-form">
                <a class="au-submit" routerLink="/login" style="text-decoration: none">Se connecter</a>
              </div>
            </ng-container>

            <ng-container *ngIf="verifyFailed">
              <h1 class="au-title">Lien non valide</h1>
              <div class="au-alert au-alert--danger">
                <mat-icon>error_outline</mat-icon>
                <span><strong>{{ verifyError }}</strong> — renvoyez un nouvel email de vérification ci-dessous.</span>
              </div>
            </ng-container>

            <ng-container *ngIf="!verifying && !verified">
              <ng-container *ngIf="!verifyFailed">
                <h1 class="au-title">Vérifiez votre email</h1>
                <p class="au-sub">
                  Un lien de confirmation a été envoyé<ng-container *ngIf="email"> à <strong>{{ email }}</strong></ng-container>.
                  Cliquez dessus pour activer votre compte.
                </p>
                <div class="au-alert au-alert--info">
                  <mat-icon>mail_outline</mat-icon>
                  <span>Vous ne le trouvez pas ? Vérifiez vos courriers indésirables ou renvoyez l'email.</span>
                </div>
              </ng-container>

              <form [formGroup]="form" (ngSubmit)="resend()" class="au-form" novalidate>
                <div class="au-field">
                  <label class="au-label" for="ve-email">Adresse email</label>
                  <input id="ve-email" class="au-input" formControlName="email" type="email" placeholder="vous@exemple.com" autocomplete="email" />
                </div>
                <button type="submit" class="au-secondary" [disabled]="form.invalid || resending">
                  <mat-spinner diameter="16" *ngIf="resending"></mat-spinner>
                  {{ resending ? 'Envoi…' : 'Renvoyer l’email de vérification' }}
                </button>
              </form>
            </ng-container>

            <p class="au-switch">Déjà vérifié ? <a routerLink="/login">Se connecter</a></p>
          </div>
        </div>

        <div class="au-foot">
          <span>&copy; 2026 BlockTask</span>
          <a routerLink="/help">Besoin d'aide ?</a>
        </div>
      </main>

      <bt-auth-aside
        eyebrow="Activation"
        image="assets/images/landing/scene-home.jpg"
        title="Activez votre compte pour publier ou accepter des missions."
        lead="La vérification email protège votre espace et sécurise vos paiements.">
      </bt-auth-aside>
    </div>
  `,
  styles: [`:host { display: block; }`],
})
export class VerifyEmailComponent implements OnInit {
  email = '';
  verifying = false;
  verified = false;
  verifyFailed = false;
  verifyError = '';
  resending = false;
  form: FormGroup;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private auth: AuthService,
    private snackBar: MatSnackBar,
  ) {
    this.form = this.fb.group({ email: ['', [Validators.required, Validators.email]] });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.email = params['email'] || '';
      if (this.email) this.form.patchValue({ email: this.email });
      const uid = params['uid'];
      const token = params['token'];
      if (uid && token) this.confirm(uid, token);
    });
  }

  confirm(uid: string, token: string): void {
    this.verifying = true;
    this.auth.verifyEmail(uid, token).subscribe({
      next: () => {
        this.verifying = false;
        this.verified = true;
      },
      error: (err) => {
        this.verifying = false;
        this.verifyFailed = true;
        this.verifyError = err.error?.error || err.error?.detail || 'Lien invalide ou expiré';
      },
    });
  }

  resend(): void {
    if (this.form.invalid) return;
    this.resending = true;
    this.auth.resendVerificationEmail(this.form.value.email).subscribe({
      next: () => {
        this.resending = false;
        this.snackBar.open('Email de vérification renvoyé.', 'Fermer', { duration: 5000 });
      },
      error: () => {
        this.resending = false;
        this.snackBar.open('Impossible d\'envoyer l\'email.', 'Fermer', { duration: 5000 });
      },
    });
  }
}

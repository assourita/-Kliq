import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { AuthService } from '../../../core/services/auth.service';
import { GoogleSignInButtonComponent } from '../../../shared/components/google-sign-in/google-sign-in.component';
import { LogoPreviewDialogComponent } from '../../landing/logo-preview-dialog/logo-preview-dialog.component';
import { BrandMarkComponent } from '../../../shared/components/brand/brand-mark.component';
import { AuthAsideComponent } from '../../../shared/components/auth-aside/auth-aside.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    GoogleSignInButtonComponent,
    BrandMarkComponent,
    AuthAsideComponent,
  ],
  template: `
    <div class="au">
      <main class="au-main">
        <div class="au-top">
          <a class="au-brand" routerLink="/"><bt-brand-mark [size]="28"></bt-brand-mark><span>BlockTask</span></a>
          <a class="au-back" routerLink="/"><mat-icon>arrow_back</mat-icon> Retour au site</a>
        </div>

        <div class="au-body">
          <div class="au-card">
            <span class="au-badge"><mat-icon>waving_hand</mat-icon></span>
            <h1 class="au-title">Bon retour !</h1>
            <p class="au-sub">Accédez à votre espace client, prestataire ou entreprise.</p>

            <div *ngIf="sessionExpired" class="au-alert au-alert--warning">
              <mat-icon>schedule</mat-icon>
              <span>Votre session a expiré. Reconnectez-vous pour continuer.</span>
            </div>

            <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="au-form" novalidate>
              <div class="au-field">
                <label class="au-label" for="login-email">Adresse email</label>
                <div class="au-control">
                  <mat-icon>mail</mat-icon>
                  <input id="login-email" class="au-input" formControlName="email" type="email" placeholder="vous@exemple.com" autocomplete="email"
                         [class.is-invalid]="invalid('email')" />
                </div>
                <span class="au-error" *ngIf="invalid('email') && loginForm.get('email')?.hasError('required')">L'email est requis.</span>
                <span class="au-error" *ngIf="invalid('email') && loginForm.get('email')?.hasError('email')">Format d'email invalide.</span>
              </div>

              <div class="au-field">
                <label class="au-label" for="login-password">
                  Mot de passe
                  <a routerLink="/forgot-password">Mot de passe oublié ?</a>
                </label>
                <div class="au-control">
                  <mat-icon>lock</mat-icon>
                  <input id="login-password" class="au-input" formControlName="password" [type]="hidePassword ? 'password' : 'text'"
                         autocomplete="current-password" [class.is-invalid]="invalid('password')" />
                  <button type="button" class="au-eye" (click)="hidePassword = !hidePassword"
                          [attr.aria-label]="hidePassword ? 'Afficher le mot de passe' : 'Masquer le mot de passe'">
                    <mat-icon>{{ hidePassword ? 'visibility' : 'visibility_off' }}</mat-icon>
                  </button>
                </div>
                <span class="au-error" *ngIf="invalid('password')">Le mot de passe est requis.</span>
              </div>

              <div class="au-field" *ngIf="needs2fa">
                <label class="au-label" for="login-otp">Code de vérification (2FA)</label>
                <input id="login-otp" class="au-input" formControlName="otp" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code" />
                <span class="au-hint">Saisissez le code à 6 chiffres de votre application d'authentification.</span>
              </div>

              <button type="submit" class="au-submit" [disabled]="loginForm.invalid || isLoading">
                <mat-spinner diameter="18" *ngIf="isLoading"></mat-spinner>
                {{ isLoading ? 'Connexion…' : 'Se connecter' }}
              </button>
            </form>

            <div class="au-divider">ou</div>
            <app-google-sign-in text="signin_with" (credential)="onGoogleCredential($event)"></app-google-sign-in>

            <p class="au-switch">Pas encore de compte ? <a routerLink="/register">Créer un compte</a></p>
          </div>
          <ul class="au-trust" aria-label="Garanties BlockTask">
            <li *ngIf="!paymentDirect"><mat-icon>lock</mat-icon>Paiement sous escrow</li>
            <li *ngIf="paymentDirect"><mat-icon>handshake</mat-icon>Paiement direct, sans commission</li>
            <li><mat-icon>verified_user</mat-icon>Prestataires vérifiés</li>
            <li><mat-icon>support_agent</mat-icon>Support local</li>
          </ul>
        </div>

        <div class="au-foot">
          <span>&copy; 2026 BlockTask</span>
          <a routerLink="/help">Besoin d'aide ?</a>
        </div>
      </main>

      <bt-auth-aside
        eyebrow="Connexion"
        title="Le paiement reste bloqué jusqu’à votre validation."
        lead="Retrouvez vos missions, suivis GPS et paiements protégés dans un seul espace.">
      </bt-auth-aside>
    </div>
  `,
  styles: [`:host { display: block; }`]
})
export class LoginComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  loginForm: FormGroup;
  hidePassword = true;
  isLoading = false;
  needs2fa = false;
  sessionExpired = false;
  returnUrl: string | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
      otp: [''],
    });
  }

  invalid(name: string): boolean {
    const control = this.loginForm.get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  openLogoPreview(): void {
    this.dialog.open(LogoPreviewDialogComponent, {
      data: { src: 'assets/images/logo-blocktask-header-blue.png', title: 'BlockTask' },
      maxWidth: '95vw',
      autoFocus: false,
      panelClass: 'logo-preview-dialog',
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.sessionExpired = params['message'] === 'session_expired';
      if (params['returnUrl']) {
        this.returnUrl = params['returnUrl'];
      }
      if (params['email'] && !this.loginForm.value.email) {
        this.loginForm.patchValue({ email: params['email'] });
      }
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) return;

    this.isLoading = true;
    const { email, password, otp } = this.loginForm.value;

    this.authService.login({ email, password, otp: otp || undefined }).subscribe({
      next: () => {
        this.isLoading = false;
        this.snackBar.open('Connexion réussie !', 'Fermer', { duration: 3000 });
        if (this.returnUrl && this.returnUrl !== '/') {
          this.router.navigate([this.returnUrl]);
        } else {
          this.authService.navigateAfterAuth();
        }
      },
      error: (error) => {
        this.isLoading = false;
        if (error.status === 401 && error.error?.code === '2fa_required') {
          this.needs2fa = true;
          this.loginForm.get('otp')?.setValidators([Validators.required, Validators.minLength(6)]);
          this.loginForm.get('otp')?.updateValueAndValidity();
          this.snackBar.open('Saisissez le code de votre application d\'authentification.', 'Fermer', { duration: 5000 });
          return;
        }
        if (error.status === 403 && error.error?.code === 'email_not_verified') {
          this.snackBar.open('Vérifiez votre email avant de vous connecter.', 'Fermer', { duration: 6000 });
          this.router.navigate(['/verify-email'], {
            queryParams: { email: error.error?.email || this.loginForm.value.email },
          });
          return;
        }
        this.snackBar.open(
          error.error?.detail || error.error?.message || 'Erreur de connexion',
          'Fermer',
          { duration: 5000 }
        );
      }
    });
  }

  onGoogleCredential(idToken: string): void {
    this.isLoading = true;
    this.authService.loginWithGoogle(idToken).subscribe({
      next: () => {
        this.isLoading = false;
        this.snackBar.open('Connexion Google réussie', 'Fermer', { duration: 3000 });
        if (this.returnUrl && this.returnUrl !== '/') {
          this.router.navigate([this.returnUrl]);
        } else {
          this.authService.navigateAfterAuth();
        }
      },
      error: (error) => {
        this.isLoading = false;
        const msg =
          error.error?.error ||
          error.error?.detail ||
          error.message ||
          'Connexion Google impossible';
        this.snackBar.open(msg, 'Fermer', { duration: 7000 });
      },
    });
  }
}

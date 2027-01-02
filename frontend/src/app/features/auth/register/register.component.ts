import { Component, OnInit, inject } from '@angular/core';
import { MarketService } from '../../../core/services/market.service';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatStepperModule } from '@angular/material/stepper';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { AuthService } from '../../../core/services/auth.service';
import { GoogleSignInButtonComponent } from '../../../shared/components/google-sign-in/google-sign-in.component';
import { LogoPreviewDialogComponent } from '../../landing/logo-preview-dialog/logo-preview-dialog.component';
import { BrandMarkComponent } from '../../../shared/components/brand/brand-mark.component';
import { AuthAsideComponent } from '../../../shared/components/auth-aside/auth-aside.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatStepperModule,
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
          <a class="au-brand" routerLink="/"><bt-brand-mark [size]="28"></bt-brand-mark><span>Kliq</span></a>
          <a class="au-back" routerLink="/"><mat-icon>arrow_back</mat-icon> Retour au site</a>
        </div>

        <div class="au-body">
          <div class="au-card au-card--wide">
            <span class="au-badge"><mat-icon>rocket_launch</mat-icon></span>
            <h1 class="au-title">Créer un compte</h1>
            <p class="au-sub">Gratuit. Vous ne payez qu'à la publication d'une mission.</p>

            <div class="au-form">
              <div class="au-field" [formGroup]="accountTypeForm">
                <span class="au-label">Type de compte</span>
                <div class="au-roles" role="radiogroup" aria-label="Type de compte">
                  <button type="button" class="au-role" role="radio" *ngFor="let r of roles"
                          [class.is-active]="accountTypeForm.get('user_type')?.value === r.id"
                          [attr.aria-checked]="accountTypeForm.get('user_type')?.value === r.id"
                          (click)="selectAccountType(r.id)">
                    <span class="au-role__icon"><mat-icon>{{ r.icon }}</mat-icon></span>
                    <mat-icon class="au-role__check">check_circle</mat-icon>
                    <span>
                      <strong>{{ r.label }}</strong>
                      <small>{{ r.hint }}</small>
                    </span>
                  </button>
                </div>
                <span class="au-error" *ngIf="submitted && accountTypeForm.invalid">Choisissez un type de compte.</span>
              </div>

              <form [formGroup]="personalInfoForm" class="au-form" style="margin-top: 0" novalidate>
                <div class="au-row">
                  <div class="au-field">
                    <label class="au-label" for="reg-first">Prénom</label>
                    <input id="reg-first" class="au-input" formControlName="first_name" placeholder="Amadou" autocomplete="given-name"
                           [class.is-invalid]="invalid(personalInfoForm, 'first_name')" />
                  </div>
                  <div class="au-field">
                    <label class="au-label" for="reg-last">Nom</label>
                    <input id="reg-last" class="au-input" formControlName="last_name" placeholder="Diallo" autocomplete="family-name"
                           [class.is-invalid]="invalid(personalInfoForm, 'last_name')" />
                  </div>
                </div>

                <div class="au-field">
                  <label class="au-label" for="reg-source">Comment nous avez-vous connus ? <span class="au-hint">facultatif</span></label>
                  <select id="reg-source" class="au-input" formControlName="acquisition_source">
                    <option value="">Choisir</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="friend">Un proche</option>
                    <option value="facebook">Facebook</option>
                    <option value="tiktok">TikTok</option>
                    <option value="radio">Radio</option>
                    <option value="agent">Un agent Kliq</option>
                    <option value="other">Autre</option>
                  </select>
                </div>

                <div class="au-row">
                  <div class="au-field">
                    <label class="au-label" for="reg-username">Nom d'utilisateur</label>
                    <input id="reg-username" class="au-input" formControlName="username" placeholder="amadou.diallo" autocomplete="username"
                           [class.is-invalid]="invalid(personalInfoForm, 'username')" />
                  </div>
                  <div class="au-field">
                    <label class="au-label" for="reg-phone">Téléphone <span class="au-hint">facultatif</span></label>
                    <input id="reg-phone" class="au-input" formControlName="phone_number" placeholder="+223 70 00 00 00" autocomplete="tel" inputmode="tel" />
                  </div>
                </div>

                <div class="au-field">
                  <label class="au-label" for="reg-email">Adresse email</label>
                  <div class="au-control">
                    <mat-icon>mail</mat-icon>
                    <input id="reg-email" class="au-input" formControlName="email" type="email" placeholder="vous@exemple.com" autocomplete="email"
                           [class.is-invalid]="invalid(personalInfoForm, 'email')" />
                  </div>
                  <span class="au-error" *ngIf="invalid(personalInfoForm, 'email')">Saisissez une adresse email valide.</span>
                </div>
              </form>

              <form [formGroup]="securityForm" class="au-form" style="margin-top: 0" novalidate (ngSubmit)="submit()">
                <div class="au-row">
                  <div class="au-field">
                    <label class="au-label" for="reg-password">Mot de passe</label>
                    <div class="au-control">
                      <input id="reg-password" class="au-input" formControlName="password" [type]="hidePassword ? 'password' : 'text'"
                             autocomplete="new-password" [class.is-invalid]="invalid(securityForm, 'password')" />
                      <button type="button" class="au-eye" (click)="hidePassword = !hidePassword"
                              [attr.aria-label]="hidePassword ? 'Afficher le mot de passe' : 'Masquer le mot de passe'">
                        <mat-icon>{{ hidePassword ? 'visibility' : 'visibility_off' }}</mat-icon>
                      </button>
                    </div>
                  </div>
                  <div class="au-field">
                    <label class="au-label" for="reg-confirm">Confirmation</label>
                    <input id="reg-confirm" class="au-input" formControlName="password_confirm" [type]="hidePassword ? 'password' : 'text'"
                           autocomplete="new-password" [class.is-invalid]="mismatch" />
                  </div>
                </div>
                <div class="au-strength" *ngIf="securityForm.get('password')?.value" [attr.data-level]="passwordStrength.level">
                  <div class="au-strength__bars"><i></i><i></i><i></i><i></i></div>
                  <span>{{ passwordStrength.label }}</span>
                </div>
                <span class="au-hint" *ngIf="!securityForm.get('password')?.value">8 caractères minimum, idéalement avec chiffres et majuscules.</span>
                <span class="au-error" *ngIf="invalid(securityForm, 'password')">Le mot de passe doit contenir au moins 8 caractères.</span>
                <span class="au-error" *ngIf="mismatch">Les mots de passe ne correspondent pas.</span>

                <button type="submit" class="au-submit" [disabled]="isLoading">
                  <mat-spinner diameter="18" *ngIf="isLoading"></mat-spinner>
                  {{ isLoading ? 'Création du compte…' : 'Créer mon compte' }}
                </button>
                <p class="au-legal">Votre compte est activé immédiatement : vous pourrez vous connecter juste après.</p>
              </form>
            </div>

            <div class="au-divider">ou</div>
            <app-google-sign-in text="signup_with" (credential)="onGoogleCredential($event)"></app-google-sign-in>

            <p class="au-switch">Déjà inscrit ? <a routerLink="/login">Se connecter</a></p>
          </div>
          <ul class="au-trust" aria-label="Garanties Kliq">
            <li *ngIf="!paymentDirect"><mat-icon>lock</mat-icon>Paiement sous escrow</li>
            <li *ngIf="paymentDirect"><mat-icon>handshake</mat-icon>Paiement direct, sans commission</li>
            <li><mat-icon>verified_user</mat-icon>Prestataires vérifiés</li>
            <li><mat-icon>support_agent</mat-icon>Support local</li>
          </ul>
        </div>

        <div class="au-foot">
          <span>&copy; 2026 Kliq</span>
          <a routerLink="/help">Besoin d'aide ?</a>
        </div>
      </main>

      <bt-auth-aside
        eyebrow="Inscription"
        image="assets/images/landing/scene-repair.jpg"
        title="Rejoignez le réseau de confiance Kliq."
        lead="Clients, prestataires et entreprises travaillent ensemble avec un paiement protégé et un suivi transparent de chaque mission.">
      </bt-auth-aside>
    </div>
  `,
  styles: [`:host { display: block; }`]
})
export class RegisterComponent implements OnInit {
  /** Paiement direct (PAYMENT_MODE=direct) : ni escrow ni caution. */
  paymentDirect = false;
  private paymentModeSub = inject(MarketService).isDirectPayment().subscribe((d) => (this.paymentDirect = d));
  accountTypeForm: FormGroup;
  personalInfoForm: FormGroup;
  securityForm: FormGroup;
  hidePassword = true;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
  ) {
    this.accountTypeForm = this.fb.group({
      user_type: ['', Validators.required]
    });

    this.personalInfoForm = this.fb.group({
      first_name: ['', Validators.required],
      last_name: ['', Validators.required],
      username: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone_number: [''],
      acquisition_source: ['']
    });

    this.securityForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirm: ['', Validators.required]
    }, { validators: this.passwordMatchValidator });
  }

  submitted = false;

  readonly roles = [
    { id: 'client', label: 'Client', hint: 'Je délègue des missions', icon: 'storefront' },
    { id: 'provider', label: 'Prestataire', hint: 'Je réalise des missions', icon: 'handyman' },
    { id: 'enterprise', label: 'Entreprise', hint: 'Je pilote une équipe', icon: 'apartment' },
  ];

  get passwordStrength(): { level: number; label: string } {
    const v: string = this.securityForm.get('password')?.value || '';
    let score = 0;
    if (v.length >= 8) score++;
    if (v.length >= 12) score++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
    if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) score++;
    else if (/\d/.test(v) || /[^A-Za-z0-9]/.test(v)) score += 0.5;
    const level = v.length < 8 ? 1 : Math.max(1, Math.min(4, Math.round(score)));
    const labels = ['', 'Trop faible', 'Correct', 'Bon', 'Excellent'];
    return { level, label: v.length < 8 ? 'Trop court (8 caractères minimum)' : labels[level] };
  }

  get mismatch(): boolean {
    const confirm = this.securityForm.get('password_confirm');
    return this.securityForm.hasError('mismatch') && !!confirm && (confirm.touched || confirm.dirty) && !!confirm.value;
  }

  invalid(form: FormGroup, name: string): boolean {
    const control = form.get(name);
    return !!control && control.invalid && (control.touched || control.dirty || this.submitted);
  }

  submit(): void {
    this.submitted = true;
    this.personalInfoForm.markAllAsTouched();
    this.securityForm.markAllAsTouched();
    if (this.accountTypeForm.invalid || this.personalInfoForm.invalid || this.securityForm.invalid) {
      this.snackBar.open('Complétez les champs indiqués pour créer votre compte.', 'Fermer', { duration: 4000 });
      return;
    }
    this.onSubmit();
  }

  openLogoPreview(): void {
    this.dialog.open(LogoPreviewDialogComponent, {
      data: { src: 'assets/images/logo-kliq.png', title: 'Kliq' },
      maxWidth: '95vw',
      autoFocus: false,
      panelClass: 'logo-preview-dialog',
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const type = params['type'];
      if (type === 'client' || type === 'provider' || type === 'enterprise') {
        this.selectAccountType(type);
      }
    });
  }

  passwordMatchValidator(g: FormGroup) {
    return g.get('password')?.value === g.get('password_confirm')?.value
      ? null : { mismatch: true };
  }

  selectAccountType(type: string): void {
    this.accountTypeForm.patchValue({ user_type: type });
  }

  onSubmit(): void {
    if (this.securityForm.invalid) return;

    this.isLoading = true;
    const formData = {
      ...this.accountTypeForm.value,
      ...this.personalInfoForm.value,
      ...this.securityForm.value
    };

    this.authService.register(formData).subscribe({
      next: (res) => {
        this.isLoading = false;
        const email = res?.email || formData.email;
        this.snackBar.open(
          res?.message || 'Compte créé avec succès. Vous pouvez vous connecter.',
          'Fermer',
          { duration: 6000 }
        );
        if (res?.email_verification_required) {
          this.router.navigate(['/verify-email'], { queryParams: { email } });
        } else {
          this.router.navigate(['/login'], { queryParams: { email } });
        }
      },
      error: (error) => {
        this.isLoading = false;
        let errorMessage = 'Erreur lors de la création du compte';
        if (error.error) {
          if (typeof error.error === 'string') {
            errorMessage = error.error;
          } else if (error.error.message) {
            errorMessage = error.error.message;
          } else {
            const errors = Object.entries(error.error)
              .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
              .join('; ');
            if (errors) errorMessage = errors;
          }
        }
        this.snackBar.open(errorMessage, 'Fermer', { duration: 8000 });
      }
    });
  }

  onGoogleCredential(idToken: string): void {
    if (this.accountTypeForm.invalid) {
      this.submitted = true;
      this.snackBar.open('Choisissez d\'abord un type de compte.', 'Fermer', { duration: 4000 });
      return;
    }
    this.isLoading = true;
    const userType = this.accountTypeForm.value.user_type || 'client';
    this.authService.loginWithGoogle(idToken, userType).subscribe({
      next: () => {
        this.isLoading = false;
        this.snackBar.open('Compte Google créé / connecté', 'Fermer', { duration: 4000 });
        this.authService.navigateAfterAuth();
      },
      error: (error) => {
        this.isLoading = false;
        this.snackBar.open(error.error?.error || 'Inscription Google impossible', 'Fermer', { duration: 5000 });
      },
    });
  }
}

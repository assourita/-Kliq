import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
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
  selector: 'app-reset-password',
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
            <span class="au-badge"><mat-icon>{{ resetDone ? 'task_alt' : 'password' }}</mat-icon></span>
            <ng-container *ngIf="validating">
              <h1 class="au-title">Vérification du lien…</h1>
              <div class="bt-skeleton" style="height: 42px; margin-top: 28px; border-radius: 10px"></div>
              <div class="bt-skeleton" style="height: 42px; margin-top: 12px; border-radius: 10px"></div>
            </ng-container>

            <ng-container *ngIf="!validating && !linkValid">
              <h1 class="au-title">Lien invalide ou expiré</h1>
              <p class="au-sub">Ce lien de réinitialisation n'est plus valable. Demandez-en un nouveau.</p>
              <div class="au-form">
                <a class="au-submit" routerLink="/forgot-password" style="text-decoration: none">Demander un nouveau lien</a>
              </div>
            </ng-container>

            <ng-container *ngIf="!validating && linkValid && !resetDone">
              <h1 class="au-title">Nouveau mot de passe</h1>
              <p class="au-sub">Compte : <strong>{{ accountEmail }}</strong></p>

              <form [formGroup]="form" (ngSubmit)="onSubmit()" class="au-form" novalidate>
                <div class="au-field">
                  <label class="au-label" for="rp-new">Nouveau mot de passe</label>
                  <div class="au-control">
                    <input id="rp-new" class="au-input" formControlName="new_password" [type]="hidePassword ? 'password' : 'text'" autocomplete="new-password"
                           [class.is-invalid]="form.get('new_password')?.invalid && form.get('new_password')?.touched" />
                    <button type="button" class="au-eye" (click)="hidePassword = !hidePassword"
                            [attr.aria-label]="hidePassword ? 'Afficher le mot de passe' : 'Masquer le mot de passe'">
                      <mat-icon>{{ hidePassword ? 'visibility' : 'visibility_off' }}</mat-icon>
                    </button>
                  </div>
                  <span class="au-hint" *ngIf="!(form.get('new_password')?.invalid && form.get('new_password')?.touched)">8 caractères minimum.</span>
                  <span class="au-error" *ngIf="form.get('new_password')?.invalid && form.get('new_password')?.touched">8 caractères minimum.</span>
                </div>
                <div class="au-field">
                  <label class="au-label" for="rp-confirm">Confirmation</label>
                  <input id="rp-confirm" class="au-input" formControlName="new_password_confirm" [type]="hidePassword ? 'password' : 'text'" autocomplete="new-password"
                         [class.is-invalid]="form.hasError('mismatch') && form.get('new_password_confirm')?.touched" />
                  <span class="au-error" *ngIf="form.hasError('mismatch') && form.get('new_password_confirm')?.touched">Les mots de passe ne correspondent pas.</span>
                </div>
                <button type="submit" class="au-submit" [disabled]="form.invalid || isLoading">
                  <mat-spinner diameter="18" *ngIf="isLoading"></mat-spinner>
                  {{ isLoading ? 'Enregistrement…' : 'Enregistrer le mot de passe' }}
                </button>
              </form>
            </ng-container>

            <ng-container *ngIf="resetDone">
              <h1 class="au-title">Mot de passe mis à jour</h1>
              <div class="au-alert au-alert--success">
                <mat-icon>check_circle</mat-icon>
                <span>Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</span>
              </div>
              <div class="au-form">
                <a class="au-submit" routerLink="/login" style="text-decoration: none">Se connecter</a>
              </div>
            </ng-container>
          </div>
        </div>

        <div class="au-foot">
          <span>&copy; 2026 BlockTask</span>
          <a routerLink="/help">Besoin d'aide ?</a>
        </div>
      </main>

      <bt-auth-aside
        eyebrow="Sécurité"
        image="assets/images/landing/scene-repair.jpg"
        title="Choisissez un nouveau mot de passe solide."
        lead="Une fois enregistré, reconnectez-vous pour retrouver vos missions.">
      </bt-auth-aside>
    </div>
  `,
  styles: [`:host { display: block; }`]
})
export class ResetPasswordComponent implements OnInit {
  form: FormGroup;
  uid = '';
  token = '';
  accountEmail = '';
  validating = true;
  linkValid = false;
  resetDone = false;
  hidePassword = true;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private snackBar: MatSnackBar,
  ) {
    this.form = this.fb.group({
      new_password: ['', [Validators.required, Validators.minLength(8)]],
      new_password_confirm: ['', Validators.required],
    }, { validators: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.uid = params['uid'] || '';
      this.token = params['token'] || '';
      if (!this.uid || !this.token) {
        this.validating = false;
        this.linkValid = false;
        return;
      }
      this.authService.validatePasswordResetToken(this.uid, this.token).subscribe({
        next: (res) => {
          this.validating = false;
          this.linkValid = res.valid;
          this.accountEmail = res.email || '';
        },
        error: () => {
          this.validating = false;
          this.linkValid = false;
        },
      });
    });
  }

  passwordMatchValidator(g: FormGroup) {
    return g.get('new_password')?.value === g.get('new_password_confirm')?.value
      ? null : { mismatch: true };
  }

  onSubmit(): void {
    if (this.form.invalid || this.isLoading) return;
    this.isLoading = true;
    this.authService.confirmPasswordReset({
      uid: this.uid,
      token: this.token,
      new_password: this.form.value.new_password,
      new_password_confirm: this.form.value.new_password_confirm,
    }).subscribe({
      next: () => {
        this.isLoading = false;
        this.resetDone = true;
      },
      error: (err) => {
        this.isLoading = false;
        this.snackBar.open(err.error?.error || 'Erreur', 'Fermer', { duration: 5000 });
      },
    });
  }
}

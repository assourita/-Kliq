import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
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
  selector: 'app-forgot-password',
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
            <span class="au-badge"><mat-icon>key</mat-icon></span>
            <h1 class="au-title">Mot de passe oublié</h1>
            <p class="au-sub">Saisissez l'email de votre compte : nous vous enverrons un lien sécurisé pour en choisir un nouveau.</p>

            <div class="au-alert au-alert--success" *ngIf="emailSent">
              <mat-icon>mark_email_read</mat-icon>
              <span>
                Si un compte existe avec <strong>{{ form.value.email }}</strong>, un lien de réinitialisation vient d'être envoyé.
                Pensez à vérifier vos courriers indésirables.
              </span>
            </div>

            <form *ngIf="!emailSent" [formGroup]="form" (ngSubmit)="onSubmit()" class="au-form" novalidate>
              <div class="au-field">
                <label class="au-label" for="fp-email">Adresse email</label>
                <div class="au-control">
                  <mat-icon>mail</mat-icon>
                  <input id="fp-email" class="au-input" formControlName="email" type="email" placeholder="vous@exemple.com" autocomplete="email"
                         [class.is-invalid]="form.get('email')?.invalid && form.get('email')?.touched" />
                </div>
                <span class="au-error" *ngIf="form.get('email')?.invalid && form.get('email')?.touched">Saisissez une adresse email valide.</span>
              </div>
              <button type="submit" class="au-submit" [disabled]="form.invalid || isLoading">
                <mat-spinner diameter="18" *ngIf="isLoading"></mat-spinner>
                {{ isLoading ? 'Envoi…' : 'Envoyer le lien' }}
              </button>
            </form>

            <p class="au-switch"><a routerLink="/login">Retour à la connexion</a></p>
          </div>
        </div>

        <div class="au-foot">
          <span>&copy; 2026 BlockTask</span>
          <a routerLink="/help">Besoin d'aide ?</a>
        </div>
      </main>

      <bt-auth-aside
        eyebrow="Sécurité"
        image="assets/images/landing/scene-home.jpg"
        title="Récupérez l’accès à votre compte en toute sécurité."
        lead="Un lien unique et temporaire vous permet de définir un nouveau mot de passe.">
      </bt-auth-aside>
    </div>
  `,
  styles: [`:host { display: block; }`]
})
export class ForgotPasswordComponent {
  form: FormGroup;
  isLoading = false;
  emailSent = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private snackBar: MatSnackBar,
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
    });
  }

  onSubmit(): void {
    if (this.form.invalid || this.isLoading) return;
    this.isLoading = true;
    this.authService.requestPasswordReset(this.form.value.email).subscribe({
      next: () => {
        this.isLoading = false;
        this.emailSent = true;
      },
      error: (err) => {
        this.isLoading = false;
        this.snackBar.open(err.error?.error || 'Erreur lors de l\'envoi', 'Fermer', { duration: 5000 });
      },
    });
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OffersService } from '../../../core/services/offers.service';

@Component({
  selector: 'app-submit-offer',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, RouterModule,
    MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSnackBarModule,
  ],
  template: `
    <div class="bt-page">
      <header class="bt-page-head">
        <div>
          <span class="bt-eyebrow">Opportunités</span>
          <h1>Soumettre une offre</h1>
          <p>Proposez votre prix, votre méthode et vos conditions.</p>
        </div>
      </header>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline" class="full">
          <mat-label>Prix proposé (FCFA)</mat-label>
          <input matInput type="number" formControlName="price" required>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Description de la solution</mat-label>
          <textarea matInput rows="4" formControlName="solution_description"></textarea>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Conditions</mat-label>
          <textarea matInput rows="2" formControlName="conditions"></textarea>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Durée estimée (min)</mat-label>
          <input matInput type="number" formControlName="estimated_duration_minutes">
        </mat-form-field>
        <div class="actions">
          <button type="submit" class="bt-btn bt-btn--primary" [disabled]="form.invalid || saving">
            {{ saving ? 'Envoi…' : 'Envoyer l\'offre' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .form { max-width: 560px; display: flex; flex-direction: column; gap: .5rem; }
    .full { width: 100%; }
    .actions { margin-top: .5rem; }
  `],
})
export class SubmitOfferComponent implements OnInit {
  missionId = '';
  saving = false;
  form = this.fb.group({
    price: [10000, [Validators.required, Validators.min(1)]],
    solution_description: [''],
    conditions: [''],
    estimated_duration_minutes: [60],
  });

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private offers: OffersService,
    private snack: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.missionId = this.route.snapshot.paramMap.get('id') || '';
  }

  submit(): void {
    if (this.form.invalid || !this.missionId) return;
    this.saving = true;
    const v = this.form.getRawValue();
    this.offers.submitOffer({
      mission_id: this.missionId,
      price: Number(v.price),
      solution_description: v.solution_description || '',
      conditions: v.conditions || '',
      estimated_duration_minutes: Number(v.estimated_duration_minutes) || undefined,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.snack.open('Offre envoyée', 'OK', { duration: 2500 });
        this.router.navigate(['/provider/missions', this.missionId]);
      },
      error: (err) => {
        this.saving = false;
        this.snack.open(err?.error?.detail || 'Envoi impossible', 'OK', { duration: 4000 });
      },
    });
  }
}

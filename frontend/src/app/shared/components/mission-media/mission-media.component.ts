import { Component, EventEmitter, HostListener, Input, Output, inject } from '@angular/core';
import { UiDialogService } from '../../../core/services/ui-dialog.service';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { lastValueFrom } from 'rxjs';
import { Mission, MissionMediaItem, MissionService } from '../../../core/services/mission.service';

const EDITABLE_STATUSES = ['draft', 'pending', 'funded', 'accepted'];

/**
 * Photos / documents fournis par le client (objet à réparer, pièce à nettoyer…).
 * Le client peut en ajouter ou en retirer tant que la mission n'a pas démarré.
 */
@Component({
  selector: 'bt-mission-media',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <section class="bt-panel mm" *ngIf="media.length || expectedFields.length || canEdit">
      <header class="mm__head">
        <div>
          <h3><mat-icon>photo_library</mat-icon> {{ title }}</h3>
          <p *ngIf="media.length">{{ media.length }} fichier{{ media.length > 1 ? 's' : '' }} · cliquez pour agrandir</p>
          <p *ngIf="!media.length && expectedFields.length">Attendu : {{ expectedLabels }}</p>
        </div>
        <label class="bt-btn" *ngIf="canEdit" [class.is-disabled]="uploading">
          <mat-icon>{{ uploading ? 'hourglass_top' : 'add_a_photo' }}</mat-icon>
          {{ uploading ? 'Envoi…' : 'Ajouter' }}
          <input type="file" accept="image/*,application/pdf" multiple hidden
                 [disabled]="uploading" (change)="onFiles($event)">
        </label>
      </header>

      <div class="mm__grid" *ngIf="media.length; else emptyTpl">
        <figure class="mm__item" *ngFor="let m of media; let i = index">
          <button type="button" class="mm__thumb" (click)="open(i)" [attr.aria-label]="'Agrandir ' + (m.label || m.file_name)">
            <img *ngIf="isImage(m)" [src]="m.url" [alt]="m.label || m.file_name" loading="lazy">
            <span class="mm__doc" *ngIf="!isImage(m)">
              <mat-icon>description</mat-icon>
              <small>{{ m.file_name }}</small>
            </span>
          </button>
          <figcaption>{{ m.label || m.field_name }}</figcaption>
          <button type="button" class="mm__remove" *ngIf="canEdit" (click)="remove(m)" aria-label="Retirer">
            <mat-icon>close</mat-icon>
          </button>
        </figure>
      </div>

      <ng-template #emptyTpl>
        <div class="mm__empty">
          <mat-icon>hide_image</mat-icon>
          <span *ngIf="canEdit">Ajoutez des photos pour aider le prestataire à évaluer la mission.</span>
          <span *ngIf="!canEdit">Le client n'a pas fourni de photos pour cette mission.</span>
        </div>
      </ng-template>
    </section>

    <div class="mm-viewer" *ngIf="current as m" (click)="close()" role="dialog" aria-modal="true">
      <button type="button" class="mm-viewer__close" (click)="close()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
      <button type="button" class="mm-viewer__nav is-prev" *ngIf="media.length > 1"
              (click)="step(-1); $event.stopPropagation()" aria-label="Précédent"><mat-icon>chevron_left</mat-icon></button>
      <div class="mm-viewer__body" (click)="$event.stopPropagation()">
        <img *ngIf="isImage(m)" [src]="m.url" [alt]="m.label || m.file_name">
        <a *ngIf="!isImage(m)" class="mm-viewer__doc" [href]="m.url" target="_blank" rel="noopener">
          <mat-icon>description</mat-icon> Ouvrir {{ m.file_name }}
        </a>
        <p>{{ m.label || m.field_name }} · {{ viewerIndex! + 1 }} / {{ media.length }}
          <a [href]="m.url" target="_blank" rel="noopener">Ouvrir l'original</a></p>
      </div>
      <button type="button" class="mm-viewer__nav is-next" *ngIf="media.length > 1"
              (click)="step(1); $event.stopPropagation()" aria-label="Suivant"><mat-icon>chevron_right</mat-icon></button>
    </div>
  `,
  styles: [`
    .mm { margin-bottom: 16px; }
    .mm__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px;
      h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 15px; font-weight: 650; color: var(--bt-ink); }
      h3 mat-icon { color: var(--bt-brand); font-size: 20px; width: 20px; height: 20px; }
      p { margin: 4px 0 0; font-size: 12.5px; color: var(--bt-muted); } }
    .bt-btn.is-disabled { opacity: .6; pointer-events: none; }
    .mm__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
    .mm__item { position: relative; margin: 0; display: flex; flex-direction: column; gap: 6px;
      figcaption { font-size: 12px; color: var(--bt-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } }
    .mm__thumb { padding: 0; border: 1px solid var(--bt-border); border-radius: var(--bt-radius-lg); overflow: hidden;
      background: var(--bt-surface-sunken); cursor: zoom-in; height: 120px; transition: transform .15s ease, box-shadow .15s ease;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
      &:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(16, 24, 40, .12); } }
    .mm__doc { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
      padding: 8px; color: var(--bt-muted); small { font-size: 11.5px; word-break: break-all; } }
    .mm__remove { position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; border-radius: 50%; border: 0;
      background: rgba(16, 24, 40, .7); color: #fff; display: grid; place-items: center; cursor: pointer;
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .mm__empty { display: flex; align-items: center; gap: 10px; padding: 16px; border: 1px dashed var(--bt-border-strong);
      border-radius: var(--bt-radius-lg); color: var(--bt-muted); font-size: 13px; }
    .mm-viewer { position: fixed; inset: 0; z-index: 2000; background: rgba(9, 13, 24, .88); display: flex;
      align-items: center; justify-content: center; gap: 12px; padding: 24px; }
    .mm-viewer__body { max-width: min(1100px, 100%); max-height: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px;
      img { max-width: 100%; max-height: calc(100vh - 120px); border-radius: var(--bt-radius-lg); object-fit: contain; }
      p { margin: 0; color: #E4E7EC; font-size: 13px; display: flex; gap: 12px; }
      p a { color: #fff; text-decoration: underline; } }
    .mm-viewer__doc { display: flex; align-items: center; gap: 8px; padding: 24px 32px; border-radius: var(--bt-radius-lg);
      background: #fff; color: var(--bt-ink); text-decoration: none; font-weight: 600; }
    .mm-viewer__close, .mm-viewer__nav { border: 0; background: rgba(255, 255, 255, .12); color: #fff; width: 44px; height: 44px;
      border-radius: 50%; display: grid; place-items: center; cursor: pointer; flex-shrink: 0;
      &:hover { background: rgba(255, 255, 255, .22); } }
    .mm-viewer__close { position: absolute; top: 16px; right: 16px; }
    @media (max-width: 640px) {
      .mm__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .mm-viewer__nav { position: absolute; bottom: 20px; }
      .mm-viewer__nav.is-prev { left: 20px; }
      .mm-viewer__nav.is-next { right: 20px; }
    }
  `],
})
export class MissionMediaComponent {
  private ui = inject(UiDialogService);
  @Input({ required: true }) mission!: Mission;
  @Input() editable = false;
  @Input() title = 'Photos / documents';
  @Output() changed = new EventEmitter<void>();

  uploading = false;
  viewerIndex: number | null = null;

  constructor(private missionService: MissionService, private snackBar: MatSnackBar) {}

  get media(): MissionMediaItem[] {
    return this.mission?.media || [];
  }

  get canEdit(): boolean {
    return this.editable && EDITABLE_STATUSES.includes(this.mission?.status);
  }

  get expectedFields(): Array<{ name: string; label: string }> {
    const raw = this.mission?.requirements?.['required_media_fields'];
    return Array.isArray(raw) ? (raw as Array<{ name: string; label: string }>) : [];
  }

  get expectedLabels(): string {
    return this.expectedFields.map((f) => f.label).join(', ');
  }

  get current(): MissionMediaItem | null {
    return this.viewerIndex === null ? null : this.media[this.viewerIndex] ?? null;
  }

  isImage(m: MissionMediaItem): boolean {
    if (m.mime_type?.startsWith('image/')) return true;
    return /\.(jpe?g|png|gif|webp|bmp|heic)$/i.test(m.url || '');
  }

  open(index: number): void {
    this.viewerIndex = index;
  }

  close(): void {
    this.viewerIndex = null;
  }

  step(delta: number): void {
    if (this.viewerIndex === null || !this.media.length) return;
    this.viewerIndex = (this.viewerIndex + delta + this.media.length) % this.media.length;
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.viewerIndex === null) return;
    if (e.key === 'Escape') this.close();
    if (e.key === 'ArrowRight') this.step(1);
    if (e.key === 'ArrowLeft') this.step(-1);
  }

  async onFiles(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length) return;
    const field = this.expectedFields[0] || { name: 'context_photos', label: 'Photos' };
    this.uploading = true;
    let sent = 0;
    try {
      for (const file of files) {
        await lastValueFrom(this.missionService.uploadMissionMedia(this.mission.id, file, field.name, field.label));
        sent += 1;
      }
      this.snackBar.open(`${sent} fichier${sent > 1 ? 's' : ''} ajouté${sent > 1 ? 's' : ''}`, 'Fermer', { duration: 3000 });
    } catch (err: any) {
      const msg = err?.error?.error || 'Envoi impossible';
      this.snackBar.open(sent ? `${sent} envoyé(s) — ${msg}` : msg, 'Fermer', { duration: 5000 });
    } finally {
      this.uploading = false;
      if (sent) this.changed.emit();
    }
  }

  async remove(m: MissionMediaItem): Promise<void> {
    if (!(await this.ui.confirm(`Retirer « ${m.file_name} » ?`, { danger: true }))) return;
    this.missionService.deleteMissionMedia(this.mission.id, m.id).subscribe({
      next: () => this.changed.emit(),
      error: (err) => this.snackBar.open(err?.error?.error || 'Suppression impossible', 'Fermer', { duration: 4000 }),
    });
  }
}

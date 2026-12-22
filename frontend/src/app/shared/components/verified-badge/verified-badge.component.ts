import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

/**
 * Badge « Vérifié » : identité validée, au moins 3 missions terminées, note ≥ 4
 * et aucune sanction sur 90 jours. Calculé par le serveur (champ verified_badge).
 */
@Component({
  selector: 'bt-verified-badge',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <span class="bt-vbadge" *ngIf="show" [class.bt-vbadge--compact]="compact"
          title="Badge Vérifié : identité validée, au moins 3 missions terminées, note de 4/5 ou plus, aucune sanction récente">
      <mat-icon>workspace_premium</mat-icon>
      <span *ngIf="!compact">Vérifié</span>
    </span>
  `,
  styles: [`
    .bt-vbadge {
      display: inline-flex; align-items: center; gap: 3px;
      padding: 2px 8px 2px 4px; border-radius: 999px;
      background: #FEF6E0; color: #8A5A00; border: 1px solid #F5D78A;
      font-size: 12px; font-weight: 600; line-height: 18px; vertical-align: middle; white-space: nowrap;
    }
    .bt-vbadge mat-icon { font-size: 16px; width: 16px; height: 16px; color: #C98A00; }
    .bt-vbadge--compact { padding: 2px; }
  `],
})
export class VerifiedBadgeComponent {
  @Input() show: boolean | null | undefined = false;
  @Input() compact = false;
}

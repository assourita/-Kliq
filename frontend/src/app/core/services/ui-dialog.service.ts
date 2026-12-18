import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { UiDialogComponent, UiDialogData } from '../../shared/components/ui-dialog/ui-dialog.component';

type Options = Partial<Omit<UiDialogData, 'kind' | 'message'>>;

/**
 * Boîtes de dialogue de l'application (à la place de confirm/prompt/alert natifs,
 * qui sont bloquants, non stylés et parfois désactivés sur mobile).
 */
@Injectable({ providedIn: 'root' })
export class UiDialogService {
  constructor(private dialog: MatDialog) {}

  /** Résout true si l'utilisateur confirme. */
  async confirm(message: string, opts: Options = {}): Promise<boolean> {
    const result = await this.open({ kind: 'confirm', title: opts.title || 'Confirmer', message, ...opts });
    return result === true;
  }

  /** Résout le texte saisi, ou null si l'utilisateur annule. */
  async prompt(message: string, value = '', opts: Options = {}): Promise<string | null> {
    const result = await this.open({ kind: 'prompt', title: opts.title || 'Précisez', message, value, ...opts });
    return typeof result === 'string' ? result : null;
  }

  async alert(message: string, opts: Options = {}): Promise<void> {
    await this.open({ kind: 'alert', title: opts.title || 'Information', message, ...opts });
  }

  private open(data: UiDialogData): Promise<boolean | string | null | undefined> {
    const ref = this.dialog.open<UiDialogComponent, UiDialogData, boolean | string | null>(UiDialogComponent, {
      data,
      width: '440px',
      maxWidth: '92vw',
      autoFocus: data.kind === 'prompt' ? 'first-tabbable' : 'dialog',
      panelClass: 'bt-ui-dialog',
    });
    return firstValueFrom(ref.afterClosed());
  }
}

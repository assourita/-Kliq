import { Pipe, PipeTransform } from '@angular/core';

/** Libellé de devise affiché : le code ISO XOF devient « FCFA », comme partout dans l'interface. */
@Pipe({ name: 'cur', standalone: true })
export class CurrencyLabelPipe implements PipeTransform {
  transform(code: string | null | undefined): string {
    if (!code || code.toUpperCase() === 'XOF') return 'FCFA';
    return code;
  }
}

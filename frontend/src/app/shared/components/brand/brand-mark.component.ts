import { Component, Input } from '@angular/core';

/** Monogramme BlockTask : un « B » construit en blocs sur fond bleu nuit. */
@Component({
  selector: 'bt-brand-mark',
  standalone: true,
  template: `
    <svg [attr.width]="size" [attr.height]="size" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient [attr.id]="gradId" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1D3466" />
          <stop offset="100%" stop-color="#0B1B3F" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" [attr.fill]="'url(#' + gradId + ')'" />
      <rect x="8.5" y="7" width="5" height="18" rx="1.4" fill="#FFFFFF" />
      <path d="M15 7h4.6a4 4 0 0 1 0 8H15z" fill="#B7CCFF" />
      <path d="M15 16.6h5.4a4.2 4.2 0 0 1 0 8.4H15z" fill="#2F6BFF" />
    </svg>
  `,
  styles: [`:host { display: inline-flex; flex-shrink: 0; } svg { display: block; }`],
})
export class BrandMarkComponent {
  @Input() size = 28;
  readonly gradId = `btMark${Math.random().toString(36).slice(2, 8)}`;
}

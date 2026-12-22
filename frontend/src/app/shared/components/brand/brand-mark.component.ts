import { Component, Input } from '@angular/core';

/** Monogramme Kliq : un « K » en blocs, comme un clic sur fond bleu nuit. */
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
      <path d="M14.6 15.4L20.4 7h4.6l-6.4 9.2z" fill="#B7CCFF" />
      <path d="M14.6 16.6l4-0.8L25.2 25h-4.8z" fill="#2F6BFF" />
    </svg>
  `,
  styles: [`:host { display: inline-flex; flex-shrink: 0; } svg { display: block; }`],
})
export class BrandMarkComponent {
  @Input() size = 28;
  readonly gradId = `btMark${Math.random().toString(36).slice(2, 8)}`;
}

import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { categoryVisual } from '../../../core/utils/category-visual';

/** Vignette de mission : photo de la catégorie si disponible, sinon icône teintée. */
@Component({
  selector: 'bt-mission-thumb',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <img
      *ngIf="visual.image; else iconTpl"
      [src]="visual.image"
      [style.width.px]="size"
      [style.height.px]="size"
      [style.border-radius.px]="size * 0.28"
      alt=""
      loading="lazy"
    />
    <ng-template #iconTpl>
      <span
        class="icon"
        [style.width.px]="size"
        [style.height.px]="size"
        [style.border-radius.px]="size * 0.28"
        [style.background]="visual.bg"
        [style.color]="visual.tint"
      >
        <mat-icon [style.font-size.px]="size * 0.44" [style.width.px]="size * 0.44" [style.height.px]="size * 0.44">
          {{ visual.icon }}
        </mat-icon>
      </span>
    </ng-template>
  `,
  styles: [`
    :host { display: inline-flex; flex-shrink: 0; }
    img { object-fit: cover; display: block; background: #F2F4F7; }
    .icon { display: inline-flex; align-items: center; justify-content: center; }
  `],
})
export class MissionThumbComponent {
  @Input() category?: string | null;
  @Input() title?: string | null;
  @Input() size = 56;

  get visual() {
    return categoryVisual(this.category, this.title);
  }
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/** Anneau de répartition (SVG) avec légende. */
@Component({
  selector: 'bt-donut',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="wrap">
      <div class="chart" [style.width.px]="size" [style.height.px]="size">
        <svg [attr.width]="size" [attr.height]="size" [attr.viewBox]="'0 0 ' + size + ' ' + size">
          <circle [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="radius" fill="none"
                  stroke="#EEF0F3" [attr.stroke-width]="stroke" />
          <circle *ngFor="let s of arcs" [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="radius"
                  fill="none" [attr.stroke]="s.color" [attr.stroke-width]="stroke"
                  [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset"
                  [attr.transform]="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'" />
        </svg>
        <div class="center">
          <strong>{{ centerTop }}</strong>
          <span *ngIf="centerBottom">{{ centerBottom }}</span>
        </div>
      </div>
      <ul class="legend">
        <li *ngFor="let s of slices">
          <i [style.background]="s.color"></i>
          <span class="lbl">{{ s.label }}</span>
          <span class="pct">{{ pct(s.value) }}%</span>
        </li>
      </ul>
    </div>
  `,
  styles: [`
    .wrap { display: flex; align-items: center; gap: 18px; }
    .chart { position: relative; flex-shrink: 0; }
    .center {
      position: absolute; inset: 0; display: flex; flex-direction: column;
      align-items: center; justify-content: center; text-align: center;
      strong { font-size: 15px; font-weight: 800; color: #0F1117; line-height: 1.1; }
      span { font-size: 10px; font-weight: 700; color: #6B7280; }
    }
    .legend { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; flex: 1; min-width: 0; }
    li { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
    i { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
    .lbl { flex: 1; color: #0F1117; font-weight: 600; }
    .pct { color: #6B7280; font-weight: 700; }
  `],
})
export class DonutChartComponent {
  @Input() slices: DonutSlice[] = [];
  @Input() size = 110;
  @Input() stroke = 13;
  @Input() centerTop = '';
  @Input() centerBottom = '';

  get radius() {
    return (this.size - this.stroke) / 2;
  }

  private get total() {
    return this.slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  }

  get arcs() {
    const c = 2 * Math.PI * this.radius;
    const total = this.total;
    if (!total) return [];
    let acc = 0;
    return this.slices.map((s) => {
      const len = (Math.max(0, s.value) / total) * c;
      const arc = { color: s.color, dash: `${len} ${c - len}`, offset: -acc };
      acc += len;
      return arc;
    });
  }

  pct(v: number) {
    const total = this.total;
    return total ? Math.round((v / total) * 100) : 0;
  }
}

/** Anneau de progression (taux de réussite). */
@Component({
  selector: 'bt-ring',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="chart" [style.width.px]="size" [style.height.px]="size">
      <svg [attr.width]="size" [attr.height]="size">
        <defs>
          <linearGradient id="btRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#5B8CFF" />
            <stop offset="100%" stop-color="#1849D6" />
          </linearGradient>
        </defs>
        <circle [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="radius" fill="none"
                stroke="#EEF0F3" [attr.stroke-width]="stroke" />
        <circle [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="radius" fill="none"
                stroke="url(#btRingGrad)" [attr.stroke-width]="stroke" stroke-linecap="round"
                [attr.stroke-dasharray]="dash"
                [attr.transform]="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'" />
      </svg>
      <strong>{{ clamped | number: '1.0-0' }}%</strong>
    </div>
  `,
  styles: [`
    :host { display: inline-flex; }
    .chart { position: relative; }
    strong {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      font-size: 20px; font-weight: 800; color: #0F1117;
    }
  `],
})
export class ProgressRingComponent {
  @Input() percent = 0;
  @Input() size = 110;
  @Input() stroke = 11;

  get radius() {
    return (this.size - this.stroke) / 2;
  }

  get clamped() {
    return Math.max(0, Math.min(100, this.percent || 0));
  }

  get dash() {
    const c = 2 * Math.PI * this.radius;
    return `${(this.clamped / 100) * c} ${c}`;
  }
}

export const PREMIUM_COMPONENTS = [MissionThumbComponent, DonutChartComponent, ProgressRingComponent] as const;

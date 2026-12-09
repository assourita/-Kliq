import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../../environments/environment';
import { loadGoogleMaps } from '../../../core/utils/google-maps-loader';
import { BAMAKO_MAP_CENTER, blocktaskGoogleMapOptions } from '../../../core/constants/google-maps';

export interface MapLocationPicked {
  address: string;
  latitude: number;
  longitude: number;
}

@Component({
  selector: 'app-map-location-picker',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="mlp">
      <div class="mlp__toolbar">
        <p class="mlp__hint">
          <mat-icon>touch_app</mat-icon>
          Touchez la carte pour placer le point d’intervention
        </p>
        <button type="button" class="mlp__clear" *ngIf="latitude != null && longitude != null" (click)="clear()">
          <mat-icon>close</mat-icon> Effacer
        </button>
      </div>
      <div #mapEl class="mlp__map" [style.height]="height"></div>
      <div class="mlp__coords" *ngIf="latitude != null && longitude != null">
        <mat-icon>place</mat-icon>
        <span>
          {{ latitude | number:'1.5-5' }}, {{ longitude | number:'1.5-5' }}
          <ng-container *ngIf="resolvedAddress"> · {{ resolvedAddress }}</ng-container>
        </span>
      </div>
      <p class="mlp__note" *ngIf="usingFallback">Carte OSM (secours) — ajoutez une clé Google Maps pour la carte Google.</p>
      <p class="mlp__error" *ngIf="error">{{ error }}</p>
    </div>
  `,
  styles: [`
    .mlp { display: flex; flex-direction: column; gap: 8px; margin: 4px 0 12px; }
    .mlp__toolbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .mlp__hint {
      display: inline-flex; align-items: center; gap: 6px; margin: 0;
      font-size: 12.5px; color: #64748b; font-weight: 550;
      mat-icon { font-size: 16px; width: 16px; height: 16px; color: #2F6BFF; }
    }
    .mlp__clear {
      display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 10px;
      border-radius: 8px; border: 1px solid #E2E8F0; background: #fff;
      font: inherit; font-size: 12px; font-weight: 600; color: #64748b; cursor: pointer;
      mat-icon { font-size: 15px; width: 15px; height: 15px; }
    }
    .mlp__map {
      width: 100%; min-height: 220px; border-radius: 14px; overflow: hidden;
      border: 1px solid rgba(47, 107, 255, 0.22);
      box-shadow: inset 0 0 0 1px rgba(11, 27, 63, 0.04);
      background: #EEF3FF;
    }
    .mlp__coords {
      display: flex; align-items: flex-start; gap: 6px;
      font-size: 12.5px; color: #067647; background: #ECFDF3;
      border-radius: 10px; padding: 8px 10px; line-height: 1.4;
      mat-icon { font-size: 16px; width: 16px; height: 16px; flex-shrink: 0; margin-top: 1px; }
    }
    .mlp__note { margin: 0; font-size: 11.5px; color: #94a3b8; }
    .mlp__error { margin: 0; font-size: 12.5px; color: #B42318; }
  `],
})
export class MapLocationPickerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapEl', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  @Input() latitude: number | null = null;
  @Input() longitude: number | null = null;
  @Input() height = '240px';
  @Output() locationPicked = new EventEmitter<MapLocationPicked>();
  @Output() locationCleared = new EventEmitter<void>();

  resolvedAddress = '';
  error = '';
  usingFallback = false;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapsApi: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private map: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private marker: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private geocoder: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private clickListener: any;
  private mode: 'google' | 'leaflet' | null = null;
  private ready = false;
  private leafletCssEl: HTMLLinkElement | null = null;
  private leafletScriptEl: HTMLScriptElement | null = null;

  constructor(private ngZone: NgZone) {}

  ngAfterViewInit(): void {
    const key = environment.googleMapsApiKey?.trim();
    if (key) {
      loadGoogleMaps(key)
        .then((maps) => this.initGoogle(maps))
        .catch(() => this.initLeaflet());
      return;
    }
    this.initLeaflet();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.ready) return;
    if (changes['latitude'] || changes['longitude']) {
      if (this.latitude != null && this.longitude != null) {
        this.placeMarker(Number(this.latitude), Number(this.longitude));
        this.panTo(Number(this.latitude), Number(this.longitude));
      } else {
        this.removeMarker();
        this.resolvedAddress = '';
      }
    }
  }

  ngOnDestroy(): void {
    if (this.mode === 'google' && this.clickListener && this.mapsApi) {
      this.mapsApi.event.removeListener(this.clickListener);
    }
    this.removeMarker();
    if (this.mode === 'leaflet' && this.map) {
      this.map.off();
      this.map.remove();
    }
    this.map = null;
  }

  clear(): void {
    this.removeMarker();
    this.resolvedAddress = '';
    this.locationCleared.emit();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private initGoogle(maps: any): void {
    this.mode = 'google';
    this.mapsApi = maps;
    this.geocoder = new maps.Geocoder();
    const center =
      this.latitude != null && this.longitude != null
        ? { lat: Number(this.latitude), lng: Number(this.longitude) }
        : BAMAKO_MAP_CENTER;
    this.map = new maps.Map(this.mapEl.nativeElement, {
      ...blocktaskGoogleMapOptions(center, this.latitude != null ? 15 : 12),
      gestureHandling: 'greedy',
    });
    this.clickListener = this.map.addListener('click', (e: { latLng: { lat: () => number; lng: () => number } }) => {
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      this.placeMarker(lat, lng);
      this.reverseGeocode(lat, lng);
    });
    this.ready = true;
    if (this.latitude != null && this.longitude != null) {
      this.placeMarker(Number(this.latitude), Number(this.longitude));
      this.reverseGeocode(Number(this.latitude), Number(this.longitude), false);
    }
  }

  private async initLeaflet(): Promise<void> {
    this.usingFallback = true;
    this.mode = 'leaflet';
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L: any = await this.loadLeaflet();
      const center: [number, number] =
        this.latitude != null && this.longitude != null
          ? [Number(this.latitude), Number(this.longitude)]
          : [BAMAKO_MAP_CENTER.lat, BAMAKO_MAP_CENTER.lng];
      this.map = L.map(this.mapEl.nativeElement, { zoomControl: true }).setView(
        center,
        this.latitude != null ? 15 : 12,
      );
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: '© OSM © CARTO',
      }).addTo(this.map);
      this.map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        this.placeMarker(lat, lng);
        this.reverseGeocode(lat, lng);
      });
      this.ready = true;
      if (this.latitude != null && this.longitude != null) {
        this.placeMarker(Number(this.latitude), Number(this.longitude));
        this.reverseGeocode(Number(this.latitude), Number(this.longitude), false);
      }
      setTimeout(() => this.map?.invalidateSize?.(), 80);
    } catch {
      this.error = 'Impossible de charger la carte. Saisissez l’adresse ou utilisez « Ma position ».';
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private loadLeaflet(): Promise<any> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (w.L) return Promise.resolve(w.L);
    return new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-bt-leaflet]')) {
        this.leafletCssEl = document.createElement('link');
        this.leafletCssEl.rel = 'stylesheet';
        this.leafletCssEl.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        this.leafletCssEl.setAttribute('data-bt-leaflet', '1');
        document.head.appendChild(this.leafletCssEl);
      }
      const existing = document.querySelector('script[data-bt-leaflet]') as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', () => resolve(w.L));
        existing.addEventListener('error', () => reject(new Error('leaflet')));
        return;
      }
      this.leafletScriptEl = document.createElement('script');
      this.leafletScriptEl.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      this.leafletScriptEl.setAttribute('data-bt-leaflet', '1');
      this.leafletScriptEl.onload = () => resolve(w.L);
      this.leafletScriptEl.onerror = () => reject(new Error('leaflet'));
      document.head.appendChild(this.leafletScriptEl);
    });
  }

  private placeMarker(lat: number, lng: number): void {
    if (!this.map) return;
    if (this.mode === 'google' && this.mapsApi) {
      if (this.marker) {
        this.marker.setPosition({ lat, lng });
      } else {
        this.marker = new this.mapsApi.Marker({
          map: this.map,
          position: { lat, lng },
          draggable: true,
          animation: this.mapsApi.Animation.DROP,
        });
        this.marker.addListener('dragend', () => {
          const pos = this.marker.getPosition();
          if (!pos) return;
          this.reverseGeocode(pos.lat(), pos.lng());
        });
      }
      return;
    }
    if (this.mode === 'leaflet') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = (window as any).L;
      if (!L) return;
      if (this.marker) {
        this.marker.setLatLng([lat, lng]);
      } else {
        this.marker = L.marker([lat, lng], { draggable: true }).addTo(this.map);
        this.marker.on('dragend', () => {
          const ll = this.marker.getLatLng();
          this.reverseGeocode(ll.lat, ll.lng);
        });
      }
    }
  }

  private removeMarker(): void {
    if (this.mode === 'google') {
      this.marker?.setMap?.(null);
    } else if (this.mode === 'leaflet') {
      this.marker?.remove?.();
    }
    this.marker = null;
  }

  private panTo(lat: number, lng: number): void {
    if (this.mode === 'google') {
      this.map?.panTo({ lat, lng });
    } else if (this.mode === 'leaflet') {
      this.map?.panTo([lat, lng]);
    }
  }

  private emitPick(address: string, lat: number, lng: number, emit: boolean): void {
    this.ngZone.run(() => {
      this.resolvedAddress = address;
      if (emit) this.locationPicked.emit({ address, latitude: lat, longitude: lng });
    });
  }

  private reverseGeocode(lat: number, lng: number, emit = true): void {
    if (this.mode === 'google' && this.geocoder) {
      this.geocoder.geocode(
        { location: { lat, lng } },
        (results: Array<{ formatted_address?: string }> | null, status: string) => {
          const address =
            status === 'OK' && results?.[0]?.formatted_address
              ? results[0].formatted_address
              : `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          this.emitPick(address, lat, lng, emit);
        },
      );
      return;
    }
    // Nominatim (Leaflet fallback)
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=fr`,
      { headers: { Accept: 'application/json' } },
    )
      .then((r) => r.json())
      .then((data: { display_name?: string }) => {
        const address = data?.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        this.emitPick(address, lat, lng, emit);
      })
      .catch(() => {
        const address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        this.emitPick(address, lat, lng, emit);
      });
  }
}

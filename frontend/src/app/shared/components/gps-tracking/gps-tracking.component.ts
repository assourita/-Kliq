import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, AfterViewInit, Input, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { Subscription, interval } from 'rxjs';
import * as L from 'leaflet';
import { loadGoogleMaps } from '../../../core/utils/google-maps-loader';
import { blocktaskGoogleMapOptions } from '../../../core/constants/google-maps';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';

interface Location {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

interface TrackingData {
  missionId: string;
  providerId: string;
  providerName: string;
  pickup: Location;
  delivery: Location;
  currentPosition?: Location;
  path: Location[];
  status: string;
  estimatedArrival?: string;
}


const BAMAKO_CENTER: L.LatLngExpression = [12.6392, -8.0029];

@Component({
  selector: 'app-gps-tracking',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatSnackBarModule, MatProgressSpinnerModule, MatChipsModule
  ],
  template: `
    <div class="tracking-container">
      <!-- Header -->
      <div class="tracking-header">
        <div class="mission-info">
          <h2><mat-icon>gps_fixed</mat-icon> Suivi GPS</h2>
          <p *ngIf="trackingData">Mission: {{ trackingData.missionId }}</p>
        </div>
        <div class="status-badge" *ngIf="trackingData" [class]="trackingData.status">
          {{ getStatusLabel(trackingData.status) }}
        </div>
      </div>

      <!-- Provider Info -->
      <div class="provider-bar" *ngIf="trackingData">
        <div class="provider-info">
          <div class="avatar">
            {{ trackingData.providerName.charAt(0) }}
          </div>
          <div>
            <h4>{{ trackingData.providerName }}</h4>
            <span class="live-badge" *ngIf="isLive">
              <span class="pulse"></span> En direct
            </span>
          </div>
        </div>
        <div class="eta" *ngIf="trackingData.estimatedArrival">
          <mat-icon>schedule</mat-icon>
          <span>Arrivée estimée: {{ trackingData.estimatedArrival }}</span>
        </div>
      </div>

      <!-- Map Container -->
      <div class="map-wrapper">
        <div class="map-container" #mapContainer>
          <div class="map-placeholder" *ngIf="!mapLoaded">
            <mat-spinner diameter="50"></mat-spinner>
            <p>Chargement de la carte...</p>
          </div>
          <div class="map-error" *ngIf="mapError">
            <mat-icon>error_outline</mat-icon>
            <p>Impossible de charger la carte</p>
            <button mat-raised-button color="primary" (click)="initMap()">Réessayer</button>
          </div>
        </div>

        <!-- Map Controls -->
        <div class="map-controls">
          <button mat-icon-button (click)="zoomIn()" matTooltip="Zoom +">
            <mat-icon>add</mat-icon>
          </button>
          <button mat-icon-button (click)="zoomOut()" matTooltip="Zoom -">
            <mat-icon>remove</mat-icon>
          </button>
          <button mat-icon-button (click)="centerOnProvider()" matTooltip="Centrer sur le prestataire">
            <mat-icon>my_location</mat-icon>
          </button>
          <button mat-icon-button (click)="centerOnRoute()" matTooltip="Voir tout l'itinéraire">
            <mat-icon>zoom_out_map</mat-icon>
          </button>
        </div>

        <!-- Legend -->
        <div class="map-legend">
          <div class="legend-item">
            <span class="marker pickup"></span> Point de départ
          </div>
          <div class="legend-item">
            <span class="marker delivery"></span> Destination
          </div>
          <div class="legend-item">
            <span class="marker current"></span> Position actuelle
          </div>
        </div>
      </div>

      <!-- Stats -->
      <div class="tracking-stats" *ngIf="trackingData">
        <div class="stat-item">
          <mat-icon>straighten</mat-icon>
          <div>
            <span class="value">{{ distanceRemaining | number:'1.1-1' }} km</span>
            <span class="label">Distance restante</span>
          </div>
        </div>
        <div class="stat-item">
          <mat-icon>speed</mat-icon>
          <div>
            <span class="value">{{ currentSpeed | number:'1.0-0' }} km/h</span>
            <span class="label">Vitesse actuelle</span>
          </div>
        </div>
        <div class="stat-item">
          <mat-icon>timer</mat-icon>
          <div>
            <span class="value">{{ timeElapsed }}</span>
            <span class="label">Temps écoulé</span>
          </div>
        </div>
        <div class="stat-item">
          <mat-icon>place</mat-icon>
          <div>
            <span class="value">{{ distanceTraveled | number:'1.1-1' }} km</span>
            <span class="label">Distance parcourue</span>
          </div>
        </div>
      </div>

      <!-- Provider Controls (only visible to provider) -->
      <div class="provider-controls" *ngIf="isProvider">
        <mat-card>
          <mat-card-header>
            <mat-card-title>Partager ma position</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <div class="location-sharing">
              <div class="current-coords" *ngIf="currentPosition">
                <span>Lat: {{ currentPosition.latitude | number:'1.6-6' }}</span>
                <span>Lng: {{ currentPosition.longitude | number:'1.6-6' }}</span>
                <span class="accuracy" *ngIf="currentPosition.accuracy">
                  Précision: ±{{ currentPosition.accuracy | number:'1.0-0' }}m
                </span>
              </div>
              <button mat-raised-button color="primary" (click)="startSharing()" *ngIf="!isSharing">
                <mat-icon>location_searching</mat-icon> Démarrer le partage
              </button>
              <button mat-raised-button color="warn" (click)="stopSharing()" *ngIf="isSharing">
                <mat-icon>location_disabled</mat-icon> Arrêter le partage
              </button>
            </div>
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .tracking-container {
      padding: 16px; max-width: 100%; margin: 0 auto;
      width: 100%; min-width: 0; box-sizing: border-box; overflow-x: hidden;
      
      .tracking-header {
        display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;
        gap: 12px; flex-wrap: wrap; min-width: 0;
        .mission-info {
          h2 { margin: 0; display: flex; align-items: center; gap: 12px; }
          p { margin: 4px 0 0; color: #666; }
        }
        .status-badge {
          padding: 8px 16px; border-radius: 20px; font-size: 13px; font-weight: 600;
          &.in_progress { background: #fef3c7; color: #92400e; }
          &.accepted { background: #dbeafe; color: #1e40af; }
          &.completed { background: #d1fae5; color: #065f46; }
        }
      }
      
      .provider-bar {
        display: flex; justify-content: space-between; align-items: center;
        background: #fff; padding: 16px; border-radius: 18px;
        margin-bottom: 20px; box-shadow: var(--bt-shadow-soft);
        gap: 12px; flex-wrap: wrap; min-width: 0;
        
        .provider-info {
          display: flex; align-items: center; gap: 12px;
          .avatar {
            width: 40px; height: 40px; border-radius: 50%;
            background: linear-gradient(135deg, #2F6BFF, #7FA6FF);
            display: flex; align-items: center; justify-content: center;
            color: #fff; font-weight: 600;
          }
          h4 { margin: 0 0 4px; }
          .live-badge {
            display: flex; align-items: center; gap: 6px;
            font-size: 12px; color: #10b981; font-weight: 500;
            .pulse {
              width: 8px; height: 8px; background: #10b981; border-radius: 50%;
              animation: pulse 2s infinite;
            }
          }
        }
        
        .eta {
          display: flex; align-items: center; gap: 8px;
          color: #666; font-size: 14px;
        }
      }
      
      @keyframes pulse {
        0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
        70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
        100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
      }
      
      .map-wrapper {
        position: relative; margin-bottom: 20px; min-width: 0; max-width: 100%;
        
        .map-container {
          height: 500px; background: #f5f5f5; border-radius: 16px;
          overflow: hidden; position: relative; z-index: 0; max-width: 100%;
          
          .map-placeholder, .map-error {
            position: absolute; top: 0; left: 0; right: 0; bottom: 0;
            display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 16px;
            color: #666;
          }
          .map-error mat-icon { font-size: 48px; color: #ef4444; }
        }
        
        .map-controls {
          position: absolute; top: 16px; right: 16px;
          display: flex; flex-direction: column; gap: 8px;
          button {
            background: #fff; box-shadow: var(--bt-shadow-soft);
          }
        }
        
        .map-legend {
          position: absolute; bottom: 16px; left: 16px;
          background: #fff; padding: 12px 16px; border-radius: 12px;
          box-shadow: var(--bt-shadow-soft);
          
          .legend-item {
            display: flex; align-items: center; gap: 8px;
            font-size: 12px; margin-bottom: 8px;
            &:last-child { margin-bottom: 0; }
            
            .marker {
              width: 12px; height: 12px; border-radius: 50%;
              &.pickup { background: #3b82f6; }
              &.delivery { background: #10b981; }
              &.current { background: #ef4444; border: 2px solid #fff; }
            }
          }
        }
      }
      
      .tracking-stats {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 16px;
        margin-bottom: 24px;
        min-width: 0;
        width: 100%;
        
        .stat-item {
          background: #fff; padding: 16px; border-radius: 18px;
          display: flex; align-items: center; gap: 12px;
          box-shadow: var(--bt-shadow-soft);
          min-width: 0;
          
          mat-icon { font-size: 28px; width: 28px; height: 28px; color: #2F6BFF; flex-shrink: 0; }
          
          > div { min-width: 0; }
          .value {
            display: block; font-size: 18px; font-weight: 700; color: #1f2937;
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          }
          .label { font-size: 12px; color: #6b7280; }
        }
      }
      
      .provider-controls {
        min-width: 0; max-width: 100%;
        .location-sharing {
          display: flex; flex-direction: column; gap: 16px;
          
          .current-coords {
            display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 13px; color: #666;
            word-break: break-all;
            .accuracy { color: #10b981; font-weight: 500; }
          }
          
          button { align-self: stretch; }
        }
      }
    }
    
    @media (max-width: 960px) {
      .tracking-container {
        padding: 0;
        .map-container { height: 320px; border-radius: 18px; }
        .map-legend { max-width: calc(100% - 24px); font-size: 11px; }
        .tracking-stats {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          .stat-item { padding: 12px; gap: 10px; }
          .stat-item mat-icon { font-size: 22px; width: 22px; height: 22px; }
          .stat-item .value { font-size: 15px; }
          .stat-item .label { font-size: 11px; }
        }
      }
    }

    @media (max-width: 420px) {
      .tracking-container .tracking-stats {
        grid-template-columns: 1fr 1fr;
        .stat-item { flex-direction: column; align-items: flex-start; gap: 6px; }
      }
    }

    /* Design system BlockTask — suivi façon « course en direct » */
    .tracking-container .tracking-header { display: none; }
    .tracking-container .tracking-header .status-badge {
      border-radius: 6px; font-size: 12px; font-weight: 600; padding: 2px 8px;
      &.in_progress, &.accepted { background: #EEF3FF; color: #1849D6; }
      &.completed { background: #ECFDF3; color: #067647; }
    }
    .tracking-container .provider-bar {
      border: 1px solid var(--bt-border); border-radius: 14px; box-shadow: var(--bt-shadow-xs);
      padding: 12px 14px; margin-bottom: 12px;
      .provider-info .avatar { background: var(--bt-navy-900); font-size: 13px; }
      .provider-info h4 { font-size: 14px; font-weight: 600; color: var(--bt-ink); }
      .provider-info .live-badge { color: var(--bt-success-strong); font-weight: 600; }
      .provider-info .live-badge .pulse { background: var(--bt-success); }
      .eta { padding: 6px 10px; border-radius: 8px; background: var(--bt-navy-900); color: #fff; font-weight: 600; font-size: 13px; }
      .eta mat-icon { font-size: 16px; width: 16px; height: 16px; }
    }
    .tracking-container .map-wrapper {
      margin-bottom: 12px;
      .map-container { border-radius: 14px; border: 1px solid var(--bt-border); background: #EEF0F3; }
      .map-controls button { border-radius: 10px; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-card); }
      .map-legend { border-radius: 10px; border: 1px solid var(--bt-border); box-shadow: var(--bt-shadow-card); padding: 10px 12px; }
      .map-legend .marker.pickup { background: var(--bt-blue); }
      .map-legend .marker.delivery { background: var(--bt-success); }
      .map-legend .marker.current { background: var(--bt-navy-900); }
    }
    .tracking-container .tracking-stats {
      gap: 0; margin-bottom: 16px; border: 1px solid var(--bt-border); border-radius: 14px;
      background: #fff; box-shadow: var(--bt-shadow-xs); overflow: hidden;
      .stat-item { border-radius: 0; box-shadow: none; border-right: 1px solid var(--bt-border); padding: 14px 16px; }
      .stat-item:last-child { border-right: none; }
      .stat-item mat-icon { font-size: 20px; width: 20px; height: 20px; color: var(--bt-subtle); }
      .stat-item .value { font-size: 17px; font-weight: 650; color: var(--bt-ink); font-variant-numeric: tabular-nums; }
      .stat-item .label { color: var(--bt-muted); }
    }
    @media (max-width: 960px) {
      .tracking-container .tracking-stats .stat-item { border-right: none; border-bottom: 1px solid var(--bt-border); }
    }
  `]
})
export class GpsTrackingComponent implements OnInit, OnDestroy, OnChanges, AfterViewInit {
  @Input() missionId?: string;
  @ViewChild('mapContainer') mapContainer!: ElementRef;
  
  private apiUrl = environment.apiUrl;
  private wsBase = (environment.wsUrl || environment.apiUrl.replace('/api', '').replace(/^http/, 'ws'))
    .replace(/\/$/, '')
    .replace(/\/ws$/i, '');
  private map?: L.Map;
  private markersLayer?: L.LayerGroup;
  private pathLine?: L.Polyline;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private googleMap?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private googleMarkers: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private googlePath?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private googleDirections?: any;
  private useGoogleMaps = false;
  private refreshSub?: Subscription;
  private watchId?: number;
  private ws?: WebSocket;
  private lastLocationSentAt = 0;
  private readonly locationSendIntervalMs = 10000;
  private wsFailed = false;
  
  trackingData?: TrackingData;
  mapLoaded = false;
  mapError = false;
  isLive = false;
  isSharing = false;
  isProvider = false;
  
  currentPosition?: Location;
  distanceRemaining = 0;
  currentSpeed = 0;
  timeElapsed = '00:00';
  distanceTraveled = 0;
  
  private startTime?: Date;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    const user = this.authService.getCurrentUser();
    this.isProvider = user?.active_role === 'provider' || user?.user_type === 'provider';
    
    this.route.params.subscribe(params => {
      if (params['missionId']) {
        this.missionId = params['missionId'];
        this.loadTrackingData();
        if (!this.isProvider) {
          this.connectWebSocket();
        }
      }
    });
    
    if (this.missionId) {
      this.loadTrackingData();
    }

    // Rafraîchissement REST (fonctionne sans WebSocket / Redis)
    this.refreshSub = interval(10000).subscribe(() => {
      if (this.missionId) {
        this.loadTrackingData(false);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['missionId']?.currentValue) {
      this.loadTrackingData();
      if (!this.isProvider) {
        this.connectWebSocket();
      }
      if (this.mapLoaded) {
        setTimeout(() => this.map?.invalidateSize(), 100);
      }
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 0);
  }

  ngOnDestroy(): void {
    this.refreshSub?.unsubscribe();
    this.stopSharing();
    this.ws?.close();
    this.map?.remove();
    this.clearGoogleOverlays();
  }

  private clearGoogleOverlays(): void {
    this.googleMarkers.forEach((m) => m.setMap(null));
    this.googleMarkers = [];
    this.googlePath?.setMap(null);
    this.googlePath = undefined;
    this.googleDirections?.setMap(null);
  }

  private connectWebSocket(): void {
    if (!this.missionId || this.wsFailed || this.isProvider) return;
    // Évite les multi-connexions (ngOnInit + ngOnChanges / HMR)
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.ws?.close();
    this.ws = undefined;

    const token = this.authService.getToken();
    if (!token) {
      this.wsFailed = true;
      return;
    }
    const wsUrl = `${this.wsBase}/ws/tracking/mission/${this.missionId}/?token=${token}`;
    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;
      socket.onopen = () => {
        if (this.ws === socket) this.isLive = true;
      };
      socket.onmessage = (event) => {
        if (this.ws !== socket) return;
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'gps_update' && data.location) {
            this.applyLocationUpdate(data.location);
          }
        } catch {
          /* ignore malformed */
        }
      };
      socket.onerror = () => {
        // Le navigateur log déjà l'échec ; on bascule silencieusement sur le polling REST
        this.wsFailed = true;
        this.isLive = false;
        try { socket.close(); } catch { /* noop */ }
        if (this.ws === socket) this.ws = undefined;
      };
      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = undefined;
          this.isLive = false;
          // Ne pas retenter en boucle si le serveur WS n'est pas dispo (runserver WSGI, etc.)
          this.wsFailed = true;
        }
      };
    } catch {
      this.wsFailed = true;
      this.isLive = false;
    }
  }

  private applyLocationUpdate(location: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp?: string;
  }): void {
    this.currentPosition = {
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      timestamp: location.timestamp || new Date().toISOString(),
    };
    if (this.trackingData) {
      this.trackingData.currentPosition = this.currentPosition;
      this.trackingData.path = [...(this.trackingData.path || []), this.currentPosition];
    }
    this.isLive = true;
    if (this.mapLoaded) this.updateMap();
    this.calculateStats();
  }

  private h(): HttpHeaders {
    const token = this.authService.getToken();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  initMap(): void {
    if (!this.mapContainer?.nativeElement || this.map || this.googleMap) {
      if (this.map) this.map.invalidateSize();
      return;
    }

    const apiKey = environment.googleMapsApiKey;
    if (apiKey) {
      loadGoogleMaps(apiKey).then((maps) => {
        this.useGoogleMaps = true;
        this.googleMap = new maps.Map(
          this.mapContainer.nativeElement,
          blocktaskGoogleMapOptions(),
        );
        this.googleDirections = new maps.DirectionsRenderer({
          map: this.googleMap,
          suppressMarkers: true,
          polylineOptions: { strokeColor: '#2F6BFF', strokeWeight: 5 },
        });
        this.mapLoaded = true;
        this.mapError = false;
        if (this.trackingData) this.updateMap();
      }).catch(() => this.initLeafletMap());
      return;
    }

    this.initLeafletMap();
  }

  private initLeafletMap(): void {
    try {
      this.useGoogleMaps = false;
      this.map = L.map(this.mapContainer.nativeElement, { zoomControl: false }).setView(BAMAKO_CENTER, 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(this.map);
      this.markersLayer = L.layerGroup().addTo(this.map);
      this.mapLoaded = true;
      this.mapError = false;
      if (this.trackingData) this.updateMap();
    } catch {
      this.mapError = true;
    }
  }

  loadTrackingData(showLoading = true): void {
    if (!this.missionId) return;
    
    this.http.get<any>(`${this.apiUrl}/missions/${this.missionId}/tracking/`, { headers: this.h() }).subscribe({
      next: (data) => {
        this.trackingData = data;
        this.isLive = data.status === 'in_progress';
        
        if (data.currentPosition) {
          this.currentPosition = data.currentPosition;
        }
        
        this.calculateStats();
        
        if (this.mapLoaded) {
          this.updateMap();
        }
      },
      error: () => {
        this.snackBar.open('Erreur chargement tracking', 'Fermer', { duration: 3000 });
      }
    });
  }

  private updateMap(): void {
    if (!this.trackingData) return;

    if (this.useGoogleMaps && this.googleMap) {
      this.updateGoogleMap();
      return;
    }

    if (!this.map || !this.markersLayer) return;

    const { pickup, delivery, currentPosition, path } = this.trackingData;
    this.markersLayer.clearLayers();
    if (this.pathLine) {
      this.map.removeLayer(this.pathLine);
      this.pathLine = undefined;
    }

    L.circleMarker([pickup.latitude, pickup.longitude], {
      radius: 8, color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 1, weight: 2,
    }).bindTooltip('Départ').addTo(this.markersLayer);

    L.circleMarker([delivery.latitude, delivery.longitude], {
      radius: 8, color: '#047857', fillColor: '#10b981', fillOpacity: 1, weight: 2,
    }).bindTooltip('Arrivée').addTo(this.markersLayer);

    if (currentPosition) {
      L.circleMarker([currentPosition.latitude, currentPosition.longitude], {
        radius: 10, color: '#b91c1c', fillColor: '#ef4444', fillOpacity: 1, weight: 2,
      }).bindTooltip('Position actuelle').addTo(this.markersLayer);
    }

    if (path && path.length > 1) {
      this.pathLine = L.polyline(
        path.map(p => [p.latitude, p.longitude] as L.LatLngExpression),
        { color: '#2F6BFF', weight: 4, opacity: 0.9 },
      ).addTo(this.map);
    }

    this.centerOnRoute();
  }

  private updateGoogleMap(): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (window as any).google;
    if (!this.googleMap || !this.trackingData || !g?.maps) return;
    const maps = g.maps;
    const { pickup, delivery, currentPosition, path } = this.trackingData;
    this.clearGoogleOverlays();

    const addMarker = (lat: number, lng: number, title: string, color: string) => {
      const m = new maps.Marker({
        position: { lat, lng },
        map: this.googleMap,
        title,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
      });
      this.googleMarkers.push(m);
    };

    addMarker(pickup.latitude, pickup.longitude, 'Départ', '#3b82f6');
    addMarker(delivery.latitude, delivery.longitude, 'Arrivée', '#10b981');
    if (currentPosition) {
      addMarker(currentPosition.latitude, currentPosition.longitude, 'Position actuelle', '#ef4444');
    }

    if (path && path.length > 1) {
      this.googlePath = new maps.Polyline({
        path: path.map((p) => ({ lat: p.latitude, lng: p.longitude })),
        geodesic: true,
        strokeColor: '#2F6BFF',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map: this.googleMap,
      });
    }

    if (pickup.latitude && delivery.latitude && this.googleDirections) {
      const svc = new maps.DirectionsService();
      svc.route(
        {
          origin: { lat: pickup.latitude, lng: pickup.longitude },
          destination: { lat: delivery.latitude, lng: delivery.longitude },
          travelMode: maps.TravelMode.DRIVING,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (result: any, status: string) => {
          if (status === 'OK' && result) {
            this.googleDirections!.setDirections(result);
          }
        },
      );
    }

    this.centerOnRoute();
  }

  private calculateStats(): void {
    if (!this.trackingData || !this.currentPosition) return;
    
    // Distance restante (simplifiée)
    const toRad = (x: number) => x * Math.PI / 180;
    const R = 6371; // km
    const dLat = toRad(this.trackingData.delivery.latitude - this.currentPosition.latitude);
    const dLon = toRad(this.trackingData.delivery.longitude - this.currentPosition.longitude);
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(toRad(this.currentPosition.latitude)) * Math.cos(toRad(this.trackingData.delivery.latitude)) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    this.distanceRemaining = R * c;
    
    // Temps écoulé
    if (this.startTime) {
      const diff = Date.now() - this.startTime.getTime();
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(minutes / 60);
      this.timeElapsed = `${hours.toString().padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}`;
    }
  }

  startSharing(): void {
    if (!navigator.geolocation) {
      this.snackBar.open('Géolocalisation non supportée', 'Fermer', { duration: 3000 });
      return;
    }
    
    this.isSharing = true;
    this.startTime = new Date();
    
    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        this.currentPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date().toISOString()
        };
        
        if (this.missionId) {
          const now = Date.now();
          if (now - this.lastLocationSentAt >= this.locationSendIntervalMs) {
            this.lastLocationSentAt = now;
            const speedKmh = position.coords.speed != null
              ? Math.round(position.coords.speed * 3.6)
              : undefined;
            this.http.post<Location>(`${this.apiUrl}/missions/${this.missionId}/location/`, {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              speed: speedKmh,
              timestamp: new Date().toISOString(),
            }, { headers: this.h() }).subscribe({
              next: (loc) => {
                if (loc?.latitude != null) {
                  this.applyLocationUpdate(loc);
                }
              },
              error: (err) => {
                const msg = err.error?.error || err.error?.timestamp?.[0] || 'Erreur envoi position';
                this.snackBar.open(msg, 'Fermer', { duration: 4000 });
              },
            });
          }
        }
        
        if (this.mapLoaded) {
          this.updateMap();
        }
        this.calculateStats();
      },
      (error) => {
        this.snackBar.open(`Erreur GPS: ${error.message}`, 'Fermer', { duration: 3000 });
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
    );
    
    this.snackBar.open('Partage de position démarré', 'Fermer', { duration: 2000 });
  }

  stopSharing(): void {
    if (this.watchId !== undefined) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = undefined;
    }
    this.isSharing = false;
    this.snackBar.open('Partage de position arrêté', 'Fermer', { duration: 2000 });
  }

  zoomIn(): void {
    if (this.googleMap) {
      this.googleMap.setZoom((this.googleMap.getZoom() || 12) + 1);
      return;
    }
    this.map?.zoomIn();
  }

  zoomOut(): void {
    if (this.googleMap) {
      this.googleMap.setZoom((this.googleMap.getZoom() || 12) - 1);
      return;
    }
    this.map?.zoomOut();
  }

  centerOnProvider(): void {
    if (!this.currentPosition) return;
    if (this.googleMap) {
      this.googleMap.setCenter({
        lat: this.currentPosition.latitude,
        lng: this.currentPosition.longitude,
      });
      this.googleMap.setZoom(16);
      return;
    }
    this.map?.setView([this.currentPosition.latitude, this.currentPosition.longitude], 16);
  }

  centerOnRoute(): void {
    if (!this.trackingData) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (window as any).google;
    if (this.googleMap && g?.maps) {
      const bounds = new g.maps.LatLngBounds();
      bounds.extend({ lat: this.trackingData.pickup.latitude, lng: this.trackingData.pickup.longitude });
      bounds.extend({ lat: this.trackingData.delivery.latitude, lng: this.trackingData.delivery.longitude });
      if (this.currentPosition) {
        bounds.extend({ lat: this.currentPosition.latitude, lng: this.currentPosition.longitude });
      }
      this.googleMap.fitBounds(bounds, 40);
      return;
    }
    if (!this.map) return;
    const points: L.LatLngExpression[] = [
      [this.trackingData.pickup.latitude, this.trackingData.pickup.longitude],
      [this.trackingData.delivery.latitude, this.trackingData.delivery.longitude],
    ];
    if (this.currentPosition) {
      points.push([this.currentPosition.latitude, this.currentPosition.longitude]);
    }
    this.map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      accepted: 'En attente',
      in_progress: 'En cours',
      submitted: 'Prêtes à livrer',
      completed: 'Terminée'
    };
    return labels[status] || status;
  }
}

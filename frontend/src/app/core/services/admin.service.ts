import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AdminStats {
  total_users: number;
  total_clients: number;
  total_providers: number;
  total_enterprises: number;
  total_missions: number;
  pending_kyc: number;
  pending_disputes: number;
  active_missions: number;
  completed_missions: number;
}

export interface AdminActivity {
  type: string;
  icon: string;
  text: string;
  time: string;
  time_display: string;
}

export interface AdminFinances {
  currency: string;
  platform_fees_total: number;
  platform_fees_this_month: number;
  payment_volume_total: number;
  payment_volume_this_month: number;
  escrow_locked: number;
  provider_deposits_locked: number;
  enterprise_deposits_locked: number;
  provider_deposits_available: number;
  enterprise_deposits_available: number;
  total_deposits_locked: number;
  total_funds_blocked: number | string;
  active_funded_missions: number;
  active_in_progress_missions: number;
  payments_pending: number;
  payments_failed: number;
  escrow_transactions_pending: number;
  sandbox_mode: boolean;
}

export interface MarketplaceStats {
  catalog_services_total: number;
  catalog_services_active: number;
  offers_total: number;
  offers_open: number;
  offers_accepted: number;
  negotiations_open: number;
  negotiations_agreed: number;
  agreements_total: number;
  guarantees_held: number;
  guarantees_released: number;
  guarantees_contested: number;
  platform_commissions_total: number | string;
  platform_commissions_this_month: number | string;
}

export interface PlatformSettings {
  maintenance_mode: boolean;
  registration_open: boolean;
  email_notifications: boolean;
  service_fee_percent: number;
  default_currency: string;
  require_2fa_admin: boolean;
  require_kyc: boolean;
  updated_at?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.apiUrl}/users/admin/stats/`);
  }

  getRecentActivity(): Observable<AdminActivity[]> {
    return this.http.get<AdminActivity[]>(`${this.apiUrl}/users/admin/activity/`);
  }

  getFinances(): Observable<AdminFinances | null> {
    return this.http
      .get<{ finances?: AdminFinances }>(`${this.apiUrl}/analytics/dashboard/`)
      .pipe(map((r) => r?.finances ?? null));
  }

  getMarketplaceStats(): Observable<MarketplaceStats | null> {
    return this.http
      .get<{ marketplace?: MarketplaceStats }>(`${this.apiUrl}/analytics/marketplace/`)
      .pipe(map((r) => r?.marketplace ?? null));
  }

  getPlatformSettings(): Observable<PlatformSettings> {
    return this.http.get<PlatformSettings>(`${this.apiUrl}/config/platform-settings/`);
  }

  updatePlatformSettings(data: Partial<PlatformSettings>): Observable<PlatformSettings> {
    return this.http.patch<PlatformSettings>(`${this.apiUrl}/config/platform-settings/`, data);
  }
}

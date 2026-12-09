import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type PricingType = 'fixed' | 'negotiable' | 'quote';
export type ServiceStatus = 'draft' | 'active' | 'paused' | 'archived';

export interface CatalogProvider {
  id: string;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  city?: string;
  user_type?: string;
  profile_picture?: string;
  reputation_score?: number | null;
  missions_completed?: number;
}

export interface ServiceOption {
  id?: string;
  name: string;
  description?: string;
  price: number | string;
  is_active?: boolean;
  is_required?: boolean;
  sort_order?: number;
}

export interface CatalogServiceItem {
  id: string;
  title: string;
  slug?: string;
  description: string;
  pricing_type: PricingType;
  price: number | string;
  min_price?: number | string | null;
  currency: string;
  estimated_duration_minutes?: number;
  service_area?: string;
  city?: string;
  status: ServiceStatus;
  is_featured?: boolean;
  cover_image_url?: string | null;
  provider?: CatalogProvider;
  category?: string;
  category_name?: string;
  options_count?: number;
  options?: ServiceOption[];
  media?: { id: string; image_url?: string; caption?: string }[];
  views_count?: number;
  orders_count?: number;
  execution_delay_hours?: number;
  conditions?: string;
  includes?: string;
  excludes?: string;
  materials_provided?: string;
  auto_accept_orders?: boolean;
  offer_validity_hours?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CatalogOrderPayload {
  address?: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  scheduled_at?: string | null;
  option_ids?: string[];
}

export interface CatalogServiceWrite {
  title: string;
  description: string;
  category?: string | null;
  pricing_type: PricingType;
  price: number | string;
  min_price?: number | string | null;
  currency?: string;
  estimated_duration_minutes?: number;
  service_area?: string;
  city?: string;
  conditions?: string;
  includes?: string;
  excludes?: string;
  materials_provided?: string;
  execution_delay_hours?: number;
  status?: ServiceStatus;
  auto_accept_orders?: boolean;
  options?: ServiceOption[];
}

interface Paginated<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: T[];
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly base = `${environment.apiUrl}/catalog`;

  constructor(private http: HttpClient) {}

  explore(params: Record<string, string | number | boolean | undefined> = {}): Observable<CatalogServiceItem[]> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        httpParams = httpParams.set(k, String(v));
      }
    });
    return this.http.get<Paginated<CatalogServiceItem> | CatalogServiceItem[]>(`${this.base}/services/explore/`, { params: httpParams }).pipe(
      map((res) => Array.isArray(res) ? res : (res.results || [])),
    );
  }

  mine(): Observable<CatalogServiceItem[]> {
    return this.http.get<Paginated<CatalogServiceItem> | CatalogServiceItem[]>(`${this.base}/services/mine/`).pipe(
      map((res) => Array.isArray(res) ? res : (res.results || [])),
    );
  }

  get(id: string): Observable<CatalogServiceItem> {
    return this.http.get<CatalogServiceItem>(`${this.base}/services/${id}/`);
  }

  create(payload: CatalogServiceWrite): Observable<CatalogServiceItem> {
    return this.http.post<CatalogServiceItem>(`${this.base}/services/`, payload);
  }

  update(id: string, payload: Partial<CatalogServiceWrite>): Observable<CatalogServiceItem> {
    return this.http.patch<CatalogServiceItem>(`${this.base}/services/${id}/`, payload);
  }

  publish(id: string): Observable<CatalogServiceItem> {
    return this.http.post<CatalogServiceItem>(`${this.base}/services/${id}/publish/`, {});
  }

  pause(id: string): Observable<CatalogServiceItem> {
    return this.http.post<CatalogServiceItem>(`${this.base}/services/${id}/pause/`, {});
  }

  duplicate(id: string): Observable<CatalogServiceItem> {
    return this.http.post<CatalogServiceItem>(`${this.base}/services/${id}/duplicate/`, {});
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/services/${id}/`);
  }

  order(id: string, payload: CatalogOrderPayload): Observable<any> {
    return this.http.post(`${this.base}/services/${id}/order/`, payload);
  }

  confirmBooking(missionId: string): Observable<any> {
    return this.http.post(`${this.base}/bookings/${missionId}/confirm/`, {});
  }

  myBookings(): Observable<any[]> {
    return this.http.get<Paginated<any> | any[]>(`${this.base}/bookings/`).pipe(
      map((res) => Array.isArray(res) ? res : (res.results || [])),
    );
  }
}

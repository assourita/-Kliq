import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type PurchaseKind = 'provider_pro' | 'enterprise_pro' | 'mission_boost' | 'profile_boost' | 'client_regular';

export interface SubscriptionOffers {
  /** Offres que ce compte peut acheter. */
  kinds: PurchaseKind[];
  /** Dernier jour de la période de lancement gratuite, ou null. */
  launch_free_until: string | null;
  client_regular: {
    ends_at: string;
    whatsapp_url: string;
    summary: { month: string; published: number; completed: number; spent: number };
  } | null;
  prices: Record<PurchaseKind, number>;
  durations: Record<PurchaseKind, number>;
  labels: Record<PurchaseKind, string>;
  subscription_kind: 'provider_pro' | 'enterprise_pro';
  active_subscription: { kind: PurchaseKind; label: string; ends_at: string } | null;
  profile_boost_until: string | null;
  quota: { unlimited: boolean; limit: number; used: number; remaining: number | null };
}

export interface Purchase {
  id: string;
  kind: PurchaseKind;
  kind_label: string;
  mission: string | null;
  mission_title: string | null;
  amount: string;
  duration_days: number;
  status: 'pending' | 'paid' | 'failed';
  status_label: string;
  starts_at: string | null;
  ends_at: string | null;
  checkout_url: string;
  created_at: string;
  message?: string;
}

export interface PurchasePayload {
  kind: PurchaseKind;
  mission_id?: string;
  phone_number: string;
  operator: string;
}

@Injectable({ providedIn: 'root' })
export class SubscriptionsService {
  private readonly base = `${environment.apiUrl}/subscriptions`;

  constructor(private http: HttpClient) {}

  offers(): Observable<SubscriptionOffers> {
    return this.http.get<SubscriptionOffers>(`${this.base}/offers/`);
  }

  purchases(): Observable<Purchase[]> {
    return this.http.get<Purchase[]>(`${this.base}/purchases/`);
  }

  buy(payload: PurchasePayload): Observable<Purchase> {
    return this.http.post<Purchase>(`${this.base}/purchases/`, payload);
  }

  sync(id: string): Observable<Purchase> {
    return this.http.post<Purchase>(`${this.base}/purchases/${id}/sync/`, {});
  }
}

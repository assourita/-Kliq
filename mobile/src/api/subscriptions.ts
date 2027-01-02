import { apiRequest } from './client';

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
  mission_title: string | null;
  amount: string;
  status: 'pending' | 'paid' | 'failed';
  status_label: string;
  ends_at: string | null;
  checkout_url: string;
  created_at: string;
  message?: string;
}

export function getOffers() {
  return apiRequest<SubscriptionOffers>('/subscriptions/offers/');
}

export function listPurchases() {
  return apiRequest<Purchase[]>('/subscriptions/purchases/');
}

export function buy(payload: { kind: PurchaseKind; mission_id?: string; phone_number: string; operator: string }) {
  return apiRequest<Purchase>('/subscriptions/purchases/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function syncPurchase(id: string) {
  return apiRequest<Purchase>(`/subscriptions/purchases/${id}/sync/`, { method: 'POST', body: '{}' });
}

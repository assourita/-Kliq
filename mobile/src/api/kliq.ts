import { apiRequest } from './client';

export interface PriceGuideEntry {
  category_id: string;
  name: string;
  slug: string;
  icon: string;
  sample_size: number;
  source: 'completed' | 'published';
  low: number | null;
  median: number | null;
  high: number | null;
}

export interface PriceGuide {
  min_samples: number;
  currency: string;
  categories: PriceGuideEntry[];
}

export function getPriceGuide() {
  return apiRequest<PriceGuide>('/missions/price-guide/');
}

export interface ReceiptPerson {
  id: string;
  name: string;
  phone: string;
  city: string;
}

export interface MissionReceipt {
  number: string;
  mission: { id: string; title: string; category: string; address: string; completed_at: string | null };
  client: ReceiptPerson | null;
  provider: ReceiptPerson | null;
  amount: number | null;
  currency: string;
  method: string;
  method_label: string;
  declared_at: string | null;
  confirmed_at: string | null;
  status: 'none' | 'declared' | 'confirmed';
  note: string;
}

export function getMissionReceipt(missionId: string) {
  return apiRequest<MissionReceipt>(`/missions/${missionId}/receipt/`);
}

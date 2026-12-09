import { apiRequest } from './client';

export type PricingType = 'fixed' | 'negotiable' | 'quote';

export interface CatalogServiceItem {
  id: string;
  title: string;
  description: string;
  pricing_type: PricingType;
  price: number | string;
  currency: string;
  city?: string;
  status: string;
  category?: string;
  category_name?: string;
  provider?: {
    id: string;
    first_name?: string;
    last_name?: string;
    display_name?: string;
    city?: string;
  };
}

export interface CatalogServiceWrite {
  title: string;
  description: string;
  category?: string | null;
  pricing_type: PricingType;
  price: number | string;
  currency?: string;
  city?: string;
  status?: string;
}

interface Paginated<T> {
  results?: T[];
}

function asList<T>(res: T[] | Paginated<T>): T[] {
  return Array.isArray(res) ? res : res.results || [];
}

export async function listPublicServices(params?: {
  q?: string;
  city?: string;
  category?: string;
}): Promise<CatalogServiceItem[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.city) qs.set('city', params.city);
  if (params?.category) qs.set('category', params.category);
  const query = qs.toString();
  const res = await apiRequest<CatalogServiceItem[] | Paginated<CatalogServiceItem>>(
    `/catalog/services/explore/${query ? `?${query}` : ''}`,
  );
  return asList(res);
}

export async function listMyServices(): Promise<CatalogServiceItem[]> {
  const res = await apiRequest<CatalogServiceItem[] | Paginated<CatalogServiceItem>>(
    '/catalog/services/mine/',
  );
  return asList(res);
}

export async function createService(payload: CatalogServiceWrite): Promise<CatalogServiceItem> {
  return apiRequest('/catalog/services/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function orderService(
  serviceId: string,
  payload: { address?: string; city?: string; notes?: string } = {},
): Promise<{ mission_id?: string; id?: string }> {
  return apiRequest(`/catalog/services/${serviceId}/order/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

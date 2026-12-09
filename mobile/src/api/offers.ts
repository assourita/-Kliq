import { apiRequest } from './client';

export interface OfferItem {
  id: string;
  mission: string;
  mission_title?: string;
  mission_budget?: number | string;
  provider?: {
    id: string;
    first_name?: string;
    last_name?: string;
    display_name?: string;
    city?: string;
  };
  price: number | string;
  currency: string;
  solution_description?: string;
  conditions?: string;
  estimated_duration_minutes?: number;
  status: string;
  is_open?: boolean;
  created_at?: string;
}

export interface PriceProposalItem {
  id: string;
  amount: number | string;
  currency: string;
  message?: string;
  status: string;
  is_actionable?: boolean;
  author?: { id: string; display_name?: string; first_name?: string; last_name?: string };
  created_at?: string;
}

export interface NegotiationItem {
  id: string;
  subject_type: string;
  status: string;
  final_price?: number | string | null;
  currency: string;
  mission?: string;
  mission_title?: string;
  service?: string;
  service_title?: string;
  offer_id?: string;
  client?: { id: string; display_name?: string };
  provider?: { id: string; display_name?: string };
  proposals: PriceProposalItem[];
  updated_at?: string;
}

export interface AgreementItem {
  id: string;
  mission: string;
  final_price: number | string;
  currency: string;
  status: string;
  version: number;
}

export async function submitOffer(payload: {
  mission_id: string;
  price: number | string;
  solution_description?: string;
  conditions?: string;
  estimated_duration_minutes?: number;
}): Promise<OfferItem> {
  return apiRequest('/offers/offers/submit/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function offersForMission(missionId: string): Promise<OfferItem[]> {
  const res = await apiRequest<OfferItem[] | { results: OfferItem[] }>(
    `/offers/offers/by-mission/?mission=${encodeURIComponent(missionId)}`,
  );
  return Array.isArray(res) ? res : res.results || [];
}

export async function selectOffer(offerId: string): Promise<AgreementItem> {
  return apiRequest(`/offers/offers/${offerId}/select/`, {
    method: 'POST',
    body: '{}',
  });
}

export async function withdrawOffer(offerId: string): Promise<OfferItem> {
  return apiRequest(`/offers/offers/${offerId}/withdraw/`, {
    method: 'POST',
    body: '{}',
  });
}

export async function startOfferNegotiation(
  offerId: string,
  amount: number | string,
  message = '',
): Promise<NegotiationItem> {
  return apiRequest('/offers/negotiations/start-offer/', {
    method: 'POST',
    body: JSON.stringify({ offer_id: offerId, amount, message }),
  });
}

export async function startCatalogNegotiation(
  serviceId: string,
  amount: number | string,
  message = '',
): Promise<NegotiationItem> {
  return apiRequest('/offers/negotiations/start-catalog/', {
    method: 'POST',
    body: JSON.stringify({ service_id: serviceId, amount, message }),
  });
}

export async function listNegotiations(): Promise<NegotiationItem[]> {
  const res = await apiRequest<NegotiationItem[] | { results: NegotiationItem[] }>(
    '/offers/negotiations/',
  );
  return Array.isArray(res) ? res : res.results || [];
}

export async function getNegotiation(id: string): Promise<NegotiationItem> {
  return apiRequest(`/offers/negotiations/${id}/`);
}

export async function acceptProposal(id: string): Promise<AgreementItem> {
  return apiRequest(`/offers/proposals/${id}/accept/`, {
    method: 'POST',
    body: '{}',
  });
}

export async function refuseProposal(id: string): Promise<NegotiationItem> {
  return apiRequest(`/offers/proposals/${id}/refuse/`, {
    method: 'POST',
    body: '{}',
  });
}

export async function counterProposal(
  id: string,
  amount: number | string,
  message = '',
): Promise<NegotiationItem> {
  return apiRequest(`/offers/proposals/${id}/counter/`, {
    method: 'POST',
    body: JSON.stringify({ amount, message }),
  });
}

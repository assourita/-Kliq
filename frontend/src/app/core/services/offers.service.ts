import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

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
  availability_note?: string;
  expires_at?: string;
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

@Injectable({ providedIn: 'root' })
export class OffersService {
  private readonly base = `${environment.apiUrl}/offers`;

  constructor(private http: HttpClient) {}

  submitOffer(payload: {
    mission_id: string;
    price: number | string;
    solution_description?: string;
    conditions?: string;
    estimated_duration_minutes?: number;
  }): Observable<OfferItem> {
    return this.http.post<OfferItem>(`${this.base}/offers/submit/`, payload);
  }

  offersForMission(missionId: string): Observable<OfferItem[]> {
    const params = new HttpParams().set('mission', missionId);
    return this.http.get<OfferItem[]>(`${this.base}/offers/by-mission/`, { params });
  }

  selectOffer(offerId: string): Observable<AgreementItem> {
    return this.http.post<AgreementItem>(`${this.base}/offers/${offerId}/select/`, {});
  }

  withdrawOffer(offerId: string): Observable<OfferItem> {
    return this.http.post<OfferItem>(`${this.base}/offers/${offerId}/withdraw/`, {});
  }

  startOfferNegotiation(offerId: string, amount: number | string, message = ''): Observable<NegotiationItem> {
    return this.http.post<NegotiationItem>(`${this.base}/negotiations/start-offer/`, {
      offer_id: offerId,
      amount,
      message,
    });
  }

  startCatalogNegotiation(serviceId: string, amount: number | string, message = ''): Observable<NegotiationItem> {
    return this.http.post<NegotiationItem>(`${this.base}/negotiations/start-catalog/`, {
      service_id: serviceId,
      amount,
      message,
    });
  }

  listNegotiations(): Observable<NegotiationItem[] | { results: NegotiationItem[] }> {
    return this.http.get<NegotiationItem[] | { results: NegotiationItem[] }>(`${this.base}/negotiations/`);
  }

  getNegotiation(id: string): Observable<NegotiationItem> {
    return this.http.get<NegotiationItem>(`${this.base}/negotiations/${id}/`);
  }

  acceptProposal(id: string): Observable<AgreementItem> {
    return this.http.post<AgreementItem>(`${this.base}/proposals/${id}/accept/`, {});
  }

  refuseProposal(id: string): Observable<NegotiationItem> {
    return this.http.post<NegotiationItem>(`${this.base}/proposals/${id}/refuse/`, {});
  }

  counterProposal(id: string, amount: number | string, message = ''): Observable<NegotiationItem> {
    return this.http.post<NegotiationItem>(`${this.base}/proposals/${id}/counter/`, { amount, message });
  }
}

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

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

export interface ReceiptPerson { id: string; name: string; phone: string; city: string; }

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

/** Fonctions propres à Kliq : tarifs indicatifs et reçus de paiement direct. */
@Injectable({ providedIn: 'root' })
export class KliqService {
  private readonly base = `${environment.apiUrl}/missions`;

  constructor(private http: HttpClient) {}

  priceGuide(): Observable<PriceGuide> {
    return this.http.get<PriceGuide>(`${this.base}/price-guide/`);
  }

  receipt(missionId: string): Observable<MissionReceipt> {
    return this.http.get<MissionReceipt>(`${this.base}/${missionId}/receipt/`);
  }
}

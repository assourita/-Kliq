import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface FinanceGuarantee {
  required: boolean;
  amount: string | number;
  currency: string;
  deposit_mode?: string;
  reason?: string;
  release_conditions?: string;
  status?: string;
}

export interface FinanceCommission {
  gross_amount: string | number;
  fee_percent: string | number;
  platform_fee: string | number;
  provider_amount: string | number;
  currency: string;
}

export interface FinanceSummary {
  mission_id?: string;
  guarantee: FinanceGuarantee;
  commission: FinanceCommission;
  client_pays?: string | number;
  provider_receives?: string | number;
  currency?: string;
  guarantee_record?: any;
  ledger?: any[];
}

@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly base = `${environment.apiUrl}/finance`;

  constructor(private http: HttpClient) {}

  preview(payload: {
    amount?: number | string;
    category_id?: string;
    mission_id?: string;
    provider_id?: string;
    currency?: string;
  }): Observable<FinanceSummary> {
    return this.http.post<FinanceSummary>(`${this.base}/preview/`, payload);
  }

  missionSummary(missionId: string): Observable<FinanceSummary> {
    return this.http.get<FinanceSummary>(`${this.base}/missions/${missionId}/summary/`);
  }

  syncGuarantee(missionId: string): Observable<any> {
    return this.http.post(`${this.base}/missions/${missionId}/sync-guarantee/`, {});
  }
}

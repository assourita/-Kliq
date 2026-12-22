import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export type ReportReason =
  | 'work_not_done' | 'unpaid' | 'no_show' | 'behavior' | 'fraud' | 'fake_profile' | 'other';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'work_not_done', label: 'Travail non fait ou mal fait' },
  { value: 'unpaid', label: 'Client qui ne paie pas' },
  { value: 'no_show', label: 'Absence au rendez-vous' },
  { value: 'behavior', label: 'Comportement inapproprié' },
  { value: 'fraud', label: 'Fraude ou arnaque' },
  { value: 'fake_profile', label: 'Faux profil' },
  { value: 'other', label: 'Autre' },
];

export interface ReportUser {
  id: string;
  full_name: string;
  user_type: string;
  is_active: boolean;
  suspended_until: string | null;
}

export interface UserReport {
  id: string;
  reporter: ReportUser | null;
  reported_user: ReportUser;
  mission: { id: string; title: string } | null;
  reason: ReportReason;
  reason_label: string;
  description: string;
  evidence: string | null;
  status: 'open' | 'under_review' | 'founded' | 'unfounded';
  status_label: string;
  sanction: '' | 'warning' | 'suspension' | 'ban';
  sanction_label: string;
  admin_note?: string;
  decided_at: string | null;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly base = `${environment.apiUrl}/reports`;

  constructor(private http: HttpClient) {}

  list(status?: string): Observable<UserReport[]> {
    const url = status ? `${this.base}/?status=${status}` : `${this.base}/`;
    return this.http.get<any>(url).pipe(map((r) => (Array.isArray(r) ? r : r?.results || [])));
  }

  create(payload: {
    reported_user_id: string;
    reason: ReportReason;
    description: string;
    mission_id?: string | null;
    evidence?: File | null;
  }): Observable<UserReport> {
    const form = new FormData();
    form.append('reported_user_id', payload.reported_user_id);
    form.append('reason', payload.reason);
    form.append('description', payload.description);
    if (payload.mission_id) form.append('mission_id', payload.mission_id);
    if (payload.evidence) form.append('evidence', payload.evidence);
    return this.http.post<UserReport>(`${this.base}/`, form);
  }

  review(id: string): Observable<UserReport> {
    return this.http.post<UserReport>(`${this.base}/${id}/review/`, {});
  }

  decide(id: string, founded: boolean, note: string): Observable<UserReport> {
    return this.http.post<UserReport>(`${this.base}/${id}/decide/`, { founded, note });
  }
}

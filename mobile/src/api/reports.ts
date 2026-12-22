import { apiFormRequest, apiRequest } from './client';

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

export interface UserReport {
  id: string;
  reporter: { id: string; full_name: string } | null;
  reported_user: { id: string; full_name: string };
  mission: { id: string; title: string } | null;
  reason: ReportReason;
  reason_label: string;
  description: string;
  status: 'open' | 'under_review' | 'founded' | 'unfounded';
  status_label: string;
  sanction: '' | 'warning' | 'suspension' | 'ban';
  sanction_label: string;
  created_at: string;
}

export async function listReports(): Promise<UserReport[]> {
  const data = await apiRequest<UserReport[] | { results: UserReport[] }>('/reports/');
  return Array.isArray(data) ? data : data.results || [];
}

export function createReport(payload: {
  reported_user_id: string;
  reason: ReportReason;
  description: string;
  mission_id?: string;
  evidence?: { uri: string; name: string; type: string } | null;
}): Promise<UserReport> {
  const form = new FormData();
  form.append('reported_user_id', payload.reported_user_id);
  form.append('reason', payload.reason);
  form.append('description', payload.description);
  if (payload.mission_id) form.append('mission_id', payload.mission_id);
  if (payload.evidence) form.append('evidence', payload.evidence as unknown as Blob);
  return apiFormRequest<UserReport>('/reports/', form);
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Miroir de l'admin Django : /api/admin-data/ */

export interface AdminPerms {
  view: boolean;
  add: boolean;
  change: boolean;
  delete: boolean;
}

export interface AdminModelRef {
  key: string;
  app_label: string;
  model_name: string;
  name: string;
  verbose_name: string;
  perms: AdminPerms;
  has_actions: boolean;
}

export interface AdminAppGroup {
  app_label: string;
  name: string;
  models: AdminModelRef[];
}

export interface AdminColumn {
  name: string;
  label: string;
  index: number;
  sortable: boolean;
  sorted: 'asc' | 'desc' | null;
}

export type AdminCell = string | boolean | null;

export interface AdminRow {
  pk: string | number;
  repr: string;
  cells: AdminCell[];
}

export interface AdminFilterChoice {
  label: string;
  selected: boolean;
  params: Record<string, string>;
}

export interface AdminFilter {
  title: string;
  choices: AdminFilterChoice[];
}

export interface AdminChangeList {
  model: { key: string; name: string; verbose_name: string; app_name: string };
  perms: AdminPerms;
  columns: AdminColumn[];
  rows: AdminRow[];
  count: number;
  full_count: number;
  page: number;
  num_pages: number;
  per_page: number;
  search_enabled: boolean;
  search_help: string;
  query: string;
  filters: AdminFilter[];
  actions: { name: string; description: string }[];
  params: Record<string, string>;
}

export type AdminFieldType =
  | 'string' | 'text' | 'email' | 'url' | 'password' | 'integer' | 'number'
  | 'boolean' | 'nullboolean' | 'choice' | 'multichoice' | 'date' | 'time' | 'datetime'
  | 'json' | 'file' | 'image' | 'fk' | 'm2m' | 'readonly';

export interface AdminField {
  name: string;
  label: string;
  type: AdminFieldType;
  required: boolean;
  readonly: boolean;
  help_text: string;
  value: any;
  value_label?: string | Record<string, string> | null;
  choices?: { value: any; label: string }[];
  related?: string;
  max_length?: number;
}

export interface AdminFieldset {
  title: string | null;
  description: string;
  collapsed: boolean;
  fields: AdminField[];
}

export interface AdminObjectForm {
  model: { key: string; name: string; verbose_name: string };
  pk: string | number | null;
  repr: string | null;
  perms: AdminPerms;
  can_change_password: boolean;
  fieldsets: AdminFieldset[];
  is_multipart: boolean;
}

export interface AdminLookupItem {
  value: string | number;
  label: string;
}

@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private base = `${environment.apiUrl}/admin-data`;

  constructor(private http: HttpClient) {}

  models(): Observable<AdminAppGroup[]> {
    return this.http.get<AdminAppGroup[]>(`${this.base}/models/`);
  }

  list(app: string, model: string, params: Record<string, string>): Observable<AdminChangeList> {
    let hp = new HttpParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null) hp = hp.set(k, v);
    });
    return this.http.get<AdminChangeList>(`${this.base}/${app}/${model}/`, { params: hp });
  }

  form(app: string, model: string, pk: string): Observable<AdminObjectForm> {
    return this.http.get<AdminObjectForm>(`${this.base}/${app}/${model}/${encodeURIComponent(pk)}/`);
  }

  save(app: string, model: string, pk: string | null, payload: Record<string, any>, files: Record<string, File>): Observable<any> {
    const url = pk ? `${this.base}/${app}/${model}/${encodeURIComponent(pk)}/` : `${this.base}/${app}/${model}/`;
    const hasFiles = Object.keys(files).length > 0;
    let body: any = payload;
    if (hasFiles) {
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      Object.entries(files).forEach(([name, file]) => fd.append(name, file, file.name));
      body = fd;
    }
    return pk ? this.http.put(url, body) : this.http.post(url, body);
  }

  delete(app: string, model: string, pk: string): Observable<{ detail: string }> {
    return this.http.delete<{ detail: string }>(`${this.base}/${app}/${model}/${encodeURIComponent(pk)}/`);
  }

  deletePreview(app: string, model: string, pk: string): Observable<{ summary: Record<string, number>; perms_needed: string[]; protected: string[] }> {
    return this.http.get<any>(`${this.base}/${app}/${model}/${encodeURIComponent(pk)}/delete-preview/`);
  }

  history(app: string, model: string, pk: string): Observable<{ time: string; user: string; action: string; message: string }[]> {
    return this.http.get<any[]>(`${this.base}/${app}/${model}/${encodeURIComponent(pk)}/history/`);
  }

  runAction(app: string, model: string, action: string, ids: (string | number)[]): Observable<{ detail: string; messages: { level: string; text: string }[] }> {
    return this.http.post<any>(`${this.base}/${app}/${model}/action/`, { action, ids });
  }

  changePassword(app: string, model: string, pk: string, password1: string, password2: string): Observable<{ detail: string }> {
    return this.http.post<{ detail: string }>(`${this.base}/${app}/${model}/${encodeURIComponent(pk)}/password/`, { password1, password2 });
  }

  lookup(relatedKey: string, q: string, ids?: (string | number)[]): Observable<AdminLookupItem[]> {
    const [app, model] = relatedKey.split('.');
    let hp = new HttpParams().set('q', q || '');
    (ids || []).forEach((id) => (hp = hp.append('ids', String(id))));
    return this.http.get<AdminLookupItem[]>(`${this.base}/lookup/${app}/${model}/`, { params: hp });
  }
}

/** Erreurs de formulaire Django (get_json_data) → texte par champ. */
export function adminErrors(err: any): Record<string, string> {
  const out: Record<string, string> = {};
  const errors = err?.error?.errors;
  if (errors && typeof errors === 'object') {
    Object.entries(errors).forEach(([field, list]: [string, any]) => {
      out[field] = (Array.isArray(list) ? list : [list]).map((e: any) => e?.message ?? e).join(' ');
    });
  } else {
    out['__all__'] = err?.error?.detail || err?.message || 'Erreur inattendue.';
  }
  return out;
}

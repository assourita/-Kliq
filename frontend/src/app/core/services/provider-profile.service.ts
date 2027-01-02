import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PublicProviderReview {
  rating: number;
  comment: string;
  created_at: string;
  mission_title: string;
  reviewer_first_name: string;
}

export interface PublicProviderProfile {
  id: string;
  share_url?: string;
  first_name: string;
  last_name: string;
  city: string;
  country: string;
  bio: string;
  profile_picture: string | null;
  skills: string[];
  categories: string[];
  level: string;
  reputation_score: number;
  completed_missions: number;
  review_count: number;
  avg_rating: number | null;
  identity_verified: boolean;
  /** Badge « Vérifié » calculé par le serveur. */
  verified_badge?: boolean;
  is_available: boolean;
  member_since: string;
  vehicle_type: string;
  working_hours_start?: string | null;
  working_hours_end?: string | null;
  working_days?: Array<number | string>;
  certifications?: Array<string | { name?: string; title?: string }>;
  recent_reviews?: PublicProviderReview[];
}

@Injectable({ providedIn: 'root' })
export class ProviderProfileService {
  private apiUrl = `${environment.apiUrl}/users`;

  constructor(private http: HttpClient) {}

  getPublicProfile(providerId: string): Observable<PublicProviderProfile> {
    return this.http.get<PublicProviderProfile>(`${this.apiUrl}/providers/${providerId}/public/`);
  }
}

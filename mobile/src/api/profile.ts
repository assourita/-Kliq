import { apiFormRequest, apiRequest } from './client';
import type { User } from '../types';
import { compressImageUri } from '../utils/compressImage';

export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  bio?: string;
  address?: string;
  city?: string;
  country?: string;
  gps_tracking_enabled?: boolean;
}

export async function updateProfile(payload: UpdateProfilePayload): Promise<User> {
  return apiRequest<User>('/users/me/', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function uploadProfilePicture(file: {
  uri: string;
  name: string;
  type: string;
}): Promise<User> {
  const compressedUri = await compressImageUri(file.uri);
  const formData = new FormData();
  formData.append('profile_picture', {
    uri: compressedUri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  return apiFormRequest<User>('/users/me/', formData, true, 'PATCH');
}

export interface UserStats {
  active_missions?: number;
  completed_missions?: number;
  total_spent?: number;
  total_earned?: number;
  reputation_score?: number;
  [key: string]: number | undefined;
}

export async function getUserStats(): Promise<UserStats> {
  return apiRequest<UserStats>('/users/stats/');
}

export async function toggleAvailability(): Promise<unknown> {
  return apiRequest('/users/toggle-availability/', { method: 'POST', body: '{}' });
}

/** Demande un code par SMS. Le NINA est facultatif. */
export async function requestPhoneVerification(nina: string, phoneNumber: string): Promise<{
  ok?: boolean;
  message: string;
  simulation_otp?: string;
  error?: string;
}> {
  return apiRequest('/users/kyc/verify-phone/', {
    method: 'POST',
    body: JSON.stringify({ nina, phone_number: phoneNumber }),
  });
}

export async function confirmPhoneVerification(otp: string): Promise<{
  ok?: boolean;
  message: string;
  phone_verified?: boolean;
  error?: string;
}> {
  return apiRequest('/users/kyc/confirm-phone/', {
    method: 'POST',
    body: JSON.stringify({ otp }),
  });
}

export async function submitKyc(payload: {
  nina: string;
  idFront?: { uri: string; name: string; type: string };
  idBack?: { uri: string; name: string; type: string };
  selfie?: { uri: string; name: string; type: string };
}): Promise<User> {
  const formData = new FormData();
  formData.append('nina', payload.nina);
  if (payload.idFront) {
    formData.append('id_card_front', {
      uri: payload.idFront.uri,
      name: payload.idFront.name,
      type: payload.idFront.type,
    } as unknown as Blob);
  }
  if (payload.idBack) {
    formData.append('id_card_back', {
      uri: payload.idBack.uri,
      name: payload.idBack.name,
      type: payload.idBack.type,
    } as unknown as Blob);
  }
  if (payload.selfie) {
    formData.append('selfie_verification', {
      uri: payload.selfie.uri,
      name: payload.selfie.name,
      type: payload.selfie.type,
    } as unknown as Blob);
  }
  return apiFormRequest<User>('/users/kyc/submit/', formData, true, 'PATCH');
}

export async function getDeletionStatus(): Promise<{ blockers: string[]; password_required: boolean }> {
  return apiRequest('/users/me/delete/');
}

/** Supprime définitivement le compte et les données personnelles. */
export async function deleteAccount(payload: { confirm: string; password: string }): Promise<{ message: string }> {
  return apiRequest('/users/me/delete/', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateProviderProfile(payload: {
  skills?: string[];
  categories?: string[];
  vehicle_type?: string;
}): Promise<unknown> {
  return apiRequest('/users/provider/profile/', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function requestPasswordReset(email: string): Promise<{ detail?: string }> {
  return apiRequest('/users/password/reset/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function changePassword(payload: {
  old_password: string;
  new_password: string;
  new_password_confirm: string;
}): Promise<unknown> {
  return apiRequest('/users/password/change/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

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
  city?: string;
  country?: string;
  bio?: string;
  profile_picture?: string;
  reputation_score?: number;
  level?: string;
  completed_missions?: number;
  total_missions_completed?: number;
  review_count?: number;
  avg_rating?: number | null;
  skills?: string[];
  categories?: string[];
  identity_verified?: boolean;
  verified_badge?: boolean;
  is_available?: boolean;
  member_since?: string;
  vehicle_type?: string;
  working_hours_start?: string | null;
  working_hours_end?: string | null;
  working_days?: Array<number | string>;
  certifications?: Array<string | { name?: string; title?: string }>;
  recent_reviews?: PublicProviderReview[];
}

export async function getProviderPublicProfile(id: string): Promise<PublicProviderProfile> {
  return apiRequest<PublicProviderProfile>(`/users/providers/${id}/public/`);
}

export interface PublicClientProfile {
  id: string;
  first_name: string;
  last_name: string;
  user_type?: string;
  enterprise_name?: string | null;
  city?: string;
  country?: string;
  bio?: string;
  profile_picture?: string;
  identity_verified?: boolean;
  verified_badge?: boolean;
  member_since?: string;
  missions_posted?: number;
  missions_completed?: number;
}

export async function getClientPublicProfile(id: string): Promise<PublicClientProfile> {
  return apiRequest<PublicClientProfile>(`/users/clients/${id}/public/`);
}

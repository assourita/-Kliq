import { apiRequest } from './client';

export type PlacePrediction = { place_id: string; description: string };

export type PlaceDetails = {
  address: string;
  latitude: number;
  longitude: number;
  place_id: string;
};

export async function fetchPlacePredictions(
  query: string,
  sessionToken?: string,
): Promise<PlacePrediction[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({ q });
  if (sessionToken) params.set('session_token', sessionToken);
  const data = await apiRequest<{ predictions: PlacePrediction[] }>(
    `/config/places/autocomplete/?${params.toString()}`,
  );
  return data.predictions || [];
}

export async function fetchPlaceDetails(
  placeId: string,
  sessionToken?: string,
): Promise<PlaceDetails | null> {
  const params = new URLSearchParams({ place_id: placeId });
  if (sessionToken) params.set('session_token', sessionToken);
  try {
    return await apiRequest<PlaceDetails>(`/config/places/details/?${params.toString()}`);
  } catch {
    return null;
  }
}

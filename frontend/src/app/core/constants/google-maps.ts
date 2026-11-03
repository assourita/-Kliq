/** Centre par défaut (Bamako) — cartes BlockTask. */
export const BAMAKO_MAP_CENTER = { lat: 12.6392, lng: -8.0029 };

/** Options communes Google Maps (suivi GPS, carte entreprise). */
export function blocktaskGoogleMapOptions(
  center: { lat: number; lng: number } = BAMAKO_MAP_CENTER,
  zoom = 12,
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Record<string, any> {
  return {
    center,
    zoom,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
  };
}

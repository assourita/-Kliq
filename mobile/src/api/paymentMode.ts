import { useEffect, useState } from 'react';
import { apiRequest } from './client';

/**
 * Mode de paiement des missions, exposé par le serveur (PAYMENT_MODE) :
 * - 'escrow' : paiement à la création, séquestre et caution (comportement historique) ;
 * - 'direct' : client et prestataire se paient entre eux, la plateforme ne touche pas l'argent.
 */
export type PaymentMode = 'escrow' | 'direct';

let modeCache: Promise<PaymentMode> | null = null;

export function getPaymentMode(): Promise<PaymentMode> {
  if (!modeCache) {
    modeCache = apiRequest<{ payment_mode?: PaymentMode }>('/config/market-config/')
      .then((cfg) => (cfg.payment_mode === 'direct' ? 'direct' : 'escrow') as PaymentMode)
      .catch(() => {
        modeCache = null;
        return 'escrow' as const;
      });
  }
  return modeCache;
}

/** true quand la plateforme fonctionne en paiement direct (ni caution, ni escrow). */
export function useDirectPayment(): boolean {
  const [direct, setDirect] = useState(false);
  useEffect(() => {
    let alive = true;
    getPaymentMode().then((mode) => { if (alive) setDirect(mode === 'direct'); });
    return () => { alive = false; };
  }, []);
  return direct;
}

export type DirectPaymentMethod = 'cash' | 'orange_money' | 'moov_money' | 'other';

export const DIRECT_PAYMENT_METHODS: { value: DirectPaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Espèces' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'moov_money', label: 'Moov Money' },
  { value: 'other', label: 'Autre' },
];

export function declareDirectPayment(missionId: string, method: DirectPaymentMethod) {
  return apiRequest<any>(`/missions/${missionId}/declare-payment/`, {
    method: 'POST',
    body: JSON.stringify({ method }),
  });
}

export function confirmDirectPaymentReceived(missionId: string) {
  return apiRequest<any>(`/missions/${missionId}/confirm-payment-received/`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

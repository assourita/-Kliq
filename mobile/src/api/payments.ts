import { Linking } from 'react-native';
import { apiRequest } from './client';
import type { Payment, PaymentMethod } from '../types';

function unwrap<T>(data: T[] | { results: T[] }): T[] {
  return Array.isArray(data) ? data : data.results || [];
}

export async function getPayments(): Promise<Payment[]> {
  const data = await apiRequest<Payment[] | { results: Payment[] }>('/payments/payments/');
  return unwrap(data);
}

export async function getPayment(id: string): Promise<Payment> {
  return apiRequest<Payment>(`/payments/payments/${id}/`);
}

export async function confirmPayment(id: string, otp?: string): Promise<{
  detail: string;
  pending?: boolean;
  payment_status?: string;
  transaction_id?: string;
  mission_status?: string;
  sandbox?: boolean;
}> {
  return apiRequest(`/payments/payments/${id}/confirm_payment/`, {
    method: 'POST',
    body: JSON.stringify({ otp }),
  });
}

export interface PaymentStatusResult {
  pending: boolean;
  payment_status: string;
  detail?: string;
  transaction_id?: string;
  checkout_url?: string;
  mission_status?: string;
  sandbox?: boolean;
}

export async function getPaymentStatus(id: string): Promise<PaymentStatusResult> {
  return apiRequest<PaymentStatusResult>(`/payments/payments/${id}/status/`);
}

let gatewayCache: Promise<'simulated' | 'jemenipay'> | null = null;

/** 'jemenipay' : le client valide sur son téléphone, aucun code à saisir dans l'app. */
export function getPaymentGateway(): Promise<'simulated' | 'jemenipay'> {
  if (!gatewayCache) {
    gatewayCache = apiRequest<{ payment_gateway?: 'simulated' | 'jemenipay' }>('/config/market-config/')
      .then((cfg) => cfg.payment_gateway || 'simulated')
      .catch(() => {
        gatewayCache = null;
        return 'simulated' as const;
      });
  }
  return gatewayCache;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Lance le paiement ; s'il part sur le téléphone (Jɛmɛnipay), interroge le statut
 * toutes les 4 s pendant 3 min au plus. Lève une erreur si le paiement échoue.
 */
export async function confirmAndWait(
  id: string,
  otp?: string,
  onPending?: (detail: string) => void,
): Promise<PaymentStatusResult> {
  let res = (await confirmPayment(id, otp)) as PaymentStatusResult;
  if (res.pending) {
    if (res.checkout_url) {
      // Page Jɛmɛnipay : le client y choisit Orange/Moov et valide ; on suit le statut en parallèle.
      Linking.openURL(res.checkout_url).catch(() => undefined);
    }
    onPending?.(res.detail || 'Validez le paiement sur votre téléphone.');
    const deadline = Date.now() + 600_000;
    while (res.pending && Date.now() < deadline) {
      await sleep(4000);
      res = await getPaymentStatus(id);
    }
    if (res.pending) throw new Error('Paiement non validé à temps. Réessayez depuis la mission.');
  }
  if (res.payment_status === 'failed') throw new Error(res.detail || 'Paiement refusé ou annulé.');
  return res;
}

export async function requestRefund(
  paymentId: string,
  reason: string,
  details = '',
): Promise<{ detail: string; refund_id: string }> {
  return apiRequest(`/payments/payments/${paymentId}/request_refund/`, {
    method: 'POST',
    body: JSON.stringify({ reason, reason_details: details }),
  });
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const data = await apiRequest<PaymentMethod[] | { results: PaymentMethod[] }>(
    '/payments/payment-methods/',
  );
  return unwrap(data);
}

export interface CreatePaymentMethodPayload {
  type: 'mobile_money';
  phone_number: string;
  operator: string;
  is_default?: boolean;
}

export async function createPaymentMethod(
  payload: CreatePaymentMethodPayload,
): Promise<PaymentMethod> {
  return apiRequest<PaymentMethod>('/payments/payment-methods/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function setDefaultPaymentMethod(id: string): Promise<void> {
  await apiRequest(`/payments/payment-methods/${id}/set_default/`, {
    method: 'POST',
    body: '{}',
  });
}

export async function deletePaymentMethod(id: string): Promise<void> {
  await apiRequest(`/payments/payment-methods/${id}/`, { method: 'DELETE' });
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, timer } from 'rxjs';
import { last, map, switchMap, takeWhile, timeout } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { getOperatorsForCountry, MOBILE_MONEY_OPERATORS } from '../constants/africa.constants';

export interface PaymentMethod {
  id?: string;
  type: 'mobile_money' | 'card' | 'bank_account';
  is_default: boolean;
  is_verified: boolean;
  phone_number?: string;
  operator?: 'orange' | 'wave' | 'mtn' | 'moov';
  card_last_four?: string;
  card_brand?: string;
  account_number?: string;
  bank_name?: string;
  display_name?: string;
}

export interface Payment {
  id: string;
  mission: string;
  amount: number;
  platform_fee: number;
  escrow_amount: number;
  provider_amount: number;
  currency: string;
  payment_method: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
  operator?: string;
  phone_number?: string;
  escrow_tx_hash?: string;
  is_escrow_funded: boolean;
  created_at: string;
}

export interface PaymentStatusResult {
  pending: boolean;
  payment_status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded' | 'cancelled';
  detail?: string;
  transaction_id?: string;
  /** Page de paiement Jɛmɛnipay à ouvrir (valable 30 min). */
  checkout_url?: string;
  mission_id?: string;
  mission_status?: string;
  sandbox?: boolean;
}

export interface PaymentCreateData {
  payment_method: string;
  phone_number?: string;
  operator?: string;
}

export interface MobileMoneyOperator {
  id: string;
  name: string;
  icon: string;
  color: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${localStorage.getItem('access_token')}`
    });
  }

  // Payment Methods
  getPaymentMethods(): Observable<PaymentMethod[]> {
    return this.http.get<PaymentMethod[]>(
      `${this.apiUrl}/payments/payment-methods/`,
      { headers: this.getHeaders() }
    );
  }

  createPaymentMethod(data: Partial<PaymentMethod>): Observable<PaymentMethod> {
    return this.http.post<PaymentMethod>(
      `${this.apiUrl}/payments/payment-methods/`,
      data,
      { headers: this.getHeaders() }
    );
  }

  setDefaultPaymentMethod(id: string): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/payments/payment-methods/${id}/set_default/`,
      {},
      { headers: this.getHeaders() }
    );
  }

  deletePaymentMethod(id: string): Observable<any> {
    return this.http.delete(
      `${this.apiUrl}/payments/payment-methods/${id}/`,
      { headers: this.getHeaders() }
    );
  }

  // Payments
  getPayments(): Observable<Payment[]> {
    return this.http.get<Payment[]>(
      `${this.apiUrl}/payments/payments/`,
      { headers: this.getHeaders() }
    );
  }

  getPayment(id: string): Observable<Payment> {
    return this.http.get<Payment>(
      `${this.apiUrl}/payments/payments/${id}/`,
      { headers: this.getHeaders() }
    );
  }

  confirmPayment(id: string, otp?: string): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/payments/payments/${id}/confirm_payment/`,
      { otp },
      { headers: this.getHeaders() }
    );
  }

  getPaymentStatus(id: string): Observable<PaymentStatusResult> {
    return this.http.get<PaymentStatusResult>(
      `${this.apiUrl}/payments/payments/${id}/status/`,
      { headers: this.getHeaders() }
    );
  }

  /**
   * Lance le paiement puis, s'il est asynchrone (Jɛmɛnipay), ouvre la page de paiement
   * et interroge le statut toutes les 4 s pendant 10 min au plus.
   * `onPending` est appelé une fois ; il reçoit `blocked = true` si le navigateur a bloqué
   * l'ouverture de la page : l'appelant propose alors un bouton pour l'ouvrir.
   * Émet le résultat final ; échoue si le paiement est refusé ou n'est pas validé à temps.
   */
  confirmAndWait(
    id: string,
    otp?: string,
    onPending?: (detail: string, checkoutUrl: string, blocked: boolean) => void,
  ): Observable<PaymentStatusResult> {
    return this.confirmPayment(id, otp).pipe(
      switchMap((res: PaymentStatusResult) => {
        if (!res?.pending) return of(res);
        const url = res.checkout_url || '';
        const opened = url ? window.open(url, '_blank') : null;
        onPending?.(res.detail || 'Validez le paiement sur votre téléphone.', url, !!url && !opened);
        return timer(4000, 4000).pipe(
          switchMap(() => this.getPaymentStatus(id)),
          takeWhile((st) => st.pending, true),
          last(),
          timeout(600000),
        );
      }),
      map((res) => {
        if (res.payment_status === 'failed') {
          throw { error: { detail: res.detail || 'Paiement refusé ou annulé.' } };
        }
        return res;
      }),
    );
  }

  requestRefund(paymentId: string, reason: string, details?: string): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/payments/payments/${paymentId}/request_refund/`,
      { reason, reason_details: details },
      { headers: this.getHeaders() }
    );
  }

  // Mobile Money — opérateurs selon le pays UEMOA
  getMobileMoneyOperators(countryCode = 'ML'): MobileMoneyOperator[] {
    return getOperatorsForCountry(countryCode).map(op => ({
      id: op.id,
      name: op.name,
      icon: op.icon,
      color: op.color
    }));
  }

  getAllOperators(): MobileMoneyOperator[] {
    return Object.values(MOBILE_MONEY_OPERATORS).map(op => ({
      id: op.id,
      name: op.name,
      icon: op.icon,
      color: op.color
    }));
  }

  // Calculations
  calculateFees(amount: number): { platformFee: number; escrowAmount: number; providerAmount: number } {
    const platformFee = amount * 0.05; // 5%
    const escrowAmount = amount; // 100% blocked
    const providerAmount = amount * 0.95; // 95% to provider

    return {
      platformFee: Math.round(platformFee),
      escrowAmount: Math.round(escrowAmount),
      providerAmount: Math.round(providerAmount)
    };
  }
}

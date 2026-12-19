/**
 * Console d'administration — mêmes routes que l'espace admin du site web.
 * Chaque appel exige un compte administrateur (contrôlé côté serveur).
 */
import { apiRequest } from './client';

type Paged<T> = T[] | { results: T[]; count?: number };

export function unwrap<T>(data: Paged<T>): T[] {
  return Array.isArray(data) ? data : data?.results || [];
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/* ------------------------------------------------------------------ */
/* Tableau de bord et statistiques                                     */
/* ------------------------------------------------------------------ */

export interface AdminStats {
  total_users: number;
  total_clients: number;
  total_providers: number;
  total_enterprises: number;
  total_missions: number;
  pending_kyc: number;
  verified_kyc: number;
  rejected_kyc: number;
  pending_disputes: number;
  active_missions: number;
  completed_missions: number;
}

export interface AdminActivity {
  type: string;
  icon: string;
  text: string;
  time: string;
  time_display?: string;
}

export interface AdminFinances {
  currency: string;
  platform_fees_total: number;
  platform_fees_this_month: number;
  payment_volume_total: number;
  payment_volume_this_month: number;
  escrow_locked: number;
  provider_deposits_locked: number;
  enterprise_deposits_locked: number;
  total_deposits_locked: number;
  total_funds_blocked: number;
  active_funded_missions: number;
  active_in_progress_missions: number;
  payments_pending: number;
  payments_failed: number;
  escrow_transactions_pending: number;
  sandbox_mode?: boolean;
}

export interface AdminMarketplace {
  catalog_services_total: number;
  catalog_services_active: number;
  offers_total: number;
  offers_open: number;
  offers_accepted: number;
  negotiations_open: number;
  negotiations_agreed: number;
  agreements_total: number;
  guarantees_held: number;
  guarantees_released: number;
  guarantees_contested: number;
  platform_commissions_total: number;
  platform_commissions_this_month: number;
}

export interface AnalyticsDashboard {
  users: { total: number; clients: number; providers: number; enterprises: number };
  missions: { total: number; active: number; completed: number; disputed: number };
  payments: { total_volume: number; this_month: number };
  disputes: { open: number; resolved: number };
  reputation: { average_score: number };
  finances?: AdminFinances;
  marketplace?: AdminMarketplace;
}

export interface MissionTrend {
  day: string;
  created: number;
  completed: number;
}

export const getAdminStats = () => apiRequest<AdminStats>('/users/admin/stats/');
export const getAdminActivity = () => apiRequest<AdminActivity[]>('/users/admin/activity/');
export const getAnalyticsDashboard = () => apiRequest<AnalyticsDashboard>('/analytics/dashboard/');
export const getMissionTrends = () => apiRequest<MissionTrend[]>('/analytics/mission-trends/');
export async function getMarketplaceStats(): Promise<AdminMarketplace | null> {
  try {
    const r = await apiRequest<{ marketplace?: AdminMarketplace }>('/analytics/marketplace/');
    return r?.marketplace ?? null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Comptes et KYC                                                      */
/* ------------------------------------------------------------------ */

export type AdminUserType = 'client' | 'provider' | 'enterprise' | 'admin';

export interface AdminUser {
  id: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  user_type: AdminUserType;
  kyc_status: string;
  is_active: boolean;
  created_at: string;
  last_login: string | null;
  phone_number?: string | null;
  wallet_address?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  nina?: string | null;
  city?: string | null;
  country?: string | null;
  company_name?: string | null;
  kyc_submitted_at?: string | null;
  kyc_verified_at?: string | null;
  kyc_rejection_reason?: string;
  id_card_front_url?: string | null;
  id_card_back_url?: string | null;
  selfie_verification_url?: string | null;
  has_id_card_front?: boolean;
  has_id_card_back?: boolean;
  has_selfie_verification?: boolean;
  profile_picture?: string | null;
}

export async function listUsers(params: Record<string, string> = {}): Promise<AdminUser[]> {
  return unwrap(await apiRequest<Paged<AdminUser>>(`/users/${qs({ page_size: 500, ...params })}`));
}

export const getUser = (id: string) => apiRequest<AdminUser>(`/users/${id}/`);
export const updateUser = (id: string, data: Partial<AdminUser> & Record<string, unknown>) =>
  apiRequest<AdminUser>(`/users/${id}/`, json('PATCH', data));
export const deleteUser = (id: string) => apiRequest<void>(`/users/${id}/`, json('DELETE'));
export const resetUserPassword = (id: string) =>
  apiRequest<{ temporary_password: string; message: string }>(`/users/${id}/reset-password/`, json('POST', {}));

export interface NewUserPayload {
  first_name: string;
  last_name: string;
  email: string;
  username: string;
  password: string;
  password_confirm: string;
  phone_number?: string;
  user_type: AdminUserType;
  kyc_status?: string;
  is_active?: boolean;
}

export const createUser = (data: NewUserPayload) =>
  apiRequest<AdminUser | { user: AdminUser }>('/users/register/', json('POST', data));

export const approveKyc = (id: string) => updateUser(id, { kyc_status: 'verified' });
export const rejectKyc = (id: string, reason: string) =>
  updateUser(id, { kyc_status: 'rejected', kyc_rejection_reason: reason });

/* ------------------------------------------------------------------ */
/* Entreprises                                                         */
/* ------------------------------------------------------------------ */

export interface AdminEnterprise {
  id: string;
  user_id: string;
  company_name: string;
  email: string;
  phone: string;
  city: string;
  is_verified: boolean;
  is_active: boolean;
  total_employees: number;
  total_missions_posted: number;
  created_at: string;
}

export interface AdminEnterpriseDetail {
  profile: {
    id: string;
    company_name: string;
    rccm: string;
    ifu: string;
    company_email: string;
    company_phone: string;
    website: string;
    address: string;
    city: string;
    is_verified: boolean;
    verified_at: string | null;
    is_active: boolean;
    reputation_score: number;
    deposit_balance: number;
    deposit_locked: number;
    total_employees: number;
    total_missions_posted: number;
    total_spent: number;
    trade_register_url: string | null;
    owner: { id: string; first_name: string; last_name: string; email: string; phone_number: string; kyc_status: string } | null;
    created_at: string;
  };
  stats: Record<string, number>;
  employees: { id: string; first_name: string; last_name: string; email: string; phone: string; position: string; role: string; is_active: boolean; missions_completed: number }[];
  teams: { id: string; name: string; member_count?: number }[];
  missions_posted: { id: string; title: string; status: string; budget: number; currency: string; category: string; provider: string | null }[];
  invitations: unknown[];
  recruitment_calls: unknown[];
  assignments: unknown[];
}

export async function listEnterprises(): Promise<AdminEnterprise[]> {
  return unwrap(await apiRequest<Paged<AdminEnterprise>>('/users/admin/enterprises/?page_size=500'));
}
export const getEnterprise = (id: string) => apiRequest<AdminEnterpriseDetail>(`/users/admin/enterprises/${id}/`);
export const verifyEnterprise = (id: string, is_verified: boolean) =>
  apiRequest<unknown>(`/users/admin/enterprises/${id}/verify/`, json('POST', { is_verified }));

/* ------------------------------------------------------------------ */
/* Missions                                                            */
/* ------------------------------------------------------------------ */

export interface AdminMission {
  id: string;
  title: string;
  description: string;
  category_name?: string;
  category_slug?: string;
  client: { id: string; first_name: string; last_name: string; enterprise_name?: string | null; city?: string } | null;
  provider: { id: string; first_name: string; last_name: string } | null;
  status: string;
  priority: string;
  budget: string;
  final_price?: string | null;
  currency: string;
  deadline?: string | null;
  pickup_address?: string | null;
  delivery_address?: string | null;
  application_count?: number;
  deposit_amount?: string;
  required_deposit?: string;
  deposit_paid?: boolean;
  requirement_labels?: string[];
  escrow_tx_hash?: string | null;
  blockchain_status?: string | null;
  created_at: string;
}

export async function listAdminMissions(): Promise<AdminMission[]> {
  return unwrap(await apiRequest<Paged<AdminMission>>('/missions/admin_list/?page_size=500'));
}
export const getAdminMission = (id: string) => apiRequest<AdminMission & Record<string, any>>(`/missions/${id}/`);
export const adminMissionAction = (id: string, action: 'fund' | 'release_payment' | 'complete') =>
  apiRequest<{ status?: string }>(`/missions/${id}/admin_action/`, json('POST', { action, reason: `Admin mobile : ${action}` }));
export const adminCancelMission = (id: string) =>
  apiRequest<unknown>(`/missions/${id}/admin_cancel/`, json('POST', { reason: 'Annulée par un administrateur' }));

/* ------------------------------------------------------------------ */
/* Litiges                                                             */
/* ------------------------------------------------------------------ */

export interface DisputeParty { id: string; username: string; first_name: string; last_name: string; email: string }

export interface AdminDispute {
  id: string;
  mission_id: string;
  mission_title: string;
  mission_budget: string;
  mission_currency: string;
  mission_status: string;
  plaintiff: DisputeParty | null;
  defendant: DisputeParty | null;
  reason: string;
  description: string;
  requested_resolution: string;
  defendant_response: string;
  status: string;
  decision: string;
  decision_reason: string;
  client_refund_amount: string;
  provider_payment_amount: string;
  deposit_penalty: string;
  evidence_count: number;
  message_count: number;
  created_at: string;
  resolved_at: string | null;
  evidence?: { id: string; file_url?: string | null; file?: string | null; description?: string; evidence_type?: string; submitted_by?: DisputeParty | string; created_at: string }[];
  messages?: { id: string; message: string; sender?: DisputeParty | string; sender_name?: string; is_internal?: boolean; created_at: string }[];
}

export async function listAdminDisputes(): Promise<AdminDispute[]> {
  return unwrap(await apiRequest<Paged<AdminDispute>>('/disputes/?page_size=500'));
}
export const getAdminDispute = (id: string) => apiRequest<AdminDispute>(`/disputes/${id}/`);
export const getDisputeDossier = (id: string) => apiRequest<Record<string, any>>(`/disputes/${id}/mission-dossier/`);
export const changeDisputeStatus = (id: string, status: string) =>
  apiRequest<AdminDispute>(`/disputes/${id}/change_status/`, json('PATCH', { status }));
export const addDisputeNote = (id: string, message: string) =>
  apiRequest<unknown>(`/disputes/${id}/add_message/`, json('POST', { message, is_internal: true }));
export const closeDispute = (id: string) => apiRequest<unknown>(`/disputes/${id}/close/`, json('POST', {}));
export interface ResolvePayload {
  decision: string;
  decision_reason: string;
  client_refund_amount: number;
  provider_payment_amount: number;
  deposit_penalty: number;
}
export const resolveDispute = (id: string, data: ResolvePayload) =>
  apiRequest<unknown>(`/disputes/${id}/resolve/`, json('POST', data));

/* ------------------------------------------------------------------ */
/* Finance : cautions conditionnelles et registre                      */
/* ------------------------------------------------------------------ */

export interface Guarantee {
  id: string;
  mission: string;
  status: string;
  amount: string;
  amount_held?: string;
  amount_forfeited?: string;
  reason?: string;
  contest_status?: string;
  contest_reason?: string;
}
export interface LedgerEntry { id: string; created_at: string; entry_type: string; direction: string; amount: string; label: string }

export async function listGuarantees(params: Record<string, string>): Promise<Guarantee[]> {
  return unwrap(await apiRequest<Paged<Guarantee>>(`/finance/guarantees/${qs(params)}`));
}
export async function listLedger(): Promise<LedgerEntry[]> {
  return unwrap(await apiRequest<Paged<LedgerEntry>>('/finance/ledger/')).slice(0, 30);
}
export const resolveGuaranteeContest = (id: string, uphold: boolean, resolution: string) =>
  apiRequest<unknown>(`/finance/guarantees/${id}/resolve-contest/`, json('POST', { uphold, resolution }));

/* ------------------------------------------------------------------ */
/* Escrow, cautions prestataires, réputation, chaîne                   */
/* ------------------------------------------------------------------ */

interface Party { id: string; first_name: string; last_name: string; email?: string }

export interface EscrowTx {
  id: string;
  mission_title: string;
  client: Party | null;
  provider: Party | null;
  transaction_type: string;
  status: string;
  amount: string;
  currency: string;
  release_tx_hash?: string;
  deposit_tx_hash?: string;
  reason?: string;
  created_at: string;
}
export interface EscrowStats {
  total_transactions: number;
  total_volume: number;
  pending_transactions: number;
  confirmed_transactions: number;
  failed_transactions: number;
  locked_deposits: number;
  total_deposit_volume: number;
  blockchain_events_unprocessed: number;
}
export interface ProviderDeposit {
  id: string;
  provider: Party | null;
  amount: string;
  currency: string;
  status: string;
  locked_for_mission_title?: string | null;
  created_at: string;
}
export interface ReputationRow {
  id: number;
  user: Party & { user_type?: string };
  overall_score: number;
  level: string;
  total_missions: number;
  success_rate: number;
  average_rating: number;
  dispute_count: number;
}
export interface ChainEvent { id: string; event_name?: string; event_type?: string; tx_hash?: string; block_number?: number; processed: boolean; created_at: string }
export interface ChainStatus {
  connected: boolean;
  network_name: string;
  chain_id: number;
  latest_block: number | null;
  escrow_address: string | null;
  reputation_address: string | null;
  litigation_address: string | null;
  blockchain_enabled: boolean;
  deployment_ready: boolean;
  relayer_address: string;
  explorer_base_url: string;
  last_error: string | null;
  setup_hint?: string;
}

export async function listEscrowTx(params: Record<string, string>): Promise<EscrowTx[]> {
  return unwrap(await apiRequest<Paged<EscrowTx>>(`/escrow/transactions/${qs({ page_size: 200, ...params })}`));
}
export const getEscrowStats = () => apiRequest<EscrowStats>('/escrow/transactions/stats/');
export async function listProviderDeposits(params: Record<string, string>): Promise<ProviderDeposit[]> {
  return unwrap(await apiRequest<Paged<ProviderDeposit>>(`/escrow/deposits/${qs({ page_size: 200, ...params })}`));
}
export const releaseDeposit = (id: string) => apiRequest<unknown>(`/escrow/deposits/${id}/release/`, json('POST', {}));
export const forfeitDeposit = (id: string) => apiRequest<unknown>(`/escrow/deposits/${id}/forfeit/`, json('POST', {}));
export async function listReputation(params: Record<string, string>): Promise<ReputationRow[]> {
  return unwrap(await apiRequest<Paged<ReputationRow>>(`/reputation/scores/${qs({ page_size: 200, ...params })}`));
}
export const getReputationStats = () =>
  apiRequest<{ total_users: number; average_score: number; by_level: { level: string; count: number }[] }>('/reputation/scores/stats/');
export const addPenalty = (data: { user: string; penalty_type: string; points_deducted: number; description: string }) =>
  apiRequest<unknown>('/reputation/penalties/', json('POST', data));
export async function listChainEvents(): Promise<ChainEvent[]> {
  return unwrap(await apiRequest<Paged<ChainEvent>>('/escrow/events/?page_size=200'));
}
export const markEventProcessed = (id: string) => apiRequest<unknown>(`/escrow/events/${id}/mark_processed/`, json('POST', {}));
export const getChainStatus = () => apiRequest<ChainStatus>('/escrow/blockchain/status/');
export const syncChainEvents = () =>
  apiRequest<{ synced: number }>('/escrow/blockchain/sync-events/', json('POST', { from_block: 0 }));

/* ------------------------------------------------------------------ */
/* Catégories et paramètres                                            */
/* ------------------------------------------------------------------ */

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  order: number;
  is_active: boolean;
  mission_count: number;
}
export async function listAllCategories(): Promise<AdminCategory[]> {
  return unwrap(await apiRequest<Paged<AdminCategory>>('/missions/categories/?page_size=500'));
}
export interface CategoryPayload { name: string; icon: string; description: string; order: number; is_active: boolean }
export const createCategory = (data: CategoryPayload) => apiRequest<AdminCategory>('/missions/categories/', json('POST', data));
export const updateCategory = (slug: string, data: Partial<CategoryPayload>) =>
  apiRequest<AdminCategory>(`/missions/categories/${slug}/`, json('PATCH', data));

export interface PlatformSettings {
  maintenance_mode: boolean;
  registration_open: boolean;
  email_notifications: boolean;
  service_fee_percent: string;
  default_currency: string;
  require_2fa_admin: boolean;
  require_kyc: boolean;
  updated_at?: string;
}
export const getPlatformSettings = () => apiRequest<PlatformSettings>('/config/platform-settings/');
export const updatePlatformSettings = (data: Partial<PlatformSettings>) =>
  apiRequest<PlatformSettings>('/config/platform-settings/', json('PATCH', data));

/* ------------------------------------------------------------------ */
/* Base de données (miroir de l'admin Django)                          */
/* ------------------------------------------------------------------ */

export interface AdminPerms { view: boolean; add: boolean; change: boolean; delete: boolean }
export interface AdminModelRef { key: string; app_label: string; model_name: string; name: string; verbose_name: string; perms: AdminPerms }
export interface AdminAppGroup { app_label: string; name: string; models: AdminModelRef[] }
export interface AdminChangeList {
  model: { key: string; name: string; verbose_name: string; app_name: string };
  perms: AdminPerms;
  columns: { name: string; label: string }[];
  rows: { pk: string | number; repr: string; cells: (string | boolean | null)[] }[];
  count: number;
  full_count: number;
  page: number;
  num_pages: number;
  search_enabled: boolean;
  filters: { title: string; choices: { label: string; selected: boolean; params: Record<string, string> }[] }[];
  actions?: { name: string; description: string }[];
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
}
export interface AdminObjectForm {
  model: { key: string; name: string; verbose_name: string };
  pk: string | number | null;
  repr: string | null;
  perms: AdminPerms;
  fieldsets: { title: string | null; description: string; fields: AdminField[] }[];
}

export const listDataModels = () => apiRequest<AdminAppGroup[]>('/admin-data/models/');
export const listDataRows = (app: string, model: string, params: Record<string, string>) =>
  apiRequest<AdminChangeList>(`/admin-data/${app}/${model}/${qs(params)}`);
export const getDataObject = (app: string, model: string, pk: string) =>
  apiRequest<AdminObjectForm>(`/admin-data/${app}/${model}/${encodeURIComponent(pk)}/`);
export const saveDataObject = (app: string, model: string, pk: string | null, payload: Record<string, unknown>) =>
  pk
    ? apiRequest<{ pk: string | number; repr: string }>(`/admin-data/${app}/${model}/${encodeURIComponent(pk)}/`, json('PUT', payload))
    : apiRequest<{ pk: string | number; repr: string }>(`/admin-data/${app}/${model}/`, json('POST', payload));
export const getDataHistory = (app: string, model: string, pk: string) =>
  apiRequest<{ time: string; user: string; action: string; message: string }[]>(`/admin-data/${app}/${model}/${encodeURIComponent(pk)}/history/`);
export const runDataAction = (app: string, model: string, action: string, ids: (string | number)[]) =>
  apiRequest<{ detail: string }>(`/admin-data/${app}/${model}/action/`, json('POST', { action, ids }));
export const deleteDataObject = (app: string, model: string, pk: string) =>
  apiRequest<{ detail: string }>(`/admin-data/${app}/${model}/${encodeURIComponent(pk)}/`, json('DELETE'));

/* ------------------------------------------------------------------ */
/* Libellés partagés                                                   */
/* ------------------------------------------------------------------ */

export const USER_TYPE_LABELS: Record<string, string> = {
  client: 'Client',
  provider: 'Prestataire',
  enterprise: 'Entreprise',
  admin: 'Administrateur',
};

export const KYC_LABELS: Record<string, string> = {
  not_submitted: 'Non soumis',
  not_required: 'Non requis',
  pending: 'En attente',
  verified: 'Vérifié',
  rejected: 'Rejeté',
};

export const MISSION_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  pending: 'En attente',
  funded: 'Financée',
  accepted: 'Acceptée',
  in_progress: 'En cours',
  submitted: 'Preuves soumises',
  completed: 'Terminée',
  cancelled: 'Annulée',
  disputed: 'En litige',
  expired: 'Expirée',
};

export const PRIORITY_LABELS: Record<string, string> = { urgent: 'Urgente', high: 'Haute', normal: 'Normale', low: 'Basse' };

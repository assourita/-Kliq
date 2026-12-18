import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../constants/config';
import {
  cacheKey,
  getInflight,
  invalidateAfterMutation,
  readCache,
  setInflight,
  writeCache,
} from './cache';

const TOKEN_KEY = 'access_token';
const REFRESH_KEY = 'refresh_token';

let memoryToken: string | null | undefined;
let refreshPromise: Promise<string | null> | null = null;
const authExpiredListeners = new Set<() => void>();

/** Notifie AuthContext quand la session JWT est invalide / expirée. */
export function onAuthExpired(listener: () => void): () => void {
  authExpiredListeners.add(listener);
  return () => authExpiredListeners.delete(listener);
}

function notifyAuthExpired(): void {
  authExpiredListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* ignore */
    }
  });
}

export async function getAccessToken(): Promise<string | null> {
  if (memoryToken !== undefined) return memoryToken;
  memoryToken = await AsyncStorage.getItem(TOKEN_KEY);
  return memoryToken;
}

export async function setTokens(access: string, refresh: string): Promise<void> {
  memoryToken = access;
  await AsyncStorage.multiSet([
    [TOKEN_KEY, access],
    [REFRESH_KEY, refresh],
  ]);
}

export async function clearTokens(): Promise<void> {
  memoryToken = null;
  await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY]);
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh = await AsyncStorage.getItem(REFRESH_KEY);
    if (!refresh) return null;

    const res = await safeFetch(`${API_URL}/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    memoryToken = data.access;
    const pairs: [string, string][] = [[TOKEN_KEY, data.access]];
    if (data.refresh) pairs.push([REFRESH_KEY, data.refresh]);
    await AsyncStorage.multiSet(pairs);
    return data.access;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

function parseError(data: unknown, status: number): string {
  if (typeof data === 'object' && data && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (typeof detail === 'object' && detail) {
      return Object.entries(detail as Record<string, unknown>)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
        .join('\n');
    }
  }
  if (typeof data === 'object' && data && 'error' in data) {
    return String((data as { error: string }).error);
  }
  if (typeof data === 'object' && data && !Array.isArray(data)) {
    const fieldErrors = Object.entries(data as Record<string, unknown>)
      .filter(([, v]) => v != null)
      .map(([k, v]) => {
        if (Array.isArray(v)) return `${k}: ${v.map(String).join(', ')}`;
        if (typeof v === 'string') return `${k}: ${v}`;
        return `${k}: ${JSON.stringify(v)}`;
      });
    if (fieldErrors.length) return fieldErrors.join('\n');
  }
  return `Erreur ${status}`;
}

function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    (err instanceof TypeError && /network request failed|failed to fetch|network error/i.test(msg))
    || (err instanceof Error && err.name === 'AbortError')
    || /timed out|timeout|aborted/i.test(msg)
  );
}

function networkErrorMessage(): string {
  const isRender = /onrender\.com/i.test(API_URL);
  if (!__DEV__) {
    return (
      'Impossible de joindre BlockTask. Vérifiez votre connexion internet, '
      + 'patientez quelques secondes puis réessayez.'
    );
  }
  if (isRender) {
    return (
      `Impossible de joindre le serveur (${API_URL}). `
      + 'Sur Render (gratuit), le backend peut mettre 30–60 s à se réveiller : '
      + 'attendez puis réessayez. Vérifiez aussi votre connexion internet.'
    );
  }
  return (
    `Impossible de joindre le serveur (${API_URL}). `
    + 'Lancez le backend avec « python manage.py runserver 0.0.0.0:8000 » '
    + 'et vérifiez le Wi‑Fi / l\'IP dans mobile/.env.'
  );
}

/** Timeout plus long pour Render (cold start) et uploads KYC. */
const FETCH_TIMEOUT_MS = /onrender\.com/i.test(API_URL) ? 90000 : 25000;
const FORM_FETCH_TIMEOUT_MS = /onrender\.com/i.test(API_URL) ? 120000 : 60000;

/* ── Réveil du serveur (Render gratuit : ~1 min après une période d'inactivité) ── */
export type ServerWakeState = 'idle' | 'waking' | 'unreachable';
let wakeState: ServerWakeState = 'idle';
let slowRequests = 0;
const wakeListeners = new Set<(s: ServerWakeState) => void>();
/** Au-delà de ce délai sans réponse, on prévient l'utilisateur que le serveur démarre. */
const SLOW_REQUEST_MS = 4000;

function setWakeState(next: ServerWakeState): void {
  if (wakeState === next) return;
  wakeState = next;
  wakeListeners.forEach((fn) => {
    try { fn(next); } catch { /* ignore */ }
  });
}

export function onServerWakeChange(listener: (s: ServerWakeState) => void): () => void {
  wakeListeners.add(listener);
  listener(wakeState);
  return () => wakeListeners.delete(listener);
}

/** Ping léger au démarrage de l'app pour réveiller le backend avant le premier écran utile. */
export function warmUpServer(): void {
  const base = API_URL.replace(/\/api\/?$/, '');
  safeFetch(`${base}/api/config/health/`, { method: 'GET' }).catch(() => { /* bandeau déjà géré */ });
}

async function safeFetch(
  url: string,
  options?: RequestInit,
  timeoutMs: number = FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let counted = false;
  const slowTimer = setTimeout(() => {
    counted = true;
    slowRequests += 1;
    setWakeState('waking');
  }, SLOW_REQUEST_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    // Une réponse 502/503 de Render pendant le démarrage = toujours en réveil.
    if (res.status !== 502 && res.status !== 503) setWakeState('idle');
    return res;
  } catch (err) {
    if (isNetworkError(err)) {
      setWakeState('unreachable');
      throw new ApiError(networkErrorMessage(), 0);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    clearTimeout(slowTimer);
    if (counted) slowRequests = Math.max(0, slowRequests - 1);
  }
}

async function parseResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const key = cacheKey(method, path);

  if (method !== 'GET') {
    invalidateAfterMutation(path);
  } else {
    const cached = readCache<T>(key);
    if (cached !== undefined) return cached;
    const pending = getInflight<T>(key);
    if (pending) return pending;
  }

  const run = async (): Promise<T> => {
    const token = await getAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await safeFetch(`${API_URL}${path}`, { ...options, headers });

    if (res.status === 401 && retry) {
      memoryToken = undefined;
      const newToken = await refreshAccessToken();
      if (newToken) return apiRequest<T>(path, options, false);
      await clearTokens();
      notifyAuthExpired();
    }

    const data = await parseResponse(res);
    if (!res.ok) throw new ApiError(parseError(data, res.status), res.status, data);

    if (method === 'GET') writeCache(key, data, path);
    return data as T;
  };

  if (method === 'GET') {
    const promise = run();
    setInflight(key, promise);
    return promise;
  }
  return run();
}

/** Requête multipart (upload fichiers) — ne pas définir Content-Type manuellement */
export async function apiFormRequest<T>(
  path: string,
  formData: FormData,
  retry = true,
  method: 'POST' | 'PATCH' | 'PUT' = 'POST',
): Promise<T> {
  const token = await getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await safeFetch(
    `${API_URL}${path}`,
    { method, headers, body: formData },
    FORM_FETCH_TIMEOUT_MS,
  );

  if (res.status === 401 && retry) {
    memoryToken = undefined;
    const newToken = await refreshAccessToken();
    if (newToken) return apiFormRequest<T>(path, formData, false, method);
    await clearTokens();
    notifyAuthExpired();
  }

  const data = await parseResponse(res);
  if (!res.ok) throw new ApiError(parseError(data, res.status), res.status, data);
  return data as T;
}

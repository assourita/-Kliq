import { environment } from '../../../environments/environment';

/** Base API host without trailing /api (ex: https://blocktask-backend.onrender.com). */
function mediaBase(): string {
  return environment.apiUrl.replace(/\/api\/?$/, '');
}

/**
 * Resolve profile / media URLs so relative paths hit the backend, not the Angular host.
 * Absolute http(s) URLs are returned as-is.
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (path == null || path === '') return null;
  const trimmed = String(path).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${mediaBase()}${normalized}`;
}

import type { Tone } from '../components/premium';
import type { AdminMission } from '../api/admin';

/** Couleur des pastilles de statut de mission dans la console admin. */
export const MISSION_TONE: Record<string, Tone> = {
  draft: 'neutral',
  pending: 'warning',
  funded: 'info',
  accepted: 'info',
  in_progress: 'violet',
  submitted: 'warning',
  completed: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
  expired: 'neutral',
};

/** Couleur des pastilles de statut de litige. */
export const DISPUTE_TONE: Record<string, Tone> = {
  open: 'danger',
  under_review: 'warning',
  pending_evidence: 'warning',
  arbitration: 'violet',
  resolved: 'success',
  appealed: 'info',
  closed: 'neutral',
};

/** Dernière liste chargée, pour ouvrir le détail sans attendre le réseau. */
let missions: AdminMission[] = [];

export function setAdminMissionCache(list: AdminMission[]) {
  missions = list;
}

export function getCachedAdminMission(id: string): AdminMission | undefined {
  return missions.find((m) => m.id === id);
}

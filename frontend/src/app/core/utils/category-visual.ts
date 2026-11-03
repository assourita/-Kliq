/** Visuel d'une catégorie de mission (même logique que l'app mobile). */
export interface CategoryVisual {
  image?: string;
  icon: string;
  tint: string;
  bg: string;
}

const IMG = 'assets/images/carousel/';

/** Ordre important : le premier motif qui correspond l'emporte. */
const RULES: Array<{ match: RegExp; visual: CategoryVisual }> = [
  { match: /m[ée]dic|pharma|sant/i, visual: { image: `${IMG}livraisonmedicale.webp`, icon: 'medical_services', tint: '#DB2777', bg: '#FDF2F8' } },
  { match: /colis|livraison|coursier|alimentaire|import|export/i, visual: { image: `${IMG}livraisondecolis.webp`, icon: 'inventory_2', tint: '#EA580C', bg: '#FFF7ED' } },
  { match: /course|achat|march/i, visual: { image: `${IMG}coursesetachats.webp`, icon: 'shopping_cart', tint: '#16A34A', bg: '#F0FDF4' } },
  { match: /d[ée]m[ée]nag|meuble|transport lourd|montage/i, visual: { image: `${IMG}demenagement.webp`, icon: 'local_shipping', tint: '#7C3AED', bg: '#F5F8FF' } },
  { match: /m[ée]nage|nettoyage|aide|domicile|garde d/i, visual: { image: `${IMG}aidemeanagere.webp`, icon: 'cleaning_services', tint: '#0891B2', bg: '#ECFEFF' } },
  { match: /gardiennage|s[ée]curit/i, visual: { image: `${IMG}gardiennage.webp`, icon: 'security', tint: '#334155', bg: '#F1F5F9' } },
  { match: /jardin/i, visual: { image: `${IMG}jardinage.webp`, icon: 'yard', tint: '#15803D', bg: '#F0FDF4' } },
  {
    match: /r[ée]par|maintenance|plomb|[ée]lectri|clim|bricol|menuis|m[ée]tall|peinture|ma[çc]onn|carrel|techno/i,
    visual: { image: `${IMG}reparation.webp`, icon: 'build', tint: '#2563EB', bg: '#EFF6FF' },
  },
  { match: /transport|covoiturage|personne/i, visual: { icon: 'directions_car', tint: '#2F6BFF', bg: '#F3F6FF' } },
  { match: /cuisine|traiteur/i, visual: { icon: 'restaurant', tint: '#EA580C', bg: '#FFF7ED' } },
  { match: /coiff|esth[ée]t|massage/i, visual: { icon: 'content_cut', tint: '#DB2777', bg: '#FDF2F8' } },
  { match: /cours|formation|traduc|r[ée]dac/i, visual: { icon: 'school', tint: '#2563EB', bg: '#EFF6FF' } },
  { match: /photo|d[ée]cor|divert|[ée]v[ée]ne/i, visual: { icon: 'photo_camera', tint: '#7C3AED', bg: '#F5F8FF' } },
  { match: /compta|juridi|admin|immobil/i, visual: { icon: 'work', tint: '#334155', bg: '#F1F5F9' } },
];

const FALLBACK: CategoryVisual = { icon: 'bolt', tint: '#2F6BFF', bg: '#F3F6FF' };

/** Les libellés sont testés dans l'ordre : la catégorie prime sur le titre. */
export function categoryVisual(...labels: Array<string | null | undefined>): CategoryVisual {
  for (const label of labels) {
    if (!label) continue;
    const hit = RULES.find((r) => r.match.test(label));
    if (hit) return hit.visual;
  }
  return FALLBACK;
}

export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

/** Libellés et couleurs de statut (sémantique du design system). */
export const STATUS_META: Record<string, { label: string; bg: string; fg: string; tone: StatusTone }> = {
  draft: { label: 'Brouillon', bg: '#F2F4F7', fg: '#5B6475', tone: 'neutral' },
  pending: { label: 'Paiement en attente', bg: '#FFFAEB', fg: '#B54708', tone: 'warning' },
  funded: { label: 'Financée', bg: '#EEF3FF', fg: '#1849D6', tone: 'info' },
  published: { label: 'Publiée', bg: '#EEF3FF', fg: '#1849D6', tone: 'info' },
  accepted: { label: 'Acceptée', bg: '#EEF3FF', fg: '#1849D6', tone: 'info' },
  in_progress: { label: 'En cours', bg: '#EEF3FF', fg: '#1849D6', tone: 'info' },
  submitted: { label: 'À valider', bg: '#FFFAEB', fg: '#B54708', tone: 'warning' },
  completed: { label: 'Terminée', bg: '#ECFDF3', fg: '#067647', tone: 'success' },
  cancelled: { label: 'Annulée', bg: '#FEF3F2', fg: '#B42318', tone: 'danger' },
  disputed: { label: 'Litige', bg: '#FEF3F2', fg: '#B42318', tone: 'danger' },
  expired: { label: 'Expirée', bg: '#F2F4F7', fg: '#5B6475', tone: 'neutral' },
};

export function statusMeta(status: string) {
  return STATUS_META[status] || { label: status, bg: '#F2F4F7', fg: '#5B6475', tone: 'neutral' as StatusTone };
}

export type EscrowStage = 'unfunded' | 'locked' | 'frozen' | 'released' | 'closed';

/** Où se trouve l'argent d'une mission, déduit de son statut. */
export const ESCROW_STAGE: Record<EscrowStage, { label: string; tone: StatusTone; icon: string }> = {
  unfunded: { label: 'Non financée', tone: 'warning', icon: 'hourglass_empty' },
  locked: { label: 'Bloqué en escrow', tone: 'info', icon: 'lock' },
  frozen: { label: 'Gelé (litige)', tone: 'danger', icon: 'ac_unit' },
  released: { label: 'Versé au prestataire', tone: 'success', icon: 'check_circle' },
  closed: { label: 'Clôturée', tone: 'neutral', icon: 'block' },
};

export function escrowStage(status: string): EscrowStage {
  if (['funded', 'published', 'accepted', 'in_progress', 'submitted'].includes(status)) return 'locked';
  if (status === 'disputed') return 'frozen';
  if (status === 'completed') return 'released';
  if (['cancelled', 'expired'].includes(status)) return 'closed';
  return 'unfunded';
}

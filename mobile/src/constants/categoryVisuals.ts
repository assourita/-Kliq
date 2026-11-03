import type { ImageSourcePropType } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';

type IconName = keyof typeof Ionicons.glyphMap;

export interface CategoryVisual {
  image?: ImageSourcePropType;
  icon: IconName;
  tint: string;
  bg: string;
}

const IMAGES = {
  colis: require('../../assets/categories/livraisondecolis.webp'),
  medical: require('../../assets/categories/livraisonmedicale.webp'),
  courses: require('../../assets/categories/coursesetachats.webp'),
  demenagement: require('../../assets/categories/demenagement.webp'),
  menage: require('../../assets/categories/aidemeanagere.webp'),
  gardiennage: require('../../assets/categories/gardiennage.webp'),
  jardinage: require('../../assets/categories/jardinage.webp'),
  reparation: require('../../assets/categories/reparation.webp'),
};

/** Ordre important : le premier motif qui correspond l'emporte. */
const RULES: Array<{ match: RegExp; visual: CategoryVisual }> = [
  { match: /m[ée]dic|pharma|sant/i, visual: { image: IMAGES.medical, icon: 'medkit', tint: '#DB2777', bg: '#FDF2F8' } },
  { match: /colis|livraison|coursier|alimentaire|import|export/i, visual: { image: IMAGES.colis, icon: 'cube', tint: '#EA580C', bg: '#FFF7ED' } },
  { match: /course|achat|march/i, visual: { image: IMAGES.courses, icon: 'cart', tint: '#16A34A', bg: '#F0FDF4' } },
  { match: /d[ée]m[ée]nag|meuble|transport lourd|montage/i, visual: { image: IMAGES.demenagement, icon: 'bus', tint: '#7C3AED', bg: '#F5F3FF' } },
  { match: /m[ée]nage|nettoyage|aide|domicile|garde d/i, visual: { image: IMAGES.menage, icon: 'sparkles', tint: '#0891B2', bg: '#ECFEFF' } },
  { match: /gardiennage|s[ée]curit/i, visual: { image: IMAGES.gardiennage, icon: 'shield-checkmark', tint: '#334155', bg: '#F1F5F9' } },
  { match: /jardin/i, visual: { image: IMAGES.jardinage, icon: 'leaf', tint: '#15803D', bg: '#F0FDF4' } },
  {
    match: /r[ée]par|maintenance|plomb|[ée]lectri|clim|bricol|menuis|m[ée]tall|peinture|ma[çc]onn|carrel|techno/i,
    visual: { image: IMAGES.reparation, icon: 'construct', tint: '#2563EB', bg: '#EFF6FF' },
  },
  { match: /transport|covoiturage|personne/i, visual: { icon: 'car-sport', tint: '#6C4CF1', bg: '#F4F1FF' } },
  { match: /cuisine|traiteur/i, visual: { icon: 'restaurant', tint: '#EA580C', bg: '#FFF7ED' } },
  { match: /coiff|esth[ée]t|massage/i, visual: { icon: 'cut', tint: '#DB2777', bg: '#FDF2F8' } },
  { match: /cours|formation|traduc|r[ée]dac/i, visual: { icon: 'school', tint: '#2563EB', bg: '#EFF6FF' } },
  { match: /photo|d[ée]cor|divert|[ée]v[ée]ne/i, visual: { icon: 'camera', tint: '#7C3AED', bg: '#F5F3FF' } },
  { match: /compta|juridi|admin|immobil/i, visual: { icon: 'briefcase', tint: '#334155', bg: '#F1F5F9' } },
];

const FALLBACK: CategoryVisual = { icon: 'flash', tint: '#6C4CF1', bg: '#F4F1FF' };

/** Les libellés sont testés dans l'ordre : la catégorie prime sur le titre. */
export function categoryVisual(...labels: Array<string | null | undefined>): CategoryVisual {
  for (const label of labels) {
    if (!label) continue;
    const hit = RULES.find((r) => r.match.test(label));
    if (hit) return hit.visual;
  }
  return FALLBACK;
}

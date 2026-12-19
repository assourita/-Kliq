/** Identité visuelle BlockTask — alignée sur l’app web (#2F6BFF / navy). */
export const colors = {
  /** Bleu marque (web --bt-blue) */
  primary: '#2F6BFF',
  primaryDark: '#1849D6',
  primaryLight: '#EEF3FF',
  primarySoft: '#F5F8FF',
  /** Accent / navy */
  accent: '#163FB0',
  accentLight: '#E8EFFF',
  ink: '#0B1B3F',
  /** Fonds */
  /** Fond bleu-gris (moins de blanc, retour utilisateurs) */
  background: '#E6ECF7',
  backgroundDark: '#0B1B3F',
  surface: '#FFFFFF',
  surfaceAlt: '#E9EFF9',
  surfaceDark: '#13254D',
  /** Texte */
  text: '#0B1B3F',
  textMuted: '#64748B',
  textOnDark: '#F9FAFB',
  textMutedOnDark: '#94A3B8',
  border: '#D3DCEC',
  borderDark: '#1E3A5F',
  /** Statuts */
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  info: '#2F6BFF',
  infoLight: '#DBEAFE',
  success: '#12B76A',
  successLight: '#ECFDF3',
  pink: '#EC4899',
  pinkLight: '#FCE7F3',
  mint: '#34D399',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const shadow = {
  shadowColor: '#0B1B3F',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

export const shadowStrong = {
  shadowColor: '#2F6BFF',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.28,
  shadowRadius: 16,
  elevation: 10,
} as const;

/** Dégradés navy / bleu (hero web). */
export const gradients = {
  hero: ['#1C3366', '#13254D', '#050E24'] as const,
  /** Bandeaux de page bleu nuit */
  banner: ['#13254D', '#0A1733', '#050E24'] as const,
  heroSoft: ['#4B7CFF', '#2F6BFF'] as const,
  success: ['#34D399', '#12B76A'] as const,
  lavender: ['#EEF3FF', '#E8EFFF'] as const,
};

export const shadowSoft = {
  shadowColor: '#0B1B3F',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

export const shadowHero = {
  shadowColor: '#0B1B3F',
  shadowOffset: { width: 0, height: 14 },
  shadowOpacity: 0.35,
  shadowRadius: 22,
  elevation: 12,
} as const;

export const typography = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.8 },
  h1: { fontSize: 24, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 18, fontWeight: '800' as const, letterSpacing: -0.3 },
  body: { fontSize: 14, fontWeight: '500' as const },
  caption: { fontSize: 12, fontWeight: '600' as const },
  micro: { fontSize: 10.5, fontWeight: '700' as const },
};

export const STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  draft: { label: 'Brouillon', bg: '#F1F5F9', fg: '#64748B' },
  pending: { label: 'En attente', bg: '#FFFAEB', fg: '#B54708' },
  funded: { label: 'Financée', bg: colors.primaryLight, fg: '#1849D6' },
  published: { label: 'Publiée', bg: colors.primaryLight, fg: '#1849D6' },
  accepted: { label: 'Acceptée', bg: colors.primaryLight, fg: '#163FB0' },
  in_progress: { label: 'En cours', bg: '#ECFDF3', fg: '#067647' },
  submitted: { label: 'Preuves soumises', bg: colors.infoLight, fg: '#1849D6' },
  completed: { label: 'Terminée', bg: '#ECFDF3', fg: '#067647' },
  cancelled: { label: 'Annulée', bg: colors.dangerLight, fg: '#991B1B' },
  disputed: { label: 'Litige', bg: colors.dangerLight, fg: '#991B1B' },
  expired: { label: 'Expirée', bg: '#F1F5F9', fg: '#64748B' },
};

export const STAT_TINTs = {
  blue: { bg: '#EEF3FF', fg: '#2F6BFF' },
  orange: { bg: '#FFF7ED', fg: '#EA580C' },
  pink: { bg: '#FDF2F8', fg: '#DB2777' },
  green: { bg: '#ECFDF5', fg: '#059669' },
  purple: { bg: colors.primaryLight, fg: colors.primary },
} as const;

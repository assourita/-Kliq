/** Identité visuelle BlockTask — Linear / Airbnb / fintech moderne. */
export const colors = {
  /** Violet électrique (marque) */
  primary: '#6C63FF',
  primaryDark: '#5A52E0',
  primaryLight: '#EEEDFF',
  primarySoft: '#F5F4FF',
  /** Accent secondaire */
  accent: '#6C63FF',
  accentLight: '#EEEDFF',
  /** Fonds */
  background: '#F6F6FB',
  backgroundDark: '#0B0D12',
  surface: '#FFFFFF',
  surfaceAlt: '#F5F4FA',
  surfaceDark: '#151821',
  /** Texte */
  text: '#0F1117',
  textMuted: '#6B7280',
  textOnDark: '#F9FAFB',
  textMutedOnDark: '#9CA3AF',
  border: '#ECEAF5',
  borderDark: '#2A2F3A',
  /** Statuts / pastels (cartes métriques) */
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  info: '#3B82F6',
  infoLight: '#DBEAFE',
  success: '#10B981',
  successLight: '#D1FAE5',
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
  shadowColor: '#4C3BCF',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.07,
  shadowRadius: 16,
  elevation: 3,
} as const;

export const shadowStrong = {
  shadowColor: '#6C63FF',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.28,
  shadowRadius: 16,
  elevation: 10,
} as const;

/** Dégradés premium (cartes héros, boutons, onglet actif). */
export const gradients = {
  hero: ['#8E7BFF', '#6C4CF1', '#5536DA'] as const,
  heroSoft: ['#A89BFF', '#7C63F5'] as const,
  success: ['#34D399', '#10B981'] as const,
  lavender: ['#F4F1FF', '#ECE8FF'] as const,
};

/** Ombre carte premium : douce et diffuse, légèrement teintée violet. */
export const shadowSoft = {
  shadowColor: '#4C3BCF',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.07,
  shadowRadius: 16,
  elevation: 3,
} as const;

export const shadowHero = {
  shadowColor: '#5536DA',
  shadowOffset: { width: 0, height: 14 },
  shadowOpacity: 0.32,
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
  draft: { label: 'Brouillon', bg: '#F3F4F6', fg: '#6B7280' },
  pending: { label: 'En attente', bg: '#FFEDD5', fg: '#C2410C' },
  funded: { label: 'Financée', bg: colors.infoLight, fg: '#1E40AF' },
  published: { label: 'Publiée', bg: colors.infoLight, fg: '#1E40AF' },
  accepted: { label: 'Acceptée', bg: colors.primaryLight, fg: '#4338CA' },
  in_progress: { label: 'En cours', bg: '#DCFCE7', fg: '#15803D' },
  submitted: { label: 'Preuves soumises', bg: colors.infoLight, fg: '#1E40AF' },
  completed: { label: 'Terminée', bg: '#EDE9FE', fg: '#6D28D9' },
  cancelled: { label: 'Annulée', bg: colors.dangerLight, fg: '#991B1B' },
  disputed: { label: 'Litige', bg: colors.dangerLight, fg: '#991B1B' },
  expired: { label: 'Expirée', bg: '#F3F4F6', fg: '#6B7280' },
};

/** Pastels pour grilles de stats (style maquette). */
export const STAT_TINTs = {
  blue: { bg: '#EFF6FF', fg: '#2563EB' },
  orange: { bg: '#FFF7ED', fg: '#EA580C' },
  pink: { bg: '#FDF2F8', fg: '#DB2777' },
  green: { bg: '#ECFDF5', fg: '#059669' },
  purple: { bg: colors.primaryLight, fg: colors.primary },
} as const;

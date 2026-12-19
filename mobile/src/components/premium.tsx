import { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import {
  colors,
  gradients,
  shadowHero,
  shadowSoft,
  spacing,
  STATUS_META,
} from '../constants/theme';
import { categoryVisual } from '../constants/categoryVisuals';
import { formatXOF } from '../constants/africa';

export type IconName = keyof typeof Ionicons.glyphMap;

/* ------------------------------------------------------------------ */
/* Salutation                                                          */
/* ------------------------------------------------------------------ */

export function Greeting({ name, subtitle }: { name: string; subtitle: string }) {
  return (
    <LinearGradient colors={gradients.banner} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.greeting, shadowHero]}>
      <View style={styles.bannerOrb} />
      <View style={styles.bannerOrbB} />
      <Text style={styles.greetTitle}>
        Bonjour, {name || 'là'} <Text style={styles.wave}>👋</Text>
      </Text>
      <Text style={styles.greetSub}>{subtitle}</Text>
    </LinearGradient>
  );
}

/* ------------------------------------------------------------------ */
/* Carte héros dégradée (solde / revenus)                              */
/* ------------------------------------------------------------------ */

export interface HeroStat {
  icon: IconName;
  value: string | number;
  label: string;
}

export function HeroCard({
  icon,
  label,
  amount,
  caption,
  actionLabel,
  onAction,
  badge,
  stats,
}: {
  icon: IconName;
  label: string;
  amount: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
  badge?: ReactNode;
  stats: HeroStat[];
}) {
  return (
    <View style={[styles.heroShadow, shadowHero]}>
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={[styles.orb, styles.orbA]} />
        <View style={[styles.orb, styles.orbB]} />

        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Ionicons name={icon} size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>{label}</Text>
            <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
              {amount}
            </Text>
            {caption ? <Text style={styles.heroCaption}>{caption}</Text> : null}
          </View>
          {badge}
          {actionLabel && onAction ? (
            <Pressable
              onPress={onAction}
              style={({ pressed }) => [styles.heroAction, pressed && styles.pressed]}
              hitSlop={6}
            >
              <Text style={styles.heroActionText}>{actionLabel}</Text>
              <Ionicons name="arrow-forward" size={13} color="#fff" />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.heroStats}>
          {stats.map((s, i) => (
            <View key={s.label} style={[styles.heroStat, i > 0 && styles.heroStatDivider]}>
              <View style={styles.heroStatHead}>
                <Ionicons name={s.icon} size={13} color="rgba(255,255,255,0.8)" />
                <Text style={styles.heroStatLabel} numberOfLines={1}>{s.label}</Text>
              </View>
              <Text style={styles.heroStatValue}>{s.value}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
}

/** Pastille niveau (Bronze 50/100) affichée dans la carte héros prestataire. */
export function LevelBadge({ level, score }: { level: string; score: number }) {
  return (
    <View style={styles.levelBadge}>
      <View style={styles.levelMedal}>
        <Ionicons name="medal" size={16} color="#F59E0B" />
      </View>
      <Text style={styles.levelName}>{level}</Text>
      <Text style={styles.levelScore}>{Math.round(score)}/100</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Actions rapides                                                     */
/* ------------------------------------------------------------------ */

export interface QuickAction {
  icon: IconName;
  label: string;
  onPress: () => void;
}

/** Rangée de 4 tuiles carrées (icône dans une bulle + libellé). */
export function QuickActions({ items }: { items: QuickAction[] }) {
  return (
    <View style={styles.quickRow}>
      {items.map((a) => (
        <Pressable
          key={a.label}
          onPress={a.onPress}
          style={({ pressed }) => [styles.quickTile, shadowSoft, pressed && styles.pressedScale]}
        >
          <View style={styles.quickBubble}>
            <Ionicons name={a.icon} size={20} color={colors.primary} />
          </View>
          <Text style={styles.quickLabel} numberOfLines={2}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Grille 2 colonnes de tuiles horizontales (style prestataire). */
export function ActionGrid({ items, highlightFirst = true }: { items: QuickAction[]; highlightFirst?: boolean }) {
  return (
    <View style={styles.actionGrid}>
      {items.map((a, i) => {
        const primary = highlightFirst && i === 0;
        const content = (
          <>
            <View style={[styles.actionBubble, primary && styles.actionBubblePrimary]}>
              <Ionicons name={a.icon} size={18} color={primary ? '#fff' : colors.primary} />
            </View>
            <Text style={[styles.actionLabel, primary && { color: '#fff' }]} numberOfLines={2}>
              {a.label}
            </Text>
          </>
        );
        return (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [styles.actionCell, pressed && styles.pressedScale]}
          >
            {primary ? (
              <LinearGradient
                colors={gradients.hero}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.actionTile, shadowHero, { shadowOpacity: 0.22 }]}
              >
                {content}
              </LinearGradient>
            ) : (
              <View style={[styles.actionTile, styles.actionTileLight, shadowSoft]}>{content}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

export function ScreenIntro({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <LinearGradient colors={gradients.banner} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.intro, shadowHero]}>
      <View style={styles.bannerOrb} />
      <View style={styles.bannerOrbB} />
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={styles.introEyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.introTitle}>{title}</Text>
        {subtitle ? <Text style={styles.introSub}>{subtitle}</Text> : null}
      </View>
      {action ? <View style={styles.introAction}>{action}</View> : null}
    </LinearGradient>
  );
}

export function SectionHeader({
  title,
  actionLabel = 'Voir tout',
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onAction ? (
        <Pressable onPress={onAction} hitSlop={8} style={styles.sectionLink}>
          <Text style={styles.sectionLinkText}>{actionLabel}</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      style={{ flexGrow: 0, marginBottom: spacing.sm }}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.panel, shadowSoft, style]}>{children}</View>;
}

/** Champ de recherche arrondi avec loupe. */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Rechercher…',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={[styles.search, shadowSoft]}>
      <Ionicons name="search" size={17} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A3A3B8"
        style={styles.searchInput}
        returnKeyType="search"
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={17} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Missions                                                            */
/* ------------------------------------------------------------------ */

function shortDate(d?: string) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Vignette de mission : photo de catégorie si disponible, sinon icône teintée. */
export function MissionThumb({ category, title, size = 56 }: { category?: string; title?: string; size?: number }) {
  const v = categoryVisual(category, title);
  const box = { width: size, height: size, borderRadius: size * 0.28 };
  if (v.image) {
    return <Image source={v.image} style={[box, styles.thumbImg]} resizeMode="cover" />;
  }
  return (
    <View style={[box, styles.thumbIcon, { backgroundColor: v.bg }]}>
      <Ionicons name={v.icon} size={size * 0.42} color={v.tint} />
    </View>
  );
}

export interface MissionRowData {
  id: string;
  title: string;
  status: string;
  budget: number;
  category?: string;
  location?: string;
  date?: string;
}

/** Ligne de mission compacte : vignette, titre, lieu, date, statut et montant. */
export function MissionRow({ m, onPress, last }: { m: MissionRowData; onPress: () => void; last?: boolean }) {
  const meta = STATUS_META[m.status] || { label: m.status, bg: colors.surfaceAlt, fg: colors.textMuted };
  const date = shortDate(m.date);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.missionRow, !last && styles.missionRowBorder, pressed && styles.pressed]}
    >
      <MissionThumb category={m.category} title={m.title} />
      <View style={styles.missionBody}>
        <Text style={styles.missionTitle} numberOfLines={1}>{m.title}</Text>
        {m.location ? (
          <View style={styles.metaLine}>
            <Ionicons name="location-outline" size={12} color={colors.textMuted} />
            <Text style={styles.metaText} numberOfLines={1}>{m.location}</Text>
          </View>
        ) : null}
        {date ? (
          <View style={styles.metaLine}>
            <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
            <Text style={styles.metaText}>{date}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.missionRight}>
        <View style={[styles.statusPill, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusText, { color: meta.fg }]} numberOfLines={1}>{meta.label}</Text>
        </View>
        <Text style={styles.missionPrice}>{formatXOF(m.budget)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyBubble}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
      {actionLabel && onAction ? <GradientButton label={actionLabel} onPress={onAction} small /> : null}
    </View>
  );
}

/** Carte « mission recommandée » avec photo, prix, méta et bouton Postuler. */
export function RecommendedMissionCard({
  m,
  onPress,
  onApply,
  rating,
}: {
  m: MissionRowData & { distanceKm?: number };
  onPress: () => void;
  onApply: () => void;
  rating?: number;
}) {
  const v = categoryVisual(m.category, m.title);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.recoCard, shadowSoft, pressed && styles.pressed]}>
      <MissionThumb category={m.category} title={m.title} size={84} />
      <View style={{ flex: 1, gap: 4 }}>
        {m.category ? (
          <View style={[styles.recoPill, { backgroundColor: v.bg }]}>
            <Text style={[styles.recoPillText, { color: v.tint }]} numberOfLines={1}>{m.category}</Text>
          </View>
        ) : null}
        <Text style={styles.missionTitle} numberOfLines={1}>{m.title}</Text>
        <Text style={styles.recoPrice}>{formatXOF(m.budget)}</Text>
        {m.location ? (
          <View style={styles.metaLine}>
            <Ionicons name="location-outline" size={12} color={colors.textMuted} />
            <Text style={styles.metaText} numberOfLines={1}>{m.location}</Text>
          </View>
        ) : null}
        <View style={styles.recoFoot}>
          <View style={styles.metaLine}>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} />
            <Text style={styles.metaText}>
              {m.distanceKm != null ? `${m.distanceKm.toFixed(1)} km` : shortDate(m.date) ?? 'Récente'}
            </Text>
            {rating ? (
              <>
                <Ionicons name="star" size={12} color="#F59E0B" style={{ marginLeft: 6 }} />
                <Text style={styles.metaText}>{rating.toFixed(1)}</Text>
              </>
            ) : null}
          </View>
          <GradientButton label="Postuler" onPress={onApply} small />
        </View>
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Boutons & bannières                                                 */
/* ------------------------------------------------------------------ */

export function GradientButton({
  label,
  onPress,
  icon,
  small,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  small?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressedScale]}>
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.gBtn, small && styles.gBtnSmall]}
      >
        {icon ? <Ionicons name={icon} size={small ? 14 : 16} color="#fff" /> : null}
        <Text style={[styles.gBtnText, small && { fontSize: 12.5 }]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** Bandeau vert « caution sécurisée ». */
export function SecureBanner({
  title,
  text,
  onPress,
}: {
  title: string;
  text: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.secure, pressed && styles.pressed]}>
      <View style={styles.secureIcon}>
        <Ionicons name="shield-checkmark" size={20} color="#059669" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.secureTitle}>{title}</Text>
        <Text style={styles.secureText}>{text}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color="#059669" /> : null}
    </Pressable>
  );
}

/** Bandeau d'alerte orange (profil incomplet, action requise…). */
export function AlertBanner({ title, text, onPress }: { title: string; text: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.alert, pressed && styles.pressed]}>
      <View style={styles.alertIcon}>
        <Ionicons name="alert-circle" size={20} color="#C2410C" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.alertTitle}>{title}</Text>
        <Text style={styles.alertText}>{text}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color="#C2410C" /> : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Graphiques                                                          */
/* ------------------------------------------------------------------ */

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  slices,
  size = 96,
  stroke = 12,
  centerTop,
  centerBottom,
}: {
  slices: DonutSlice[];
  size?: number;
  stroke?: number;
  centerTop: string;
  centerBottom?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  let offset = 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        {total > 0 &&
          slices.map((s) => {
            const len = (Math.max(0, s.value) / total) * c;
            const el = (
              <Circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={s.color}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={styles.donutTop} numberOfLines={1} adjustsFontSizeToFit>{centerTop}</Text>
        {centerBottom ? <Text style={styles.donutBottom}>{centerBottom}</Text> : null}
      </View>
    </View>
  );
}

export function DonutLegend({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <View style={{ gap: 8, flex: 1 }}>
      {slices.map((s) => (
        <View key={s.label} style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: s.color }]} />
          <Text style={styles.legendLabel} numberOfLines={1}>{s.label}</Text>
          <Text style={styles.legendValue}>{total > 0 ? Math.round((s.value / total) * 100) : 0}%</Text>
        </View>
      ))}
    </View>
  );
}

export function ProgressRing({
  percent,
  size = 84,
  stroke = 9,
  color = colors.primary,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, percent));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={styles.ringValue}>{Math.round(pct)}%</Text>
      </View>
    </View>
  );
}

/** Barre de progression dégradée (réputation). */
export function GradientProgress({ percent }: { percent: number }) {
  const pct = Math.max(0, Math.min(100, percent));
  return (
    <View style={styles.gTrack}>
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.gFill, { width: `${pct}%` }]}
      />
    </View>
  );
}

/** Carte réputation : étoile, barre de progression et score. */
export function ReputationCard({
  score,
  hint,
  onPress,
  title = 'Votre réputation',
}: {
  score: number;
  hint: string;
  onPress?: () => void;
  title?: string;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [pressed && styles.pressed]}>
      <LinearGradient colors={gradients.lavender} style={styles.repCard}>
        <View style={styles.repStar}>
          <Ionicons name="star" size={22} color="#F59E0B" />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.repHead}>
            <Text style={styles.repTitle}>{title}</Text>
            <Text style={styles.repScore}>{Math.round(score)}/100</Text>
          </View>
          <GradientProgress percent={score} />
          <Text style={styles.repHint}>{hint}</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Listes génériques (pages internes)                                  */
/* ------------------------------------------------------------------ */

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'violet' | 'neutral';

const TONES: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: '#DCFCE7', fg: '#15803D' },
  warning: { bg: '#FFEDD5', fg: '#C2410C' },
  danger: { bg: '#FEE2E2', fg: '#B91C1C' },
  info: { bg: '#DBEAFE', fg: '#1E40AF' },
  violet: { bg: colors.primaryLight, fg: '#4338CA' },
  neutral: { bg: '#F1F0F7', fg: colors.textMuted },
};

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <View style={[styles.statusPill, { backgroundColor: t.bg }]}>
      <Text style={[styles.statusText, { color: t.fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** Pastille ronde : initiales ou icône sur fond violet clair. */
export function Avatar({ name, icon, size = 42, uri }: { name?: string; icon?: IconName; size?: number; uri?: string | null }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: colors.surfaceAlt }]} />;
  const initials = (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <View style={[box, styles.avatar]}>
      {icon || !initials ? (
        <Ionicons name={icon || 'person'} size={size * 0.44} color={colors.primary} />
      ) : (
        <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{initials}</Text>
      )}
    </View>
  );
}

/** Ligne de liste : élément de tête, titre, sous-titre, pastille et valeur à droite. */
export function ListRow({
  leading,
  title,
  subtitle,
  meta,
  pill,
  value,
  onPress,
  last,
  chevron = true,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  pill?: ReactNode;
  value?: string | null;
  onPress?: () => void;
  last?: boolean;
  chevron?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.missionRow, !last && styles.missionRowBorder, pressed && styles.pressed]}
    >
      {leading}
      <View style={styles.missionBody}>
        <Text style={styles.missionTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub} numberOfLines={1}>{subtitle}</Text> : null}
        {meta ? <Text style={styles.metaText} numberOfLines={2}>{meta}</Text> : null}
      </View>
      {pill || value ? (
        <View style={styles.missionRight}>
          {pill}
          {value ? <Text style={styles.missionPrice}>{value}</Text> : null}
        </View>
      ) : null}
      {onPress && chevron ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

export interface StripStat {
  icon: IconName;
  value: string | number;
  label: string;
}

/** Bandeau blanc de 2 à 4 indicateurs (pages internes). */
export function StatStrip({ items }: { items: StripStat[] }) {
  return (
    <View style={[styles.strip, shadowSoft]}>
      {items.map((s, i) => (
        <View key={s.label} style={[styles.stripCell, i > 0 && styles.stripDivider]}>
          <View style={styles.stripIcon}>
            <Ionicons name={s.icon} size={14} color={colors.primary} />
          </View>
          <Text style={styles.stripValue} numberOfLines={1} adjustsFontSizeToFit>{s.value}</Text>
          <Text style={styles.stripLabel} numberOfLines={1}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Bandeau d'information violet (explication, rappel escrow…). */
export function InfoBanner({ icon = 'information-circle', title, text }: { icon?: IconName; title?: string; text: string }) {
  return (
    <View style={styles.info}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        {title ? <Text style={styles.infoTitle}>{title}</Text> : null}
        <Text style={styles.infoText}>{text}</Text>
      </View>
    </View>
  );
}

/** Bouton secondaire compact violet clair. */
export function SoftButton({
  label,
  onPress,
  icon,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.softBtn, danger && styles.softBtnDanger, disabled && { opacity: 0.5 }, pressed && styles.pressedScale]}
    >
      {icon ? <Ionicons name={icon} size={15} color={danger ? colors.danger : colors.primary} /> : null}
      <Text style={[styles.softBtnText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  avatar: { backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontWeight: '800' },
  rowSub: { fontSize: 12, color: colors.text, fontWeight: '600', opacity: 0.75 },

  strip: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 22, paddingVertical: 14, marginBottom: spacing.md },
  stripCell: { flex: 1, alignItems: 'center', paddingHorizontal: 6, gap: 3 },
  stripDivider: { borderLeftWidth: 1, borderLeftColor: '#F0EFF6' },
  stripIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  stripValue: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  stripLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted },

  info: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: 18,
    padding: 12,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4E0FA',
  },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTitle: { fontSize: 13, fontWeight: '800', color: colors.text, marginBottom: 2 },
  infoText: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },

  softBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  softBtnDanger: { backgroundColor: '#FEF2F2' },
  softBtnText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },

  pressed: { opacity: 0.85 },
  pressedScale: { transform: [{ scale: 0.97 }] },

  greeting: { marginBottom: spacing.md, marginTop: 2, borderRadius: 22, padding: 18, overflow: 'hidden' },
  bannerOrb: { position: 'absolute', width: 200, height: 200, borderRadius: 100, top: -90, right: -60, backgroundColor: 'rgba(59,123,255,0.30)' },
  bannerOrbB: { position: 'absolute', width: 140, height: 140, borderRadius: 70, bottom: -80, right: 60, backgroundColor: 'rgba(34,211,238,0.14)' },
  greetTitle: { fontSize: 23, fontWeight: '800', color: '#fff', letterSpacing: -0.6 },
  wave: { fontSize: 22 },
  greetSub: { fontSize: 13.5, color: '#B8C7E6', marginTop: 4, lineHeight: 19 },

  heroShadow: { borderRadius: 26, marginBottom: spacing.md },
  hero: { borderRadius: 26, padding: 18, overflow: 'hidden' },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  orbA: { width: 180, height: 180, top: -70, right: -50 },
  orbB: { width: 120, height: 120, bottom: -60, left: -30, backgroundColor: 'rgba(255,255,255,0.06)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600' },
  heroAmount: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 },
  heroCaption: { color: 'rgba(255,255,255,0.75)', fontSize: 11.5, marginTop: 1 },
  heroAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  heroActionText: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  heroStats: {
    flexDirection: 'row',
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroStat: { flex: 1, paddingHorizontal: 12 },
  heroStatDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' },
  heroStatHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heroStatLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '600', flexShrink: 1 },
  heroStatValue: { color: '#fff', fontSize: 19, fontWeight: '800', marginTop: 3 },

  levelBadge: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  levelMedal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  levelName: { color: '#fff', fontWeight: '800', fontSize: 12, textTransform: 'capitalize' },
  levelScore: { color: 'rgba(255,255,255,0.85)', fontSize: 10.5, fontWeight: '700', marginTop: 1 },

  quickRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg },
  quickTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 8,
  },
  quickBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center', lineHeight: 14 },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg },
  actionCell: { width: '48.5%', flexGrow: 1 },
  actionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 62,
  },
  actionTileLight: { backgroundColor: colors.surface },
  actionBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBubblePrimary: { backgroundColor: 'rgba(255,255,255,0.22)' },
  actionLabel: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.text },

  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: spacing.md,
    marginTop: 2,
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
  },
  introAction: { alignSelf: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  introEyebrow: {
    color: '#8FB2FF',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  introTitle: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: -0.6 },
  introSub: { fontSize: 13.5, color: '#B8C7E6', marginTop: 4, lineHeight: 19 },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  sectionLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionLinkText: { color: colors.primary, fontWeight: '700', fontSize: 13 },

  chips: { gap: 8, paddingRight: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted },
  chipTextActive: { color: '#fff' },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: spacing.md,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: colors.text, paddingVertical: 0 },

  panel: {
    backgroundColor: '#F5F8FD',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.md,
  },

  thumbImg: { backgroundColor: colors.surfaceAlt },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },

  missionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  missionRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EFF6' },
  missionBody: { flex: 1, gap: 3 },
  missionTitle: { fontSize: 14.5, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11.5, color: colors.textMuted, flexShrink: 1 },
  missionRight: { alignItems: 'flex-end', gap: 6, maxWidth: 110 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10.5, fontWeight: '800' },
  missionPrice: { fontSize: 13.5, fontWeight: '800', color: colors.text },

  empty: { alignItems: 'center', paddingVertical: spacing.lg, gap: 6 },
  emptyBubble: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  emptyText: { fontSize: 12.5, color: colors.textMuted, textAlign: 'center', marginBottom: 8, paddingHorizontal: 16 },

  recoCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 12,
    marginBottom: 10,
  },
  recoPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  recoPillText: { fontSize: 10.5, fontWeight: '800' },
  recoPrice: { fontSize: 15, fontWeight: '800', color: colors.primary },
  recoFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },

  gBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 20,
  },
  gBtnSmall: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 11 },
  gBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  secure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    padding: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  secureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secureTitle: { fontSize: 14, fontWeight: '800', color: '#065F46' },
  secureText: { fontSize: 11.5, color: '#047857', marginTop: 2, lineHeight: 16 },

  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF7ED',
    borderRadius: 20,
    padding: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { fontSize: 14, fontWeight: '800', color: '#9A3412' },
  alertText: { fontSize: 11.5, color: '#C2410C', marginTop: 2, lineHeight: 16 },

  donutCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  donutTop: { fontSize: 14, fontWeight: '800', color: colors.text },
  donutBottom: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
  ringValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, fontSize: 12, color: colors.text, fontWeight: '600' },
  legendValue: { fontSize: 12, color: colors.textMuted, fontWeight: '700' },

  gTrack: { height: 8, borderRadius: 4, backgroundColor: '#E4E0FA', overflow: 'hidden' },
  gFill: { height: '100%', borderRadius: 4 },

  repCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4E0FA',
  },
  repStar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFF7E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  repTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  repScore: { fontSize: 13, fontWeight: '800', color: colors.primary },
  repHint: { fontSize: 11, color: colors.textMuted },
});

import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius, shadowHero, shadowSoft, spacing, STAT_TINTs } from '../constants/theme';

function greetingPrefix() {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

/** Accueil type maquette : salutation claire, pas de bandeau vert. */
export function WelcomeBanner({
  name,
  subtitle,
  right,
}: {
  name: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.greetRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.bannerTitle}>
          {greetingPrefix()}, {name || 'là'} 👋
        </Text>
        <Text style={styles.bannerSubtitle}>
          {subtitle ?? 'Bienvenue sur votre tableau de bord BlockTask'}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <LinearGradient colors={gradients.banner} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.pageHeader, shadowHero]}>
      <View style={styles.orb} />
      <View style={{ flex: 1 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
      </View>
      {action ? <View style={styles.pageAction}>{action}</View> : null}
    </LinearGradient>
  );
}

export interface StatItem {
  value: string | number;
  label: string;
  tint?: string;
  softBg?: string;
}

/** Grille métriques pastel (maquette Linear). */
export function StatGrid({ items }: { items: StatItem[] }) {
  const palette = [STAT_TINTs.blue, STAT_TINTs.orange, STAT_TINTs.pink, STAT_TINTs.green];
  return (
    <View style={styles.statGrid}>
      {items.map((it, i) => {
        const tone = palette[i % palette.length];
        const bg = it.softBg ?? tone.bg;
        const fg = it.tint ?? tone.fg;
        return (
          <View key={i} style={[styles.statCard, shadowSoft]}>
            <View style={[styles.statAccent, { backgroundColor: bg }]}>
              <View style={[styles.statDot, { backgroundColor: fg }]} />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {it.value}
            </Text>
            <Text style={styles.statLabel}>{it.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function TabBar({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBarScroll} contentContainerStyle={styles.tabBar}>
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            style={[styles.tab, active && styles.tabActive]}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>
              {t.label}
              {t.count != null ? ` ${t.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SoftCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.softCard, shadowSoft, style]}>{children}</View>;
}

/** Barre de progression fine (cartes missions / projets). */
export function ProgressBar({ progress, color = colors.primary }: { progress: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, progress));
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export function ProgressStepper({
  steps,
  current,
  onStepPress,
  canPressStep,
}: {
  steps: string[];
  current: number;
  onStepPress?: (index: number) => void;
  canPressStep?: (index: number) => boolean;
}) {
  return (
    <View style={styles.stepper}>
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        const pressable = !!onStepPress && (canPressStep ? canPressStep(i) : i <= current);
        const content = (
          <>
            <View style={styles.stepRow}>
              {i > 0 ? <View style={[styles.stepLine, done || active ? styles.stepLineDone : null]} /> : <View style={styles.stepLine} />}
              <View
                style={[
                  styles.stepCircle,
                  done && styles.stepCircleDone,
                  active && styles.stepCircleActive,
                  !pressable && !active && !done && styles.stepCircleDisabled,
                ]}
              >
                <Text style={[styles.stepNum, (done || active) && { color: '#fff' }]}>
                  {done ? '✓' : i + 1}
                </Text>
              </View>
              {i < steps.length - 1 ? <View style={[styles.stepLine, done ? styles.stepLineDone : null]} /> : <View style={styles.stepLine} />}
            </View>
            <Text
              style={[
                styles.stepLabel,
                active && { color: colors.primary, fontWeight: '700' },
                pressable && !active && { color: colors.text },
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </>
        );
        return pressable ? (
          <Pressable
            key={label}
            style={styles.stepWrap}
            onPress={() => onStepPress?.(i)}
            accessibilityRole="button"
            accessibilityLabel={`Étape ${i + 1} : ${label}`}
          >
            {content}
          </Pressable>
        ) : (
          <View key={label} style={styles.stepWrap}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  greetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  bannerTitle: { color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.6 },
  bannerSubtitle: { color: colors.textMuted, fontSize: 13.5, marginTop: 4, lineHeight: 19 },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
    marginTop: 2,
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
  },
  orb: { position: 'absolute', width: 200, height: 200, borderRadius: 100, top: -90, right: -60, backgroundColor: 'rgba(59,123,255,0.30)' },
  pageAction: { alignSelf: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: -0.6 },
  pageSubtitle: { fontSize: 13.5, color: '#B8C7E6', marginTop: 4, lineHeight: 19 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.md },
  statCard: {
    width: '47.6%',
    flexGrow: 1,
    borderRadius: 20,
    padding: 14,
    minHeight: 104,
    backgroundColor: colors.surface,
  },
  statAccent: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statDot: { width: 10, height: 10, borderRadius: 5 },
  statValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  statLabel: { color: colors.textMuted, fontSize: 12, marginTop: 3, fontWeight: '600' },
  tabBarScroll: { marginBottom: spacing.md, flexGrow: 0 },
  tabBar: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.textMuted, fontWeight: '700', fontSize: 12.5 },
  tabTextActive: { color: '#fff' },
  softCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: { height: '100%', borderRadius: 3 },
  stepper: { flexDirection: 'row', justifyContent: 'space-between' },
  stepWrap: { flex: 1, alignItems: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'center' },
  stepLine: { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#E2E8F0' },
  stepLineDone: { backgroundColor: colors.primary },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: '#E4E0FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepCircleActive: {
    backgroundColor: colors.primary,
    borderColor: '#DDD6FE',
    borderWidth: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  stepCircleDisabled: { opacity: 0.55 },
  stepNum: { fontSize: 12, fontWeight: '800', color: colors.textMuted },
  stepLabel: { fontSize: 10.5, color: colors.textMuted, marginTop: 5, textAlign: 'center', fontWeight: '600' },
});

import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  getMyReputation,
  getReputationHistory,
  REPUTATION_LEVEL_COLORS,
  REPUTATION_LEVEL_LABELS,
} from '../src/api/reputation';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  GradientProgress,
  ListRow,
  Panel,
  ProgressRing,
  ScreenIntro,
  SectionHeader,
  StatStrip,
} from '../src/components/premium';
import { colors, spacing } from '../src/constants/theme';
import type { ReputationHistoryItem, ReputationScore } from '../src/types';

const PARTS: { key: keyof ReputationScore; label: string; max: number; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'success_rate_score', label: 'Taux de réussite', max: 40, icon: 'trophy' },
  { key: 'rating_score', label: 'Évaluations clients', max: 30, icon: 'star' },
  { key: 'dispute_score', label: 'Absence de litiges', max: 20, icon: 'shield-checkmark' },
  { key: 'volume_score', label: 'Volume de missions', max: 10, icon: 'layers' },
];

export default function ReputationScreen() {
  const [score, setScore] = useState<ReputationScore | null>(null);
  const [history, setHistory] = useState<ReputationHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await getMyReputation();
      setScore(s);
      if (s?.id) setHistory(await getReputationHistory(s.id));
    } catch {
      setScore(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AppLayout showBack title="Réputation">
        <Loader />
      </AppLayout>
    );
  }

  if (!score) {
    return (
      <AppLayout showBack title="Réputation">
        <Panel>
          <PremiumEmpty
            icon="star"
            title="Pas encore de score"
            text="Terminez des missions et recevez des évaluations pour bâtir votre réputation."
            actionLabel="Trouver une mission"
            onAction={() => router.push('/(tabs)/available')}
          />
        </Panel>
      </AppLayout>
    );
  }

  const levelColor = REPUTATION_LEVEL_COLORS[score.level] || colors.primary;
  const levelLabel = REPUTATION_LEVEL_LABELS[score.level] || score.level;

  return (
    <AppLayout
      showBack
      title="Réputation"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <ScreenIntro
        eyebrow="Revenus & confiance"
        title="Réputation"
        subtitle="Votre indice de confiance, calculé à partir de vos missions réelles."
      />
      <Panel style={styles.hero}>
        <ProgressRing percent={score.overall_score} size={112} stroke={11} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.heroLabel}>Score de confiance</Text>
          <Text style={styles.heroScore}>{Math.round(score.overall_score)}<Text style={styles.heroMax}> /100</Text></Text>
          <View style={[styles.level, { backgroundColor: `${levelColor}1F` }]}>
            <Ionicons name="medal" size={13} color={levelColor} />
            <Text style={[styles.levelText, { color: levelColor }]}>{levelLabel}</Text>
          </View>
          <Text style={styles.heroHint}>Plus votre score est élevé, plus vos candidatures sont mises en avant.</Text>
        </View>
      </Panel>

      <StatStrip
        items={[
          { icon: 'checkmark-done', value: score.successful_missions, label: 'Réussies' },
          { icon: 'star', value: score.average_rating ? score.average_rating.toFixed(1) : '—', label: `${score.rating_count} avis` },
          { icon: 'time', value: `${Math.round(score.on_time_rate)}%`, label: 'Ponctualité' },
          { icon: 'alert-circle', value: score.dispute_count, label: 'Litiges' },
        ]}
      />

      <SectionHeader title="Composantes du score" />
      <Panel style={{ gap: 14 }}>
        {PARTS.map((p) => {
          const value = Number(score[p.key] ?? 0);
          return (
            <View key={p.key} style={{ gap: 6 }}>
              <View style={styles.partHead}>
                <Ionicons name={p.icon} size={14} color={colors.primary} />
                <Text style={styles.partLabel}>{p.label}</Text>
                <Text style={styles.partValue}>{value.toFixed(0)}<Text style={styles.partMax}>/{p.max}</Text></Text>
              </View>
              <GradientProgress percent={(value / p.max) * 100} />
            </View>
          );
        })}
      </Panel>

      {history.length > 0 ? (
        <>
          <SectionHeader title="Historique récent" />
          <Panel style={{ paddingVertical: 2 }}>
            {history.slice(0, 15).map((h, i, arr) => {
              const up = h.change_amount >= 0;
              return (
                <ListRow
                  key={h.id}
                  leading={<Avatar icon={up ? 'trending-up' : 'trending-down'} size={38} />}
                  title={h.description}
                  meta={new Date(h.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  pill={(
                    <Text style={[styles.change, { color: up ? '#15803D' : colors.danger }]}>
                      {up ? '+' : ''}{h.change_amount.toFixed(1)}
                    </Text>
                  )}
                  last={i === arr.length - 1}
                  chevron={false}
                />
              );
            })}
          </Panel>
        </>
      ) : null}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 18 },
  heroLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  heroScore: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  heroMax: { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  levelText: { fontSize: 12, fontWeight: '800', textTransform: 'capitalize' },
  heroHint: { fontSize: 11.5, color: colors.textMuted, lineHeight: 16, marginTop: 2 },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  partLabel: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
  partValue: { fontSize: 13, fontWeight: '800', color: colors.text },
  partMax: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  change: { fontSize: 14, fontWeight: '800', marginBottom: spacing.xs },
});

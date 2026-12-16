import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getEnterpriseAnalytics } from '../src/api/enterprise';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import { StatGrid } from '../src/components/widgets';
import {
  EmptyState as PremiumEmpty,
  HeroCard,
  Panel,
  ScreenIntro,
  SectionHeader,
} from '../src/components/premium';
import { formatXOF } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';

export default function AnalyticsScreen() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getEnterpriseAnalytics>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getEnterpriseAnalytics());
    } catch {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { setLoading(true); load(); }, [load]);

  if (loading) {
    return <AppLayout title="Analytics" showBack><Loader /></AppLayout>;
  }

  return (
    <AppLayout
      title="Analytics"
      showBack
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <ScreenIntro
        eyebrow="Pilotage"
        title="Rapports"
        subtitle="Indicateurs de performance de votre entreprise"
      />

      {data ? (
        <>
          <StatGrid
            items={[
              { value: data.missions_total ?? 0, label: 'Missions totales', tint: colors.accent },
              { value: data.missions_active ?? 0, label: 'Actives', tint: colors.info },
              { value: data.missions_completed ?? 0, label: 'Terminées', tint: colors.success },
              { value: data.employees_count ?? 0, label: 'Employés', tint: colors.warning },
            ]}
          />

          <HeroCard
            icon="wallet"
            label="Dépenses totales"
            amount={formatXOF(data.spent_total ?? 0)}
            caption={`Ce mois : ${formatXOF(data.spent_this_month ?? 0)}`}
            stats={[
              { icon: 'briefcase', value: data.missions_total ?? 0, label: 'Missions' },
              { icon: 'checkmark-done', value: data.missions_completed ?? 0, label: 'Terminées' },
              { icon: 'people', value: data.employees_count ?? 0, label: 'Équipe' },
            ]}
          />

          <SectionHeader title="Dépenses" />
          <Panel>
            <Text style={styles.label}>Dépenses cumulées</Text>
            <Text style={styles.value}>{formatXOF(data.spent_total ?? 0)}</Text>
            <View style={styles.monthRow}>
              <Text style={styles.sub}>Ce mois</Text>
              <Text style={styles.monthValue}>{formatXOF(data.spent_this_month ?? 0)}</Text>
            </View>
          </Panel>
        </>
      ) : (
        <Panel>
          <PremiumEmpty
            icon="bar-chart"
            title="Indicateurs indisponibles"
            text="Les chiffres de l’entreprise s’afficheront dès qu’ils seront disponibles."
          />
        </Panel>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: colors.textMuted, fontWeight: '700' },
  value: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 4, letterSpacing: -0.4 },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sub: { fontSize: 13, color: colors.textMuted },
  monthValue: { fontSize: 14, fontWeight: '800', color: colors.text },
});

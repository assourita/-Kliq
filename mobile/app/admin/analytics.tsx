import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { Loader } from '../../src/components/ui';
import { DonutChart, DonutLegend, Panel, ScreenIntro, SectionHeader } from '../../src/components/premium';
import { BarRow, KeyValue, MetricGrid, MetricTile } from '../../src/components/admin';
import { getAnalyticsDashboard, getMissionTrends, type AnalyticsDashboard, type MissionTrend } from '../../src/api/admin';
import { formatXOF } from '../../src/constants/africa';
import { colors, spacing } from '../../src/constants/theme';

/** Statistiques détaillées (page « Statistiques » du web). */
export default function AdminAnalyticsScreen() {
  const [data, setData] = useState<AnalyticsDashboard | null>(null);
  const [trends, setTrends] = useState<MissionTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [d, t] = await Promise.allSettled([getAnalyticsDashboard(), getMissionTrends()]);
    if (d.status === 'fulfilled') setData(d.value);
    if (t.status === 'fulfilled') setTrends(Array.isArray(t.value) ? t.value : []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const last14 = useMemo(() => trends.slice(-14), [trends]);
  const maxTrend = Math.max(1, ...last14.map((t) => Math.max(t.created, t.completed)));

  if (loading || !data) return <AppLayout><ScreenIntro eyebrow="Pilotage" title="Statistiques" /><Loader /></AppLayout>;

  const u = data.users;
  const m = data.missions;
  const f = data.finances;
  const slices = [
    { label: 'Clients', value: u.clients, color: '#2F6BFF' },
    { label: 'Prestataires', value: u.providers, color: '#12B76A' },
    { label: 'Entreprises', value: u.enterprises, color: '#F59E0B' },
  ];
  const completion = m.total ? Math.round((m.completed / m.total) * 100) : 0;

  return (
    <AppLayout refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <ScreenIntro eyebrow="Pilotage" title="Statistiques" subtitle="Croissance, activité et santé financière de la plateforme." />

      <MetricGrid>
        <MetricTile icon="people" value={u.total} label="Utilisateurs" />
        <MetricTile icon="briefcase" tone="violet" value={m.total} label="Missions" />
        <MetricTile icon="wallet" tone="success" value={formatXOF(data.payments.total_volume)} label="Volume total" />
        <MetricTile icon="calendar" tone="info" value={formatXOF(data.payments.this_month)} label="Volume ce mois" />
        <MetricTile icon="alert-circle" tone="danger" value={data.disputes.open} label="Litiges ouverts" />
        <MetricTile icon="star" tone="warning" value={`${Number(data.reputation.average_score || 0).toFixed(1)}`} label="Réputation moyenne" />
      </MetricGrid>

      <SectionHeader title="Répartition des comptes" />
      <Panel>
        <View style={styles.donutRow}>
          <DonutChart size={130} stroke={16} slices={slices} centerTop={String(u.total)} centerBottom="comptes" />
          <DonutLegend slices={slices} />
        </View>
      </Panel>

      <SectionHeader title="Missions" />
      <Panel>
        <BarRow label="Terminées" value={m.completed} max={m.total} color={colors.success} />
        <BarRow label="En cours" value={m.active} max={m.total} color={colors.primary} />
        <BarRow label="En litige" value={m.disputed} max={m.total} color={colors.danger} />
        <KeyValue label="Taux de réussite" value={`${completion} %`} last />
      </Panel>

      <SectionHeader title="Tendance sur 14 jours" />
      <Panel>
        {last14.length === 0 ? (
          <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Pas encore de données.</Text>
        ) : (
          <>
            <View style={styles.chart}>
              {last14.map((t) => (
                <View key={t.day} style={styles.col}>
                  <View style={styles.bars}>
                    <View style={[styles.bar, { height: `${(t.created / maxTrend) * 100}%`, backgroundColor: colors.primary }]} />
                    <View style={[styles.bar, { height: `${(t.completed / maxTrend) * 100}%`, backgroundColor: colors.success }]} />
                  </View>
                  <Text style={styles.day}>{new Date(t.day).getDate()}</Text>
                </View>
              ))}
            </View>
            <View style={styles.legend}>
              <View style={[styles.dot, { backgroundColor: colors.primary }]} /><Text style={styles.legendTxt}>Créées</Text>
              <View style={[styles.dot, { backgroundColor: colors.success, marginLeft: 14 }]} /><Text style={styles.legendTxt}>Terminées</Text>
            </View>
          </>
        )}
      </Panel>

      {f ? (
        <>
          <SectionHeader title="Finances" />
          <Panel>
            <KeyValue label="Commissions totales" value={formatXOF(f.platform_fees_total)} />
            <KeyValue label="Commissions ce mois" value={formatXOF(f.platform_fees_this_month)} />
            <KeyValue label="Escrow bloqué" value={formatXOF(f.escrow_locked)} />
            <KeyValue label="Cautions prestataires" value={formatXOF(f.provider_deposits_locked)} />
            <KeyValue label="Cautions entreprises" value={formatXOF(f.enterprise_deposits_locked)} />
            <KeyValue label="Missions financées actives" value={f.active_funded_missions} />
            <KeyValue label="Paiements en attente / échoués" value={`${f.payments_pending} / ${f.payments_failed}`} last />
          </Panel>
        </>
      ) : null}

      {data.marketplace ? (
        <>
          <SectionHeader title="Marketplace" />
          <Panel>
            <KeyValue label="Services au catalogue" value={`${data.marketplace.catalog_services_active} actifs / ${data.marketplace.catalog_services_total}`} />
            <KeyValue label="Offres" value={`${data.marketplace.offers_open} ouvertes · ${data.marketplace.offers_accepted} acceptées`} />
            <KeyValue label="Négociations" value={`${data.marketplace.negotiations_open} ouvertes · ${data.marketplace.negotiations_agreed} conclues`} />
            <KeyValue label="Accords signés" value={data.marketplace.agreements_total} />
            <KeyValue label="Commissions marketplace" value={formatXOF(data.marketplace.platform_commissions_total)} last />
          </Panel>
        </>
      ) : null}
      <View style={{ height: spacing.md }} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 4 },
  col: { flex: 1, alignItems: 'center', height: '100%' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2, width: '100%', justifyContent: 'center' },
  bar: { width: 6, borderRadius: 3, minHeight: 2 },
  day: { fontSize: 10, color: colors.textMuted, marginTop: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
  legendTxt: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
});

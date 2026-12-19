import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  Avatar,
  EmptyState,
  FilterChips,
  ListRow,
  Panel,
  ScreenIntro,
  SearchField,
  StatStrip,
  StatusPill,
} from '../../../src/components/premium';
import { personName, shortDate } from '../../../src/components/admin';
import { listAdminDisputes, type AdminDispute } from '../../../src/api/admin';
import { DISPUTE_REASONS, DISPUTE_STATUS_LABELS } from '../../../src/api/disputes';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing } from '../../../src/constants/theme';
import { DISPUTE_TONE } from '../../../src/utils/adminCache';

type Filter = 'all' | 'open' | 'under_review' | 'pending_evidence' | 'arbitration' | 'resolved' | 'closed';

const reasonLabel = (r: string) => DISPUTE_REASONS.find((x) => x.id === r)?.label || r;

export default function AdminDisputesScreen() {
  const [items, setItems] = useState<AdminDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      setItems(await listAdminDisputes());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((d) => {
      if (filter !== 'all' && d.status !== filter) return false;
      if (!term) return true;
      return [d.mission_title, personName(d.plaintiff), personName(d.defendant), d.description].some((v) => v && v.toLowerCase().includes(term));
    });
  }, [items, q, filter]);

  const open = items.filter((d) => !['resolved', 'closed'].includes(d.status)).length;

  return (
    <AppLayout scroll={false}>
      <ScreenIntro eyebrow="Activité" title="Litiges" subtitle="Instruisez les dossiers, échangez en note interne et rendez la décision." />
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(d) => d.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={(
            <View>
              <StatStrip
                items={[
                  { icon: 'hammer', value: items.length, label: 'Total' },
                  { icon: 'alert-circle', value: open, label: 'À traiter' },
                  { icon: 'checkmark-done', value: items.length - open, label: 'Clos' },
                ]}
              />
              <SearchField value={q} onChangeText={setQ} placeholder="Mission, plaignant, défendeur…" />
              <View style={{ height: spacing.sm }} />
              <FilterChips<Filter>
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: 'Tous' },
                  ...(['open', 'under_review', 'pending_evidence', 'arbitration', 'resolved', 'closed'] as Filter[]).map((s) => ({ id: s, label: DISPUTE_STATUS_LABELS[s] })),
                ]}
              />
            </View>
          )}
          ListEmptyComponent={<Panel><EmptyState icon="hammer" title="Aucun litige" text="Aucun litige ne correspond à ces filtres." /></Panel>}
          renderItem={({ item }) => (
            <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
              <ListRow
                leading={<Avatar icon="hammer" size={42} />}
                title={item.mission_title}
                subtitle={`${personName(item.plaintiff)} contre ${personName(item.defendant)}`}
                meta={`${reasonLabel(item.reason)} · ${shortDate(item.created_at)}`}
                pill={<StatusPill label={DISPUTE_STATUS_LABELS[item.status] || item.status} tone={DISPUTE_TONE[item.status] || 'neutral'} />}
                value={formatXOF(item.mission_budget)}
                last
                onPress={() => router.push(`/admin/disputes/${item.id}`)}
              />
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

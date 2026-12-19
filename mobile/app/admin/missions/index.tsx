import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  EmptyState,
  FilterChips,
  ListRow,
  MissionThumb,
  Panel,
  ScreenIntro,
  SearchField,
  StatStrip,
  StatusPill,
} from '../../../src/components/premium';
import { personName } from '../../../src/components/admin';
import { listAdminMissions, MISSION_STATUS_LABELS, type AdminMission } from '../../../src/api/admin';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing } from '../../../src/constants/theme';
import { MISSION_TONE, setAdminMissionCache } from '../../../src/utils/adminCache';

type Status = 'all' | 'pending' | 'funded' | 'accepted' | 'in_progress' | 'submitted' | 'completed' | 'cancelled' | 'disputed';
type Prio = 'all' | 'urgent' | 'high' | 'normal' | 'low';

export default function AdminMissionsScreen() {
  const params = useLocalSearchParams<{ status?: string }>();
  const [items, setItems] = useState<AdminMission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status>((params.status as Status) || 'all');
  const [prio, setPrio] = useState<Prio>('all');

  const load = useCallback(async () => {
    try {
      const list = await listAdminMissions();
      setItems(list);
      setAdminMissionCache(list);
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
    return items.filter((m) => {
      if (status !== 'all' && m.status !== status) return false;
      if (prio !== 'all' && m.priority !== prio) return false;
      if (!term) return true;
      return [m.title, m.category_name, personName(m.client), personName(m.provider)].some((v) => v && v.toLowerCase().includes(term));
    });
  }, [items, q, status, prio]);

  const stats = useMemo(() => ({
    active: items.filter((m) => ['accepted', 'in_progress', 'submitted'].includes(m.status)).length,
    done: items.filter((m) => m.status === 'completed').length,
    disputed: items.filter((m) => m.status === 'disputed').length,
  }), [items]);

  return (
    <AppLayout scroll={false}>
      <ScreenIntro eyebrow="Activité" title="Missions" subtitle="Toutes les missions de la plateforme, avec les actions de supervision." />
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={(
            <View>
              <StatStrip
                items={[
                  { icon: 'briefcase', value: items.length, label: 'Total' },
                  { icon: 'flash', value: stats.active, label: 'En cours' },
                  { icon: 'checkmark-done', value: stats.done, label: 'Terminées' },
                  { icon: 'alert-circle', value: stats.disputed, label: 'Litiges' },
                ]}
              />
              <SearchField value={q} onChangeText={setQ} placeholder="Titre, client, prestataire…" />
              <View style={{ height: spacing.sm }} />
              <FilterChips<Status>
                value={status}
                onChange={setStatus}
                options={[
                  { id: 'all', label: 'Tous statuts' },
                  ...(['pending', 'funded', 'accepted', 'in_progress', 'submitted', 'completed', 'cancelled', 'disputed'] as Status[]).map((s) => ({ id: s, label: MISSION_STATUS_LABELS[s] })),
                ]}
              />
              <FilterChips<Prio>
                value={prio}
                onChange={setPrio}
                options={[
                  { id: 'all', label: 'Toutes priorités' },
                  { id: 'urgent', label: 'Urgente' },
                  { id: 'high', label: 'Haute' },
                  { id: 'normal', label: 'Normale' },
                  { id: 'low', label: 'Basse' },
                ]}
              />
            </View>
          )}
          ListEmptyComponent={<Panel><EmptyState icon="briefcase" title="Aucune mission" text="Aucune mission ne correspond à ces filtres." /></Panel>}
          renderItem={({ item }) => (
            <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
              <ListRow
                leading={<MissionThumb category={item.category_slug || item.category_name} title={item.title} size={44} />}
                title={item.title}
                subtitle={`${personName(item.client)}${item.provider ? ` → ${personName(item.provider)}` : ''}`}
                meta={item.category_name || null}
                pill={<StatusPill label={MISSION_STATUS_LABELS[item.status] || item.status} tone={MISSION_TONE[item.status] || 'neutral'} />}
                value={formatXOF(item.final_price || item.budget)}
                last
                onPress={() => router.push(`/admin/missions/${item.id}`)}
              />
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

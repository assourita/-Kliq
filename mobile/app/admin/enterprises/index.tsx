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
import { listEnterprises, type AdminEnterprise } from '../../../src/api/admin';
import { colors, spacing } from '../../../src/constants/theme';

type Filter = 'all' | 'verified' | 'unverified';

export default function AdminEnterprisesScreen() {
  const [items, setItems] = useState<AdminEnterprise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      setItems(await listEnterprises());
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
    return items.filter((e) => {
      if (filter === 'verified' && !e.is_verified) return false;
      if (filter === 'unverified' && e.is_verified) return false;
      return !term || [e.company_name, e.email, e.city, e.phone].filter(Boolean).some((v) => v.toLowerCase().includes(term));
    });
  }, [items, q, filter]);

  const employees = items.reduce((s, e) => s + (e.total_employees || 0), 0);

  return (
    <AppLayout scroll={false}>
      <ScreenIntro eyebrow="Utilisateurs" title="Entreprises" subtitle="Organisations inscrites, leurs équipes et leur vérification." />
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={(
            <View>
              <StatStrip
                items={[
                  { icon: 'business', value: items.length, label: 'Entreprises' },
                  { icon: 'shield-checkmark', value: items.filter((e) => e.is_verified).length, label: 'Vérifiées' },
                  { icon: 'people', value: employees, label: 'Collaborateurs' },
                ]}
              />
              <SearchField value={q} onChangeText={setQ} placeholder="Nom, email, ville…" />
              <View style={{ height: spacing.sm }} />
              <FilterChips<Filter>
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: 'Toutes' },
                  { id: 'verified', label: 'Vérifiées' },
                  { id: 'unverified', label: 'À vérifier' },
                ]}
              />
            </View>
          )}
          ListEmptyComponent={<Panel><EmptyState icon="business" title="Aucune entreprise" text="Aucune entreprise ne correspond à ces filtres." /></Panel>}
          renderItem={({ item }) => (
            <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
              <ListRow
                leading={<Avatar name={item.company_name} size={42} />}
                title={item.company_name}
                subtitle={item.email}
                meta={`${item.total_employees} collaborateur(s) · ${item.total_missions_posted} mission(s)${item.city ? ` · ${item.city}` : ''}`}
                pill={<StatusPill label={item.is_verified ? 'Vérifiée' : 'À vérifier'} tone={item.is_verified ? 'success' : 'warning'} />}
                last
                onPress={() => router.push(`/admin/enterprises/${item.id}`)}
              />
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { getAvailableMissions } from '../../src/api/missions';
import { useAuth } from '../../src/context/AuthContext';
import { useScreenLoad, useFocusReload } from '../../src/utils/useScreenLoad';
import { AvailableMissionCard } from '../../src/components/AvailableMissionCard';
import { EnterpriseMissionsNav } from '../../src/components/EnterpriseMissionsNav';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { PageHeader } from '../../src/components/widgets';
import { EmptyState, FilterChips, Panel, SearchField, StatStrip } from '../../src/components/premium';
import { colors, spacing } from '../../src/constants/theme';
import type { Mission } from '../../src/types';

type Sort = 'recent' | 'near' | 'budget';

const SORTS: { id: Sort; label: string }[] = [
  { id: 'recent', label: 'Plus récentes' },
  { id: 'near', label: 'Plus proches' },
  { id: 'budget', label: 'Mieux payées' },
];

function categoryOf(m: Mission) {
  return m.category?.name || m.category_name || '';
}

export default function AvailableScreen() {
  const { activeRole } = useAuth();
  const asEnterprise = activeRole === 'enterprise';
  const [missions, setMissions] = useState<Mission[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<Sort>('recent');

  const loadData = useCallback(async () => {
    setMissions(await getAvailableMissions(undefined, undefined, asEnterprise, true));
  }, [asEnterprise]);

  const { loading, refreshing, refresh, reload } = useScreenLoad(loadData, [loadData]);
  useFocusReload(reload);

  const appliedCount = missions.filter((m) => m.is_applied).length;
  const nearCount = missions.filter((m) => m.distance_km != null && m.distance_km <= 5).length;

  const categories = useMemo(() => {
    const names = [...new Set(missions.map(categoryOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    return [{ id: 'all', label: 'Toutes' }, ...names.map((n) => ({ id: n, label: n }))];
  }, [missions]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = missions.filter((m) => {
      if (category !== 'all' && categoryOf(m) !== category) return false;
      if (!q) return true;
      return [m.title, m.description, m.pickup_address, m.delivery_address, categoryOf(m)]
        .some((v) => (v || '').toLowerCase().includes(q));
    });
    if (sort === 'near') {
      return [...list].sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity));
    }
    if (sort === 'budget') {
      return [...list].sort((a, b) => Number(b.budget || 0) - Number(a.budget || 0));
    }
    return [...list].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  }, [missions, query, category, sort]);

  const header = (
    <>
      <StatStrip
        items={[
          { icon: 'briefcase', value: missions.length, label: 'Ouvertes' },
          { icon: 'navigate', value: nearCount, label: 'À moins de 5 km' },
          { icon: 'checkmark-circle', value: appliedCount, label: 'Postulées' },
        ]}
      />
      <SearchField value={query} onChangeText={setQuery} placeholder="Titre, quartier, catégorie…" />
      {categories.length > 2 ? <FilterChips options={categories} value={category} onChange={setCategory} /> : null}
      <FilterChips options={SORTS} value={sort} onChange={setSort} />
    </>
  );

  return (
    <AppLayout scroll={false}>
      <View style={styles.headerPad}>
        <PageHeader
          title="Missions disponibles"
          subtitle={asEnterprise ? 'Missions ouvertes pour votre entreprise' : 'Postulez aux missions qui vous correspondent'}
        />
      </View>

      {asEnterprise ? (
        <View style={styles.navPad}>
          <EnterpriseMissionsNav active="available" />
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={styles.list}
          data={visible}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={missions.length > 0 ? header : undefined}
          renderItem={({ item }) => <AvailableMissionCard mission={item} />}
          onRefresh={refresh}
          refreshing={refreshing}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={(
            <Panel>
              <EmptyState
                icon="compass-outline"
                title={missions.length ? 'Aucune mission ne correspond' : 'Aucune mission ouverte'}
                text={missions.length
                  ? 'Modifiez la recherche ou la catégorie.'
                  : 'Revenez plus tard : de nouvelles offres arrivent souvent.'}
                actionLabel={missions.length ? 'Réinitialiser' : undefined}
                onAction={missions.length ? () => { setQuery(''); setCategory('all'); } : undefined}
              />
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  headerPad: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  navPad: { paddingHorizontal: spacing.md },
  loader: { marginTop: 40 },
  list: { paddingHorizontal: spacing.md, paddingBottom: 120 },
});

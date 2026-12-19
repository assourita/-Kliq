import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  Avatar,
  EmptyState,
  FilterChips,
  InfoBanner,
  ListRow,
  Panel,
  ScreenIntro,
  StatStrip,
  StatusPill,
} from '../../../src/components/premium';
import { shortDate } from '../../../src/components/admin';
import { getAdminStats, listUsers, USER_TYPE_LABELS, type AdminUser } from '../../../src/api/admin';
import { colors, spacing } from '../../../src/constants/theme';

type KycFilter = 'pending' | 'verified' | 'rejected';

function completeness(u: AdminUser) {
  return [u.nina, u.has_id_card_front, u.has_id_card_back, u.has_selfie_verification].filter(Boolean).length;
}

export default function AdminKycScreen() {
  const [filter, setFilter] = useState<KycFilter>('pending');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [counts, setCounts] = useState({ pending: 0, verified: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([listUsers({ kyc_status: filter, page_size: '200' }), getAdminStats()]);
      setUsers(list.filter((u) => u.kyc_status === filter));
      setCounts({ pending: s.pending_kyc, verified: s.verified_kyc, rejected: s.rejected_kyc });
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  return (
    <AppLayout scroll={false}>
      <ScreenIntro eyebrow="Utilisateurs" title="Vérifications KYC" subtitle="Contrôlez les pièces d'identité et le selfie, puis approuvez ou rejetez." />
      <StatStrip
        items={[
          { icon: 'time', value: counts.pending, label: 'En attente' },
          { icon: 'checkmark-circle', value: counts.verified, label: 'Vérifiés' },
          { icon: 'close-circle', value: counts.rejected, label: 'Rejetés' },
        ]}
      />
      <FilterChips<KycFilter>
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'pending', label: 'En attente' },
          { id: 'verified', label: 'Vérifiés' },
          { id: 'rejected', label: 'Rejetés' },
        ]}
      />
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={users}
          keyExtractor={(u) => u.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={filter === 'pending' && users.length ? (
            <InfoBanner icon="information-circle" text="Un dossier est complet avec le NINA, le recto, le verso et le selfie avec la pièce." />
          ) : undefined}
          ListEmptyComponent={(
            <Panel>
              <EmptyState icon="shield-checkmark" title="Aucun dossier" text="Aucune demande dans cette catégorie." />
            </Panel>
          )}
          renderItem={({ item }) => {
            const n = completeness(item);
            return (
              <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
                <ListRow
                  leading={<Avatar name={`${item.first_name} ${item.last_name}`} uri={item.profile_picture} size={42} />}
                  title={`${item.first_name} ${item.last_name}`.trim() || item.email}
                  subtitle={`${USER_TYPE_LABELS[item.user_type] || item.user_type} · ${item.email}`}
                  meta={`Soumis le ${shortDate(item.kyc_submitted_at || item.created_at)}`}
                  pill={<StatusPill label={`${n}/4 pièces`} tone={n === 4 ? 'success' : 'warning'} />}
                  last
                  onPress={() => router.push(`/admin/kyc/${item.id}`)}
                />
              </Panel>
            );
          }}
        />
      )}
      <View />
    </AppLayout>
  );
}

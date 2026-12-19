import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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
  SoftButton,
  StatStrip,
  StatusPill,
  type Tone,
} from '../../../src/components/premium';
import { KYC_LABELS, listUsers, USER_TYPE_LABELS, type AdminUser } from '../../../src/api/admin';
import { colors, spacing } from '../../../src/constants/theme';

type TypeFilter = 'all' | 'client' | 'provider' | 'enterprise' | 'admin';
type StateFilter = 'all' | 'active' | 'inactive' | 'kyc_pending';

const KYC_TONE: Record<string, Tone> = { verified: 'success', pending: 'warning', rejected: 'danger' };

export default function AdminUsersScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState<TypeFilter>((params.type as TypeFilter) || 'all');
  const [state, setState] = useState<StateFilter>('all');

  const load = useCallback(async () => {
    try {
      setUsers(await listUsers());
    } catch {
      setUsers([]);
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
    return users.filter((u) => {
      if (type !== 'all' && u.user_type !== type) return false;
      if (state === 'active' && !u.is_active) return false;
      if (state === 'inactive' && u.is_active) return false;
      if (state === 'kyc_pending' && u.kyc_status !== 'pending') return false;
      if (!term) return true;
      return [u.first_name, u.last_name, u.email, u.username, u.phone_number]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [users, q, type, state]);

  const counts = useMemo(() => ({
    total: users.length,
    active: users.filter((u) => u.is_active).length,
    pending: users.filter((u) => u.kyc_status === 'pending').length,
  }), [users]);

  return (
    <AppLayout scroll={false}>
      <ScreenIntro
        eyebrow="Utilisateurs"
        title="Comptes"
        subtitle="Clients, prestataires, entreprises et administrateurs de la plateforme."
        action={<SoftButton label="Nouveau" icon="person-add" onPress={() => router.push('/admin/users/new')} />}
      />

      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(u) => u.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={(
            <View>
              <StatStrip
                items={[
                  { icon: 'people', value: counts.total, label: 'Comptes' },
                  { icon: 'checkmark-circle', value: counts.active, label: 'Actifs' },
                  { icon: 'time', value: counts.pending, label: 'KYC en attente' },
                ]}
              />
              <SearchField value={q} onChangeText={setQ} placeholder="Nom, email, téléphone…" />
              <View style={{ height: spacing.sm }} />
              <FilterChips<TypeFilter>
                value={type}
                onChange={setType}
                options={[
                  { id: 'all', label: 'Tous' },
                  { id: 'client', label: 'Clients' },
                  { id: 'provider', label: 'Prestataires' },
                  { id: 'enterprise', label: 'Entreprises' },
                  { id: 'admin', label: 'Admins' },
                ]}
              />
              <FilterChips<StateFilter>
                value={state}
                onChange={setState}
                options={[
                  { id: 'all', label: 'Tous statuts' },
                  { id: 'active', label: 'Actifs' },
                  { id: 'inactive', label: 'Désactivés' },
                  { id: 'kyc_pending', label: 'KYC en attente' },
                ]}
              />
            </View>
          )}
          ListEmptyComponent={(
            <Panel>
              <EmptyState icon="people" title="Aucun compte" text="Aucun compte ne correspond à ces filtres." />
            </Panel>
          )}
          renderItem={({ item }) => (
            <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
              <ListRow
                leading={<Avatar name={`${item.first_name} ${item.last_name}`} uri={item.profile_picture} size={42} />}
                title={`${item.first_name} ${item.last_name}`.trim() || item.email}
                subtitle={item.email}
                meta={`${USER_TYPE_LABELS[item.user_type] || item.user_type}${item.is_active ? '' : ' · désactivé'}`}
                pill={<StatusPill label={KYC_LABELS[item.kyc_status] || item.kyc_status} tone={KYC_TONE[item.kyc_status] || 'neutral'} />}
                last
                onPress={() => router.push(`/admin/users/${item.id}`)}
              />
            </Panel>
          )}
          initialNumToRender={20}
        />
      )}
    </AppLayout>
  );
}

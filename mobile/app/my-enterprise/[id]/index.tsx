import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  getMyEnterpriseDetail,
  type ProviderEnterpriseDetail,
  type ProviderEnterpriseMission,
} from '../../../src/api/enterprise';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  FilterChips,
  GradientButton,
  ListRow,
  MissionRow,
  Panel,
  SectionHeader,
  StatStrip,
  StatusPill,
} from '../../../src/components/premium';
import { colors, spacing } from '../../../src/constants/theme';
import { useScreenLoad } from '../../../src/utils/useScreenLoad';
import { useAuth } from '../../../src/context/AuthContext';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'Ressources humaines',
  accountant: 'Comptable',
};

const STATUS_LABELS: Record<string, string> = {
  accepted: 'Acceptée',
  in_progress: 'En cours',
  submitted: 'Preuves soumises',
  funded: 'Financée',
  completed: 'Terminée',
  cancelled: 'Annulée',
  disputed: 'En litige',
  expired: 'Expirée',
  pending: 'En attente',
};

type Filter = 'all' | 'in_progress' | 'completed' | 'other';

export default function MyEnterpriseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeRole } = useAuth();
  const [detail, setDetail] = useState<ProviderEnterpriseDetail | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    if (activeRole !== 'provider' || !id) return;
    const data = await getMyEnterpriseDetail(String(id));
    setDetail(data);
  }, [activeRole, id]);

  const { loading, refreshing, refresh } = useScreenLoad(load, [load]);

  const missions = useMemo(() => {
    const list = detail?.missions || [];
    if (filter === 'all') return list;
    if (filter === 'other') return list.filter((m) => !['in_progress', 'completed'].includes(m.bucket));
    return list.filter((m) => m.bucket === filter);
  }, [detail, filter]);

  if (activeRole !== 'provider') {
    return (
      <AppLayout title="Entreprise" showBack>
        <Panel>
          <PremiumEmpty icon="business" title="Réservé aux prestataires" />
        </Panel>
      </AppLayout>
    );
  }

  const m = detail?.membership;

  return (
    <AppLayout title={m?.enterprise_name || 'Entreprise'} showBack refreshing={refreshing} onRefresh={refresh}>
      {loading || !detail || !m ? (
        <Loader />
      ) : (
        <>
          <Panel style={styles.head}>
            <Avatar name={m.enterprise_name} uri={m.enterprise?.logo} icon={m.enterprise?.logo ? undefined : 'business'} size={56} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.name} numberOfLines={2}>{m.enterprise_name}</Text>
              <Text style={styles.meta}>
                {m.position || ROLE_LABELS[m.role] || m.role}
                {m.enterprise?.city ? ` · ${m.enterprise.city}` : ''}
              </Text>
              {m.hired_at ? (
                <Text style={styles.meta}>Membre depuis {new Date(m.hired_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</Text>
              ) : null}
            </View>
            <StatusPill label={m.is_active ? 'Actif' : 'Inactif'} tone={m.is_active ? 'success' : 'neutral'} />
          </Panel>

          <StatStrip
            items={[
              { icon: 'people', value: detail.stats.teams_count, label: 'Équipes' },
              { icon: 'flash', value: detail.stats.missions_in_progress, label: 'En cours' },
              { icon: 'checkmark-done', value: detail.stats.missions_completed, label: 'Terminées' },
            ]}
          />

          <GradientButton label="Mes salaires et paie" icon="cash" onPress={() => router.push(`/my-enterprise/${id}/salaires`)} />
          <View style={{ height: spacing.md }} />

          <SectionHeader title={`Mes équipes · ${detail.teams.length}`} />
          <Panel style={{ paddingVertical: detail.teams.length ? 2 : 14 }}>
            {detail.teams.length === 0 ? (
              <Text style={styles.emptyInline}>Vous ne faites partie d'aucune équipe pour le moment.</Text>
            ) : (
              detail.teams.map((t, i) => (
                <ListRow
                  key={t.id}
                  leading={<Avatar icon="people" size={40} />}
                  title={t.name}
                  subtitle={t.category || null}
                  meta={`${t.members_count || 0} membre(s)`}
                  pill={t.is_manager ? <StatusPill label="Chef" tone="violet" /> : undefined}
                  last={i === detail.teams.length - 1}
                  chevron={false}
                />
              ))
            )}
          </Panel>

          <SectionHeader title="Mes missions" />
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Toutes' },
              { id: 'in_progress', label: 'En cours' },
              { id: 'completed', label: 'Terminées' },
              { id: 'other', label: 'Autres' },
            ]}
          />
          <Panel style={{ paddingVertical: missions.length ? 2 : 14 }}>
            {missions.length === 0 ? (
              <Text style={styles.emptyInline}>Aucune mission dans ce filtre.</Text>
            ) : (
              missions.map((mission: ProviderEnterpriseMission, i) => (
                <MissionRow
                  key={mission.id}
                  m={{
                    id: mission.id,
                    title: mission.is_lead ? `${mission.title} · chef` : mission.title,
                    status: mission.status,
                    budget: Number(mission.budget || 0),
                  }}
                  last={i === missions.length - 1}
                  onPress={() => router.push(`/mission/${mission.id}`)}
                />
              ))
            )}
          </Panel>
        </>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  meta: { fontSize: 12, color: colors.textMuted },
  emptyInline: { color: colors.textMuted, fontSize: 13 },
});

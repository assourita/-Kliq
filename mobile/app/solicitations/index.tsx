import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import {
  cancelSolicitation,
  getMySolicitations,
  getSentSolicitations,
} from '../../src/api/solicitations';
import { Ionicons } from '@expo/vector-icons';
import { Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import {
  EmptyState as PremiumEmpty,
  FilterChips,
  MissionThumb,
  Panel,
  ScreenIntro,
  SoftButton,
  StatusPill,
  type Tone,
} from '../../src/components/premium';
import { formatXOF } from '../../src/constants/africa';
import { colors, shadowSoft, spacing } from '../../src/constants/theme';
import { ApiError } from '../../src/api/client';
import type { MissionSolicitation } from '../../src/types';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  rejected: { label: 'Refusée', tone: 'danger' },
  cancelled: { label: 'Annulée', tone: 'neutral' },
  expired: { label: 'Expirée', tone: 'neutral' },
};

type ProviderTab = 'pending' | 'accepted' | 'declined';
type ClientTab = 'all' | 'pending' | 'accepted' | 'declined';
type EnterpriseMode = 'received' | 'sent';

export default function SolicitationsScreen() {
  const { activeRole } = useAuth();
  const isProvider = activeRole === 'provider';
  const isEnterprise = activeRole === 'enterprise';
  const [items, setItems] = useState<MissionSolicitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [providerTab, setProviderTab] = useState<ProviderTab>('pending');
  const [clientTab, setClientTab] = useState<ClientTab>('all');
  const [enterpriseMode, setEnterpriseMode] = useState<EnterpriseMode>('received');

  const isRecipient = isProvider || (isEnterprise && enterpriseMode === 'received');
  const isSender = !isProvider && (!isEnterprise || enterpriseMode === 'sent');

  const load = useCallback(async () => {
    try {
      let data: MissionSolicitation[];
      if (isProvider) {
        data = await getMySolicitations('provider');
      } else if (isEnterprise && enterpriseMode === 'received') {
        data = await getMySolicitations('enterprise');
      } else {
        data = await getSentSolicitations();
      }
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isProvider, isEnterprise, enterpriseMode]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const pageTitle = isProvider
    ? 'Mes sollicitations'
    : isEnterprise
      ? enterpriseMode === 'received'
        ? 'Sollicitations reçues'
        : 'Sollicitations envoyées'
      : 'Sollicitations envoyées';
  const pageSubtitle = isProvider
    ? 'Missions pour lesquelles un client vous a sollicité directement'
    : isEnterprise && enterpriseMode === 'received'
      ? 'Demandes clients adressées à votre entreprise'
      : isEnterprise
        ? 'Missions que vous avez proposées à des prestataires'
        : 'Suivez les missions proposées à des prestataires ou entreprises';
  const pending = useMemo(() => items.filter((i) => i.status === 'pending'), [items]);
  const accepted = useMemo(() => items.filter((i) => i.status === 'accepted'), [items]);
  const declined = useMemo(
    () => items.filter((i) => ['rejected', 'cancelled', 'expired'].includes(i.status)),
    [items],
  );

  const filtered = isRecipient
    ? providerTab === 'pending'
      ? pending
      : providerTab === 'accepted'
        ? accepted
        : declined
    : clientTab === 'all'
      ? items
      : clientTab === 'pending'
        ? pending
        : clientTab === 'accepted'
          ? accepted
          : declined;

  const cancelClient = async (s: MissionSolicitation) => {
    setActing(s.id);
    try {
      await cancelSolicitation(s.id);
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
    } finally {
      setActing(null);
    }
  };

  const emptyText = isRecipient
    ? 'Les demandes directes des clients apparaîtront ici.'
    : 'Proposez une mission financée à un prestataire depuis « Attribuer une mission ».';

  return (
    <AppLayout scroll={false}>
      <ScreenIntro
        eyebrow={isEnterprise ? 'Missions' : 'Sollicitations'}
        title={pageTitle}
        subtitle={pageSubtitle}
      />

      {isEnterprise ? (
        <FilterChips
          value={enterpriseMode}
          onChange={setEnterpriseMode}
          options={[
            { id: 'received', label: 'Reçues' },
            { id: 'sent', label: 'Envoyées' },
          ]}
        />
      ) : null}

      {isRecipient ? (
        <FilterChips
          value={providerTab}
          onChange={setProviderTab}
          options={[
            { id: 'pending', label: `En attente · ${pending.length}` },
            { id: 'accepted', label: `Acceptées · ${accepted.length}` },
            { id: 'declined', label: `Refusées · ${declined.length}` },
          ]}
        />
      ) : (
        <FilterChips
          value={clientTab}
          onChange={setClientTab}
          options={[
            { id: 'all', label: `Toutes · ${items.length}` },
            { id: 'pending', label: `En attente · ${pending.length}` },
            { id: 'accepted', label: `Acceptées · ${accepted.length}` },
            { id: 'declined', label: `Refusées · ${declined.length}` },
          ]}
        />
      )}

      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={() => { setRefreshing(true); load(); }}
            />
          )}
          ListEmptyComponent={(
            <Panel>
              <PremiumEmpty
                icon="paper-plane"
                title="Aucune sollicitation ici"
                text={emptyText}
                actionLabel={isSender ? 'Attribuer une mission' : undefined}
                onAction={isSender ? () => router.push('/providers') : undefined}
              />
            </Panel>
          )}
          renderItem={({ item }) => {
            const st = STATUS[item.status] || { label: item.status, tone: 'neutral' as Tone };
            const enterpriseName = (item as MissionSolicitation & { enterprise_name?: string }).enterprise_name;
            const counterpart = isRecipient
              ? item.client ? `De ${item.client.first_name} ${item.client.last_name}` : null
              : item.provider
                ? `À ${item.provider.first_name} ${item.provider.last_name}`
                : enterpriseName ? `À ${enterpriseName}` : null;
            return (
              <Pressable
                onPress={isRecipient
                  ? () => router.push(`/solicitations/${item.id}`)
                  : item.mission ? () => router.push(`/mission/${item.mission}`) : undefined}
                style={({ pressed }) => [styles.card, shadowSoft, pressed && { opacity: 0.9 }]}
              >
                <View style={styles.head}>
                  <MissionThumb title={item.mission_title} size={48} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.title} numberOfLines={2}>{item.mission_title}</Text>
                    <Text style={styles.budget}>{formatXOF(item.mission_budget)}</Text>
                  </View>
                  <StatusPill label={st.label} tone={st.tone} />
                </View>

                <View style={styles.metaBox}>
                  {counterpart ? (
                    <View style={styles.metaLine}>
                      <Ionicons name={isRecipient ? 'person' : 'paper-plane'} size={13} color={colors.textMuted} />
                      <Text style={styles.meta} numberOfLines={1}>{counterpart}</Text>
                    </View>
                  ) : null}
                  {item.pickup_address ? (
                    <View style={styles.metaLine}>
                      <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.meta} numberOfLines={1}>{item.pickup_address}</Text>
                    </View>
                  ) : null}
                </View>

                {item.message ? <Text style={styles.message} numberOfLines={3}>« {item.message} »</Text> : null}

                <View style={styles.foot}>
                  <Text style={styles.detailLink}>
                    {isRecipient ? 'Ouvrir pour accepter ou refuser' : 'Voir la mission'}
                  </Text>
                  {isSender && item.status === 'pending' ? (
                    <SoftButton
                      label={acting === item.id ? 'Annulation…' : 'Annuler'}
                      danger
                      disabled={acting === item.id}
                      onPress={() => cancelClient(item)}
                    />
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  title: { fontWeight: '800', fontSize: 14.5, color: colors.text, letterSpacing: -0.2 },
  budget: { fontWeight: '800', fontSize: 15, color: colors.primary },
  metaBox: { marginTop: 10, gap: 4 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: colors.textMuted, fontSize: 12.5, flex: 1 },
  message: {
    marginTop: 10,
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    padding: 10,
    fontStyle: 'italic',
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  detailLink: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
});

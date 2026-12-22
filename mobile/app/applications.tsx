import { useDirectPayment } from '../src/api/paymentMode';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  acceptApplication,
  getMissionApplications,
  getMyApplications,
  rejectApplication,
} from '../src/api/applications';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  GradientButton,
  InfoBanner,
  Panel,
  SoftButton,
  StatusPill,
  type Tone,
} from '../src/components/premium';
import { formatXOF } from '../src/constants/africa';
import { REPUTATION_LEVEL_LABELS } from '../src/api/reputation';
import { colors, shadowSoft, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import type { MissionApplication } from '../src/types';
import { VerifiedBadge } from '../src/components/VerifiedBadge';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  rejected: { label: 'Refusée', tone: 'danger' },
};

export default function ApplicationsScreen() {
  const directPayment = useDirectPayment();
  const { missionId } = useLocalSearchParams<{ missionId: string }>();
  const [apps, setApps] = useState<MissionApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setApps(missionId ? await getMissionApplications(missionId) : await getMyApplications('client'));
    } catch {
      setApps([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [missionId]);

  useEffect(() => {
    load();
  }, [load]);

  const accept = (app: MissionApplication) => {
    const targetMission = missionId || app.mission;
    if (!targetMission) return;
    Alert.alert('Accepter', `Assigner ${app.provider?.first_name} à la mission ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Accepter',
        onPress: async () => {
          setActing(app.id);
          try {
            await acceptApplication(targetMission, app.id);
            Alert.alert('Succès', 'Prestataire assigné.');
            await load();
          } catch (e) {
            Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
          } finally {
            setActing(null);
          }
        },
      },
    ]);
  };

  const reject = async (app: MissionApplication) => {
    setActing(app.id);
    try {
      await rejectApplication(app.id);
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
    } finally {
      setActing(null);
    }
  };

  const pendingCount = apps.filter((a) => a.status === 'pending').length;
  const missionTitle = missionId ? apps[0]?.mission_title : undefined;

  return (
    <AppLayout showBack title="Candidatures" scroll={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <PageHeader
        title="Candidatures"
        subtitle={missionTitle ? `Pour « ${missionTitle} »` : 'Choisissez le prestataire de votre mission'}
      />

      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={apps}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={() => { setRefreshing(true); load(); }}
            />
          )}
          ListHeaderComponent={apps.length > 0 ? (
            <InfoBanner
              icon="shield-checkmark"
              text={`${pendingCount} candidature${pendingCount > 1 ? 's' : ''} à traiter. ${directPayment ? 'Vous paierez le prestataire directement, une fois le travail fait.' : 'Le paiement reste en escrow jusqu\'à votre validation du travail.'}`}
            />
          ) : undefined}
          ListEmptyComponent={(
            <Panel>
              <PremiumEmpty
                icon="people"
                title="Aucune candidature pour l'instant"
                text="Les prestataires intéressés apparaîtront ici. Vous pouvez aussi solliciter un prestataire directement."
                actionLabel="Trouver un prestataire"
                onAction={() => router.push(missionId ? `/providers?missionId=${missionId}` : '/providers')}
              />
            </Panel>
          )}
          renderItem={({ item }) => {
            const st = STATUS[item.status] || { label: item.status, tone: 'neutral' as Tone };
            const p = item.provider;
            const name = p ? `${p.first_name} ${p.last_name}` : 'Prestataire';
            return (
              <View style={[styles.card, shadowSoft]}>
                <Pressable
                  style={styles.head}
                  disabled={!p?.id}
                  onPress={() => p?.id && router.push(`/provider/${p.id}`)}
                >
                  <Avatar name={name} size={48} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>{name}</Text>
                      {p?.identity_verified ? <Ionicons name="checkmark-circle" size={15} color={colors.primary} /> : null}
                      <VerifiedBadge show={p?.verified_badge} />
                    </View>
                    {p ? (
                      <Text style={styles.meta}>
                        {[
                          `${Math.round(p.reputation_score ?? 50)}/100`,
                          `${p.completed_missions ?? 0} mission${(p.completed_missions ?? 0) > 1 ? 's' : ''}`,
                          p.level ? REPUTATION_LEVEL_LABELS[p.level] || p.level : null,
                        ].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  <StatusPill label={st.label} tone={st.tone} />
                </Pressable>

                {!missionId && item.mission_title ? (
                  <Pressable style={styles.missionLink} onPress={() => router.push(`/mission/${item.mission}`)}>
                    <Ionicons name="briefcase-outline" size={13} color={colors.primary} />
                    <Text style={styles.missionLinkText} numberOfLines={1}>{item.mission_title}</Text>
                  </Pressable>
                ) : null}
                {item.proposed_price ? (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>Prix proposé</Text>
                    <Text style={styles.price}>{formatXOF(item.proposed_price)}</Text>
                  </View>
                ) : null}
                {item.message ? <Text style={styles.message} numberOfLines={4}>« {item.message} »</Text> : null}

                {item.status === 'pending' ? (
                  <View style={styles.actions}>
                    <View style={{ flex: 1 }}>
                      <SoftButton label="Refuser" danger disabled={acting === item.id} onPress={() => reject(item)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <GradientButton
                        label={acting === item.id ? 'Patientez…' : 'Accepter'}
                        icon="checkmark"
                        small
                        onPress={() => (acting ? undefined : accept(item))}
                      />
                    </View>
                  </View>
                ) : p?.id ? (
                  <View style={styles.actions}>
                    <SoftButton label="Voir le profil" icon="person" onPress={() => router.push(`/provider/${p.id}`)} />
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontWeight: '800', fontSize: 15, color: colors.text, letterSpacing: -0.2, flexShrink: 1 },
  meta: { color: colors.textMuted, fontSize: 12 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  priceLabel: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  missionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  missionLinkText: { color: colors.primary, fontWeight: '800', fontSize: 12, flexShrink: 1 },
  price: { fontWeight: '800', fontSize: 15, color: colors.primary },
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
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: 12 },
});

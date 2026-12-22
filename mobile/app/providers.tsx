import { useCallback, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import {
  getAllEnterprises,
  getAllProviders,
  suggestProviders,
  type LandingEnterprise,
  type LandingProvider,
} from '../src/api/landing';
import { getMyMissions, solicitEnterprise, solicitProvider } from '../src/api/missions';
import { useScreenLoad } from '../src/utils/useScreenLoad';
import { AppLayout } from '../src/components/layout/AppLayout';
import { Ionicons } from '@expo/vector-icons';
import { Loader } from '../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  FilterChips,
  GradientButton,
  InfoBanner,
  ListRow,
  MissionThumb,
  Panel,
  ScreenIntro,
  SearchField,
  SoftButton,
} from '../src/components/premium';
import { formatXOF } from '../src/constants/africa';
import { skillLabel } from '../src/constants/profileFields';
import { colors, shadowSoft, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import type { Mission } from '../src/types';
import { VerifiedBadge } from '../src/components/VerifiedBadge';

const ASSIGNABLE = ['funded', 'published', 'pending'];
type Tab = 'providers' | 'enterprises';

export default function ProvidersScreen() {
  const params = useLocalSearchParams<{ missionId?: string }>();
  const preselectedMissionId = params.missionId ? String(params.missionId) : '';
  const { activeRole } = useAuth();
  const missionRole = activeRole === 'enterprise' ? 'enterprise' : 'client';
  const [tab, setTab] = useState<Tab>('providers');
  const [providers, setProviders] = useState<LandingProvider[]>([]);
  const [enterprises, setEnterprises] = useState<LandingEnterprise[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [query, setQuery] = useState('');
  const [targetProvider, setTargetProvider] = useState<LandingProvider | null>(null);
  const [targetEnterprise, setTargetEnterprise] = useState<LandingEnterprise | null>(null);
  const [sending, setSending] = useState(false);
  const [loadingEnterprises, setLoadingEnterprises] = useState(false);

  const loadData = useCallback(async () => {
    const [p, m, e] = await Promise.all([
      suggestProviders({
        mission_id: preselectedMissionId || undefined,
        limit: 40,
      }).catch(() => getAllProviders()),
      getMyMissions(missionRole),
      getAllEnterprises().catch(() => [] as LandingEnterprise[]),
    ]);
    setProviders(p);
    setMissions(m);
    setEnterprises(e);
  }, [missionRole, preselectedMissionId]);

  const { loading, refreshing, refresh } = useScreenLoad(loadData, [loadData]);

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter(
      (p) =>
        `${p.first_name} ${p.last_name} ${p.city}`.toLowerCase().includes(q) ||
        (p.skills || []).some((s) => s.toLowerCase().includes(q)),
    );
  }, [providers, query]);

  const filteredEnterprises = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return enterprises;
    return enterprises.filter(
      (e) => `${e.company_name} ${e.city}`.toLowerCase().includes(q),
    );
  }, [enterprises, query]);

  const assignable = useMemo(
    () => missions.filter((m) => ASSIGNABLE.includes(m.status) && !m.provider && !m.assigned_enterprise_id),
    [missions],
  );

  const sendToProvider = async (mission: Mission) => {
    if (!targetProvider) return;
    setSending(true);
    try {
      await solicitProvider(mission.id, targetProvider.id, 'Je souhaite vous confier cette mission.');
      Alert.alert('Sollicitation envoyée', `${targetProvider.first_name} a été sollicité.`);
      setTargetProvider(null);
      if (preselectedMissionId) router.back();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Envoi impossible');
    } finally {
      setSending(false);
    }
  };

  const sendToEnterprise = async (mission: Mission) => {
    if (!targetEnterprise) return;
    setSending(true);
    try {
      await solicitEnterprise(mission.id, targetEnterprise.id, 'Je souhaite confier cette mission à votre entreprise.');
      Alert.alert('Sollicitation envoyée', `${targetEnterprise.company_name} a été sollicitée.`);
      setTargetEnterprise(null);
      if (preselectedMissionId) router.back();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Envoi impossible');
    } finally {
      setSending(false);
    }
  };

  const modalMissions = useMemo(() => {
    if (!preselectedMissionId) return assignable;
    const match = assignable.filter((m) => m.id === preselectedMissionId);
    return match.length ? match : assignable;
  }, [assignable, preselectedMissionId]);

  const modalTarget = targetProvider || targetEnterprise;
  const closeModal = () => {
    setTargetProvider(null);
    setTargetEnterprise(null);
  };

  return (
    <AppLayout refreshing={refreshing} onRefresh={refresh}>
      <ScreenIntro
        eyebrow={activeRole === 'enterprise' ? 'Missions' : 'Prestataires'}
        title="Attribuer une mission"
        subtitle="Proposez directement une mission financée à un prestataire ou à une entreprise."
        action={
          <Pressable onPress={() => router.push('/solicitations')} hitSlop={8}>
            <Text style={styles.headerLink}>Envoyées</Text>
          </Pressable>
        }
      />

      {preselectedMissionId ? (
        <InfoBanner
          icon="briefcase"
          title="Mission sélectionnée"
          text="Choisissez le prestataire ou l'entreprise à qui la proposer."
        />
      ) : assignable.length === 0 && !loading ? (
        <InfoBanner
          icon="wallet"
          title="Aucune mission à attribuer"
          text="Seules les missions financées et sans prestataire peuvent être proposées. Publiez ou financez une mission d'abord."
        />
      ) : null}

      <FilterChips
        value={tab}
        onChange={setTab}
        options={[
          { id: 'providers', label: `Prestataires · ${providers.length}` },
          { id: 'enterprises', label: `Entreprises · ${enterprises.length}` },
        ]}
      />

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={tab === 'providers' ? 'Nom, ville, compétence…' : 'Nom ou ville de l’entreprise…'}
      />

      {loading ? (
        <Loader />
      ) : tab === 'providers' ? (
        filteredProviders.length === 0 ? (
          <Panel>
            <PremiumEmpty icon="search" title="Aucun prestataire trouvé" text="Essayez un autre nom, une ville ou une compétence." />
          </Panel>
        ) : (
          filteredProviders.map((p) => (
            <View key={p.id} style={[styles.card, shadowSoft]}>
              <Pressable style={styles.cardHead} onPress={() => router.push(`/provider/${p.id}`)}>
                <Avatar name={`${p.first_name} ${p.last_name}`} uri={p.profile_picture} size={48} />
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>{p.first_name} {p.last_name}</Text>
                    {p.identity_verified ? <Ionicons name="checkmark-circle" size={15} color={colors.primary} /> : null}
                    <VerifiedBadge show={p.verified_badge} compact />
                  </View>
                  <View style={styles.metaRow}>
                    {p.avg_rating ? (
                      <>
                        <Ionicons name="star" size={12} color="#F59E0B" />
                        <Text style={styles.metaStrong}>{p.avg_rating.toFixed(1)}</Text>
                        <Text style={styles.meta}>({p.review_count})</Text>
                        <Text style={styles.dot}>·</Text>
                      </>
                    ) : null}
                    <Text style={styles.meta}>{p.completed_missions} mission{p.completed_missions > 1 ? 's' : ''}</Text>
                    {p.city ? (
                      <>
                        <Text style={styles.dot}>·</Text>
                        <Text style={styles.meta} numberOfLines={1}>{p.city}</Text>
                      </>
                    ) : null}
                    {p.match_score != null ? (
                      <>
                        <Text style={styles.dot}>·</Text>
                        <Text style={styles.metaStrong}>{p.match_score}/100</Text>
                      </>
                    ) : null}
                    {p.distance_km != null ? (
                      <>
                        <Text style={styles.dot}>·</Text>
                        <Text style={styles.meta}>{p.distance_km} km</Text>
                      </>
                    ) : null}
                  </View>
                  {(p.match_reasons || []).length > 0 ? (
                    <Text style={styles.meta} numberOfLines={2}>
                      {(p.match_reasons || []).slice(0, 3).join(' · ')}
                    </Text>
                  ) : null}
                  {(p.skills || []).length > 0 ? (
                    <View style={styles.skills}>
                      {p.skills.slice(0, 3).map((s) => (
                        <View key={s} style={styles.skill}><Text style={styles.skillText} numberOfLines={1}>{skillLabel(s)}</Text></View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </Pressable>
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <SoftButton label="Voir le profil" icon="person" onPress={() => router.push(`/provider/${p.id}`)} />
                </View>
                <View style={{ flex: 1 }}>
                  <GradientButton label="Solliciter" icon="paper-plane" small onPress={() => setTargetProvider(p)} />
                </View>
              </View>
            </View>
          ))
        )
      ) : filteredEnterprises.length === 0 ? (
        <Panel>
          <PremiumEmpty icon="business" title="Aucune entreprise trouvée" text="Essayez un autre nom ou une autre ville." />
        </Panel>
      ) : (
        filteredEnterprises.map((e) => (
          <View key={e.id} style={[styles.card, shadowSoft]}>
            <View style={styles.cardHead}>
              <Avatar name={e.company_name} uri={e.logo} icon={e.logo ? undefined : 'business'} size={48} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>{e.company_name}</Text>
                  {e.is_verified ? <Ionicons name="checkmark-circle" size={15} color={colors.primary} /> : null}
                </View>
                <Text style={styles.meta}>
                  {[e.city, `${e.total_employees ?? 0} employé${(e.total_employees ?? 0) > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
            <View style={styles.actions}>
              <View style={{ flex: 1 }}>
                <GradientButton label="Solliciter l'entreprise" icon="paper-plane" small onPress={() => setTargetEnterprise(e)} />
              </View>
            </View>
          </View>
        ))
      )}

      <Modal visible={!!modalTarget} transparent animationType="slide" onRequestClose={closeModal}>
        <Pressable style={styles.modalBackdrop} onPress={closeModal}>
          <Pressable style={styles.modalSheet} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.modalTitle}>
              {targetProvider
                ? `Proposer une mission à ${targetProvider.first_name}`
                : `Solliciter ${targetEnterprise?.company_name}`}
            </Text>
            <Text style={styles.modalSub}>Choisissez la mission financée à proposer.</Text>
            {modalMissions.length === 0 ? (
              <PremiumEmpty
                icon="wallet"
                title="Aucune mission disponible"
                text="Il faut une mission financée et sans prestataire."
                actionLabel="Créer une mission"
                onAction={() => { closeModal(); router.push('/create-mission'); }}
              />
            ) : (
              <View style={styles.modalList}>
                {modalMissions.map((m, i) => (
                  <ListRow
                    key={m.id}
                    leading={<MissionThumb category={m.category?.name || m.category_name} title={m.title} size={44} />}
                    title={m.title}
                    meta={m.pickup_address || m.delivery_address || null}
                    value={formatXOF(m.budget)}
                    last={i === modalMissions.length - 1}
                    onPress={sending ? undefined : () => (targetProvider ? sendToProvider(m) : sendToEnterprise(m))}
                  />
                ))}
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  headerLink: { color: colors.primary, fontWeight: '800', fontSize: 13, marginTop: 6 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  cardHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.2, flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, flexWrap: 'wrap' },
  meta: { fontSize: 12, color: colors.textMuted },
  metaStrong: { fontSize: 12, color: colors.text, fontWeight: '800' },
  dot: { fontSize: 12, color: colors.textMuted, marginHorizontal: 2 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  skill: { backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, maxWidth: 140 },
  skillText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,17,23,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    maxHeight: '75%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#DCD9EA', marginBottom: 12 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  modalSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 3, marginBottom: spacing.md },
  modalList: { backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 2 },
});

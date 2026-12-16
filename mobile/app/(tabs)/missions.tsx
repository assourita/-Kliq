import { useCallback, useMemo, useState, useEffect } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getMyMissions, getStats, type MissionScope } from '../../src/api/missions';
import { invalidateCache } from '../../src/api/cache';
import { getMyApplications, withdrawApplication } from '../../src/api/applications';
import { useScreenLoad, useFocusReload } from '../../src/utils/useScreenLoad';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { EnterpriseMissionsNav } from '../../src/components/EnterpriseMissionsNav';
import { PageHeader, StatGrid, TabBar } from '../../src/components/widgets';
import { MissionCard } from '../../src/components/MissionCard';
import { ClientMissionCard } from '../../src/components/ClientMissionCard';
import { Loader } from '../../src/components/ui';
import { EmptyState as PremiumEmpty, FilterChips, HeroCard, MissionThumb, Panel, ScreenIntro } from '../../src/components/premium';
import { formatXOF } from '../../src/constants/africa';
import { colors, shadowSoft, spacing } from '../../src/constants/theme';
import { ApiError } from '../../src/api/client';
import { NetworkBanner } from '../../src/components/NetworkBanner';
import type { Mission, MissionApplication } from '../../src/types';

const IN_PROGRESS = ['accepted', 'in_progress', 'submitted'];
const DONE = ['completed', 'cancelled'];

type ClientFilter = 'all' | 'progress' | 'pending' | 'done';
type ProviderTab = 'active' | 'history' | 'pending';
type EnterpriseTab = 'ordered' | 'received';

export default function MissionsScreen() {
  const { activeRole } = useAuth();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const isProvider = activeRole === 'provider';
  const isEnterprise = activeRole === 'enterprise';
  const [missions, setMissions] = useState<Mission[]>([]);
  const [applications, setApplications] = useState<MissionApplication[]>([]);
  const [earned, setEarned] = useState(0);
  const [spent, setSpent] = useState(0);
  const [clientFilter, setClientFilter] = useState<ClientFilter>('all');
  const [providerTab, setProviderTab] = useState<ProviderTab>('active');
  const [enterpriseTab, setEnterpriseTab] = useState<EnterpriseTab>('ordered');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (isEnterprise) {
      setEnterpriseTab(tab === 'received' ? 'received' : 'ordered');
    }
  }, [tab, isEnterprise]);

  const missionScope: MissionScope | undefined = isEnterprise && enterpriseTab === 'received'
    ? 'received'
    : undefined;

  const loadData = useCallback(async () => {
    try {
      setLoadError(null);
      invalidateCache('/missions');
      const [m, s] = await Promise.all([
        getMyMissions(activeRole, missionScope),
        getStats(activeRole),
      ]);
      setMissions(m);
      setEarned(s.total_earned ?? 0);
      setSpent(s.total_spent ?? 0);
      if (isProvider) {
        setApplications(await getMyApplications('provider'));
      }
    } catch (e) {
      setMissions([]);
      setApplications([]);
      setLoadError(e instanceof ApiError ? e.message : 'Impossible de charger les missions');
    }
  }, [activeRole, isProvider, missionScope]);

  const { loading, refreshing, refresh, reload } = useScreenLoad(loadData, [loadData]);
  useFocusReload(reload);

  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  const handleWithdraw = (app: MissionApplication) => {
    Alert.alert(
      'Retirer la candidature',
      `Retirer votre candidature pour « ${app.mission_title || 'cette mission'} » ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer',
          style: 'destructive',
          onPress: async () => {
            setWithdrawing(app.id);
            try {
              await withdrawApplication(app.id);
              await reload();
            } catch (e) {
              Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Retrait impossible');
            } finally {
              setWithdrawing(null);
            }
          },
        },
      ],
    );
  };

  const activeMissions = useMemo(
    () => missions.filter((m) => IN_PROGRESS.includes(m.status)),
    [missions],
  );
  const historyMissions = useMemo(
    () => missions.filter((m) => DONE.includes(m.status)),
    [missions],
  );
  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === 'pending'),
    [applications],
  );

  const clientCounts = useMemo(() => {
    const progress = missions.filter((m) => IN_PROGRESS.includes(m.status) || m.status === 'published').length;
    const pending = missions.filter((m) => ['pending', 'funded', 'draft'].includes(m.status)).length;
    const done = missions.filter((m) => m.status === 'completed').length;
    return { total: missions.length, progress, pending, done };
  }, [missions]);

  const clientFiltered = useMemo(() => {
    switch (clientFilter) {
      case 'progress':
        return missions.filter((m) => IN_PROGRESS.includes(m.status) || m.status === 'published');
      case 'pending':
        return missions.filter((m) => ['pending', 'funded', 'draft'].includes(m.status));
      case 'done':
        return missions.filter((m) => m.status === 'completed');
      default:
        return missions;
    }
  }, [missions, clientFilter]);

  const providerList = providerTab === 'active'
    ? activeMissions
    : providerTab === 'history'
      ? historyMissions
      : [];

  const pageTitle = isProvider
    ? 'Missions'
    : isEnterprise
      ? 'Missions'
      : 'Missions';

  const pageSubtitle = isProvider
    ? 'Suivi de vos missions assignées'
    : isEnterprise
      ? 'Commandées, reçues et ouvertes'
      : 'Vos missions publiées et en cours';

  const displayList = isProvider
    ? providerList
    : isEnterprise
      ? missions
      : clientFiltered;

  return (
    <AppLayout refreshing={refreshing} onRefresh={refresh}>
      {isEnterprise ? (
        <ScreenIntro
          eyebrow="Missions"
          title={pageTitle}
          subtitle={pageSubtitle}
          action={enterpriseTab === 'received' ? (
            <View style={{ gap: 8, alignItems: 'flex-end' }}>
              <Pressable onPress={() => router.push('/(tabs)/available')}>
                <Text style={styles.linkBtn}>Postuler</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/assignments')}>
                <Text style={styles.linkBtn}>Affectations</Text>
              </Pressable>
            </View>
          ) : undefined}
        />
      ) : (
        <PageHeader
          title={pageTitle}
          subtitle={pageSubtitle}
          action={isProvider ? (
            <Pressable onPress={() => router.push('/solicitations')}>
              <Text style={styles.linkBtn}>Mes sollicitations</Text>
            </Pressable>
          ) : undefined}
        />
      )}

      {isProvider ? (
        <HeroCard
          icon="wallet"
          label="Mes revenus"
          amount={formatXOF(earned)}
          caption={`${missions.length} mission${missions.length > 1 ? 's' : ''} assignée${missions.length > 1 ? 's' : ''}`}
          actionLabel="Trouver"
          onAction={() => router.push('/(tabs)/available')}
          stats={[
            { icon: 'flash', value: activeMissions.length, label: 'En cours' },
            { icon: 'hourglass', value: pendingApps.length, label: 'Candidatures' },
            { icon: 'checkmark-done', value: historyMissions.filter((m) => m.status === 'completed').length, label: 'Terminées' },
          ]}
        />
      ) : isEnterprise ? (
        <StatGrid
          items={[
            { value: clientCounts.total, label: 'Total', tint: colors.accent },
            { value: clientCounts.progress, label: 'En cours', tint: colors.info },
            { value: clientCounts.pending, label: 'En attente', tint: colors.warning },
            { value: clientCounts.done, label: 'Terminées', tint: colors.success },
          ]}
        />
      ) : (
        <HeroCard
          icon="briefcase"
          label="Total dépensé"
          amount={formatXOF(spent)}
          caption={`${clientCounts.total} mission${clientCounts.total > 1 ? 's' : ''} publiée${clientCounts.total > 1 ? 's' : ''}`}
          actionLabel="Publier"
          onAction={() => router.push('/create-mission')}
          stats={[
            { icon: 'flash', value: clientCounts.progress, label: 'En cours' },
            { icon: 'time', value: clientCounts.pending, label: 'En attente' },
            { icon: 'checkmark-done', value: clientCounts.done, label: 'Terminées' },
          ]}
        />
      )}

      {isEnterprise ? (
        <EnterpriseMissionsNav active={enterpriseTab} />
      ) : isProvider ? (
        <FilterChips
          value={providerTab}
          onChange={setProviderTab}
          options={[
            { id: 'active', label: `En cours · ${activeMissions.length}` },
            { id: 'pending', label: `Candidatures · ${pendingApps.length}` },
            { id: 'history', label: `Historique · ${historyMissions.length}` },
          ]}
        />
      ) : (
        <FilterChips
          value={clientFilter}
          onChange={setClientFilter}
          options={[
            { id: 'all', label: `Toutes · ${clientCounts.total}` },
            { id: 'progress', label: `En cours · ${clientCounts.progress}` },
            { id: 'pending', label: `En attente · ${clientCounts.pending}` },
            { id: 'done', label: `Terminées · ${clientCounts.done}` },
          ]}
        />
      )}

      {loadError ? <NetworkBanner message={loadError} onRetry={reload} /> : null}

      {loading ? (
        <Loader />
      ) : isProvider && providerTab === 'pending' ? (
        pendingApps.length === 0 ? (
          <EmptyState
            title="Aucune candidature en attente"
            text="Postulez à des missions disponibles pour commencer à travailler"
            cta="Trouver des missions"
            onCta={() => router.push('/(tabs)/available')}
          />
        ) : (
          pendingApps.map((a) => (
            <View key={a.id} style={[styles.appCard, shadowSoft]}>
              <Pressable style={styles.appHead} onPress={() => a.mission && router.push(`/mission/${a.mission}`)}>
                <MissionThumb title={a.mission_title} size={56} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.appTitle} numberOfLines={2}>{a.mission_title || 'Mission'}</Text>
                  <Text style={styles.appSub}>
                    Envoyée le {new Date(a.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                    {a.proposed_price != null ? ` · vous proposez ${formatXOF(a.proposed_price)}` : ''}
                  </Text>
                </View>
                {a.mission_budget ? <Text style={styles.appBudget}>{formatXOF(a.mission_budget)}</Text> : null}
              </Pressable>
              <View style={styles.appFoot}>
                <View style={styles.appPill}>
                  <View style={styles.appDot} />
                  <Text style={styles.appMeta}>En attente du client</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [styles.withdrawBtn, withdrawing === a.id && styles.withdrawBtnDisabled, pressed && { opacity: 0.85 }]}
                  disabled={withdrawing === a.id}
                  onPress={() => handleWithdraw(a)}
                >
                  <Text style={styles.withdrawText}>{withdrawing === a.id ? 'Retrait…' : 'Retirer'}</Text>
                </Pressable>
              </View>
            </View>
          ))
        )
      ) : displayList.length === 0 && !loadError ? (
        <EmptyState
          title={isProvider ? 'Aucune mission en cours' : 'Aucune mission'}
          text={isProvider
            ? 'Postulez à des missions disponibles pour commencer à travailler'
            : isEnterprise && enterpriseTab === 'received'
              ? 'Postulez ou acceptez une sollicitation pour recevoir des missions'
              : "Vous n'avez pas encore créé de mission."}
          cta={isProvider || (isEnterprise && enterpriseTab === 'received')
            ? 'Trouver des missions'
            : 'Créer une mission'}
          onCta={() => router.push(
            isProvider || (isEnterprise && enterpriseTab === 'received')
              ? '/(tabs)/available'
              : '/create-mission',
          )}
        />
      ) : (
        displayList.map((m) => (
          !isProvider && !isEnterprise ? (
            <ClientMissionCard key={m.id} mission={m} />
          ) : (
            <MissionCard
              key={m.id}
              mission={m}
              showActions={isProvider && providerTab === 'active'}
              onChanged={reload}
            />
          )
        ))
      )}
    </AppLayout>
  );
}

function EmptyState({
  title, text, cta, onCta,
}: { title: string; text: string; cta: string; onCta: () => void }) {
  return (
    <Panel>
      <PremiumEmpty icon="briefcase" title={title} text={text} actionLabel={cta} onAction={onCta} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  linkBtn: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  appCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.sm,
  },
  appHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  appTitle: { fontWeight: '800', fontSize: 15, color: colors.text, letterSpacing: -0.3, lineHeight: 19 },
  appSub: { color: colors.textMuted, fontSize: 11.5 },
  appFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  appPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF7ED',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  appDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#F97316' },
  appMeta: { color: '#C2410C', fontSize: 11.5, fontWeight: '800' },
  appBudget: { color: colors.text, fontWeight: '800', fontSize: 15 },
  withdrawBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FEF2F2',
  },
  withdrawBtnDisabled: { opacity: 0.6 },
  withdrawText: { color: colors.danger, fontWeight: '800', fontSize: 12.5 },
});

import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { getAvailableMissions, getMyMissions, getStats } from '../../src/api/missions';
import { getAvailability, getEnterpriseProfile } from '../../src/api/enterprise';
import { getProviderProfile } from '../../src/api/deposits';
import { getMyReputation, REPUTATION_LEVEL_LABELS } from '../../src/api/reputation';
import { getMyApplications } from '../../src/api/applications';
import { toggleAvailability } from '../../src/api/profile';
import { useScreenLoad } from '../../src/utils/useScreenLoad';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { MissionCard } from '../../src/components/MissionCard';
import { PaymentTodo } from '../../src/components/PaymentTodo';
import { AdminDashboard } from '../../src/screens/AdminDashboard';
import { Loader } from '../../src/components/ui';
import {
  ActionGrid,
  AlertBanner,
  DonutChart,
  DonutLegend,
  EmptyState,
  FilterChips,
  Greeting,
  HeroCard,
  LevelBadge,
  MissionRow,
  Panel,
  ProgressRing,
  QuickActions,
  RecommendedMissionCard,
  ReputationCard,
  SectionHeader,
  SecureBanner,
  type DonutSlice,
  type MissionRowData,
} from '../../src/components/premium';
import { formatXOF } from '../../src/constants/africa';
import { useDirectPayment } from '../../src/api/paymentMode';
import { colors, shadowSoft, spacing } from '../../src/constants/theme';
import type { Mission, MissionApplication, MissionStats } from '../../src/types';

const ACTIVE_STATUSES = ['funded', 'published', 'accepted', 'in_progress', 'submitted'];
const RUNNING = ['accepted', 'in_progress', 'submitted'];
const WAITING = ['draft', 'pending', 'funded', 'published'];
const FAILED = ['cancelled', 'disputed', 'expired'];

type MissionFilter = 'all' | 'running' | 'waiting' | 'done';

const FILTERS: { id: MissionFilter; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'running', label: 'En cours' },
  { id: 'waiting', label: 'En attente' },
  { id: 'done', label: 'Terminées' },
];

function toRow(m: Mission): MissionRowData {
  return {
    id: m.id,
    title: m.title,
    status: m.status,
    budget: Number(m.final_price ?? m.budget ?? 0),
    category: m.category?.name || m.category_name,
    location: m.delivery_address || m.pickup_address || m.client?.city,
    date: m.deadline || m.created_at,
  };
}

function filterMissions(list: Mission[], f: MissionFilter) {
  if (f === 'running') return list.filter((m) => RUNNING.includes(m.status));
  if (f === 'waiting') return list.filter((m) => WAITING.includes(m.status));
  if (f === 'done') return list.filter((m) => m.status === 'completed');
  return list;
}

function successRate(list: Mission[]) {
  const done = list.filter((m) => m.status === 'completed').length;
  const failed = list.filter((m) => FAILED.includes(m.status)).length;
  return done + failed > 0 ? (done / (done + failed)) * 100 : 0;
}

function sumBudget(list: Mission[]) {
  return list.reduce((s, m) => s + Number(m.final_price ?? m.budget ?? 0), 0);
}

function compactXOF(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} M`;
  if (n >= 10_000) return `${Math.round(n / 1000)} k`;
  return Math.round(n).toLocaleString('fr-FR');
}

/** Accueil : console admin pour un administrateur, tableau de bord habituel sinon. */
export default function DashboardScreen() {
  const { activeRole } = useAuth();
  if (activeRole === 'admin') return <AdminDashboard />;
  return <RoleDashboard />;
}

function RoleDashboard() {
  const { user, activeRole, refreshProfile } = useAuth();
  const isProvider = activeRole === 'provider';
  const isEnterprise = activeRole === 'enterprise';
  const [stats, setStats] = useState<MissionStats | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [recommended, setRecommended] = useState<Mission[]>([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [avgRating, setAvgRating] = useState(0);
  const [providerDeposit, setProviderDeposit] = useState(0);
  const [enterpriseDeposit, setEnterpriseDeposit] = useState(0);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [agentsAvailable, setAgentsAvailable] = useState(0);
  const [pendingApps, setPendingApps] = useState<MissionApplication[]>([]);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [filter, setFilter] = useState<MissionFilter>('all');

  const loadData = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([getStats(activeRole), getMyMissions(activeRole)]);
      setStats(s);
      setMissions(m);
      if (isProvider) {
        const [profile, rep, avail] = await Promise.all([
          getProviderProfile(),
          getMyReputation().catch(() => null),
          getAvailableMissions().catch(() => [] as Mission[]),
        ]);
        setIsAvailable(profile?.is_available !== false);
        setProviderDeposit(Number(profile?.deposit_balance ?? 0));
        setAvgRating(rep?.average_rating ?? 0);
        setRecommended(avail.slice(0, 3));
        setPendingApps([]);
      } else if (!isEnterprise) {
        const apps = await getMyApplications('client').catch(() => [] as MissionApplication[]);
        setPendingApps(apps.filter((a) => a.status === 'pending').slice(0, 5));
      } else {
        setPendingApps([]);
      }
      if (isEnterprise) {
        const [ep, avail] = await Promise.all([
          getEnterpriseProfile(),
          getAvailability().catch(() => []),
        ]);
        setEnterpriseDeposit(Number(ep?.deposit_balance ?? 0));
        setEmployeeCount(ep?.total_employees ?? 0);
        setAgentsAvailable(avail.filter((a) => a.status === 'available').length);
      }
    } catch {
      setStats(null);
      setMissions([]);
      setPendingApps([]);
    }
  }, [activeRole, isProvider, isEnterprise]);

  const { loading, refreshing, refresh, reload } = useScreenLoad(loadData, [loadData]);

  const ongoing = useMemo(
    () => missions.filter((m) => ACTIVE_STATUSES.includes(m.status)).slice(0, 3),
    [missions],
  );
  const filtered = useMemo(() => filterMissions(missions, filter).slice(0, 4), [missions, filter]);

  const handleToggleAvail = async () => {
    setTogglingAvail(true);
    try {
      const res = (await toggleAvailability()) as { is_available?: boolean };
      setIsAvailable(res.is_available ?? !isAvailable);
      await refreshProfile();
    } catch {
      Alert.alert('Erreur', 'Impossible de changer la disponibilité');
    } finally {
      setTogglingAvail(false);
    }
  };

  const greetingSub = isProvider
    ? 'Prêt à trouver de nouvelles missions sur BlockTask ?'
    : 'Voici un aperçu de votre activité sur BlockTask.';

  return (
    <AppLayout refreshing={refreshing} onRefresh={refresh}>
      <Greeting name={user?.first_name || ''} subtitle={greetingSub} />

      {user?.can_access_platform === false && (
        <AlertBanner
          title="Profil incomplet"
          text={user?.kyc_block_message || 'Complétez votre profil pour accéder à toutes les fonctionnalités.'}
          onPress={() => router.push('/(tabs)/profile')}
        />
      )}

      {loading ? (
        <Loader />
      ) : isProvider ? (
        <ProviderHome
          stats={stats}
          avgRating={avgRating}
          ongoing={ongoing}
          missions={missions}
          recommended={recommended}
          deposit={providerDeposit}
          isAvailable={isAvailable}
          togglingAvail={togglingAvail}
          onToggleAvail={handleToggleAvail}
          onChanged={reload}
        />
      ) : (
        <ClientOrEnterpriseHome
          isEnterprise={isEnterprise}
          stats={stats}
          missions={missions}
          filtered={filtered}
          filter={filter}
          onFilter={setFilter}
          pendingApps={pendingApps}
          enterpriseDeposit={enterpriseDeposit}
          employeeCount={employeeCount}
          agentsAvailable={agentsAvailable}
        />
      )}
    </AppLayout>
  );
}

/* ------------------------------------------------------------------ */
/* Prestataire                                                         */
/* ------------------------------------------------------------------ */

function ProviderHome({
  stats,
  avgRating,
  ongoing,
  missions,
  recommended,
  deposit,
  isAvailable,
  togglingAvail,
  onToggleAvail,
  onChanged,
}: {
  stats: MissionStats | null;
  avgRating: number;
  ongoing: Mission[];
  missions: Mission[];
  recommended: Mission[];
  deposit: number;
  isAvailable: boolean;
  togglingAvail: boolean;
  onToggleAvail: () => void;
  onChanged: () => void;
}) {
  const directPayment = useDirectPayment();
  const lvl = (stats?.level || 'bronze').toLowerCase();
  const score = stats?.reputation_score ?? 50;

  return (
    <>
      <HeroCard
        icon="wallet"
        label="Mes revenus"
        amount={formatXOF(stats?.total_earned ?? 0)}
        caption="Gagnés sur BlockTask"
        badge={<LevelBadge level={REPUTATION_LEVEL_LABELS[lvl] || lvl} score={score} />}
        stats={[
          { icon: 'checkmark-done', value: stats?.completed_missions ?? 0, label: 'Missions' },
          { icon: 'star', value: avgRating ? avgRating.toFixed(1) : '—', label: 'Note moyenne' },
          { icon: 'flash', value: ongoing.length, label: 'En cours' },
        ]}
      />

      <View style={[styles.availRow, shadowSoft]}>
        <View style={[styles.availDot, { backgroundColor: isAvailable ? colors.success : colors.textMuted }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.availTitle}>{isAvailable ? 'Vous êtes disponible' : 'Vous êtes indisponible'}</Text>
          <Text style={styles.availText}>Recevez des missions automatiquement</Text>
        </View>
        <Switch
          value={isAvailable}
          onValueChange={onToggleAvail}
          disabled={togglingAvail}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor="#fff"
        />
      </View>

      {directPayment ? <PaymentTodo missions={missions} side="provider" /> : null}

      {directPayment ? (
        <SecureBanner
          title="Paiement direct, sans caution"
          text="Le client vous paie directement à la fin du travail. Abonnement Pro : candidatures illimitées."
          onPress={() => router.push('/subscription')}
        />
      ) : deposit > 0 ? (
        <SecureBanner
          title="Votre caution est sécurisée"
          text={`${formatXOF(deposit)} bloqués jusqu'à la validation de vos missions.`}
          onPress={() => router.push('/deposit')}
        />
      ) : (
        <AlertBanner
          title="Aucune caution déposée"
          text="Déposez une caution pour postuler aux missions qui l'exigent."
          onPress={() => router.push('/deposit')}
        />
      )}

      <ActionGrid
        items={[
          { icon: 'search', label: 'Trouver des missions', onPress: () => router.push('/(tabs)/available') },
          { icon: 'list', label: 'Mes missions', onPress: () => router.push('/(tabs)/missions') },
          { icon: 'star', label: 'Ma réputation', onPress: () => router.push('/reputation') },
          { icon: 'wallet', label: 'Mon portefeuille', onPress: () => router.push('/earnings') },
        ]}
      />

      <SectionHeader title="Missions recommandées" onAction={() => router.push('/(tabs)/available')} />
      {recommended.length === 0 ? (
        <Panel>
          <EmptyState
            icon="compass"
            title="Pas de nouvelle mission"
            text="Revenez bientôt ou élargissez votre zone de recherche."
            actionLabel="Explorer"
            onAction={() => router.push('/(tabs)/available')}
          />
        </Panel>
      ) : (
        recommended.map((m) => (
          <RecommendedMissionCard
            key={m.id}
            m={{ ...toRow(m), distanceKm: m.distance_km }}
            onPress={() => router.push(`/mission/${m.id}`)}
            onApply={() => router.push(`/mission/${m.id}`)}
          />
        ))
      )}

      <View style={{ height: spacing.sm }} />
      <SectionHeader title="Missions en cours" onAction={() => router.push('/(tabs)/missions')} />
            {ongoing.length === 0 ? (
        <Panel>
          <EmptyState icon="briefcase" title="Aucune mission en cours" text="Postulez à une mission pour commencer." />
        </Panel>
      ) : (
        ongoing.map((m) => <MissionCard key={m.id} mission={m} showActions onChanged={onChanged} />)
      )}

      <ReputationCard
        score={score}
        hint="Plus de missions + de bonnes évaluations = plus d'opportunités !"
        onPress={() => router.push('/reputation')}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Client & entreprise                                                 */
/* ------------------------------------------------------------------ */

function ClientOrEnterpriseHome({
  isEnterprise,
  stats,
  missions,
  filtered,
  filter,
  onFilter,
  pendingApps,
  enterpriseDeposit,
  employeeCount,
  agentsAvailable,
}: {
  isEnterprise: boolean;
  stats: MissionStats | null;
  missions: Mission[];
  filtered: Mission[];
  filter: MissionFilter;
  onFilter: (f: MissionFilter) => void;
  pendingApps: MissionApplication[];
  enterpriseDeposit: number;
  employeeCount: number;
  agentsAvailable: number;
}) {
  const directPayment = useDirectPayment();
  const done = missions.filter((m) => m.status === 'completed');
  const running = missions.filter((m) => RUNNING.includes(m.status));
  const waiting = missions.filter((m) => WAITING.includes(m.status));

  const slices: DonutSlice[] = isEnterprise
    ? [
        { label: 'Missions', value: sumBudget(done) + sumBudget(running), color: colors.primary },
        ...(directPayment ? [] : [{ label: 'Cautions', value: enterpriseDeposit, color: '#A78BFA' }]),
        { label: 'En attente', value: sumBudget(waiting), color: '#DDD6FE' },
      ]
    : [
        { label: 'Terminées', value: sumBudget(done), color: colors.primary },
        { label: 'En cours', value: sumBudget(running), color: '#A78BFA' },
        { label: 'En attente', value: sumBudget(waiting), color: '#DDD6FE' },
      ];
  const spendTotal = slices.reduce((s, x) => s + x.value, 0);
  const rate = successRate(missions);

  return (
    <>
      {isEnterprise ? (
        <HeroCard
          icon="wallet"
          label={directPayment ? 'Dépenses en missions' : 'Solde entreprise'}
          amount={formatXOF(directPayment ? sumBudget(done) + sumBudget(running) : enterpriseDeposit)}
          actionLabel="Voir détail"
          onAction={() => router.push('/finances')}
          stats={[
            { icon: 'checkbox', value: stats?.active_missions ?? 0, label: 'Missions actives' },
            { icon: 'people', value: employeeCount, label: 'Employés' },
            { icon: 'time', value: stats?.pending_missions ?? 0, label: 'En attente' },
          ]}
        />
      ) : (
        <HeroCard
          icon="card"
          label="Total dépensé"
          amount={formatXOF(stats?.total_spent ?? 0)}
          caption={directPayment ? 'Payé directement à vos prestataires' : 'Paiements sécurisés par séquestre'}
          actionLabel={directPayment ? 'Missions' : 'Paiements'}
          onAction={() => router.push(directPayment ? '/(tabs)/missions' : '/payments')}
          stats={[
            { icon: 'flash', value: stats?.active_missions ?? 0, label: 'Actives' },
            { icon: 'checkmark-done', value: stats?.completed_missions ?? 0, label: 'Terminées' },
            { icon: 'time', value: stats?.pending_missions ?? 0, label: 'En attente' },
          ]}
        />
      )}

      {directPayment ? <PaymentTodo missions={missions} side="client" /> : null}

      <QuickActions
        items={
          isEnterprise
            ? [
                { icon: 'add', label: 'Créer une mission', onPress: () => router.push('/create-mission') },
                { icon: 'people', label: 'Gérer mes employés', onPress: () => router.push('/employees') },
                { icon: 'receipt', label: 'Mes dépenses', onPress: () => router.push('/finances') },
                { icon: 'bar-chart', label: 'Voir rapports', onPress: () => router.push('/analytics') },
              ]
            : [
                { icon: 'add', label: 'Créer une mission', onPress: () => router.push('/create-mission') },
                { icon: 'navigate', label: 'Suivi en direct', onPress: () => router.push('/tracking') },
                { icon: 'people', label: 'Prestataires', onPress: () => router.push('/providers') },
                directPayment
                  ? { icon: 'star', label: 'Abonnement', onPress: () => router.push('/subscription') }
                  : { icon: 'card', label: 'Paiements', onPress: () => router.push('/payments') },
              ]
        }
      />

      {isEnterprise && (agentsAvailable > 0 || employeeCount > 0) ? (
        <Pressable
          style={({ pressed }) => [styles.agentsRow, shadowSoft, pressed && { opacity: 0.85 }]}
          onPress={() => router.push('/tracking')}
        >
          <View style={styles.agentsIcon}>
            <Ionicons name="map" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.agentsTitle}>Carte des agents</Text>
            <Text style={styles.agentsText}>
              {agentsAvailable} disponible{agentsAvailable > 1 ? 's' : ''} sur {employeeCount} employé
              {employeeCount > 1 ? 's' : ''}
            </Text>
            </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}

      {!isEnterprise && pendingApps.length > 0 ? (
        <Panel>
          <SectionHeader title="Candidatures reçues" onAction={() => router.push('/applications')} />
          {pendingApps.map((a, i) => (
                <Pressable
                  key={a.id}
              style={[styles.appRow, i > 0 && styles.appRowBorder]}
                  onPress={() => router.push(`/applications?missionId=${a.mission}`)}
                >
              <View style={styles.appAvatar}>
                <Text style={styles.appInitials}>
                  {(a.provider?.first_name?.[0] || 'P') + (a.provider?.last_name?.[0] || '')}
                </Text>
              </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.appTitle} numberOfLines={1}>{a.mission_title || 'Mission'}</Text>
                    <Text style={styles.appMeta} numberOfLines={1}>
                  {a.provider ? `${a.provider.first_name} ${a.provider.last_name}` : 'Prestataire'}
                      {a.proposed_price != null ? ` · ${formatXOF(a.proposed_price)}` : ''}
                    </Text>
                  </View>
              <View style={styles.appCta}>
                <Text style={styles.appCtaText}>Traiter</Text>
              </View>
                </Pressable>
              ))}
        </Panel>
      ) : null}

      <SectionHeader title="Mes missions" onAction={() => router.push('/(tabs)/missions')} />
      <FilterChips options={FILTERS} value={filter} onChange={onFilter} />
      <Panel style={{ paddingVertical: 4 }}>
        {filtered.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title="Aucune mission ici"
            text={filter === 'all' ? 'Publiez votre première mission en quelques minutes.' : 'Aucune mission dans cette catégorie.'}
            actionLabel={filter === 'all' ? 'Créer une mission' : undefined}
            onAction={filter === 'all' ? () => router.push('/create-mission') : undefined}
          />
        ) : (
          filtered.map((m, i) => (
            <MissionRow
              key={m.id}
              m={toRow(m)}
              last={i === filtered.length - 1}
              onPress={() => router.push(`/mission/${m.id}`)}
            />
          ))
        )}
      </Panel>

      <View style={styles.chartsRow}>
        <Panel style={styles.chartCard}>
          <Text style={styles.chartTitle}>{isEnterprise ? 'Dépenses' : 'Budget missions'}</Text>
          <View style={styles.chartBody}>
            <DonutChart slices={slices} size={84} stroke={11} centerTop={compactXOF(spendTotal)} centerBottom="FCFA" />
          </View>
          <DonutLegend slices={slices} />
        </Panel>
        <Panel style={styles.chartCard}>
          <Text style={styles.chartTitle}>Taux de réussite</Text>
          <View style={styles.chartBody}>
            <ProgressRing percent={rate} size={84} />
          </View>
          <Text style={styles.chartFoot}>
            {done.length} mission{done.length > 1 ? 's' : ''} terminée{done.length > 1 ? 's' : ''} avec succès
          </Text>
        </Panel>
            </View>
    </>
  );
}

const styles = StyleSheet.create({
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: spacing.md,
  },
  availDot: { width: 10, height: 10, borderRadius: 5 },
  availTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  availText: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },

  agentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
  },
  agentsIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentsTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  agentsText: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },

  appRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  appRowBorder: { borderTopWidth: 1, borderTopColor: '#F0EFF6' },
  appAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appInitials: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  appTitle: { fontWeight: '800', color: colors.text, fontSize: 13.5 },
  appMeta: { color: colors.textMuted, fontSize: 11.5, marginTop: 2 },
  appCta: { backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  appCtaText: { color: colors.primary, fontWeight: '800', fontSize: 12 },

  chartsRow: { flexDirection: 'row', gap: 10 },
  chartCard: { flex: 1, marginBottom: 0 },
  chartTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text, marginBottom: 10 },
  chartBody: { alignItems: 'center', marginBottom: 12 },
  chartFoot: { fontSize: 11.5, color: colors.textMuted, textAlign: 'center', lineHeight: 16 },
});

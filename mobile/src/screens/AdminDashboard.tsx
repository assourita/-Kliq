import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../components/layout/AppLayout';
import { Loader } from '../components/ui';
import {
  ActionGrid,
  Avatar,
  Greeting,
  HeroCard,
  InfoBanner,
  ListRow,
  Panel,
  SectionHeader,
  type IconName,
} from '../components/premium';
import { MetricGrid, MetricTile } from '../components/admin';
import {
  getAdminActivity,
  getAdminStats,
  getAnalyticsDashboard,
  getMarketplaceStats,
  type AdminActivity,
  type AdminFinances,
  type AdminMarketplace,
  type AdminStats,
} from '../api/admin';
import { formatXOF } from '../constants/africa';
import { colors, spacing } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import { useDirectPayment } from '../api/paymentMode';

interface DirectRevenue {
  revenue_month: number;
  revenue_total: number;
  active_subscriptions: number;
  purchases_pending: number;
  reports_open: number;
}

const ACTIVITY_ICON: Record<string, IconName> = {
  mission: 'briefcase',
  user: 'person-add',
  dispute: 'alert-circle',
  payment: 'card',
  kyc: 'shield-checkmark',
};

/** Vue d'ensemble de la console admin (même contenu que le tableau de bord web). */
export function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [finances, setFinances] = useState<AdminFinances | null>(null);
  const [market, setMarket] = useState<AdminMarketplace | null>(null);
  const [activity, setActivity] = useState<AdminActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const directPayment = useDirectPayment();
  const [revenue, setRevenue] = useState<DirectRevenue | null>(null);

  const load = useCallback(async () => {
    const [s, a, d, m, r] = await Promise.allSettled([
      getAdminStats(),
      getAdminActivity(),
      getAnalyticsDashboard(),
      getMarketplaceStats(),
      apiRequest<DirectRevenue>('/subscriptions/admin-summary/'),
    ]);
    if (r.status === 'fulfilled') setRevenue(r.value);
    if (s.status === 'fulfilled') setStats(s.value);
    if (a.status === 'fulfilled') setActivity(Array.isArray(a.value) ? a.value.slice(0, 8) : []);
    if (d.status === 'fulfilled') {
      setFinances(d.value.finances ?? null);
      if (d.value.marketplace) setMarket(d.value.marketplace);
    }
    if (m.status === 'fulfilled' && m.value) setMarket(m.value);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppLayout refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <Greeting
        name={user?.first_name || 'Admin'}
        subtitle="Console d'administration : comptes, missions, litiges et fonds en un coup d'œil."
      />

      {loading ? (
        <Loader />
      ) : (
        <>
          {directPayment ? (
            <HeroCard
              icon="trending-up"
              label="Revenus du mois"
              amount={formatXOF(revenue?.revenue_month ?? 0)}
              caption="Abonnements et mises en avant"
              stats={[
                { icon: 'cash', value: formatXOF(revenue?.revenue_total ?? 0), label: 'Depuis le lancement' },
                { icon: 'star', value: revenue?.active_subscriptions ?? 0, label: 'Abonnés' },
                { icon: 'flag', value: revenue?.reports_open ?? 0, label: 'Signalements' },
              ]}
            />
          ) : (
          <HeroCard
            icon="shield-half"
            label="Fonds bloqués sur la plateforme"
            amount={formatXOF(finances?.total_funds_blocked ?? 0)}
            caption={finances?.sandbox_mode ? 'Paiements en mode test (sandbox)' : 'Escrow des missions et cautions'}
            actionLabel="Escrow"
            onAction={() => router.push('/admin/escrow')}
            stats={[
              { icon: 'lock-closed', value: formatXOF(finances?.escrow_locked ?? 0), label: 'Escrow' },
              { icon: 'shield-checkmark', value: formatXOF(finances?.total_deposits_locked ?? 0), label: 'Cautions' },
              { icon: 'trending-up', value: formatXOF(finances?.platform_fees_total ?? 0), label: 'Commissions' },
            ]}
          />
          )}

          <SectionHeader title="À traiter" />
          <MetricGrid>
            <MetricTile icon="shield-checkmark" tone="warning" value={stats?.pending_kyc ?? 0} label="Vérifications KYC en attente" onPress={() => router.push('/admin/kyc')} />
            <MetricTile icon="alert-circle" tone="danger" value={stats?.pending_disputes ?? 0} label="Litiges ouverts" onPress={() => router.push('/admin/disputes')} />
            {directPayment ? (
              <MetricTile icon="flag" tone="danger" value={revenue?.reports_open ?? 0} label="Signalements à traiter (console web)" />
            ) : (
              <>
                <MetricTile icon="time" tone="info" value={finances?.payments_pending ?? 0} label="Paiements en attente" onPress={() => router.push('/admin/escrow')} />
                <MetricTile icon="close-circle" tone="danger" value={finances?.payments_failed ?? 0} label="Paiements échoués" onPress={() => router.push('/admin/escrow')} />
              </>
            )}
          </MetricGrid>

          <SectionHeader title="Comptes" actionLabel="Voir tout" onAction={() => router.push('/admin/users')} />
          <MetricGrid>
            <MetricTile icon="people" value={stats?.total_users ?? 0} label="Utilisateurs" onPress={() => router.push('/admin/users')} />
            <MetricTile icon="person" tone="violet" value={stats?.total_clients ?? 0} label="Clients" onPress={() => router.push('/admin/users?type=client')} />
            <MetricTile icon="construct" tone="success" value={stats?.total_providers ?? 0} label="Prestataires" onPress={() => router.push('/admin/users?type=provider')} />
            <MetricTile icon="business" tone="info" value={stats?.total_enterprises ?? 0} label="Entreprises" onPress={() => router.push('/admin/enterprises')} />
          </MetricGrid>

          <SectionHeader title="Missions" actionLabel="Voir tout" onAction={() => router.push('/admin/missions')} />
          <MetricGrid>
            <MetricTile icon="briefcase" value={stats?.total_missions ?? 0} label="Missions au total" onPress={() => router.push('/admin/missions')} />
            <MetricTile icon="flash" tone="warning" value={stats?.active_missions ?? 0} label="En cours" onPress={() => router.push('/admin/missions?status=in_progress')} />
            <MetricTile icon="checkmark-done" tone="success" value={stats?.completed_missions ?? 0} label="Terminées" onPress={() => router.push('/admin/missions?status=completed')} />
            <MetricTile icon="wallet" tone="info" value={formatXOF(finances?.payment_volume_total ?? 0)} label="Volume de paiements" />
          </MetricGrid>

          {market ? (
            <>
              <SectionHeader title="Marketplace" />
              <MetricGrid>
                <MetricTile icon="storefront" value={`${market.catalog_services_active}/${market.catalog_services_total}`} label="Services actifs" />
                <MetricTile icon="pricetags" tone="violet" value={`${market.offers_open}/${market.offers_total}`} label="Offres ouvertes" />
                <MetricTile icon="swap-horizontal" tone="warning" value={market.negotiations_open} label="Négociations ouvertes" />
                <MetricTile icon="ribbon" tone="success" value={market.guarantees_contested} label="Cautions contestées" onPress={() => router.push('/admin/finance')} />
              </MetricGrid>
            </>
          ) : null}

          <SectionHeader title="Raccourcis" />
          <ActionGrid
            items={[
              { icon: 'stats-chart', label: 'Statistiques', onPress: () => router.push('/admin/analytics') },
              { icon: 'pricetag', label: 'Catégories', onPress: () => router.push('/admin/categories') },
              { icon: 'server', label: 'Base de données', onPress: () => router.push('/admin/data') },
              { icon: 'options', label: 'Paramètres', onPress: () => router.push('/admin/settings') },
            ]}
          />

          <SectionHeader title="Activité récente" />
          <Panel style={{ paddingVertical: 2 }}>
            {activity.length === 0 ? (
              <Text style={{ color: colors.textMuted, paddingVertical: spacing.md, textAlign: 'center' }}>Aucune activité récente.</Text>
            ) : (
              activity.map((a, i) => (
                <ListRow
                  key={`${a.time}-${i}`}
                  leading={<Avatar icon={ACTIVITY_ICON[a.type] || 'pulse'} size={38} />}
                  title={a.text}
                  subtitle={a.time ? new Date(a.time).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : null}
                  last={i === activity.length - 1}
                />
              ))
            )}
          </Panel>

          <View style={{ height: spacing.md }} />
          <InfoBanner
            icon="desktop-outline"
            text="Toutes les actions de la console web sont disponibles ici : comptes, KYC, entreprises, missions, litiges, cautions, escrow, catégories, base de données et paramètres."
          />
        </>
      )}
    </AppLayout>
  );
}

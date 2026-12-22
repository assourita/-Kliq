import { useDirectPayment } from '../../src/api/paymentMode';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { DISPUTE_REASONS, DISPUTE_STATUS_LABELS, getMyDisputes } from '../../src/api/disputes';
import { Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  InfoBanner,
  ListRow,
  Panel,
  ScreenIntro,
  StatStrip,
  StatusPill,
  type Tone,
} from '../../src/components/premium';
import { formatXOF } from '../../src/constants/africa';
import { colors, spacing } from '../../src/constants/theme';
import type { Dispute } from '../../src/types';

const STATUS_TONE: Record<string, Tone> = {
  open: 'warning',
  under_review: 'info',
  pending_evidence: 'warning',
  arbitration: 'info',
  resolved: 'success',
  appealed: 'violet',
  closed: 'neutral',
};

const CLOSED = ['resolved', 'closed'];

function reasonLabel(id: string) {
  return DISPUTE_REASONS.find((r) => r.id === id)?.label || id;
}

export default function DisputesScreen() {
  const directPayment = useDirectPayment();
  const [items, setItems] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await getMyDisputes());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => ({
    open: items.filter((d) => !CLOSED.includes(d.status)).length,
    resolved: items.filter((d) => d.status === 'resolved').length,
    evidence: items.reduce((s, d) => s + (d.evidence_count ?? 0), 0),
  }), [items]);

  return (
    <AppLayout scroll={false}>
      <ScreenIntro
        eyebrow="Suivi"
        title="Litiges"
        subtitle="Vos réclamations et leur suivi par la médiation BlockTask."
      />

      {loading ? (
        <Loader />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={() => { setRefreshing(true); load(); }}
            />
          )}
          ListHeaderComponent={items.length > 0 ? (
            <>
              <StatStrip
                items={[
                  { icon: 'alert-circle', value: counts.open, label: 'En cours' },
                  { icon: 'checkmark-done', value: counts.resolved, label: 'Résolus' },
                  { icon: 'images', value: counts.evidence, label: 'Preuves' },
                ]}
              />
              <InfoBanner
                icon="lock-closed"
                text={directPayment
                  ? "L'équipe BlockTask examine le dossier avec les deux parties. Pour un impayé ou un comportement grave, utilisez aussi « Signaler »."
                  : "Pendant un litige, le paiement reste bloqué en escrow jusqu'à la décision du médiateur."}
              />
            </>
          ) : undefined}
          ListEmptyComponent={(
            <Panel>
              <PremiumEmpty
                icon="shield-checkmark"
                title="Aucun litige"
                text="Tout va bien. En cas de problème sur une mission, ouvrez un litige depuis la page de la mission."
                actionLabel="Voir mes missions"
                onAction={() => router.push('/(tabs)/missions')}
              />
            </Panel>
          )}
          renderItem={({ item }) => (
            <Panel style={{ paddingVertical: 2, marginBottom: spacing.sm }}>
              <ListRow
                leading={<Avatar icon="alert-circle" size={44} />}
                title={item.mission_title}
                subtitle={reasonLabel(item.reason)}
                meta={`${item.evidence_count ?? 0} preuve(s) · ouvert le ${new Date(item.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}`}
                pill={<StatusPill label={DISPUTE_STATUS_LABELS[item.status] || item.status} tone={STATUS_TONE[item.status] || 'neutral'} />}
                value={item.mission_budget ? formatXOF(item.mission_budget) : null}
                last
                onPress={() => router.push(`/disputes/${item.id}`)}
              />
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

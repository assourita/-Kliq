import { useDirectPayment } from '../src/api/paymentMode';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { getStats } from '../src/api/missions';
import { getPayments } from '../src/api/payments';
import { getWalletTransactions, type WalletTransaction } from '../src/api/wallet';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  HeroCard,
  InfoBanner,
  ListRow,
  Panel,
  SectionHeader,
  StatusPill,
  type Tone,
} from '../src/components/premium';
import { formatXOF } from '../src/constants/africa';
import type { MissionStats, Payment } from '../src/types';

export default function EarningsScreen() {
  const directPayment = useDirectPayment();
  const [stats, setStats] = useState<MissionStats | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, p, w] = await Promise.all([
        getStats('provider'),
        getPayments(),
        getWalletTransactions().catch(() => []),
      ]);
      setStats(s);
      setPayments(p.filter((x) => x.status === 'completed'));
      setWalletTxs(w);
    } catch {
      setStats(null);
      setPayments([]);
      setWalletTxs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dateLabel = (d: string) =>
    new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <AppLayout
      title="Mes revenus"
      showBack
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {loading ? (
        <Loader />
      ) : (
        <>
          <HeroCard
            icon="wallet"
            label="Total gagné"
            amount={formatXOF(stats?.total_earned ?? 0)}
            caption="Versé après validation de chaque mission par le client"
            actionLabel="Missions"
            onAction={() => router.push('/(tabs)/available')}
            stats={[
              { icon: 'checkmark-done', value: stats?.completed_missions ?? 0, label: 'Terminées' },
              { icon: 'flash', value: stats?.active_missions ?? 0, label: 'En cours' },
              { icon: 'receipt', value: payments.length, label: 'Paiements' },
            ]}
          />

          <InfoBanner
            icon={directPayment ? 'hand-left-outline' : 'lock-closed'}
            text={directPayment
              ? 'Le client vous paie directement à la fin de la mission. Confirmez « Paiement reçu » sur la fiche de la mission.'
              : "Le montant d'une mission en cours reste bloqué en escrow et vous est versé dès que le client valide votre travail."}
          />

          <SectionHeader title="Paiements reçus" />
          <Panel style={{ paddingVertical: payments.length ? 2 : 14 }}>
            {payments.length === 0 ? (
              <PremiumEmpty
                icon="cash"
                title="Aucun paiement pour le moment"
                text="Terminez votre première mission pour recevoir un paiement."
                actionLabel="Trouver une mission"
                onAction={() => router.push('/(tabs)/available')}
              />
            ) : (
              payments.map((p, i) => (
                <ListRow
                  key={p.id}
                  leading={<Avatar icon="arrow-down" size={40} />}
                  title={`+${formatXOF(p.provider_amount || p.amount)}`}
                  subtitle="Paiement de mission"
                  meta={dateLabel(p.created_at)}
                  pill={<StatusPill label="Reçu" tone="success" />}
                  last={i === payments.length - 1}
                  onPress={p.mission ? () => router.push(`/mission/${p.mission}`) : undefined}
                />
              ))
            )}
          </Panel>

          {walletTxs.length > 0 ? (
            <>
              <SectionHeader title="Mouvements du portefeuille" />
              <Panel style={{ paddingVertical: 2 }}>
                {walletTxs.map((t, i) => (
                  <ListRow
                    key={t.id}
                    leading={<Avatar icon="swap-vertical" size={40} />}
                    title={formatXOF(Number(t.amount))}
                    subtitle={t.description || t.transaction_type}
                    meta={dateLabel(t.created_at)}
                    pill={<StatusPill label={TX_STATUS[t.status]?.label || t.status} tone={TX_STATUS[t.status]?.tone || 'neutral'} />}
                    last={i === walletTxs.length - 1}
                    chevron={false}
                  />
                ))}
              </Panel>
            </>
          ) : null}
        </>
      )}
    </AppLayout>
  );
}

const TX_STATUS: Record<string, { label: string; tone: Tone }> = {
  completed: { label: 'Effectué', tone: 'success' },
  confirmed: { label: 'Confirmé', tone: 'success' },
  pending: { label: 'En attente', tone: 'warning' },
  failed: { label: 'Échoué', tone: 'danger' },
};

import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../src/components/ui';
import { Input, PrimaryButton } from '../../src/components/buttons';
import {
  Avatar,
  EmptyState,
  FilterChips,
  InfoBanner,
  ListRow,
  Panel,
  ScreenIntro,
  SectionHeader,
  SoftButton,
  StatStrip,
  StatusPill,
  type Tone,
} from '../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, FieldTitle, KeyValue, notify, personName, shortDate } from '../../src/components/admin';
import {
  addPenalty,
  forfeitDeposit,
  getChainStatus,
  getEscrowStats,
  getReputationStats,
  listChainEvents,
  listEscrowTx,
  listProviderDeposits,
  listReputation,
  markEventProcessed,
  releaseDeposit,
  syncChainEvents,
  type ChainEvent,
  type ChainStatus,
  type EscrowStats,
  type EscrowTx,
  type ProviderDeposit,
  type ReputationRow,
} from '../../src/api/admin';
import { formatXOF } from '../../src/constants/africa';
import { colors, spacing } from '../../src/constants/theme';

type Tab = 'tx' | 'deposits' | 'reputation' | 'events';

const TX_TYPE: Record<string, string> = { deposit: 'Dépôt', release: 'Libération', refund: 'Remboursement', penalty: 'Pénalité' };
const TX_STATUS: Record<string, string> = { pending: 'En attente', confirmed: 'Confirmée', failed: 'Échouée' };
const TX_TONE: Record<string, Tone> = { pending: 'warning', confirmed: 'success', failed: 'danger' };
const DEP_STATUS: Record<string, string> = { active: 'Active', locked: 'Bloquée', released: 'Libérée', forfeited: 'Saisie' };
const DEP_TONE: Record<string, Tone> = { active: 'info', locked: 'warning', released: 'success', forfeited: 'danger' };
const LEVELS: Record<string, string> = { bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine' };
const PENALTIES: Record<string, string> = {
  late_delivery: 'Retard de livraison',
  no_show: 'Absence',
  fake_proof: 'Fausse preuve',
  rude_behavior: 'Comportement',
  cancellation: 'Annulation',
  fraud: 'Fraude',
};

/** Escrow, cautions prestataires, réputation et événements on-chain (4 onglets comme sur le web). */
export default function AdminEscrowScreen() {
  const [tab, setTab] = useState<Tab>('tx');
  const [chain, setChain] = useState<ChainStatus | null>(null);
  const [stats, setStats] = useState<EscrowStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [txType, setTxType] = useState('');
  const [txStatus, setTxStatus] = useState('');
  const [txs, setTxs] = useState<EscrowTx[]>([]);
  const [depStatus, setDepStatus] = useState('');
  const [deposits, setDeposits] = useState<ProviderDeposit[]>([]);
  const [level, setLevel] = useState('');
  const [rep, setRep] = useState<ReputationRow[]>([]);
  const [repAvg, setRepAvg] = useState<number | null>(null);
  const [events, setEvents] = useState<ChainEvent[]>([]);
  const [penaltyFor, setPenaltyFor] = useState<ReputationRow | null>(null);
  const [penalty, setPenalty] = useState({ penalty_type: 'late_delivery', points: '5', description: '' });

  const loadHead = useCallback(async () => {
    const [c, s] = await Promise.allSettled([getChainStatus(), getEscrowStats()]);
    if (c.status === 'fulfilled') setChain(c.value);
    if (s.status === 'fulfilled') setStats(s.value);
  }, []);

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'tx') setTxs(await listEscrowTx({ transaction_type: txType, status: txStatus }));
      if (tab === 'deposits') setDeposits(await listProviderDeposits({ status: depStatus }));
      if (tab === 'reputation') {
        const [r, s] = await Promise.allSettled([listReputation({ level }), getReputationStats()]);
        setRep(r.status === 'fulfilled' ? r.value : []);
        if (s.status === 'fulfilled') setRepAvg(s.value.average_score);
      }
      if (tab === 'events') setEvents(await listChainEvents());
    } catch {
      /* liste vide en cas d'erreur */
    } finally {
      setLoading(false);
    }
  }, [tab, txType, txStatus, depStatus, level]);

  useEffect(() => {
    loadHead();
  }, [loadHead]);
  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      notify(ok);
      await Promise.all([loadTab(), loadHead()]);
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendPenalty = async () => {
    if (!penaltyFor) return;
    const pts = Number(penalty.points);
    if (!(pts >= 0.1 && pts <= 50) || !penalty.description.trim()) {
      notify('Pénalité incomplète', 'Indiquez entre 0,1 et 50 points et une description.');
      return;
    }
    await run(() => addPenalty({ user: penaltyFor.user.id, penalty_type: penalty.penalty_type, points_deducted: pts, description: penalty.description.trim() }), 'Pénalité appliquée');
    setPenaltyFor(null);
    setPenalty({ penalty_type: 'late_delivery', points: '5', description: '' });
  };

  return (
    <AppLayout>
      <ScreenIntro eyebrow="Finance" title="Escrow & transactions" subtitle="Fonds séquestrés, cautions des prestataires, réputation et chaîne." />

      <Panel>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontWeight: '800', color: colors.text, fontSize: 15 }}>Blockchain</Text>
          <StatusPill label={chain?.connected ? 'Connectée' : chain?.blockchain_enabled ? 'Hors ligne' : 'Désactivée'} tone={chain?.connected ? 'success' : 'warning'} />
        </View>
        <KeyValue label="Réseau" value={chain ? `${chain.network_name} (${chain.chain_id})` : '—'} />
        <KeyValue label="Dernier bloc" value={chain?.latest_block ?? '—'} />
        <KeyValue label="Contrat escrow" value={chain?.escrow_address || 'Non déployé'} last />
        {chain?.setup_hint || chain?.last_error ? <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6 }}>{chain?.last_error || chain?.setup_hint}</Text> : null}
        <ActionRow>
          <SoftButton label="Synchroniser les événements" icon="sync" disabled={busy || !chain?.connected} onPress={() => run(() => syncChainEvents(), 'Synchronisation lancée')} />
        </ActionRow>
      </Panel>

      <StatStrip
        items={[
          { icon: 'swap-horizontal', value: stats?.total_transactions ?? 0, label: 'Transactions' },
          { icon: 'time', value: stats?.pending_transactions ?? 0, label: 'En attente' },
          { icon: 'lock-closed', value: stats?.locked_deposits ?? 0, label: 'Cautions bloquées' },
          { icon: 'pulse', value: stats?.blockchain_events_unprocessed ?? 0, label: 'Évts à traiter' },
        ]}
      />

      <FilterChips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { id: 'tx', label: 'Transactions' },
          { id: 'deposits', label: 'Cautions' },
          { id: 'reputation', label: 'Réputation' },
          { id: 'events', label: 'On-chain' },
        ]}
      />

      {tab === 'tx' ? (
        <>
          <ChipGroup options={[{ id: '', label: 'Tous types' }, ...Object.entries(TX_TYPE).map(([id, label]) => ({ id, label }))]} value={txType} onChange={setTxType} />
          <ChipGroup options={[{ id: '', label: 'Tous statuts' }, ...Object.entries(TX_STATUS).map(([id, label]) => ({ id, label }))]} value={txStatus} onChange={setTxStatus} />
          <View style={{ height: spacing.sm }} />
          {loading ? <Loader /> : txs.length === 0 ? (
            <Panel><EmptyState icon="swap-horizontal" title="Aucune transaction" text="Volume total : 0 FCFA" /></Panel>
          ) : (
            <Panel style={{ paddingVertical: 2 }}>
              {txs.map((t, i) => (
                <ListRow
                  key={t.id}
                  title={t.mission_title}
                  subtitle={`${TX_TYPE[t.transaction_type] || t.transaction_type} · ${personName(t.client)} → ${personName(t.provider)}`}
                  meta={shortDate(t.created_at)}
                  pill={<StatusPill label={TX_STATUS[t.status] || t.status} tone={TX_TONE[t.status] || 'neutral'} />}
                  value={formatXOF(t.amount)}
                  last={i === txs.length - 1}
                />
              ))}
            </Panel>
          )}
        </>
      ) : null}

      {tab === 'deposits' ? (
        <>
          <ChipGroup options={[{ id: '', label: 'Toutes' }, ...Object.entries(DEP_STATUS).map(([id, label]) => ({ id, label }))]} value={depStatus} onChange={setDepStatus} />
          <View style={{ height: spacing.sm }} />
          {loading ? <Loader /> : deposits.length === 0 ? (
            <Panel><EmptyState icon="shield" title="Aucune caution" text="Aucune caution prestataire dans cette catégorie." /></Panel>
          ) : deposits.map((dp) => (
            <Panel key={dp.id} style={{ marginBottom: spacing.sm }}>
              <ListRow
                leading={<Avatar name={personName(dp.provider)} size={40} />}
                title={personName(dp.provider)}
                subtitle={dp.locked_for_mission_title ? `Bloquée pour « ${dp.locked_for_mission_title} »` : shortDate(dp.created_at)}
                pill={<StatusPill label={DEP_STATUS[dp.status] || dp.status} tone={DEP_TONE[dp.status] || 'neutral'} />}
                value={formatXOF(dp.amount)}
                last
              />
              {['active', 'locked'].includes(dp.status) ? (
                <ActionRow>
                  <SoftButton label="Libérer" icon="lock-open" disabled={busy} onPress={async () => {
                    if (await confirmAction('Libérer cette caution ?', `${formatXOF(dp.amount)} rendus à ${personName(dp.provider)}.`, 'Libérer')) run(() => releaseDeposit(dp.id), 'Caution libérée');
                  }} />
                  <SoftButton label="Saisir" icon="remove-circle" danger disabled={busy} onPress={async () => {
                    if (await confirmAction('Saisir cette caution ?', `${formatXOF(dp.amount)} seront retenus. Action définitive.`, 'Saisir', true)) run(() => forfeitDeposit(dp.id), 'Caution saisie');
                  }} />
                </ActionRow>
              ) : null}
            </Panel>
          ))}
        </>
      ) : null}

      {tab === 'reputation' ? (
        <>
          <ChipGroup options={[{ id: '', label: 'Tous niveaux' }, ...Object.entries(LEVELS).map(([id, label]) => ({ id, label }))]} value={level} onChange={setLevel} />
          {repAvg !== null ? <InfoBanner icon="star" text={`Score moyen de la plateforme : ${Number(repAvg).toFixed(1)} / 100`} /> : null}
          <View style={{ height: spacing.sm }} />
          {penaltyFor ? (
            <Panel style={{ marginBottom: spacing.md }}>
              <Text style={{ fontWeight: '800', color: colors.text, fontSize: 15 }}>Pénalité pour {personName(penaltyFor.user)}</Text>
              <FieldTitle>Type</FieldTitle>
              <ChipGroup options={Object.entries(PENALTIES).map(([id, label]) => ({ id, label }))} value={penalty.penalty_type} onChange={(v) => setPenalty((p) => ({ ...p, penalty_type: v }))} />
              <FieldTitle>Points retirés (0,1 à 50)</FieldTitle>
              <Input keyboardType="numeric" value={penalty.points} onChangeText={(v) => setPenalty((p) => ({ ...p, points: v.replace(',', '.') }))} />
              <FieldTitle>Description</FieldTitle>
              <Input multiline value={penalty.description} onChangeText={(v) => setPenalty((p) => ({ ...p, description: v }))} style={{ minHeight: 70, textAlignVertical: 'top' }} />
              <View style={{ height: spacing.sm }} />
              <PrimaryButton label="Appliquer la pénalité" onPress={sendPenalty} loading={busy} />
              <ActionRow><SoftButton label="Annuler" icon="close" onPress={() => setPenaltyFor(null)} /></ActionRow>
            </Panel>
          ) : null}
          {loading ? <Loader /> : rep.length === 0 ? (
            <Panel><EmptyState icon="star" title="Aucun score" text="Aucun score de réputation dans ce niveau." /></Panel>
          ) : (
            <Panel style={{ paddingVertical: 2 }}>
              {rep.map((r, i) => (
                <ListRow
                  key={r.id}
                  leading={<Avatar name={personName(r.user)} size={38} />}
                  title={personName(r.user)}
                  subtitle={`${r.total_missions} mission(s) · ${Math.round(r.success_rate)} % de réussite · ${r.dispute_count} litige(s)`}
                  pill={<StatusPill label={LEVELS[r.level] || r.level} tone="violet" />}
                  value={`${Number(r.overall_score).toFixed(0)}`}
                  last={i === rep.length - 1}
                  onPress={() => setPenaltyFor(r)}
                />
              ))}
            </Panel>
          )}
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6 }}>Touchez une personne pour lui appliquer une pénalité.</Text>
        </>
      ) : null}

      {tab === 'events' ? (
        loading ? <Loader /> : events.length === 0 ? (
          <Panel><EmptyState icon="cube" title="Aucun événement" text="Aucun événement on-chain synchronisé." /></Panel>
        ) : (
          <Panel style={{ paddingVertical: 2 }}>
            {events.map((ev, i) => (
              <ListRow
                key={ev.id}
                title={ev.event_name || ev.event_type || 'Événement'}
                subtitle={`Bloc ${ev.block_number ?? '—'} · ${shortDate(ev.created_at)}`}
                meta={ev.tx_hash ? `${ev.tx_hash.slice(0, 18)}…` : null}
                pill={<StatusPill label={ev.processed ? 'Traité' : 'Toucher pour marquer traité'} tone={ev.processed ? 'success' : 'warning'} />}
                onPress={ev.processed ? undefined : async () => {
                  if (await confirmAction('Marquer comme traité ?', ev.event_name || ev.event_type || 'Événement', 'Marquer')) run(() => markEventProcessed(ev.id), 'Événement marqué traité');
                }}
                chevron={!ev.processed}
                last={i === events.length - 1}
              />
            ))}
          </Panel>
        )
      ) : null}
    </AppLayout>
  );
}

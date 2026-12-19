import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  HeroCard,
  InfoBanner,
  Panel,
  SectionHeader,
  SoftButton,
  StatusPill,
} from '../../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, KeyValue, notify, personName, shortDate } from '../../../src/components/admin';
import {
  adminCancelMission,
  adminMissionAction,
  getAdminMission,
  MISSION_STATUS_LABELS,
  PRIORITY_LABELS,
  type AdminMission,
} from '../../../src/api/admin';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing } from '../../../src/constants/theme';
import { getCachedAdminMission, MISSION_TONE } from '../../../src/utils/adminCache';

const CONFIRM: Record<'fund' | 'release_payment' | 'complete', string> = {
  fund: 'Marquer cette mission comme financée ?',
  release_payment: 'Libérer le paiement au prestataire ?',
  complete: 'Terminer la mission et libérer le paiement ?',
};

export default function AdminMissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [m, setM] = useState<AdminMission | null>(() => getCachedAdminMission(String(id)) ?? null);
  const [loading, setLoading] = useState(!m);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setM(await getAdminMission(String(id)));
    } catch {
      /* on garde la version en cache si le détail échoue */
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <AppLayout showBack title="Mission"><Loader /></AppLayout>;
  if (!m) return <AppLayout showBack title="Mission"><InfoBanner icon="alert-circle" text="Mission introuvable." /></AppLayout>;

  const act = async (action: 'fund' | 'release_payment' | 'complete') => {
    if (!(await confirmAction('Action administrateur', CONFIRM[action]))) return;
    setBusy(true);
    try {
      await adminMissionAction(m.id, action);
      notify('Action effectuée');
      await load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!(await confirmAction('Annuler la mission ?', `« ${m.title} » sera annulée et les fonds remboursés selon les règles.`, 'Annuler la mission', true))) return;
    setBusy(true);
    try {
      await adminCancelMission(m.id);
      notify('Mission annulée');
      await load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const canFund = ['pending', 'draft'].includes(m.status);
  const canRelease = m.status === 'submitted';
  const canComplete = ['in_progress', 'accepted', 'submitted'].includes(m.status);
  const canCancel = !['completed', 'cancelled'].includes(m.status);

  return (
    <AppLayout showBack title="Mission">
      <HeroCard
        icon="briefcase"
        label={m.category_name || 'Mission'}
        amount={formatXOF(m.final_price || m.budget)}
        caption={m.title}
        stats={[
          { icon: 'flag', value: PRIORITY_LABELS[m.priority] || m.priority || '—', label: 'Priorité' },
          { icon: 'people', value: m.application_count ?? 0, label: 'Candidats' },
          { icon: 'shield-checkmark', value: m.deposit_paid ? 'Payée' : 'Non', label: 'Caution' },
        ]}
      />

      <Panel>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted }}>Statut</Text>
          <StatusPill label={MISSION_STATUS_LABELS[m.status] || m.status} tone={MISSION_TONE[m.status] || 'neutral'} />
        </View>
        {canFund || canRelease || canComplete || canCancel ? (
          <ActionRow>
            {canFund ? <SoftButton label="Marquer financée" icon="wallet" onPress={() => act('fund')} disabled={busy} /> : null}
            {canRelease ? <SoftButton label="Libérer le paiement" icon="cash" onPress={() => act('release_payment')} disabled={busy} /> : null}
            {canComplete ? <SoftButton label="Terminer + payer" icon="checkmark-circle" onPress={() => act('complete')} disabled={busy} /> : null}
            {canCancel ? <SoftButton label="Annuler la mission" icon="close-circle" danger onPress={cancel} disabled={busy} /> : null}
          </ActionRow>
        ) : null}
      </Panel>

      <SectionHeader title="Détails" />
      <Panel>
        <KeyValue label="Client" value={m.client ? `${personName(m.client)}${m.client.enterprise_name ? ` (${m.client.enterprise_name})` : ''}` : '—'} />
        <KeyValue label="Prestataire" value={m.provider ? personName(m.provider) : 'Non attribuée'} />
        <KeyValue label="Budget" value={formatXOF(m.budget)} />
        <KeyValue label="Prix final" value={m.final_price ? formatXOF(m.final_price) : '—'} />
        <KeyValue label="Caution demandée" value={m.required_deposit ? formatXOF(m.required_deposit) : '—'} />
        <KeyValue label="Échéance" value={shortDate(m.deadline)} />
        <KeyValue label="Départ" value={m.pickup_address} />
        <KeyValue label="Arrivée" value={m.delivery_address} />
        <KeyValue label="Exigences" value={(m.requirement_labels || []).join(', ')} />
        <KeyValue label="Escrow" value={m.escrow_tx_hash || m.blockchain_status || '—'} />
        <KeyValue label="Créée le" value={shortDate(m.created_at)} last />
      </Panel>

      {m.description ? (
        <>
          <SectionHeader title="Description" />
          <Panel>
            <Text style={{ color: colors.text, lineHeight: 20 }}>{m.description}</Text>
          </Panel>
        </>
      ) : null}

      <View style={{ height: spacing.md }} />
      <SoftButton label="Ouvrir la page de la mission" icon="open-outline" onPress={() => router.push(`/mission/${m.id}`)} />
    </AppLayout>
  );
}

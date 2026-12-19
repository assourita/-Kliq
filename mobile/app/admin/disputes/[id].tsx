import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../../src/components/ui';
import { Input, PrimaryButton, SecondaryButton } from '../../../src/components/buttons';
import {
  FilterChips,
  HeroCard,
  InfoBanner,
  Panel,
  SectionHeader,
  SoftButton,
  StatusPill,
} from '../../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, FieldTitle, KeyValue, notify, personName, shortDate } from '../../../src/components/admin';
import {
  addDisputeNote,
  changeDisputeStatus,
  closeDispute,
  getAdminDispute,
  getDisputeDossier,
  resolveDispute,
  type AdminDispute,
} from '../../../src/api/admin';
import { DISPUTE_DECISION_LABELS, DISPUTE_REASONS, DISPUTE_STATUS_LABELS } from '../../../src/api/disputes';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing } from '../../../src/constants/theme';
import { DISPUTE_TONE } from '../../../src/utils/adminCache';

type Tab = 'dossier' | 'mission' | 'echanges' | 'decision';

const when = (d?: string | null) =>
  d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

export default function AdminDisputeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<AdminDispute | null>(null);
  const [dossier, setDossier] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('dossier');
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState({ decision: 'client_wins', decision_reason: '', client_refund_amount: '', provider_payment_amount: '', deposit_penalty: '0' });

  const load = useCallback(async () => {
    const [a, b] = await Promise.allSettled([getAdminDispute(String(id)), getDisputeDossier(String(id))]);
    if (a.status === 'fulfilled') setD(a.value);
    if (b.status === 'fulfilled') setDossier(b.value);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const budget = Number(d?.mission_budget || 0);
  // Pré-remplit les montants selon la décision choisie (comme sur le web).
  useEffect(() => {
    if (!budget) return;
    const split: Record<string, [number, number]> = {
      client_wins: [budget, 0],
      provider_wins: [0, budget],
      split: [budget / 2, budget / 2],
      partial_client: [Math.round(budget * 0.7), Math.round(budget * 0.3)],
      partial_provider: [Math.round(budget * 0.3), Math.round(budget * 0.7)],
    };
    const [c, p] = split[decision.decision] || [0, 0];
    setDecision((x) => ({ ...x, client_refund_amount: String(c), provider_payment_amount: String(p) }));
  }, [decision.decision, budget]);

  const allocated = Number(decision.client_refund_amount || 0) + Number(decision.provider_payment_amount || 0);
  const closed = d ? ['resolved', 'closed'].includes(d.status) : true;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      notify(ok);
      await load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const messages = useMemo(() => (d?.messages || []).slice().reverse(), [d]);

  if (loading) return <AppLayout showBack title="Litige"><Loader /></AppLayout>;
  if (!d) return <AppLayout showBack title="Litige"><InfoBanner icon="alert-circle" text="Litige introuvable." /></AppLayout>;

  const mission = dossier?.mission || {};
  const escrow = dossier?.escrow || {};

  return (
    <AppLayout showBack title="Litige">
      <HeroCard
        icon="hammer"
        label={DISPUTE_REASONS.find((r) => r.id === d.reason)?.label || d.reason}
        amount={formatXOF(d.mission_budget)}
        caption={d.mission_title}
        stats={[
          { icon: 'document-attach', value: d.evidence_count, label: 'Preuves' },
          { icon: 'chatbubbles', value: d.message_count, label: 'Messages' },
          { icon: 'calendar', value: shortDate(d.created_at), label: 'Ouvert le' },
        ]}
      />

      <Panel>
        <View style={styles.rowBetween}>
          <Text style={styles.muted}>Statut</Text>
          <StatusPill label={DISPUTE_STATUS_LABELS[d.status] || d.status} tone={DISPUTE_TONE[d.status] || 'neutral'} />
        </View>
        {!closed ? (
          <>
            <FieldTitle>Faire avancer le dossier</FieldTitle>
            <ChipGroup
              options={['open', 'under_review', 'pending_evidence', 'arbitration'].map((s) => ({ id: s, label: DISPUTE_STATUS_LABELS[s] }))}
              value={d.status}
              onChange={(s) => s !== d.status && run(() => changeDisputeStatus(d.id, s), 'Statut mis à jour')}
            />
          </>
        ) : null}
        {d.status === 'resolved' ? (
          <ActionRow>
            <SoftButton label="Clôturer le litige" icon="lock-closed" onPress={async () => {
              if (await confirmAction('Clôturer ce litige ?', 'Le dossier sera archivé.', 'Clôturer')) run(() => closeDispute(d.id), 'Litige clôturé');
            }} />
          </ActionRow>
        ) : null}
      </Panel>

      <FilterChips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { id: 'dossier', label: 'Parties' },
          { id: 'mission', label: 'Mission' },
          { id: 'echanges', label: 'Échanges' },
          { id: 'decision', label: 'Décision' },
        ]}
      />

      {tab === 'dossier' ? (
        <>
          <SectionHeader title="Plaignant" />
          <Panel>
            <KeyValue label="Nom" value={personName(d.plaintiff)} />
            <KeyValue label="Email" value={d.plaintiff?.email} />
            <Text style={styles.block}>{d.description || 'Aucune description.'}</Text>
            {d.requested_resolution ? <Text style={styles.quote}>Demande : {d.requested_resolution}</Text> : null}
          </Panel>
          <SectionHeader title="Défendeur" />
          <Panel>
            <KeyValue label="Nom" value={personName(d.defendant)} />
            <KeyValue label="Email" value={d.defendant?.email} />
            <Text style={styles.block}>{d.defendant_response || "Pas encore de réponse du défendeur."}</Text>
          </Panel>
          <SectionHeader title={`Preuves déposées · ${(d.evidence || []).length}`} />
          <Panel>
            {(d.evidence || []).length === 0 ? <Text style={styles.empty}>Aucune preuve.</Text> : (d.evidence || []).map((e) => (
              <KeyValue
                key={e.id}
                label={e.description || e.evidence_type || 'Pièce'}
                value={e.file_url || e.file ? <SoftButton label="Ouvrir" icon="open-outline" onPress={() => Linking.openURL(String(e.file_url || e.file))} /> : shortDate(e.created_at)}
              />
            ))}
          </Panel>
        </>
      ) : null}

      {tab === 'mission' ? (
        <>
          <SectionHeader title="Mission" />
          <Panel>
            <KeyValue label="Titre" value={mission.title || d.mission_title} />
            <KeyValue label="Catégorie" value={mission.category?.name} />
            <KeyValue label="Budget" value={formatXOF(d.mission_budget)} />
            <KeyValue label="Statut avant litige" value={escrow.status_before_dispute || '—'} />
            <KeyValue label="Caution payée" value={escrow.deposit_paid ? 'Oui' : 'Non'} />
            <KeyValue label="Escrow" value={escrow.escrow_tx_hash || escrow.blockchain_status} last />
          </Panel>
          <SectionHeader title="Historique" />
          <Panel>
            {(dossier?.status_history || []).length === 0 ? <Text style={styles.empty}>Aucun historique.</Text> : (dossier?.status_history || []).map((h: any, i: number) => (
              <KeyValue key={i} label={`${h.old_status} → ${h.new_status}`} value={when(h.created_at)} />
            ))}
          </Panel>
          <SectionHeader title="Paiements" />
          <Panel>
            {(dossier?.payments || []).length === 0 ? <Text style={styles.empty}>Aucun paiement enregistré.</Text> : (dossier?.payments || []).map((p: any, i: number) => (
              <KeyValue key={i} label={`${p.payment_method || ''} ${p.operator ? `(${p.operator})` : ''}`} value={`${formatXOF(p.amount)} · ${p.status}`} />
            ))}
          </Panel>
          <SectionHeader title={`Preuves de la mission · ${(dossier?.proofs || []).length}`} />
          <Panel>
            {(dossier?.proofs || []).length === 0 ? <Text style={styles.empty}>Aucune preuve mission.</Text> : (dossier?.proofs || []).map((p: any, i: number) => (
              <KeyValue key={i} label={p.title || p.proof_type} value={p.file ? <SoftButton label="Ouvrir" icon="open-outline" onPress={() => Linking.openURL(p.file)} /> : '—'} />
            ))}
          </Panel>
          <SectionHeader title={`Localisation GPS · ${(dossier?.gps_trail || []).length}`} />
          <Panel>
            {(dossier?.gps_trail || []).length === 0 ? <Text style={styles.empty}>Aucun point GPS.</Text> : (dossier?.gps_trail || []).slice(-10).map((g: any, i: number) => (
              <KeyValue key={i} label={`${Number(g.latitude).toFixed(5)}, ${Number(g.longitude).toFixed(5)}`} value={when(g.recorded_at)} />
            ))}
          </Panel>
        </>
      ) : null}

      {tab === 'echanges' ? (
        <>
          <SectionHeader title="Note interne (visible des admins)" />
          <Panel>
            <Input value={note} onChangeText={setNote} multiline placeholder="Ajouter une note au dossier…" style={{ minHeight: 70, textAlignVertical: 'top' }} />
            <View style={{ height: spacing.sm }} />
            <PrimaryButton label="Ajouter la note" disabled={!note.trim() || busy} onPress={() => run(async () => { await addDisputeNote(d.id, note.trim()); setNote(''); }, 'Note ajoutée')} />
          </Panel>
          <SectionHeader title={`Messages du litige · ${messages.length}`} />
          <Panel>
            {messages.length === 0 ? <Text style={styles.empty}>Aucun message.</Text> : messages.map((m) => (
              <View key={m.id} style={styles.msg}>
                <Text style={styles.msgHead}>
                  {m.sender_name || (typeof m.sender === 'object' ? personName(m.sender) : 'Admin')}
                  {m.is_internal ? '  · note interne' : ''}
                </Text>
                <Text style={styles.msgBody}>{m.message}</Text>
                <Text style={styles.msgTime}>{when(m.created_at)}</Text>
              </View>
            ))}
          </Panel>
          <SectionHeader title={`Chat de la mission · ${(dossier?.chat_messages || []).length}`} />
          <Panel>
            {(dossier?.chat_messages || []).length === 0 ? <Text style={styles.empty}>Aucun message.</Text> : (dossier?.chat_messages || []).slice(-30).map((m: any) => (
              <View key={m.id} style={styles.msg}>
                <Text style={styles.msgHead}>{personName(m.sender)}</Text>
                <Text style={styles.msgBody}>{m.content || m.message}</Text>
                <Text style={styles.msgTime}>{when(m.created_at)}</Text>
              </View>
            ))}
          </Panel>
        </>
      ) : null}

      {tab === 'decision' ? (
        d.decision && d.decision !== 'pending' ? (
          <>
            <SectionHeader title="Décision rendue" />
            <Panel>
              <KeyValue label="Décision" value={DISPUTE_DECISION_LABELS[d.decision] || d.decision} />
              <KeyValue label="Remboursement client" value={formatXOF(d.client_refund_amount)} />
              <KeyValue label="Paiement prestataire" value={formatXOF(d.provider_payment_amount)} />
              <KeyValue label="Pénalité caution" value={formatXOF(d.deposit_penalty)} />
              <KeyValue label="Rendue le" value={shortDate(d.resolved_at)} last />
              {d.decision_reason ? <Text style={styles.block}>{d.decision_reason}</Text> : null}
            </Panel>
          </>
        ) : (
          <>
            <SectionHeader title="Rendre une décision" />
            <Panel>
              <ChipGroup
                options={Object.entries(DISPUTE_DECISION_LABELS).filter(([k]) => k !== 'pending').map(([k, label]) => ({ id: k, label }))}
                value={decision.decision}
                onChange={(v) => setDecision((x) => ({ ...x, decision: v }))}
              />
              <FieldTitle>Remboursement client (XOF)</FieldTitle>
              <Input keyboardType="numeric" value={decision.client_refund_amount} onChangeText={(v) => setDecision((x) => ({ ...x, client_refund_amount: v.replace(/[^0-9.]/g, '') }))} />
              <FieldTitle>Paiement prestataire (XOF)</FieldTitle>
              <Input keyboardType="numeric" value={decision.provider_payment_amount} onChangeText={(v) => setDecision((x) => ({ ...x, provider_payment_amount: v.replace(/[^0-9.]/g, '') }))} />
              <FieldTitle>Pénalité sur la caution (XOF)</FieldTitle>
              <Input keyboardType="numeric" value={decision.deposit_penalty} onChangeText={(v) => setDecision((x) => ({ ...x, deposit_penalty: v.replace(/[^0-9.]/g, '') }))} />
              <View style={{ marginTop: spacing.sm }}>
                <InfoBanner
                  icon={allocated > budget ? 'warning' : 'calculator'}
                  text={`Réparti : ${formatXOF(allocated)} sur ${formatXOF(budget)}${allocated > budget ? ' : le total dépasse le budget de la mission.' : ''}`}
                />
              </View>
              <FieldTitle>Motivation de la décision *</FieldTitle>
              <Input multiline value={decision.decision_reason} onChangeText={(v) => setDecision((x) => ({ ...x, decision_reason: v }))} style={{ minHeight: 90, textAlignVertical: 'top' }} placeholder="Expliquez la décision aux deux parties…" />
              <View style={{ height: spacing.sm }} />
              <PrimaryButton
                label="Rendre la décision"
                loading={busy}
                disabled={!decision.decision_reason.trim() || allocated > budget}
                onPress={async () => {
                  if (!(await confirmAction('Rendre la décision ?', `${DISPUTE_DECISION_LABELS[decision.decision]}. Les fonds seront répartis : cette action est définitive.`, 'Rendre la décision'))) return;
                  run(() => resolveDispute(d.id, {
                    decision: decision.decision,
                    decision_reason: decision.decision_reason.trim(),
                    client_refund_amount: Number(decision.client_refund_amount || 0),
                    provider_payment_amount: Number(decision.provider_payment_amount || 0),
                    deposit_penalty: Number(decision.deposit_penalty || 0),
                  }), 'Décision rendue');
                }}
              />
              <View style={{ height: spacing.sm }} />
              <SecondaryButton label="Clôturer sans décision" onPress={async () => {
                if (await confirmAction('Clôturer sans décision ?', 'Le dossier sera fermé sans répartition des fonds.', 'Clôturer', true)) run(() => closeDispute(d.id), 'Litige clôturé');
              }} />
            </Panel>
          </>
        )
      ) : null}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  block: { color: colors.text, lineHeight: 20, marginTop: spacing.sm },
  quote: { color: colors.textMuted, fontStyle: 'italic', marginTop: 6 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.sm },
  msg: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  msgHead: { fontSize: 12.5, fontWeight: '800', color: colors.text },
  msgBody: { fontSize: 13.5, color: colors.text, marginTop: 3, lineHeight: 19 },
  msgTime: { fontSize: 11, color: colors.textMuted, marginTop: 3 },
});

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  addDisputeEvidence,
  DISPUTE_DECISION_LABELS,
  DISPUTE_REASONS,
  DISPUTE_STATUS_LABELS,
  getDispute,
  submitDisputeDefense,
} from '../../src/api/disputes';
import { Input, PrimaryButton } from '../../src/components/buttons';
import { ChipGroup, FieldLabel, Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { ProgressStepper } from '../../src/components/widgets';
import { Avatar, ListRow, Panel, SectionHeader, StatusPill, type Tone } from '../../src/components/premium';
import { useAuth } from '../../src/context/AuthContext';
import { formatXOF } from '../../src/constants/africa';
import { colors, spacing } from '../../src/constants/theme';
import { ApiError } from '../../src/api/client';
import type { Dispute } from '../../src/types';

const EVIDENCE_TYPES = [
  { id: 'photo', label: 'Photo' },
  { id: 'document', label: 'Document' },
  { id: 'chat_log', label: 'Conversation' },
  { id: 'witness', label: 'Témoignage' },
  { id: 'gps_data', label: 'GPS' },
];

function reasonLabel(id: string) {
  return DISPUTE_REASONS.find((r) => r.id === id)?.label || id;
}

export default function DisputeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [dispute, setDispute] = useState<Dispute | null>(null);
  const [loading, setLoading] = useState(true);
  const [evType, setEvType] = useState('photo');
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evFile, setEvFile] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [defenseText, setDefenseText] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingDefense, setSavingDefense] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setDispute(await getDispute(id));
    } catch {
      Alert.alert('Erreur', 'Litige introuvable');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const isResolved = !!dispute && ['resolved', 'closed'].includes(dispute.status);
  const isDefendant = useMemo(() => {
    if (!dispute?.defendant || !user) return false;
    return String(dispute.defendant.id) === String(user.id);
  }, [dispute, user]);
  const canDefend = isDefendant && !isResolved;

  const pickEvidenceFile = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setEvFile({
      uri: asset.uri,
      name: asset.fileName || `preuve_${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    });
  };

  const submitEvidence = async () => {
    if (!id) return;
    if (!evTitle.trim()) {
      Alert.alert('Titre requis', 'Donnez un titre à votre preuve.');
      return;
    }
    setSaving(true);
    try {
      await addDisputeEvidence(id, {
        evidence_type: evType,
        title: evTitle.trim(),
        description: evDesc.trim(),
        file: evFile || undefined,
      });
      setEvTitle('');
      setEvDesc('');
      setEvFile(null);
      Alert.alert('OK', 'Preuve ajoutée.');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Ajout impossible');
    } finally {
      setSaving(false);
    }
  };

  const submitDefense = async () => {
    if (!id) return;
    if (defenseText.trim().length < 20) {
      Alert.alert('Réponse trop courte', 'Expliquez votre version en au moins 20 caractères.');
      return;
    }
    setSavingDefense(true);
    try {
      const updated = await submitDisputeDefense(id, defenseText.trim());
      setDispute(updated);
      setDefenseText('');
      Alert.alert('OK', 'Votre défense a été enregistrée.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Envoi impossible');
    } finally {
      setSavingDefense(false);
    }
  };

  if (loading || !dispute) {
    return (
      <AppLayout showBack title="Détail litige">
        <Loader />
      </AppLayout>
    );
  }

  const decisionLabel =
    dispute.decision && dispute.decision !== 'pending'
      ? DISPUTE_DECISION_LABELS[dispute.decision] || dispute.decision
      : null;

  const step = isResolved ? 2 : ['open', 'pending_evidence'].includes(dispute.status) ? 0 : 1;
  const evidence = dispute.evidence ?? [];
  const tone: Tone = isResolved ? 'success' : dispute.status === 'open' ? 'warning' : 'info';
  const evidenceLabel = (t: string) => EVIDENCE_TYPES.find((x) => x.id === t)?.label || t;

  return (
    <AppLayout showBack title="Détail du litige" scroll={false}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Panel>
          <View style={styles.headRow}>
            <Avatar icon="alert-circle" size={46} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.title} numberOfLines={2}>{dispute.mission_title}</Text>
              <Text style={styles.sub}>{reasonLabel(dispute.reason)}</Text>
            </View>
            <StatusPill label={DISPUTE_STATUS_LABELS[dispute.status] || dispute.status} tone={tone} />
          </View>
          {dispute.mission_budget ? (
            <View style={styles.amountRow}>
              <Ionicons name="lock-closed" size={13} color={colors.textMuted} />
              <Text style={styles.amountLabel}>Montant en escrow</Text>
              <Text style={styles.amount}>{formatXOF(dispute.mission_budget)}</Text>
            </View>
          ) : null}
          <View style={styles.stepper}>
            <ProgressStepper steps={['Ouvert', 'En examen', 'Décision']} current={step} />
          </View>
        </Panel>

        <SectionHeader title="Plainte" />
        <Panel>
          {dispute.plaintiff ? (
            <Text style={styles.by}>Par {dispute.plaintiff.first_name} {dispute.plaintiff.last_name}</Text>
          ) : null}
          <Text style={styles.value}>{dispute.description}</Text>
          {dispute.requested_resolution ? (
            <View style={styles.quote}>
              <Text style={styles.quoteLabel}>Résolution souhaitée</Text>
              <Text style={styles.value}>{dispute.requested_resolution}</Text>
            </View>
          ) : null}
        </Panel>

        {(dispute.defendant_response || canDefend) && (
          <>
            <SectionHeader title="Défense" />
            <Panel>
              {dispute.defendant ? (
                <Text style={styles.by}>{dispute.defendant.first_name} {dispute.defendant.last_name}</Text>
              ) : null}
              {dispute.defendant_response ? (
                <Text style={styles.value}>{dispute.defendant_response}</Text>
              ) : (
                <Text style={styles.muted}>Aucune réponse pour le moment.</Text>
              )}
              {canDefend ? (
                <>
                  <FieldLabel>Votre version des faits</FieldLabel>
                  <Input
                    placeholder="Obligatoire avant la décision du médiateur (20 caractères minimum)…"
                    multiline
                    numberOfLines={5}
                    style={{ minHeight: 100, textAlignVertical: 'top' }}
                    value={defenseText}
                    onChangeText={setDefenseText}
                  />
                  <PrimaryButton
                    label={dispute.defendant_response ? 'Mettre à jour ma défense' : 'Soumettre ma défense'}
                    onPress={submitDefense}
                    loading={savingDefense}
                  />
                </>
              ) : null}
            </Panel>
          </>
        )}

        {isResolved && (decisionLabel || dispute.decision_reason) ? (
          <>
            <SectionHeader title="Décision du médiateur" />
            <View style={styles.verdictCard}>
              <View style={styles.verdictHead}>
                <Ionicons name="ribbon" size={18} color="#15803D" />
                <Text style={styles.verdict}>{decisionLabel || 'Décision rendue'}</Text>
              </View>
              {dispute.decision_reason ? <Text style={styles.value}>{dispute.decision_reason}</Text> : null}
              {Number(dispute.client_refund_amount) > 0 ? (
                <View style={styles.splitRow}>
                  <Text style={styles.splitLabel}>Remboursement client</Text>
                  <Text style={styles.splitValue}>{formatXOF(dispute.client_refund_amount!)}</Text>
                </View>
              ) : null}
              {Number(dispute.provider_payment_amount) > 0 ? (
                <View style={styles.splitRow}>
                  <Text style={styles.splitLabel}>Paiement prestataire</Text>
                  <Text style={styles.splitValue}>{formatXOF(dispute.provider_payment_amount!)}</Text>
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        <SectionHeader title={`Preuves · ${evidence.length}`} />
        <Panel style={{ paddingVertical: evidence.length ? 2 : 14 }}>
          {evidence.length > 0 ? (
            evidence.map((e, i) => (
              <ListRow
                key={e.id}
                leading={<Avatar icon={e.evidence_type === 'photo' ? 'image' : 'document-text'} size={40} />}
                title={e.title || evidenceLabel(e.evidence_type)}
                subtitle={e.description || null}
                meta={`${e.submitted_by ? `${e.submitted_by.first_name} · ` : ''}${new Date(e.created_at).toLocaleDateString('fr-FR')}`}
                pill={<StatusPill label={evidenceLabel(e.evidence_type)} tone="violet" />}
                last={i === evidence.length - 1}
                chevron={false}
              />
            ))
          ) : (
            <Text style={styles.muted}>Aucune preuve pour le moment. Ajoutez des photos, documents ou captures d'échanges.</Text>
          )}
        </Panel>

        {!isResolved && (
          <>
            <SectionHeader title="Ajouter une preuve" />
            <Panel>
              <FieldLabel>Type</FieldLabel>
              <ChipGroup options={EVIDENCE_TYPES} value={evType} onChange={setEvType} />
              <FieldLabel>Titre *</FieldLabel>
              <Input placeholder="Ex. Photo du colis abîmé" value={evTitle} onChangeText={setEvTitle} />
              <FieldLabel>Description</FieldLabel>
              <Input
                placeholder="Optionnel"
                multiline
                numberOfLines={3}
                style={{ minHeight: 70, textAlignVertical: 'top' }}
                value={evDesc}
                onChangeText={setEvDesc}
              />
              <Pressable style={({ pressed }) => [styles.attach, pressed && { opacity: 0.85 }]} onPress={pickEvidenceFile}>
                <Ionicons name={evFile ? 'checkmark-circle' : 'attach'} size={18} color={colors.primary} />
                <Text style={styles.attachText} numberOfLines={1}>
                  {evFile ? evFile.name : 'Joindre une photo ou une vidéo'}
                </Text>
                {evFile ? (
                  <Pressable onPress={() => setEvFile(null)} hitSlop={8}>
                    <Ionicons name="close" size={16} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </Pressable>
              <PrimaryButton label="Ajouter la preuve" onPress={submitEvidence} loading={saving} />
            </Panel>
          </>
        )}
      </ScrollView>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  sub: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  amountLabel: { flex: 1, fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  amount: { fontSize: 15, fontWeight: '800', color: colors.text },
  stepper: { marginTop: 16 },
  by: { fontSize: 12, fontWeight: '800', color: colors.primary, marginBottom: 6 },
  value: { color: colors.text, lineHeight: 20, fontSize: 13.5 },
  quote: { marginTop: 12, backgroundColor: colors.surfaceAlt, borderRadius: 14, padding: 12 },
  quoteLabel: { fontSize: 11.5, fontWeight: '800', color: colors.textMuted, marginBottom: 4 },
  verdictCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 8,
  },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verdict: { color: '#15803D', fontWeight: '800', fontSize: 15, flex: 1 },
  splitRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#DCFCE7' },
  splitLabel: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  splitValue: { fontSize: 13.5, color: colors.text, fontWeight: '800' },
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  attach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D9D4F7',
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  attachText: { flex: 1, color: colors.primary, fontWeight: '700', fontSize: 13.5 },
});

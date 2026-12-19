import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import { Input, PrimaryButton, SecondaryButton } from '../../../src/components/buttons';
import { Avatar, InfoBanner, Panel, SectionHeader, StatusPill, type Tone } from '../../../src/components/premium';
import { errorMessage, FieldTitle, KeyValue, notify, shortDate } from '../../../src/components/admin';
import { approveKyc, getUser, KYC_LABELS, rejectKyc, USER_TYPE_LABELS, type AdminUser } from '../../../src/api/admin';
import { colors, spacing } from '../../../src/constants/theme';

const TONE: Record<string, Tone> = { verified: 'success', pending: 'warning', rejected: 'danger' };

export default function AdminKycReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUser(await getUser(String(id)));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <AppLayout showBack title="Dossier KYC"><Loader /></AppLayout>;
  if (!user) return <AppLayout showBack title="Dossier KYC"><InfoBanner icon="alert-circle" text="Dossier introuvable." /></AppLayout>;

  const checks = [
    { label: 'NINA renseigné', ok: !!user.nina, value: user.nina || undefined },
    { label: 'Téléphone vérifié', ok: !!user.phone_verified },
    { label: 'Email vérifié', ok: !!user.email_verified },
    { label: 'Recto de la pièce', ok: !!user.has_id_card_front },
    { label: 'Verso de la pièce', ok: !!user.has_id_card_back },
    { label: 'Selfie avec la pièce', ok: !!user.has_selfie_verification },
  ];
  const docs = [
    { label: 'Recto', url: user.id_card_front_url },
    { label: 'Verso', url: user.id_card_back_url },
    { label: 'Selfie avec la pièce', url: user.selfie_verification_url },
  ];
  const canApprove = !!(user.has_id_card_front && user.has_id_card_back && user.has_selfie_verification && user.nina);

  const approve = async () => {
    setBusy(true);
    try {
      setUser(await approveKyc(user.id));
      notify('KYC approuvé');
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!reason.trim()) {
      notify('Motif obligatoire', 'Expliquez à la personne ce qu’il faut corriger.');
      return;
    }
    setBusy(true);
    try {
      setUser(await rejectKyc(user.id, reason.trim()));
      notify('KYC rejeté');
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout showBack title="Dossier KYC">
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={`${user.first_name} ${user.last_name}`} uri={user.profile_picture} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{`${user.first_name} ${user.last_name}`.trim() || user.email}</Text>
          <Text style={styles.muted}>{USER_TYPE_LABELS[user.user_type]} · {user.email}</Text>
          <View style={{ flexDirection: 'row', marginTop: 6 }}>
            <StatusPill label={KYC_LABELS[user.kyc_status] || user.kyc_status} tone={TONE[user.kyc_status] || 'neutral'} />
          </View>
        </View>
      </Panel>

      <SectionHeader title="Contrôles" />
      <Panel>
        {checks.map((c, i) => (
          <KeyValue
            key={c.label}
            label={c.label}
            last={i === checks.length - 1}
            value={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {c.value ? <Text style={styles.value}>{c.value}</Text> : null}
                <Ionicons name={c.ok ? 'checkmark-circle' : 'close-circle'} size={18} color={c.ok ? colors.success : colors.danger} />
              </View>
            )}
          />
        ))}
      </Panel>

      <SectionHeader title="Pièces fournies" />
      <View style={styles.docs}>
        {docs.map((d) => (
          <Pressable key={d.label} style={styles.doc} onPress={() => d.url && Linking.openURL(d.url)} disabled={!d.url}>
            {d.url ? (
              <Image source={{ uri: d.url }} style={styles.docImg} resizeMode="cover" />
            ) : (
              <View style={[styles.docImg, styles.docMissing]}>
                <Ionicons name="image-outline" size={26} color={colors.textMuted} />
                <Text style={styles.muted}>Non fourni</Text>
              </View>
            )}
            <Text style={styles.docLabel}>{d.label}</Text>
          </Pressable>
        ))}
      </View>

      <SectionHeader title="Informations" />
      <Panel>
        <KeyValue label="Téléphone" value={user.phone_number} />
        <KeyValue label="Ville" value={[user.city, user.country].filter(Boolean).join(', ')} />
        <KeyValue label="Entreprise" value={user.company_name} />
        <KeyValue label="Soumis le" value={shortDate(user.kyc_submitted_at)} />
        <KeyValue label="Motif du dernier rejet" value={user.kyc_rejection_reason} last />
      </Panel>

      {user.kyc_status !== 'verified' ? (
        <>
          <SectionHeader title="Décision" />
          <Panel>
            {!canApprove ? (
              <InfoBanner icon="warning" text="Dossier incomplet : l'approbation demande le NINA, le recto, le verso et le selfie." />
            ) : null}
            <PrimaryButton label="Approuver le KYC" onPress={approve} loading={busy} disabled={!canApprove} />
            <FieldTitle>Motif du rejet (envoyé à la personne)</FieldTitle>
            <Input
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder="Ex. : photo floue, NINA illisible, le selfie ne correspond pas à la pièce…"
              style={{ minHeight: 80, textAlignVertical: 'top' }}
            />
            <View style={{ height: spacing.sm }} />
            <SecondaryButton label="Rejeter le dossier" onPress={reject} danger />
          </Panel>
        </>
      ) : (
        <InfoBanner icon="shield-checkmark" text={`Identité vérifiée${user.kyc_verified_at ? ` le ${shortDate(user.kyc_verified_at)}` : ''}.`} />
      )}
      <View style={{ height: spacing.md }} />
      <SecondaryButton label="Ouvrir la fiche du compte" onPress={() => router.push(`/admin/users/${user.id}`)} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 17, fontWeight: '800', color: colors.text },
  muted: { fontSize: 12.5, color: colors.textMuted },
  value: { fontSize: 13, fontWeight: '700', color: colors.text },
  docs: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
  doc: { flex: 1 },
  docImg: { width: '100%', aspectRatio: 0.8, borderRadius: 14, backgroundColor: '#E2E8F3' },
  docMissing: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  docLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 6, textAlign: 'center' },
});

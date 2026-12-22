import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';

import { ApiError } from '../src/api/client';
import { createReport, REPORT_REASONS, type ReportReason } from '../src/api/reports';
import { PrimaryButton } from '../src/components/buttons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { InfoBanner, Panel } from '../src/components/premium';
import { colors, spacing } from '../src/constants/theme';

/** Signaler une personne depuis une mission (params : userId, name, missionId, side). */
export default function ReportScreen() {
  const { userId, name, missionId, side } = useLocalSearchParams<{
    userId: string; name?: string; missionId?: string; side?: 'client' | 'provider';
  }>();
  // Le prestataire signale le client (impayé possible) ; le client signale le prestataire.
  const reasons = REPORT_REASONS.filter((r) =>
    side === 'provider' ? r.value !== 'work_not_done' : r.value !== 'unpaid');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [sending, setSending] = useState(false);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    setEvidence({ uri: a.uri, name: a.fileName || `preuve_${Date.now()}.jpg`, type: a.mimeType || 'image/jpeg' });
  };

  const send = async () => {
    if (!userId || !reason) return;
    setSending(true);
    try {
      await createReport({
        reported_user_id: userId,
        reason,
        description: description.trim(),
        mission_id: missionId,
        evidence,
      });
      Alert.alert('Signalement envoyé', 'L’équipe BlockTask va examiner votre signalement.');
      router.back();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Envoi impossible');
    } finally {
      setSending(false);
    }
  };

  const canSend = !!reason && description.trim().length >= 20;

  return (
    <AppLayout title={`Signaler ${name || ''}`.trim()} showBack>
      <InfoBanner
        icon="flag-outline"
        text="S’il est fondé : avertissement la première fois, suspension de 7 jours la deuxième, fermeture du compte la troisième."
      />
      <Panel>
        <Text style={styles.label}>Motif</Text>
        <View style={styles.chips}>
          {reasons.map((r) => {
            const on = reason === r.value;
            return (
              <Pressable key={r.value} style={[styles.chip, on && styles.chipOn]} onPress={() => setReason(r.value)}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.label}>Ce qui s’est passé</Text>
        <TextInput
          style={styles.input}
          multiline
          value={description}
          onChangeText={setDescription}
          placeholder="Dates, montants, échanges… (20 caractères minimum)"
          placeholderTextColor="#A3A3B8"
        />
        <Pressable onPress={pick} style={styles.evidence}>
          <Text style={styles.evidenceText}>
            {evidence ? `Preuve : ${evidence.name}` : 'Ajouter une preuve (photo, capture) — optionnel'}
          </Text>
        </Pressable>
        <PrimaryButton label="Envoyer le signalement" onPress={send} loading={sending} disabled={!canSend} />
      </Panel>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: '700', color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipOn: { borderColor: colors.primary, backgroundColor: `${colors.primary}14` },
  chipText: { color: colors.textMuted, fontSize: 13 },
  chipTextOn: { color: colors.text, fontWeight: '600' },
  input: {
    minHeight: 110, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    padding: spacing.md, textAlignVertical: 'top', color: colors.text,
  },
  evidence: { paddingVertical: spacing.md },
  evidenceText: { color: colors.primary, fontWeight: '600' },
});

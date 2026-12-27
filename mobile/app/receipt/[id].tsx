import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getMissionReceipt, type MissionReceipt } from '../../src/api/kliq';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { BrandMark } from '../../src/components/BrandMark';
import { EmptyState } from '../../src/components/premium';
import { Loader } from '../../src/components/ui';
import { formatXOF } from '../../src/constants/africa';
import { useScreenLoad } from '../../src/utils/useScreenLoad';
import { colors, gradients, shadowSoft } from '../../src/constants/theme';

function fmt(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Reçu d'un paiement direct, à garder ou à partager (WhatsApp, SMS…). */
export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<MissionReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { loading } = useScreenLoad(async () => {
    try {
      setR(await getMissionReceipt(String(id)));
    } catch (e: any) {
      setError(e?.message || 'Reçu indisponible.');
    }
  }, [id]);

  const share = () => {
    if (!r) return;
    const lines = [
      `Reçu Kliq ${r.number}`,
      `Mission : ${r.mission.title}`,
      `Client : ${r.client?.name ?? '—'}`,
      `Prestataire : ${r.provider?.name ?? '—'}`,
      `Montant : ${r.amount != null ? formatXOF(r.amount) : '—'}`,
      `Moyen : ${r.method_label || '—'}`,
      `Payé le : ${fmt(r.declared_at)}`,
      r.status === 'confirmed' ? `Reçu confirmé le : ${fmt(r.confirmed_at)}` : 'En attente de confirmation du prestataire',
      '',
      r.note,
    ];
    void Share.share({ message: lines.join('\n') });
  };

  const confirmed = r?.status === 'confirmed';

  return (
    <AppLayout title="Reçu" showBack>
      {loading ? (
        <Loader />
      ) : !r ? (
        <EmptyState icon="receipt-outline" title="Reçu indisponible" text={error ?? undefined} />
      ) : (
        <>
          <View style={[styles.ticket, shadowSoft]}>
            <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.top}>
              <View style={styles.brand}>
                <BrandMark size={30} />
                <Text style={styles.brandText}>Kliq</Text>
                <Text style={styles.number}>{r.number}</Text>
              </View>
              <Text style={styles.amount}>{r.amount != null ? formatXOF(r.amount) : '—'}</Text>
              <View style={[styles.state, confirmed ? styles.stateOk : styles.stateWait]}>
                <Ionicons name={confirmed ? 'checkmark-circle' : 'time'} size={16} color={confirmed ? '#15803D' : '#C2410C'} />
                <Text style={[styles.stateText, { color: confirmed ? '#15803D' : '#C2410C' }]}>
                  {confirmed ? 'Paiement confirmé' : 'En attente de confirmation'}
                </Text>
              </View>
            </LinearGradient>

            <View style={styles.body}>
              <Row label="Mission" value={r.mission.title} />
              {r.mission.category ? <Row label="Catégorie" value={r.mission.category} /> : null}
              <Row label="Client" value={r.client?.name ?? '—'} />
              <Row label="Prestataire" value={r.provider?.name ?? '—'} />
              <Row label="Moyen de paiement" value={r.method_label || '—'} />
              <Row label="Payé le" value={fmt(r.declared_at)} />
              <Row label="Reçu confirmé le" value={fmt(r.confirmed_at)} last />
              <Text style={styles.note}>{r.note}</Text>
            </View>
          </View>

          <Pressable onPress={share} style={({ pressed }) => [styles.share, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
            <Ionicons name="share-social" size={20} color="#fff" />
            <Text style={styles.shareText}>Partager le reçu</Text>
          </Pressable>
        </>
      )}
    </AppLayout>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { backgroundColor: colors.surface, borderRadius: 24, overflow: 'hidden' },
  top: { padding: 20, gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { color: '#fff', fontSize: 18, fontWeight: '800', flex: 1 },
  number: { color: '#C9D3EA', fontSize: 12, fontWeight: '700' },
  amount: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  stateOk: { backgroundColor: '#E8F7EE' },
  stateWait: { backgroundColor: '#FFF1E6' },
  stateText: { fontSize: 12, fontWeight: '800' },
  body: { padding: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 11 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#EEF0F5', borderStyle: 'dashed' },
  label: { fontSize: 13, color: '#5B6785' },
  value: { fontSize: 14, color: colors.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  note: { fontSize: 12, color: '#5B6785', marginTop: 12, lineHeight: 17 },
  share: {
    marginTop: 16,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  shareText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});

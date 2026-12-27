import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DIRECT_PAYMENT_METHODS, type DirectPaymentMethod } from '../api/paymentMode';
import { colors } from '../constants/theme';

interface Props {
  /** Action principale : déclarer le paiement (client) ou confirmer la réception (prestataire). */
  primary?: 'declare' | 'confirm' | null;
  /** Texte d'état quand il n'y a plus rien à faire côté paiement. */
  status?: string | null;
  loading?: boolean;
  onDeclare?: (method: DirectPaymentMethod) => void;
  onConfirm?: () => void;
  onReport?: (() => void) | null;
  /** Ouvre le reçu quand un paiement a été déclaré. */
  onReceipt?: (() => void) | null;
}

/**
 * Barre d'action collée en bas de la page de détail.
 * Elle remplace la barre d'onglets sur cette page.
 */
export function MissionActionBar({ primary, status, loading, onDeclare, onConfirm, onReport, onReceipt }: Props) {
  const insets = useSafeAreaInsets();
  const [choosing, setChoosing] = useState(false);

  if (!primary && !status && !onReport && !onReceipt) return null;

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
      {choosing && primary === 'declare' ? (
        <>
          <Text style={styles.ask}>Comment avez-vous payé ?</Text>
          <View style={styles.methods}>
            {DIRECT_PAYMENT_METHODS.map((m) => (
              <Pressable
                key={m.value}
                style={({ pressed }) => [styles.method, pressed && styles.pressed]}
                onPress={() => {
                  setChoosing(false);
                  onDeclare?.(m.value);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.methodText}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => setChoosing(false)} style={styles.cancel} accessibilityRole="button">
            <Text style={styles.cancelText}>Annuler</Text>
          </Pressable>
        </>
      ) : (
        <>
          {primary ? (
            <Pressable
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
              disabled={loading}
              onPress={() => (primary === 'declare' ? setChoosing(true) : onConfirm?.())}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={20} color="#fff" />
                  <Text style={styles.primaryText}>
                    {primary === 'declare' ? "J'ai payé le prestataire" : "J'ai reçu le paiement"}
                  </Text>
                </>
              )}
            </Pressable>
          ) : status ? (
            <View style={styles.status}>
              <Ionicons name="time-outline" size={18} color="#15803D" />
              <Text style={styles.statusText}>{status}</Text>
            </View>
          ) : null}
          {onReport || onReceipt ? (
            <View style={styles.secondaryRow}>
              {onReceipt ? (
                <Pressable
                  style={({ pressed }) => [styles.receipt, pressed && styles.pressed]}
                  onPress={onReceipt}
                  accessibilityRole="button"
                >
                  <Ionicons name="receipt-outline" size={16} color={colors.text} />
                  <Text style={styles.receiptText}>Voir le reçu</Text>
                </Pressable>
              ) : null}
              {onReport ? (
                <Pressable
                  style={({ pressed }) => [styles.report, pressed && styles.pressed]}
                  onPress={onReport}
                  accessibilityRole="button"
                >
                  <Ionicons name="flag-outline" size={16} color="#B42318" />
                  <Text style={styles.reportText}>Signaler</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 14,
    paddingHorizontal: 20,
    gap: 10,
    shadowColor: '#0B1B3F',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -8 },
    elevation: 16,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  primary: {
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  status: {
    minHeight: 52,
    borderRadius: 18,
    backgroundColor: '#E8F7EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  statusText: { color: '#15803D', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  receipt: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F4F6FB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  receiptText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  report: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FDECEC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  reportText: { color: '#B42318', fontSize: 14, fontWeight: '700' },
  ask: { fontSize: 15, fontWeight: '800', color: colors.text },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  method: {
    width: '48.5%',
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodText: { color: '#1D4FD6', fontSize: 14, fontWeight: '700' },
  cancel: { alignItems: 'center', paddingVertical: 6 },
  cancelText: { color: '#3D4866', fontSize: 14, fontWeight: '600' },
});

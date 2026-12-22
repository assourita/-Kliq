import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Badge « Vérifié » : identité validée, au moins 3 missions terminées, note ≥ 4
 * et aucune sanction sur 90 jours. Calculé par le serveur (champ verified_badge).
 */
export function VerifiedBadge({ show, compact = false }: { show?: boolean | null; compact?: boolean }) {
  if (!show) return null;
  return (
    <View style={[styles.badge, compact && styles.compact]} accessibilityLabel="Badge Vérifié">
      <Ionicons name="ribbon" size={13} color="#C98A00" />
      {compact ? null : <Text style={styles.text}>Vérifié</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingLeft: 5,
    paddingRight: 8,
    borderRadius: 999,
    backgroundColor: '#FEF6E0',
    borderWidth: 1,
    borderColor: '#F5D78A',
  },
  compact: { paddingRight: 5 },
  text: { fontSize: 11, fontWeight: '700', color: '#8A5A00' },
});

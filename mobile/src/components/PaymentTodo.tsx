import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatXOF } from '../constants/africa';
import { colors } from '../constants/theme';
import type { Mission } from '../types';

/**
 * « À faire maintenant » (paiement direct) :
 * - client : travail terminé, paiement pas encore déclaré ;
 * - prestataire : le client dit avoir payé, à confirmer.
 */
export function PaymentTodo({ missions, side }: { missions: Mission[]; side: 'client' | 'provider' }) {
  const todo = missions.filter((m) => {
    if (!m.provider || !['submitted', 'completed'].includes(m.status)) return false;
    const st = m.direct_payment_status ?? 'none';
    return side === 'client' ? st === 'none' && m.status === 'completed' : st === 'declared';
  });
  if (todo.length === 0) return null;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title}>À faire maintenant</Text>
        <Text style={styles.count}>
          {todo.length} action{todo.length > 1 ? 's' : ''}
        </Text>
      </View>
      {todo.slice(0, 3).map((m) => {
        const who =
          side === 'client'
            ? `${m.provider?.first_name ?? 'Le prestataire'} a terminé`
            : `${m.client?.first_name ?? 'Le client'} dit vous avoir payé`;
        const amount = formatXOF(Number(m.final_price ?? m.budget ?? 0));
        return (
          <Pressable
            key={m.id}
            onPress={() => router.push(`/mission/${m.id}` as never)}
            style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }] }]}
            accessibilityRole="button"
          >
            <View style={styles.icon}>
              <Ionicons name="card-outline" size={22} color="#C2410C" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {side === 'client' ? 'Confirmez votre paiement' : 'Confirmez la réception'}
              </Text>
              <Text style={styles.cardText} numberOfLines={2}>
                {m.title} · {who} · {amount}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#5B6785" />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginBottom: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  count: { fontSize: 13, fontWeight: '700', color: '#C2410C' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.surface,
    shadowColor: '#0B1B3F',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFF1E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardText: { fontSize: 13, color: '#5B6785', marginTop: 2 },
});

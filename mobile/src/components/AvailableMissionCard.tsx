import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { formatXOF } from '../constants/africa';
import { categoryVisual } from '../constants/categoryVisuals';
import { colors, gradients, shadowSoft, spacing } from '../constants/theme';
import { MissionThumb } from './premium';
import type { Mission } from '../types';

function formatDateTime(d?: string) {
  if (!d) return null;
  try {
    return new Date(d).toLocaleString('fr-FR', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return null;
  }
}

/** Carte mission disponible — postuler depuis la page détail uniquement. */
export function AvailableMissionCard({ mission }: { mission: Mission }) {
  const category = mission.category?.name || mission.category_name;
  const deposit = mission.required_deposit ?? mission.deposit_amount ?? 0;
  const client = mission.client;
  const visual = categoryVisual(category, mission.title);
  const goDetail = () => router.push(`/mission/${mission.id}`);
  const when = formatDateTime(mission.deadline);

  return (
    <Pressable style={({ pressed }) => [styles.card, shadowSoft, pressed && { opacity: 0.9 }]} onPress={goDetail}>
      <View style={styles.head}>
        <MissionThumb category={category} title={mission.title} size={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.pills}>
            {category ? (
              <View style={[styles.categoryPill, { backgroundColor: visual.bg }]}>
                <Text style={[styles.categoryText, { color: visual.tint }]} numberOfLines={1}>{category}</Text>
              </View>
            ) : null}
            {mission.is_applied ? (
              <View style={styles.appliedPill}>
                <Ionicons name="checkmark-circle" size={11} color="#15803D" />
                <Text style={styles.appliedText}>Postulé</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.title} numberOfLines={2}>{mission.title}</Text>
          <Text style={styles.budget}>{formatXOF(mission.budget)}</Text>
        </View>
      </View>

      {(mission.pickup_address || mission.delivery_address) && (
        <View style={styles.route}>
          {mission.pickup_address ? (
            <View style={styles.routeRow}>
              <View style={[styles.dot, { backgroundColor: '#A78BFA' }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.routeLabel}>DÉPART</Text>
                <Text style={styles.routeAddr} numberOfLines={1}>{mission.pickup_address}</Text>
              </View>
            </View>
          ) : null}
          {mission.delivery_address ? (
            <View style={[styles.routeRow, mission.pickup_address ? { marginTop: 8 } : null]}>
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.routeLabel}>ARRIVÉE</Text>
                <Text style={styles.routeAddr} numberOfLines={1}>{mission.delivery_address}</Text>
              </View>
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.metaRow}>
        {when ? (
          <View style={styles.meta}>
            <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
            <Text style={styles.metaText}>{when}</Text>
          </View>
        ) : null}
        {mission.distance_km != null ? (
          <View style={styles.meta}>
            <Ionicons name="navigate-outline" size={13} color={colors.textMuted} />
            <Text style={styles.metaText}>{mission.distance_km.toFixed(1)} km</Text>
          </View>
        ) : null}
        {mission.is_boosted ? (
          <View style={styles.depositBadge}>
            <Ionicons name="trending-up" size={11} color="#92400E" />
            <Text style={[styles.depositText, { color: '#92400E' }]}>Mise en avant</Text>
          </View>
        ) : null}
        {deposit > 0 ? (
          <View style={styles.depositBadge}>
            <Ionicons name="shield-checkmark" size={11} color="#C2410C" />
            <Text style={styles.depositText}>Caution {formatXOF(deposit)}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        {client ? (
          <View style={styles.clientRow}>
            <View style={styles.clientAvatar}>
              <Text style={styles.clientInitials}>
                {(client.first_name?.[0] || '') + (client.last_name?.[0] || '')}
              </Text>
            </View>
            <Text style={styles.clientName} numberOfLines={1}>
              {client.first_name} {client.last_name}
            </Text>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
          <Text style={styles.ctaText}>{mission.is_applied ? 'Voir' : 'Postuler'}</Text>
          <Ionicons name="arrow-forward" size={13} color="#fff" />
        </LinearGradient>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.md,
  },
  head: { flexDirection: 'row', gap: 12, marginBottom: spacing.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  categoryPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, maxWidth: 170 },
  categoryText: { fontSize: 10.5, fontWeight: '800' },
  appliedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  appliedText: { color: '#15803D', fontSize: 10.5, fontWeight: '800' },
  title: { fontSize: 15.5, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  budget: { fontSize: 17, fontWeight: '800', color: colors.primary },
  route: { backgroundColor: '#F7F6FC', borderRadius: 16, padding: 10, marginBottom: spacing.sm },
  routeRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  routeLabel: { fontSize: 9.5, fontWeight: '800', color: colors.textMuted, letterSpacing: 0.6 },
  routeAddr: { fontSize: 13, color: colors.text, marginTop: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  depositBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  depositText: { fontSize: 10.5, fontWeight: '800', color: '#C2410C' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  clientAvatar: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  clientInitials: { color: colors.primary, fontWeight: '800', fontSize: 11 },
  clientName: { fontSize: 13, fontWeight: '600', color: colors.text, flexShrink: 1 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
});

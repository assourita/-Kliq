import { useDirectPayment } from '../api/paymentMode';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadowSoft, spacing, STATUS_META } from '../constants/theme';
import { formatXOF } from '../constants/africa';
import { mediaUrl } from '../constants/config';
import { Avatar, MissionThumb, type IconName } from './premium';
import type { Mission } from '../types';

const STEPS = ['Financée', 'Assignée', 'En cours', 'Validée'];

/** Nombre d'étapes atteintes sur le parcours client (0 à 4). */
function stepReached(status: string, before?: string | null): number {
  const s = status === 'disputed' && before ? before : status;
  switch (s) {
    case 'funded':
    case 'published':
      return 1;
    case 'accepted':
      return 2;
    case 'in_progress':
    case 'submitted':
      return 3;
    case 'completed':
      return 4;
    default:
      return 0;
  }
}

interface Escrow {
  icon: IconName;
  label: string;
  fg: string;
  bg: string;
}

function directState(m: Mission): Escrow {
  if (m.direct_payment_status === 'confirmed') {
    return { icon: 'checkmark-circle', label: 'Paiement confirmé', fg: '#15803D', bg: '#F0FDF4' };
  }
  if (m.direct_payment_status === 'declared') {
    return { icon: 'time-outline', label: 'Paiement déclaré', fg: '#4338CA', bg: colors.primarySoft };
  }
  if (['submitted', 'completed'].includes(m.status)) {
    return { icon: 'cash-outline', label: 'À payer au prestataire', fg: '#C2410C', bg: '#FFF7ED' };
  }
  if (m.status === 'disputed') return { icon: 'alert-circle-outline', label: 'Litige en cours', fg: '#B91C1C', bg: '#FEF2F2' };
  return { icon: 'hand-left-outline', label: 'Paiement direct à la fin', fg: colors.textMuted, bg: colors.surfaceAlt };
}

function escrowState(m: Mission, direct = false): Escrow {
  if (direct) return directState(m);
  switch (m.status) {
    case 'draft':
    case 'pending':
      return { icon: 'card-outline', label: 'Paiement à effectuer', fg: '#C2410C', bg: '#FFF7ED' };
    case 'completed':
      return { icon: 'checkmark-circle', label: 'Paiement versé', fg: '#15803D', bg: '#F0FDF4' };
    case 'disputed':
      return { icon: 'snow', label: 'Fonds gelés', fg: '#B91C1C', bg: '#FEF2F2' };
    case 'cancelled':
    case 'expired':
      return { icon: 'return-down-back', label: 'Fonds remboursés', fg: colors.textMuted, bg: colors.surfaceAlt };
    default:
      return { icon: 'lock-closed', label: 'Fonds en escrow', fg: '#4338CA', bg: colors.primarySoft };
  }
}

interface Next {
  text: string;
  cta?: string;
  onPress?: () => void;
  urgent?: boolean;
}

function nextStep(m: Mission, candidates: number): Next {
  const open = () => router.push(`/mission/${m.id}`);
  if (m.refund_pending) {
    return { text: 'Remboursement en cours de traitement', cta: 'Voir', onPress: open };
  }
  if (m.status === 'expired') {
    return { text: 'Expirée sans prestataire : fonds remboursés', cta: 'Voir', onPress: open };
  }
  if (m.cancel_request_status === 'pending') {
    return { text: 'Annulation demandée : en attente du prestataire', cta: 'Voir', onPress: open };
  }
  if (m.expiry_decision_pending || m.late_notified_at) {
    return {
      text: m.status === 'in_progress'
        ? 'Mission en retard : prolongez ou demandez l’annulation'
        : 'Échéance dépassée : une décision est requise',
      cta: 'Décider',
      onPress: open,
      urgent: true,
    };
  }
  switch (m.status) {
    case 'draft':
    case 'pending':
      return { text: 'Finalisez le paiement pour publier la mission', cta: 'Payer', onPress: open, urgent: true };
    case 'funded':
    case 'published':
      return candidates > 0
        ? {
            text: `${candidates} candidature${candidates > 1 ? 's' : ''} à examiner`,
            cta: 'Choisir',
            onPress: () => router.push({ pathname: '/applications', params: { missionId: m.id } }),
            urgent: true,
          }
        : { text: 'Recherche de prestataire en cours', cta: 'Attribuer', onPress: () => router.push({ pathname: '/providers', params: { missionId: m.id } }) };
    case 'accepted':
      return { text: 'Le prestataire prépare la mission', cta: 'Ouvrir', onPress: open };
    case 'in_progress':
      return { text: 'Mission en cours', cta: 'Suivre', onPress: () => router.push(`/tracking/${m.id}`) };
    case 'submitted':
      return { text: 'Preuves reçues : vérifiez et validez', cta: 'Valider', onPress: open, urgent: true };
    case 'completed':
      return {
        text: m.completed_at
          ? `Terminée le ${new Date(m.completed_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}`
          : 'Mission terminée',
        cta: m.rated ? undefined : 'Noter',
        onPress: m.rated ? undefined : open,
      };
    case 'disputed':
      return { text: 'Litige en cours de médiation', cta: 'Voir', onPress: () => router.push('/disputes') };
    default:
      return { text: '' };
  }
}

function shortDate(d?: string) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

/** Carte de mission pour la liste client : statut, escrow, avancement et prochaine action. */
export function ClientMissionCard({ mission }: { mission: Mission }) {
  const meta = STATUS_META[mission.status] || { label: mission.status, bg: colors.surfaceAlt, fg: colors.textMuted };
  const category = mission.category?.name || mission.category_name;
  const candidates = mission.pending_applications_count ?? mission.application_count ?? mission.applications_count ?? 0;
  const reached = stepReached(mission.status, mission.status_before_dispute);
  const stopped = ['cancelled', 'expired'].includes(mission.status);
  const escrow = escrowState(mission, useDirectPayment());
  const next = nextStep(mission, candidates);
  const amount = Number(mission.final_price ?? mission.budget ?? 0);
  const deadline = shortDate(mission.deadline);
  const late = !!mission.deadline
    && new Date(mission.deadline).getTime() < Date.now()
    && !['completed', 'cancelled', 'expired'].includes(mission.status);
  const place = mission.delivery_address || mission.pickup_address;
  const provider = mission.provider;
  const providerName = provider ? `${provider.first_name} ${provider.last_name}`.trim() : '';

  return (
    <Pressable
      onPress={() => router.push(`/mission/${mission.id}`)}
      style={({ pressed }) => [styles.card, shadowSoft, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <MissionThumb category={category} title={mission.title} size={56} />
        <View style={styles.headBody}>
          <Text style={styles.title} numberOfLines={2}>{mission.title}</Text>
          <View style={styles.metaLine}>
            {category ? <Text style={styles.category} numberOfLines={1}>{category}</Text> : null}
            {deadline ? (
              <>
                <Text style={styles.sep}>·</Text>
                <Ionicons name={late ? 'alert-circle' : 'calendar-outline'} size={12} color={late ? colors.danger : colors.textMuted} />
                <Text style={[styles.meta, late && { color: colors.danger, fontWeight: '700' }]}>{deadline}</Text>
              </>
            ) : null}
          </View>
          {place ? (
            <View style={styles.metaLine}>
              <Ionicons name="location-outline" size={12} color={colors.textMuted} />
              <Text style={styles.meta} numberOfLines={1}>{place}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.amountBox}>
          <Text style={styles.amount} numberOfLines={1}>{formatXOF(amount)}</Text>
          <View style={[styles.status, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusText, { color: meta.fg }]} numberOfLines={1}>{meta.label}</Text>
          </View>
        </View>
      </View>

      {stopped ? null : (
        <View style={styles.track}>
          {STEPS.map((label, i) => {
            const done = i < reached;
            const current = i === reached && reached < STEPS.length;
            return (
              <View key={label} style={styles.trackStep}>
                <View style={[styles.trackBar, done && styles.trackBarDone, current && styles.trackBarCurrent]} />
                <Text style={[styles.trackLabel, (done || current) && styles.trackLabelOn]} numberOfLines={1}>{label}</Text>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.infoRow}>
        <View style={[styles.escrow, { backgroundColor: escrow.bg }]}>
          <Ionicons name={escrow.icon} size={12} color={escrow.fg} />
          <Text style={[styles.escrowText, { color: escrow.fg }]}>{escrow.label}</Text>
        </View>
        {provider ? (
          <View style={styles.who}>
            <Avatar name={providerName} uri={mediaUrl(provider.profile_picture)} size={22} />
            <Text style={styles.whoText} numberOfLines={1}>{providerName}</Text>
          </View>
        ) : candidates > 0 ? (
          <View style={styles.who}>
            <Ionicons name="people" size={13} color={colors.primary} />
            <Text style={[styles.whoText, { color: colors.primary }]}>{candidates} candidat{candidates > 1 ? 's' : ''}</Text>
          </View>
        ) : null}
      </View>

      {next.text ? (
        <View style={[styles.next, next.urgent && styles.nextUrgent]}>
          <View style={[styles.nextDot, next.urgent && { backgroundColor: '#F97316' }]} />
          <Text style={[styles.nextText, next.urgent && { color: '#9A3412' }]} numberOfLines={1}>{next.text}</Text>
          {next.cta && next.onPress ? (
            <Pressable
              onPress={next.onPress}
              hitSlop={6}
              style={({ pressed }) => [styles.cta, next.urgent && styles.ctaUrgent, pressed && { opacity: 0.85 }]}
            >
              <Text style={[styles.ctaText, next.urgent && { color: '#fff' }]}>{next.cta}</Text>
              <Ionicons name="arrow-forward" size={12} color={next.urgent ? '#fff' : colors.primary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  pressed: { opacity: 0.92, transform: [{ scale: 0.995 }] },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headBody: { flex: 1, gap: 4, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.3, lineHeight: 19 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  category: { fontSize: 11.5, fontWeight: '800', color: colors.primary, flexShrink: 1 },
  sep: { fontSize: 11.5, color: colors.textMuted },
  meta: { fontSize: 11.5, color: colors.textMuted, flexShrink: 1 },
  amountBox: { alignItems: 'flex-end', gap: 6, maxWidth: 112 },
  amount: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  status: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10.5, fontWeight: '800' },

  track: { flexDirection: 'row', gap: 4, marginTop: 14 },
  trackStep: { flex: 1, gap: 5 },
  trackBar: { height: 4, borderRadius: 2, backgroundColor: '#E2E8F0' },
  trackBarDone: { backgroundColor: colors.primary },
  trackBarCurrent: { backgroundColor: '#B9B3FF' },
  trackLabel: { fontSize: 10, fontWeight: '700', color: '#A3A3B8' },
  trackLabelOn: { color: colors.text },

  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 },
  escrow: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  escrowText: { fontSize: 11, fontWeight: '800' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  whoText: { fontSize: 12, fontWeight: '700', color: colors.text, flexShrink: 1 },

  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  nextUrgent: {},
  nextDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  nextText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.text },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ctaUrgent: { backgroundColor: colors.primary },
  ctaText: { fontSize: 12, fontWeight: '800', color: colors.primary },
});

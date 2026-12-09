import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '../context/AuthContext';
import { submitProof } from '../api/missions';
import { sendLocation } from '../api/tracking';
import { ApiError } from '../api/client';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadowSoft, spacing, STATUS_META } from '../constants/theme';
import { formatXOF } from '../constants/africa';
import { MissionThumb } from './premium';
import type { Mission } from '../types';

function formatDate(d?: string) {
  if (!d) return null;
  try {
    return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return null;
  }
}

function formatTime(d?: string) {
  if (!d) return null;
  try {
    return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return null;
  }
}

function timeRemaining(deadline?: string, status?: string): { label: string; late: boolean } | null {
  if (!deadline) return null;
  if (status && ['completed', 'cancelled', 'expired', 'disputed'].includes(status)) {
    const labels: Record<string, string> = {
      completed: 'Terminée',
      cancelled: 'Annulée',
      expired: 'Expirée',
      disputed: 'Litige',
    };
    return { label: labels[status] || status, late: false };
  }
  const diff = new Date(deadline).getTime() - Date.now();
  if (Number.isNaN(diff)) return null;
  if (diff < 0) return { label: 'En retard', late: true };
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 24) return { label: `${hours}h restantes`, late: false };
  return { label: `${Math.floor(hours / 24)}j restants`, late: false };
}

function needsExpiryAttention(mission: Mission): boolean {
  if (['completed', 'cancelled', 'expired', 'disputed'].includes(mission.status)) return false;
  if (mission.status === 'expired') return true;
  if (mission.expiry_decision_pending) return true;
  if (!mission.deadline) return false;
  const overdue = new Date(mission.deadline).getTime() < Date.now();
  if (!overdue) return false;
  if (mission.status === 'accepted' && mission.provider) return true;
  if (mission.status === 'funded' && !mission.provider) return true;
  return false;
}

function expiryStripMessage(mission: Mission): string {
  if (mission.status === 'expired') return 'Mission expirée — fonds remboursés';
  if (mission.status === 'funded' && !mission.provider) return 'Échéance dépassée — remboursement';
  return 'Échéance dépassée — action requise';
}

export function MissionCard({
  mission,
  showActions = false,
  onChanged,
}: {
  mission: Mission;
  showActions?: boolean;
  onChanged?: () => void;
}) {
  const { activeRole } = useAuth();
  const isProvider = activeRole === 'provider';
  const [busy, setBusy] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);

  const meta = STATUS_META[mission.status] || { label: mission.status, bg: '#f3f4f6', fg: '#6b7280' };
  const category = mission.category?.name || mission.category_name;
  const candidates = mission.application_count ?? mission.applications_count ?? 0;
  const remaining = timeRemaining(mission.deadline, mission.status);
  const deadline = formatDate(mission.deadline);

  // Contrepartie : le client pour le prestataire, le prestataire pour le client.
  const counterparty = isProvider ? mission.client : mission.provider;
  const counterpartyRole = isProvider ? 'Client' : 'Prestataire assigné';

  const showProgress = mission.status === 'in_progress';
  const progress = Math.max(0, Math.min(100, mission.progress ?? 0));
  const providerActions = showActions && isProvider;

  const goDetail = () => router.push(`/mission/${mission.id}`);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      Alert.alert('Succès', label);
      onChanged?.();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
    } finally {
      setBusy(false);
    }
  };

  const updatePosition = async () => {
    setGpsBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('GPS', 'Permission de localisation refusée');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      await sendLocation(mission.id, pos.coords.latitude, pos.coords.longitude);
      Alert.alert('OK', 'Position envoyée au client');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'GPS impossible');
    } finally {
      setGpsBusy(false);
    }
  };

  const confirmComplete = () =>
    Alert.alert('Marquer comme terminée', 'Soumettre la mission au client pour validation ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        onPress: async () => {
          setBusy(true);
          try {
            await submitProof(mission.id);
            Alert.alert('Succès', 'Mission soumise au client');
            onChanged?.();
          } catch (e) {
            const msg = e instanceof ApiError ? e.message : 'Action impossible';
            if (/preuve/i.test(msg)) {
              Alert.alert('Preuves requises', 'Ajoutez au moins une preuve avant de soumettre.', [
                { text: 'Plus tard', style: 'cancel' },
                { text: 'Ajouter des preuves', onPress: goDetail },
              ]);
            } else {
              Alert.alert('Erreur', msg);
            }
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const handleDeposit = () => {
    router.push(`/mission/deposit/${mission.id}`);
  };

  const depositDeadline = formatTime(mission.deposit_deadline);
  const place = mission.delivery_address || mission.pickup_address;
  const counterpartyName = counterparty ? `${counterparty.first_name || ''} ${counterparty.last_name || ''}`.trim() : '';
  const needsDeposit = providerActions && mission.status === 'accepted' && !mission.deposit_paid;
  const reached = stepReached(mission.status, mission.status_before_dispute, isProvider);
  const steps = isProvider ? PROVIDER_STEPS : CLIENT_STEPS;
  const stopped = ['cancelled', 'expired'].includes(mission.status);

  return (
    <View style={[styles.card, shadowSoft]}>
      <Pressable onPress={goDetail} style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
        <View style={styles.head}>
          <MissionThumb category={category} title={mission.title} size={56} />
          <View style={styles.headBody}>
            <Text style={styles.title} numberOfLines={2}>{mission.title}</Text>
            <View style={styles.metaLine}>
              {category ? <Text style={styles.category} numberOfLines={1}>{category}</Text> : null}
              {remaining ? (
                <>
                  {category ? <Text style={styles.sep}>·</Text> : null}
                  <Ionicons
                    name={remaining.late ? 'alert-circle' : 'time-outline'}
                    size={12}
                    color={remaining.late ? colors.danger : colors.textMuted}
                  />
                  <Text style={[styles.meta, remaining.late && styles.metaLate]}>{remaining.label}</Text>
                </>
              ) : deadline ? (
                <>
                  {category ? <Text style={styles.sep}>·</Text> : null}
                  <Text style={styles.meta}>{deadline}</Text>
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
            <Text style={styles.amount} numberOfLines={1}>{formatXOF(mission.final_price ?? mission.budget)}</Text>
            <View style={[styles.badge, { backgroundColor: meta.bg }]}>
              <Text style={[styles.badgeText, { color: meta.fg }]} numberOfLines={1}>{meta.label}</Text>
            </View>
          </View>
        </View>

        {stopped ? null : (
          <View style={styles.track}>
            {steps.map((label, i) => {
              const done = i < reached;
              const current = i === reached && reached < steps.length;
              return (
                <View key={label} style={styles.trackStep}>
                  <View style={[styles.trackBar, done && styles.trackBarDone, current && styles.trackBarCurrent]} />
                  <Text style={[styles.trackLabel, (done || current) && styles.trackLabelOn]} numberOfLines={1}>{label}</Text>
                </View>
              );
            })}
          </View>
        )}

        {showProgress ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>Progression</Text>
              <Text style={styles.progressPct}>{progress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </View>
        ) : null}

        <View style={styles.infoRow}>
          {mission.deposit_required && mission.required_deposit ? (
            <View style={[styles.chip, mission.deposit_paid ? styles.chipOk : styles.chipWarn]}>
              <Ionicons
                name={mission.deposit_paid ? 'shield-checkmark' : 'shield-outline'}
                size={12}
                color={mission.deposit_paid ? '#15803D' : '#C2410C'}
              />
              <Text style={[styles.chipText, { color: mission.deposit_paid ? '#15803D' : '#C2410C' }]}>
                Caution {formatXOF(mission.required_deposit)}{mission.deposit_paid ? ' payée' : ''}
              </Text>
            </View>
          ) : (mission.requirement_labels || []).length > 0 ? (
            <View style={styles.chip}>
              <Ionicons name="checkmark-circle-outline" size={12} color={colors.primary} />
              <Text style={[styles.chipText, { color: colors.primary }]} numberOfLines={1}>
                {(mission.requirement_labels || []).slice(0, 2).join(' · ')}
              </Text>
            </View>
          ) : candidates > 0 && !counterparty ? (
            <View style={styles.chip}>
              <Ionicons name="people" size={12} color={colors.primary} />
              <Text style={[styles.chipText, { color: colors.primary }]}>{candidates} candidat{candidates > 1 ? 's' : ''}</Text>
            </View>
          ) : <View />}

          {counterparty ? (
            <View style={styles.who}>
              <View style={styles.whoAvatar}>
                <Text style={styles.whoInitials}>
                  {(counterparty.first_name?.[0] || '') + (counterparty.last_name?.[0] || '')}
                </Text>
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.whoName} numberOfLines={1}>{counterpartyName}</Text>
                <Text style={styles.whoRole}>{counterpartyRole}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </Pressable>

      {!isProvider && needsExpiryAttention(mission) ? (
        <Pressable style={styles.alert} onPress={goDetail}>
          <Ionicons name="warning" size={15} color="#C2410C" />
          <Text style={styles.alertText}>{expiryStripMessage(mission)}</Text>
          <Text style={styles.alertLink}>Voir</Text>
        </Pressable>
      ) : null}

      {needsDeposit ? (
        <View style={styles.alert}>
          <Ionicons name="time" size={15} color="#C2410C" />
          <Text style={styles.alertText} numberOfLines={2}>
            Caution de {mission.required_deposit ? formatXOF(mission.required_deposit) : 'garantie'} requise
            {depositDeadline ? ` avant ${depositDeadline}` : ''} pour démarrer.
          </Text>
        </View>
      ) : null}

      {providerActions && ['accepted', 'in_progress', 'submitted'].includes(mission.status) ? (
        <View style={styles.actions}>
          {needsDeposit ? (
            <ActionBtn label={busy ? '…' : 'Déposer la caution'} icon="shield-checkmark" primary onPress={handleDeposit} disabled={busy} />
          ) : null}
          {mission.status === 'accepted' && mission.deposit_paid ? (
            <ActionBtn label="Ouvrir la mission" icon="arrow-forward" primary onPress={goDetail} />
          ) : null}
          {mission.status === 'in_progress' ? (
            <>
              <ActionBtn label={gpsBusy ? '…' : 'Position'} icon="navigate" onPress={updatePosition} disabled={gpsBusy} />
              <ActionBtn label="Preuves" icon="camera" onPress={goDetail} />
              <ActionBtn label="Terminer" icon="checkmark-done" primary onPress={confirmComplete} disabled={busy} />
            </>
          ) : null}
          {mission.status === 'submitted' ? (
            <View style={styles.waiting}>
              <View style={styles.waitingDot} />
              <Text style={styles.waitingText}>Preuves envoyées : en attente de validation du client</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const CLIENT_STEPS = ['Financée', 'Assignée', 'En cours', 'Validée'];
const PROVIDER_STEPS = ['Acceptée', 'En cours', 'Soumise', 'Payée'];

function stepReached(status: string, before: string | null | undefined, provider: boolean): number {
  const s = status === 'disputed' && before ? before : status;
  if (provider) {
    switch (s) {
      case 'accepted': return 1;
      case 'in_progress': return 2;
      case 'submitted': return 3;
      case 'completed': return 4;
      default: return 0;
    }
  }
  switch (s) {
    case 'funded':
    case 'published': return 1;
    case 'accepted': return 2;
    case 'in_progress':
    case 'submitted': return 3;
    case 'completed': return 4;
    default: return 0;
  }
}

function ActionBtn({
  label,
  icon,
  onPress,
  primary,
  disabled,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actBtn,
        primary && styles.actBtnPrimary,
        disabled && { opacity: 0.6 },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      <Ionicons name={icon} size={14} color={primary ? '#fff' : colors.primary} />
      <Text style={[styles.actBtnText, primary && { color: '#fff' }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headBody: { flex: 1, gap: 4, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.3, lineHeight: 19 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  category: { fontSize: 11.5, fontWeight: '800', color: colors.primary, flexShrink: 1 },
  sep: { fontSize: 11.5, color: colors.textMuted },
  meta: { fontSize: 11.5, color: colors.textMuted, flexShrink: 1 },
  metaLate: { color: colors.danger, fontWeight: '700' },
  amountBox: { alignItems: 'flex-end', gap: 6, maxWidth: 112 },
  amount: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },

  track: { flexDirection: 'row', gap: 4, marginTop: 14 },
  trackStep: { flex: 1, gap: 5 },
  trackBar: { height: 4, borderRadius: 2, backgroundColor: '#E2E8F0' },
  trackBarDone: { backgroundColor: colors.primary },
  trackBarCurrent: { backgroundColor: '#B9B3FF' },
  trackLabel: { fontSize: 10, fontWeight: '700', color: '#A3A3B8' },
  trackLabelOn: { color: colors.text },

  progressWrap: { marginTop: 12 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  progressLabel: { fontSize: 11.5, color: colors.textMuted, fontWeight: '700' },
  progressPct: { fontSize: 11.5, color: colors.primary, fontWeight: '800' },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },

  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: colors.primarySoft,
    flexShrink: 1,
  },
  chipOk: { backgroundColor: '#F0FDF4' },
  chipWarn: { backgroundColor: '#FFF7ED' },
  chipText: { fontSize: 11, fontWeight: '800', flexShrink: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, maxWidth: '55%' },
  whoAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whoInitials: { color: colors.primary, fontWeight: '800', fontSize: 10.5 },
  whoName: { fontSize: 12, fontWeight: '800', color: colors.text },
  whoRole: { fontSize: 10.5, color: colors.textMuted },

  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  alertText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#9A3412' },
  alertLink: { fontSize: 12, fontWeight: '800', color: colors.primary },

  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  actBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  actBtnPrimary: { backgroundColor: colors.primary },
  actBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.primary },
  waiting: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  waitingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.info },
  waitingText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.text },
});

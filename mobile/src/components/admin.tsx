/**
 * Petites briques partagées par les écrans de la console admin.
 */
import { ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../constants/theme';
import type { IconName, Tone } from './premium';

/** Confirmation qui marche aussi en version navigateur. */
export function confirmAction(title: string, message: string, confirmLabel = 'Confirmer', danger = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    return Promise.resolve(typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : false);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: danger ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

/** Message bref (succès ou erreur), aussi en version navigateur. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (typeof window !== 'undefined') window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function errorMessage(e: unknown, fallback = 'Action impossible'): string {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
    return (e as { message: string }).message || fallback;
  }
  return fallback;
}

/** Ligne libellé / valeur dans un panneau de détail. */
export function KeyValue({ label, value, last }: { label: string; value?: ReactNode; last?: boolean }) {
  return (
    <View style={[styles.kv, !last && styles.kvBorder]}>
      <Text style={styles.kvLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' || value == null ? (
        <Text style={styles.kvValue} numberOfLines={3}>{value === null || value === undefined || value === '' ? '—' : String(value)}</Text>
      ) : (
        <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{value}</View>
      )}
    </View>
  );
}

/** Interrupteur avec libellé et aide. */
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  disabled,
  last,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.kv, !last && styles.kvBorder]}>
      <View style={{ flex: 1, paddingRight: spacing.sm }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {hint ? <Text style={styles.toggleHint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: '#CBD5E1', true: colors.primary }}
        thumbColor="#fff"
      />
    </View>
  );
}

/** Rangée de boutons d'action (s'enroule sur plusieurs lignes). */
export function ActionRow({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const TONE_COLORS: Record<Tone, string> = {
  success: '#15803D',
  warning: '#C2410C',
  danger: '#B91C1C',
  info: '#1E40AF',
  violet: '#4338CA',
  neutral: colors.textMuted,
};

/** Tuile chiffre clé cliquable (tableau de bord). */
export function MetricTile({
  icon,
  value,
  label,
  tone = 'info',
  onPress,
}: {
  icon: IconName;
  value: string | number;
  label: string;
  tone?: Tone;
  onPress?: () => void;
}) {
  const fg = TONE_COLORS[tone];
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
      <View style={[styles.tileIcon, { backgroundColor: `${fg}1A` }]}>
        <Ionicons name={icon} size={16} color={fg} />
      </View>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** Barre horizontale simple (répartitions). */
export function BarRow({ label, value, max, color = colors.primary, suffix }: { label: string; value: number; max: number; color?: string; suffix?: string }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <View style={styles.bar}>
      <View style={styles.barHead}>
        <Text style={styles.barLabel} numberOfLines={1}>{label}</Text>
        <Text style={styles.barValue}>{value}{suffix ?? ''}</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function FieldTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldTitle}>{children}</Text>;
}

export function shortDate(d?: string | null) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function personName(p?: { first_name?: string; last_name?: string; email?: string } | null) {
  if (!p) return '—';
  const n = `${p.first_name || ''} ${p.last_name || ''}`.trim();
  return n || p.email || '—';
}

const styles = StyleSheet.create({
  kv: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: spacing.sm,
  },
  kvBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  kvLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  kvValue: { fontSize: 13.5, color: colors.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  toggleLabel: { fontSize: 14, color: colors.text, fontWeight: '700' },
  toggleHint: { fontSize: 12, color: colors.textMuted, marginTop: 2, lineHeight: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.md },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    backgroundColor: '#F5F8FD',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    minHeight: 104,
  },
  tileIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  tileValue: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  tileLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600', marginTop: 2 },
  bar: { marginBottom: 12 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  barLabel: { fontSize: 13, color: colors.text, fontWeight: '600', flexShrink: 1 },
  barValue: { fontSize: 13, color: colors.text, fontWeight: '800' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#E2E8F3', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  fieldTitle: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted, marginBottom: 6, marginTop: 10 },
});

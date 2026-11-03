import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadowSoft, spacing } from '../constants/theme';

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

export function Loader() {
  return <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />;
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyBubble}>
        <Ionicons name="file-tray-outline" size={26} color={colors.primary} />
      </View>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

export interface ChipOption {
  id: string;
  label: string;
  color?: string;
}

export function ChipGroup({
  options,
  value,
  onChange,
}: {
  options: ChipOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View style={styles.chipGroup}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            style={[
              styles.chip,
              active && styles.chipActive,
              active && opt.color ? { borderColor: opt.color, backgroundColor: `${opt.color}18` } : null,
            ]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MultiChipGroup({
  options,
  values,
  onToggle,
}: {
  options: { id: string; label: string }[];
  values: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <View style={styles.chipGroup}>
      {options.map((opt) => {
        const active = values.includes(opt.id);
        return (
          <Pressable
            key={opt.id}
            onPress={() => onToggle(opt.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StarRating({
  value,
  onChange,
  size = 36,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
}) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Pressable key={star} onPress={() => onChange?.(star)} disabled={!onChange} hitSlop={6}>
          <Text style={[styles.star, { fontSize: size }, star <= value && styles.starFilled]}>
            {star <= value ? '★' : '☆'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, shadowSoft, style]}>{children}</View>;
}

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function Badge({ label, tone = 'default' }: { label: string; tone?: 'default' | 'success' | 'warning' | 'danger' | 'info' }) {
  return (
    <View style={[styles.badge, styles[`badge_${tone}`]]}>
      <Text style={[styles.badgeText, styles[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13.5,
    color: colors.textMuted,
    marginBottom: spacing.md,
    lineHeight: 19,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: spacing.sm,
  },
  badge_default: { backgroundColor: '#F1F0F7' },
  badge_success: { backgroundColor: '#DCFCE7' },
  badge_warning: { backgroundColor: '#FFEDD5' },
  badge_danger: { backgroundColor: '#FEE2E2' },
  badge_info: { backgroundColor: '#EDE9FE' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgeText_default: { color: '#6B7280' },
  badgeText_success: { color: '#15803D' },
  badgeText_warning: { color: '#C2410C' },
  badgeText_danger: { color: '#B91C1C' },
  badgeText_info: { color: '#6D28D9' },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 7,
    marginTop: spacing.sm,
  },
  empty: { paddingTop: 40, paddingBottom: 16, alignItems: 'center', gap: 10 },
  emptyBubble: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center', paddingHorizontal: 24, lineHeight: 19 },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#ECEAF5',
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  chipText: { color: colors.textMuted, fontWeight: '700', fontSize: 13 },
  chipTextActive: { color: colors.primary },
  stars: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  star: { color: '#d1d5db' },
  starFilled: { color: '#f59e0b' },
});

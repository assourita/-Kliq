import { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients, shadowSoft, spacing } from '../../constants/theme';
import { BrandMark } from '../BrandMark';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Écrans d'authentification : en-tête dégradé violet + carte formulaire. */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}
        >
          <View style={[styles.orb, styles.orbA]} />
          <View style={[styles.orb, styles.orbB]} />

          <View style={styles.brandRow}>
            <BrandMark size={48} />
            <View>
              <Text style={styles.logoText}>BlockTask</Text>
              <Text style={styles.tagline}>Des tâches. De la confiance.</Text>
            </View>
          </View>

          <Text style={styles.brandTitle}>{title}</Text>
          {subtitle ? <Text style={styles.brandSubtitle}>{subtitle}</Text> : null}

          <View style={styles.trustRow}>
            <TrustPill icon="shield-checkmark" label="Paiement sécurisé" />
            <TrustPill icon="lock-closed" label="Séquestre" />
            <TrustPill icon="star" label="Réputation" />
          </View>
        </LinearGradient>

        <View style={[styles.card, shadowSoft]}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TrustPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.trustPill}>
      <Ionicons name={icon} size={11} color="#fff" />
      <Text style={styles.trustText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 64,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  orbA: { width: 240, height: 240, top: -90, right: -80 },
  orbB: { width: 160, height: 160, bottom: -70, left: -50, backgroundColor: 'rgba(255,255,255,0.06)' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.lg },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: -0.6 },
  tagline: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, marginTop: 1 },
  brandTitle: { fontSize: 26, fontWeight: '800', color: '#fff', letterSpacing: -0.6 },
  brandSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 6, lineHeight: 20 },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.md },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  trustText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: spacing.lg,
    marginHorizontal: spacing.md,
    marginTop: -40,
  },
});

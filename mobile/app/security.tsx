import { useDirectPayment } from '../src/api/paymentMode';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader, SoftCard } from '../src/components/widgets';
import {
  LEGAL_STUB_NOTICE,
  PRIVACY_SUMMARY,
  SECURITY_TIPS,
  securityTipsFor,
  SUPPORT_CONTACT,
} from '../src/constants/helpContent';
import { colors, radius, spacing } from '../src/constants/theme';

export default function SecurityScreen() {
  const directPayment = useDirectPayment();
  return (
    <AppLayout>
      <PageHeader
        title="Sécurité & confidentialité"
        subtitle="Protégez votre compte et vos paiements"
      />

      <SoftCard>
        <Text style={styles.sectionTitle}>Conseils de sécurité</Text>
        {securityTipsFor(directPayment).map((tip) => (
          <View key={tip} style={styles.tipRow}>
            <Ionicons name="checkmark-circle" size={18} color={colors.primary} style={{ marginTop: 2 }} />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </SoftCard>

      <SoftCard>
        <Text style={styles.sectionTitle}>Actions recommandées</Text>
        <ActionRow
          icon="shield-checkmark-outline"
          title="Vérification d’identité (KYC)"
          subtitle="Téléphone et pièce d’identité"
          onPress={() => router.push('/kyc')}
        />
        <ActionRow
          icon="lock-closed-outline"
          title="Mot de passe & 2FA"
          subtitle="Onglet Sécurité de mon profil"
          onPress={() => router.push('/(tabs)/profile')}
        />
        <ActionRow
          icon="call-outline"
          title="Vérifier mon téléphone"
          subtitle="Sécurise les retraits Mobile Money"
          onPress={() => router.push('/verify-phone')}
        />
      </SoftCard>

      <SoftCard>
        <Text style={styles.sectionTitle}>Confidentialité</Text>
        <Text style={styles.body}>{PRIVACY_SUMMARY}</Text>
        <ActionRow
          icon="document-text-outline"
          title="Politique de confidentialité"
          subtitle="Version provisoire"
          onPress={() => router.push('/privacy')}
        />
        <ActionRow
          icon="reader-outline"
          title="Conditions d’utilisation"
          subtitle="Version provisoire"
          onPress={() => router.push('/terms')}
        />
        <ActionRow
          icon="trash-outline"
          title="Supprimer mon compte"
          subtitle="Efface vos données personnelles"
          onPress={() => router.push('/delete-account')}
        />
        <Text style={styles.notice}>{LEGAL_STUB_NOTICE}</Text>
      </SoftCard>

      <SoftCard>
        <Text style={styles.sectionTitle}>Besoin d’aide ?</Text>
        <Pressable
          style={styles.linkBtn}
          onPress={() => router.push('/help')}
          accessibilityRole="link"
        >
          <Ionicons name="help-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.linkBtnText}>Centre d’aide & support</Text>
        </Pressable>
        <Pressable
          style={styles.linkBtn}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_CONTACT.email}`)}
          accessibilityRole="link"
        >
          <Ionicons name="mail-outline" size={18} color={colors.primary} />
          <Text style={styles.linkBtnText}>{SUPPORT_CONTACT.email}</Text>
        </Pressable>
      </SoftCard>
    </AppLayout>
  );
}

function ActionRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.actionRow} onPress={onPress} accessibilityRole="button">
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  tipRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  tipText: { flex: 1, fontSize: 13.5, color: colors.text, lineHeight: 20 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    minHeight: 56,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  actionSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  body: { fontSize: 13.5, color: colors.textMuted, lineHeight: 20, marginBottom: 8 },
  notice: {
    marginTop: 10,
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  linkBtnText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});

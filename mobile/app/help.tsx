import { useDirectPayment } from '../src/api/paymentMode';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader, SoftCard } from '../src/components/widgets';
import { useAuth } from '../src/context/AuthContext';
import {
  DEMO_FAQ,
  FAQ_CATEGORIES,
  faqCategoriesFor,
  helpGuidesFor,
  HELP_GUIDES,
  SUPPORT_CONTACT,
  type FaqItem,
} from '../src/constants/helpContent';
import { colors, radius, spacing } from '../src/constants/theme';

export default function HelpScreen() {
  const directPayment = useDirectPayment();
  const { user, activeRole } = useAuth();
  const [openKey, setOpenKey] = useState<string | null>(null);

  const createHref = !user
    ? '/login'
    : activeRole === 'enterprise'
      ? '/create-mission'
      : activeRole === 'provider'
        ? '/(tabs)/available'
        : '/create-mission';

  const availableHref = '/(tabs)/available';
  const disputesHref = '/disputes';
  const profileHref = '/(tabs)/profile';

  const toggle = (key: string) => setOpenKey((k) => (k === key ? null : key));

  return (
    <AppLayout>
      <PageHeader
        title="Aide & Support"
        subtitle="Guides, questions fréquentes et contact — pour tous les âges"
      />

      <SoftCard>
        <Text style={styles.sectionTitle}>Raccourcis</Text>
        <View style={styles.quickGrid}>
          <QuickLink
            icon="add-circle-outline"
            label={activeRole === 'provider' ? 'Missions dispo' : 'Nouvelle mission'}
            onPress={() => router.push(createHref as never)}
          />
          {activeRole === 'provider' || activeRole === 'client' ? (
            <QuickLink
              icon="search-outline"
              label="Explorer"
              onPress={() =>
                router.push((activeRole === 'provider' ? availableHref : '/explore') as never)
              }
            />
          ) : null}
          <QuickLink
            icon="alert-circle-outline"
            label="Litiges"
            onPress={() => router.push(disputesHref as never)}
          />
          <QuickLink
            icon="person-circle-outline"
            label="Mon profil"
            onPress={() => router.push(profileHref as never)}
          />
        </View>
      </SoftCard>

      <SoftCard>
        <Text style={styles.sectionTitle}>Guides rapides</Text>
        {helpGuidesFor(directPayment).map((g) => (
          <View key={g.id} style={styles.guideRow}>
            <View style={styles.guideIcon}>
              <Ionicons name={g.icon} size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.guideTitle}>{g.title}</Text>
              <Text style={styles.guideBody}>{g.body}</Text>
            </View>
          </View>
        ))}
      </SoftCard>

      {faqCategoriesFor(directPayment).map((cat) => (
        <SoftCard key={cat.id}>
          <Text style={styles.sectionTitle}>{cat.title}</Text>
          {cat.items.map((item, idx) => (
            <FaqRow
              key={`${cat.id}-${idx}`}
              item={item}
              open={openKey === `${cat.id}-${idx}`}
              onToggle={() => toggle(`${cat.id}-${idx}`)}
            />
          ))}
        </SoftCard>
      ))}

      <SoftCard>
        <Text style={styles.sectionTitle}>Mode démo</Text>
        <FaqRow
          item={DEMO_FAQ}
          open={openKey === 'demo'}
          onToggle={() => toggle('demo')}
        />
      </SoftCard>

      <SoftCard>
        <Text style={styles.sectionTitle}>Nous contacter</Text>
        <Text style={styles.hours}>{SUPPORT_CONTACT.hours}</Text>
        <ContactRow
          label="Email"
          value={SUPPORT_CONTACT.email}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_CONTACT.email}`)}
        />
        <ContactRow
          label="Téléphone"
          value={SUPPORT_CONTACT.phoneDisplay}
          onPress={() => Linking.openURL(`tel:${SUPPORT_CONTACT.phoneTel}`)}
        />
        <ContactRow
          label="WhatsApp"
          value={SUPPORT_CONTACT.whatsappDisplay}
          onPress={() => Linking.openURL(SUPPORT_CONTACT.whatsappUrl)}
        />
        <Pressable
          style={styles.securityLink}
          onPress={() => router.push('/security')}
          accessibilityRole="link"
        >
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          <Text style={styles.securityLinkText}>Sécurité & confidentialité</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Pressable>
      </SoftCard>
    </AppLayout>
  );
}

function QuickLink({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.quickItem} onPress={onPress} accessibilityRole="button">
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

function FaqRow({
  item,
  open,
  onToggle,
}: {
  item: FaqItem;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      style={styles.faqRow}
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
    >
      <View style={styles.faqHead}>
        <Text style={styles.q}>{item.q}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </View>
      {open ? <Text style={styles.a}>{item.a}</Text> : null}
    </Pressable>
  );
}

function ContactRow({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.contactRow} onPress={onPress} accessibilityRole="link">
      <Text style={styles.contactLabel}>{label}</Text>
      <Text style={styles.contactText}>{value}</Text>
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
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickItem: {
    width: '47%',
    minHeight: 72,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(47,107,255,0.22)',
    backgroundColor: '#EEF3FF',
    padding: 12,
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: { fontSize: 13, fontWeight: '700', color: colors.primary },
  guideRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  guideIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  guideBody: { fontSize: 13, color: colors.textMuted, marginTop: 2, lineHeight: 18 },
  faqRow: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  faqHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  q: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.text, lineHeight: 20 },
  a: { fontSize: 13.5, color: colors.textMuted, marginTop: 8, lineHeight: 20 },
  hours: { fontSize: 12.5, color: colors.textMuted, marginBottom: 6 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    minHeight: 48,
  },
  contactLabel: { fontSize: 13, color: colors.textMuted },
  contactText: { fontSize: 14, color: colors.primary, fontWeight: '600' },
  securityLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
  },
  securityLinkText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.primary },
});

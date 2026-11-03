import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  getMyEnterpriseInvites,
  getMyEnterprises,
  type EnterpriseInvite,
  type ProviderEnterpriseMembership,
} from '../src/api/enterprise';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import { SecondaryButton } from '../src/components/buttons';
import { Avatar, EmptyState as PremiumEmpty, Panel, SoftButton, StatusPill } from '../src/components/premium';
import { colors, shadowSoft, spacing } from '../src/constants/theme';
import { useScreenLoad } from '../src/utils/useScreenLoad';
import { useAuth } from '../src/context/AuthContext';

export default function MyEnterprisesScreen() {
  const { activeRole } = useAuth();
  const [invites, setInvites] = useState<EnterpriseInvite[]>([]);
  const [memberships, setMemberships] = useState<ProviderEnterpriseMembership[]>([]);

  const load = useCallback(async () => {
    if (activeRole !== 'provider') return;
    const [pending, links] = await Promise.all([
      getMyEnterpriseInvites('pending').catch(() => [] as EnterpriseInvite[]),
      getMyEnterprises().catch(() => [] as ProviderEnterpriseMembership[]),
    ]);
    setInvites(pending);
    setMemberships(links.filter((m) => m.is_active));
  }, [activeRole]);

  const { loading, refreshing, refresh } = useScreenLoad(load, [load]);

  if (activeRole !== 'provider') {
    return (
      <AppLayout title="Mes entreprises" showBack>
        <Panel>
          <PremiumEmpty icon="business" title="Réservé aux prestataires" />
        </Panel>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Mes entreprises" showBack refreshing={refreshing} onRefresh={refresh}>
      <PageHeader
        title="Mes entreprises"
        subtitle="Les entreprises dont vous faites partie. Leurs missions apparaissent dans « Mes missions »."
      />

      {loading ? (
        <Loader />
      ) : (
        <>
          {invites.length > 0 ? (
            <Pressable
              onPress={() => router.push('/invitations')}
              style={({ pressed }) => [styles.inviteBanner, pressed && { opacity: 0.9 }]}
            >
              <View style={styles.inviteIcon}>
                <Ionicons name="mail-unread" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteTitle}>{invites.length} invitation{invites.length > 1 ? 's' : ''} en attente</Text>
                <Text style={styles.inviteText}>Ouvrez pour accepter ou refuser</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          ) : null}

          {memberships.length === 0 ? (
            <Panel>
              <PremiumEmpty
                icon="business"
                title="Aucune entreprise liée"
                text="Une entreprise peut vous inviter, ou vous pouvez répondre à ses appels à candidature."
                actionLabel="Voir les appels"
                onAction={() => router.push('/appels')}
              />
            </Panel>
          ) : (
            memberships.map((m) => {
              const logo = m.enterprise?.logo;
              return (
                <View key={m.id} style={[styles.card, shadowSoft]}>
                  <Pressable style={styles.cardHead} onPress={() => router.push(`/my-enterprise/${m.enterprise_id}`)}>
                    <Avatar name={m.enterprise_name} uri={logo} icon={logo ? undefined : 'business'} size={48} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.title} numberOfLines={1}>{m.enterprise_name}</Text>
                      <Text style={styles.meta}>
                        {m.position || m.role}
                        {m.hired_at
                          ? ` · depuis ${new Date(m.hired_at).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' })}`
                          : ''}
                      </Text>
                    </View>
                    <StatusPill label="Membre" tone="success" />
                  </Pressable>
                  <View style={styles.actions}>
                    <View style={{ flex: 1 }}>
                      <SoftButton label="Détail" icon="information-circle" onPress={() => router.push(`/my-enterprise/${m.enterprise_id}`)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SoftButton label="Mes salaires" icon="cash" onPress={() => router.push(`/my-enterprise/${m.enterprise_id}/salaires`)} />
                    </View>
                  </View>
                </View>
              );
            })
          )}

          <SecondaryButton label="Voir mes missions" onPress={() => router.push('/(tabs)/missions')} />
        </>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  inviteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.primarySoft,
    borderRadius: 20,
    padding: 14,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E4E0FA',
  },
  inviteIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  inviteText: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontWeight: '800', color: colors.text, fontSize: 15, letterSpacing: -0.2 },
  meta: { fontSize: 12, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: 12 },
});

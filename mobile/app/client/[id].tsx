import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getClientPublicProfile, type PublicClientProfile } from '../../src/api/profile';
import { Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  InfoBanner,
  Panel,
  SectionHeader,
  StatStrip,
  StatusPill,
} from '../../src/components/premium';
import { colors, spacing } from '../../src/constants/theme';

export default function ClientPublicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [profile, setProfile] = useState<PublicClientProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setProfile(await getClientPublicProfile(id));
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AppLayout showBack title="Client">
        <Loader />
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout showBack title="Client">
        <Panel>
          <PremiumEmpty icon="person" title="Profil introuvable" />
        </Panel>
      </AppLayout>
    );
  }

  const isEnterprise = profile.user_type === 'enterprise';
  const displayName = profile.enterprise_name || `${profile.first_name} ${profile.last_name}`.trim();
  const posted = profile.missions_posted ?? 0;
  const completed = profile.missions_completed ?? 0;
  const rate = posted > 0 ? Math.round((completed / posted) * 100) : 0;

  return (
    <AppLayout showBack title={isEnterprise ? 'Entreprise cliente' : 'Client'}>
      <Panel style={styles.head}>
        <Avatar name={displayName} icon={isEnterprise ? 'business' : undefined} size={72} />
        <Text style={styles.name}>{displayName}</Text>
        {isEnterprise && profile.enterprise_name ? (
          <Text style={styles.sub}>Représentée par {profile.first_name} {profile.last_name}</Text>
        ) : null}
        {profile.city ? (
          <View style={styles.cityRow}>
            <Ionicons name="location-outline" size={13} color={colors.textMuted} />
            <Text style={styles.sub}>{profile.city}{profile.country ? `, ${profile.country}` : ''}</Text>
          </View>
        ) : null}
        <View style={styles.badges}>
          {profile.identity_verified ? <StatusPill label="Identité vérifiée" tone="success" /> : <StatusPill label="Identité non vérifiée" tone="neutral" />}
          {isEnterprise ? <StatusPill label="Entreprise" tone="violet" /> : null}
        </View>
      </Panel>

      <StatStrip
        items={[
          { icon: 'briefcase', value: posted, label: 'Publiées' },
          { icon: 'checkmark-done', value: completed, label: 'Terminées' },
          { icon: 'trending-up', value: posted ? `${rate}%` : '—', label: 'Taux de réalisation' },
        ]}
      />

      {profile.bio ? (
        <>
          <SectionHeader title="À propos" />
          <Panel>
            <Text style={styles.bio}>{profile.bio}</Text>
          </Panel>
        </>
      ) : null}

      <InfoBanner
        icon="lock-closed"
        text="Les coordonnées complètes du client sont visibles une fois la mission démarrée. Le paiement est déjà sécurisé en escrow."
      />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', paddingVertical: spacing.lg, gap: 6 },
  name: { fontSize: 19, fontWeight: '800', color: colors.text, letterSpacing: -0.4, marginTop: 4, textAlign: 'center' },
  sub: { fontSize: 12.5, color: colors.textMuted, textAlign: 'center' },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 },
  bio: { color: colors.text, lineHeight: 21, fontSize: 13.5 },
});

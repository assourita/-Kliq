import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { getProviderPublicProfile, type PublicProviderProfile } from '../../src/api/profile';
import { REPUTATION_LEVEL_LABELS } from '../../src/api/reputation';
import { Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  GradientButton,
  Panel,
  ReputationCard,
  SectionHeader,
} from '../../src/components/premium';
import { colors, gradients, shadowHero, spacing } from '../../src/constants/theme';

export default function ProviderPublicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [profile, setProfile] = useState<PublicProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setProfile(await getProviderPublicProfile(id));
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
      <AppLayout showBack title="Prestataire">
        <Loader />
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout showBack title="Prestataire">
        <Panel>
          <PremiumEmpty icon="person" title="Profil introuvable" text="Ce prestataire n'est plus disponible." />
        </Panel>
      </AppLayout>
    );
  }

  const name = `${profile.first_name} ${profile.last_name}`.trim();
  const level = profile.level ? REPUTATION_LEVEL_LABELS[profile.level] || profile.level : null;
  const score = Math.round(profile.reputation_score ?? 50);

  return (
    <AppLayout showBack title="Prestataire">
      <View style={[styles.heroShadow, shadowHero]}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={[styles.orb, styles.orbA]} />
          <View style={styles.heroTop}>
            <View style={styles.avatarRing}>
              <Avatar name={name} uri={profile.profile_picture} size={64} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                {profile.identity_verified ? <Ionicons name="checkmark-circle" size={18} color="#fff" /> : null}
              </View>
              {profile.city ? (
                <View style={styles.cityRow}>
                  <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.8)" />
                  <Text style={styles.city}>{profile.city}</Text>
                </View>
              ) : null}
              <View style={styles.tags}>
                {profile.is_available ? (
                  <View style={styles.tag}>
                    <View style={styles.liveDot} />
                    <Text style={styles.tagText}>Disponible</Text>
                  </View>
                ) : null}
                {profile.identity_verified ? (
                  <View style={styles.tag}><Text style={styles.tagText}>Identité vérifiée</Text></View>
                ) : null}
              </View>
            </View>
          </View>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroValue}>{score}</Text>
              <Text style={styles.heroLabel}>Score /100</Text>
            </View>
            <View style={[styles.heroStat, styles.heroDivider]}>
              <Text style={styles.heroValue}>{profile.total_missions_completed ?? 0}</Text>
              <Text style={styles.heroLabel}>Missions</Text>
            </View>
            <View style={[styles.heroStat, styles.heroDivider]}>
              <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>{level || '—'}</Text>
              <Text style={styles.heroLabel}>Niveau</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      <ReputationCard score={score} hint="Basée sur les missions terminées et les évaluations des clients." />

      {profile.bio ? (
        <>
          <SectionHeader title="À propos" />
          <Panel>
            <Text style={styles.bio}>{profile.bio}</Text>
          </Panel>
        </>
      ) : null}

      {profile.skills && profile.skills.length > 0 ? (
        <>
          <SectionHeader title="Compétences" />
          <Panel>
            <View style={styles.skills}>
              {profile.skills.map((s) => (
                <View key={s} style={styles.skill}>
                  <Text style={styles.skillText}>{s}</Text>
                </View>
              ))}
            </View>
          </Panel>
        </>
      ) : null}

      <GradientButton label="Proposer une mission" icon="paper-plane" onPress={() => router.push('/providers')} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  heroShadow: { borderRadius: 26, marginBottom: spacing.md },
  hero: { borderRadius: 26, padding: 18, overflow: 'hidden' },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  orbA: { width: 180, height: 180, top: -70, right: -50 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarRing: { padding: 3, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.25)' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.4, flexShrink: 1 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  city: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  tagText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  heroStats: {
    flexDirection: 'row',
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroStat: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  heroDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' },
  heroValue: { color: '#fff', fontSize: 18, fontWeight: '800', textTransform: 'capitalize' },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  bio: { color: colors.text, lineHeight: 21, fontSize: 13.5 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skill: { backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  skillText: { color: colors.primary, fontWeight: '700', fontSize: 12.5 },
});

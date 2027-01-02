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
import { shareProfile } from '../../src/utils/shareProfile';
import { skillLabel, vehicleLabel } from '../../src/constants/profileFields';
import { colors, gradients, shadowHero, spacing } from '../../src/constants/theme';
import { VerifiedBadge } from '../../src/components/VerifiedBadge';

const DAY_LABELS: Record<string, string> = {
  '1': 'Lun', '2': 'Mar', '3': 'Mer', '4': 'Jeu', '5': 'Ven', '6': 'Sam', '7': 'Dim',
  lundi: 'Lun', mardi: 'Mar', mercredi: 'Mer', jeudi: 'Jeu', vendredi: 'Ven', samedi: 'Sam', dimanche: 'Dim',
};

function certLabel(item: string | { name?: string; title?: string }): string {
  if (typeof item === 'string') return item;
  return item?.name || item?.title || '';
}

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
  const missions = profile.completed_missions ?? profile.total_missions_completed ?? 0;
  const days = (profile.working_days || [])
    .map((day) => DAY_LABELS[String(day).toLowerCase()] || String(day))
    .filter(Boolean);
  const hours =
    profile.working_hours_start && profile.working_hours_end
      ? `${profile.working_hours_start} – ${profile.working_hours_end}`
      : null;
  const certifications = (profile.certifications || []).map(certLabel).filter(Boolean);
  const skills = (profile.skills || []).map(skillLabel).filter(Boolean);
  const categories = (profile.categories || []).map(skillLabel).filter(Boolean);
  const vehicle = profile.vehicle_type ? vehicleLabel(profile.vehicle_type) : '';
  const reviews = profile.recent_reviews || [];
  const memberSince = profile.member_since
    ? new Date(profile.member_since).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' })
    : null;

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
                  <Text style={styles.city}>
                    {profile.city}{profile.country ? `, ${profile.country}` : ''}
                  </Text>
                </View>
              ) : null}
              <View style={styles.tags}>
                {profile.is_available ? (
                  <View style={styles.tag}>
                    <View style={styles.liveDot} />
                    <Text style={styles.tagText}>Disponible</Text>
                  </View>
                ) : (
                  <View style={styles.tag}><Text style={styles.tagText}>Indisponible</Text></View>
                )}
                {profile.identity_verified ? (
                  <View style={styles.tag}><Text style={styles.tagText}>Identité vérifiée</Text></View>
                ) : null}
                <VerifiedBadge show={profile.verified_badge} />
                {memberSince ? (
                  <View style={styles.tag}><Text style={styles.tagText}>Depuis {memberSince}</Text></View>
                ) : null}
              </View>
            </View>
          </View>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroValue}>{score}</Text>
              <Text style={styles.heroLabel}>Réputation</Text>
            </View>
            <View style={[styles.heroStat, styles.heroDivider]}>
              <Text style={styles.heroValue}>{missions}</Text>
              <Text style={styles.heroLabel}>Missions</Text>
            </View>
            <View style={[styles.heroStat, styles.heroDivider]}>
              <Text style={styles.heroValue}>{profile.avg_rating ? profile.avg_rating.toFixed(1) : '—'}</Text>
              <Text style={styles.heroLabel}>{profile.review_count ?? 0} avis</Text>
            </View>
            <View style={[styles.heroStat, styles.heroDivider]}>
              <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>{level || '—'}</Text>
              <Text style={styles.heroLabel}>Niveau</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      <ReputationCard
        title={`Réputation de ${profile.first_name}`}
        score={score}
        hint="Score de ce prestataire, calculé sur ses missions terminées et les évaluations clients."
      />

      {profile.share_url ? (
        <GradientButton
          label="Partager sur WhatsApp"
          onPress={() => void shareProfile(profile, `Découvrez le profil de ${name} sur Kliq :`)}
        />
      ) : null}

      <SectionHeader title="À propos" />
      <Panel>
        <Text style={styles.bio}>
          {profile.bio?.trim() || `${profile.first_name} n’a pas encore rédigé de présentation.`}
        </Text>
      </Panel>

      {skills.length > 0 ? (
        <>
          <SectionHeader title="Compétences" />
          <Panel>
            <View style={styles.skills}>
              {skills.map((s) => (
                <View key={s} style={styles.skill}>
                  <Text style={styles.skillText}>{s}</Text>
                </View>
              ))}
            </View>
          </Panel>
        </>
      ) : null}

      {categories.length > 0 ? (
        <>
          <SectionHeader title="Catégories" />
          <Panel>
            <View style={styles.skills}>
              {categories.map((s) => (
                <View key={s} style={styles.skill}>
                  <Text style={styles.skillText}>{s}</Text>
                </View>
              ))}
            </View>
          </Panel>
        </>
      ) : null}

      {hours || days.length ? (
        <>
          <SectionHeader title="Disponibilités" />
          <Panel>
            {hours ? <Text style={styles.bio}>Horaires habituels : {hours}</Text> : null}
            {days.length ? (
              <View style={[styles.skills, hours ? { marginTop: 10 } : null]}>
                {days.map((d) => (
                  <View key={d} style={styles.skill}>
                    <Text style={styles.skillText}>{d}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Panel>
        </>
      ) : null}

      {vehicle ? (
        <>
          <SectionHeader title="Véhicule" />
          <Panel>
            <Text style={styles.bio}>{vehicle}</Text>
          </Panel>
        </>
      ) : null}

      {certifications.length ? (
        <>
          <SectionHeader title="Certifications" />
          <Panel>
            <View style={styles.skills}>
              {certifications.map((s) => (
                <View key={s} style={styles.skill}>
                  <Text style={styles.skillText}>{s}</Text>
                </View>
              ))}
            </View>
          </Panel>
        </>
      ) : null}

      <SectionHeader title="Avis clients" />
      <Panel>
        {reviews.length === 0 ? (
          <PremiumEmpty icon="star-outline" title="Aucun avis" text="Les évaluations de ce prestataire apparaîtront ici." />
        ) : (
          reviews.map((review, index) => (
            <View key={`${review.created_at}-${index}`} style={[styles.review, index > 0 && styles.reviewBorder]}>
              <View style={styles.reviewHead}>
                <Text style={styles.reviewName}>{review.reviewer_first_name}</Text>
                <Text style={styles.reviewRating}>{review.rating}/5</Text>
              </View>
              <Text style={styles.reviewMission}>{review.mission_title}</Text>
              {review.comment ? <Text style={styles.bio}>{review.comment}</Text> : null}
            </View>
          ))
        )}
      </Panel>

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
  heroStat: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  heroDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' },
  heroValue: { color: '#fff', fontSize: 16, fontWeight: '800', textTransform: 'capitalize' },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  bio: { color: colors.text, lineHeight: 21, fontSize: 13.5 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skill: { backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  skillText: { color: colors.primary, fontWeight: '700', fontSize: 12.5 },
  review: { paddingVertical: 8 },
  reviewBorder: { borderTopWidth: 1, borderTopColor: colors.border || '#E6E8EE' },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewName: { color: colors.text, fontWeight: '700', fontSize: 13.5 },
  reviewRating: { color: '#B45309', fontWeight: '700', fontSize: 12.5 },
  reviewMission: { color: colors.text, fontWeight: '600', fontSize: 12.5, marginTop: 2, marginBottom: 4 },
});

import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { submitRating } from '../src/api/ratings';
import { Input, PrimaryButton } from '../src/components/buttons';
import { StarRating } from '../src/components/ui';
import { Avatar, Panel } from '../src/components/premium';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';

const LABELS = ['', 'Médiocre', 'Passable', 'Bien', 'Très bien', 'Excellent'];

export default function RateScreen() {
  const { missionId, ratedUserId, ratedUserName, ratedUserType, missionTitle } =
    useLocalSearchParams<{
      missionId: string;
      ratedUserId?: string;
      ratedUserName?: string;
      ratedUserType?: string;
      missionTitle?: string;
    }>();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const target = ratedUserType === 'client' ? 'le client' : 'le prestataire';

  const onSubmit = async () => {
    if (!missionId) return;
    if (rating === 0) {
      Alert.alert('Note requise', 'Sélectionnez au moins une étoile.');
      return;
    }
    setLoading(true);
    try {
      await submitRating({
        mission_id: missionId,
        rated_user_id: ratedUserId,
        rating,
        comment: comment.trim(),
      });
      Alert.alert('Merci', 'Votre évaluation a été enregistrée.');
      router.back();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Enregistrement impossible');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout title="Évaluation" showBack>
      <PageHeader title={`Noter ${target}`} subtitle={missionTitle || 'Mission terminée'} />

      <Panel style={styles.rateCard}>
        <Avatar name={ratedUserName || target} size={64} />
        {ratedUserName ? <Text style={styles.name}>{ratedUserName}</Text> : null}
        <Text style={styles.label}>Comment s'est passée la mission ?</Text>
        <StarRating value={rating} onChange={setRating} size={42} />
        <View style={[styles.ratingPill, rating > 0 && styles.ratingPillOn]}>
          <Text style={[styles.ratingLabel, rating > 0 && { color: colors.primary }]}>
            {rating > 0 ? LABELS[rating] : 'Touchez une étoile'}
          </Text>
        </View>
      </Panel>

      <Panel>
        <Text style={styles.commentTitle}>Commentaire</Text>
        <Text style={styles.commentHint}>Optionnel. Il sera visible sur le profil.</Text>
        <Input
          placeholder="Ponctualité, qualité du travail, communication…"
          multiline
          numberOfLines={4}
          style={{ minHeight: 100, textAlignVertical: 'top', marginBottom: 0 }}
          value={comment}
          onChangeText={setComment}
        />
      </Panel>

      <PrimaryButton label="Envoyer l'évaluation" onPress={onSubmit} loading={loading} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  rateCard: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  name: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  ratingPill: { marginTop: 4, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.surfaceAlt },
  ratingPillOn: { backgroundColor: colors.primaryLight },
  ratingLabel: { fontWeight: '800', color: colors.textMuted, fontSize: 12.5 },
  commentTitle: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  commentHint: { fontSize: 12, color: colors.textMuted, marginTop: 2, marginBottom: spacing.sm },
});

import { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { submitKyc } from '../src/api/profile';
import { Input, PrimaryButton } from '../src/components/buttons';
import { FieldLabel } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import {
  EmptyState as PremiumEmpty,
  InfoBanner,
  Panel,
  SectionHeader,
  SoftButton,
  StatusPill,
  type IconName,
} from '../src/components/premium';
import { DEFAULT_ID_LABEL } from '../src/constants/africa';
import { colors } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import { compressImageUri } from '../src/utils/compressImage';

type PhotoSlot = 'idFront' | 'idBack' | 'selfie';

export default function KycScreen() {
  const { user, refreshProfile } = useAuth();
  const [nina, setNina] = useState((user as { nina?: string })?.nina || '');
  const [photos, setPhotos] = useState<Record<PhotoSlot, { uri: string; name: string; type: string } | null>>({
    idFront: null,
    idBack: null,
    selfie: null,
  });
  const [loading, setLoading] = useState(false);

  const pickPhoto = async (slot: PhotoSlot, useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', 'Autorisez l\'accès à la caméra ou aux photos.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const compressedUri = await compressImageUri(asset.uri);
    setPhotos((p) => ({
      ...p,
      [slot]: {
        uri: compressedUri,
        name: asset.fileName || `${slot}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      },
    }));
  };

  const onSubmit = async () => {
    if (!nina.trim()) {
      Alert.alert('NINA requis', `Saisissez votre numéro ${DEFAULT_ID_LABEL}.`);
      return;
    }
    setLoading(true);
    try {
      await submitKyc({
        nina: nina.trim(),
        idFront: photos.idFront || undefined,
        idBack: photos.idBack || undefined,
        selfie: photos.selfie || undefined,
      });
      await refreshProfile();
      Alert.alert('Soumis', 'Votre dossier KYC est en cours de vérification.');
      router.back();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Soumission impossible';
      const needsPhone = /téléphone|telephone|phone_verified/i.test(msg);
      if (needsPhone) {
        Alert.alert('Erreur', msg, [
          { text: 'Aller au profil', onPress: () => router.replace('/(tabs)/profile') },
          { text: 'OK', style: 'cancel' },
        ]);
      } else {
        Alert.alert('Erreur', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const docsCount = (['idFront', 'idBack', 'selfie'] as PhotoSlot[]).filter((s) => photos[s]).length;

  const renderSlot = (slot: PhotoSlot, label: string, icon: IconName) => {
    const photo = photos[slot];
    return (
      <View key={slot} style={[styles.slot, photo && styles.slotDone]}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.slotImg} />
        ) : (
          <View style={styles.slotEmpty}>
            <Ionicons name={icon} size={26} color={colors.primary} />
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.slotLabel}>{label}</Text>
          <StatusPill label={photo ? 'Photo ajoutée' : 'À ajouter'} tone={photo ? 'success' : 'warning'} />
          <View style={styles.slotBtns}>
            <SoftButton label="Caméra" icon="camera" onPress={() => pickPhoto(slot, true)} />
            <SoftButton label="Galerie" icon="images" onPress={() => pickPhoto(slot, false)} />
          </View>
        </View>
      </View>
    );
  };

  return (
    <AppLayout showBack title="Vérification d'identité" scroll={false}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <PageHeader title="Vérification d'identité" subtitle={`Pièce ${DEFAULT_ID_LABEL} — Mali`} />

        {user?.kyc_status === 'verified' ? (
          <Panel>
            <PremiumEmpty
              icon="shield-checkmark"
              title="Identité vérifiée"
              text="Votre identité a été validée par l'équipe BlockTask. Le badge est visible sur votre profil."
            />
          </Panel>
        ) : (
          <>
            <InfoBanner
              icon="lock-closed"
              text="Vos documents sont transmis de façon sécurisée et consultés uniquement par l'équipe de vérification."
            />

            <SectionHeader title="1. Numéro d'identité" />
            <Panel>
              <FieldLabel>Numéro {DEFAULT_ID_LABEL}</FieldLabel>
              <Input placeholder="Ex. 1234567890123" value={nina} onChangeText={setNina} style={{ marginBottom: 0 }} />
            </Panel>

            <SectionHeader title={`2. Documents · ${docsCount}/3`} />
            <Panel style={{ gap: 10 }}>
              {renderSlot('idFront', "Recto de la pièce", 'card')}
              {renderSlot('idBack', 'Verso de la pièce', 'card-outline')}
              {renderSlot('selfie', 'Selfie avec la pièce', 'person')}
            </Panel>

            <PrimaryButton label="Soumettre le dossier" onPress={onSubmit} loading={loading} />
          </>
        )}
      </ScrollView>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  slot: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D9D4F7',
    backgroundColor: colors.primarySoft,
  },
  slotDone: { borderStyle: 'solid', borderColor: '#E2E8F0', backgroundColor: colors.surface },
  slotImg: { width: 72, height: 72, borderRadius: 14, backgroundColor: colors.surfaceAlt },
  slotEmpty: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotLabel: { fontWeight: '800', color: colors.text, fontSize: 14 },
  slotBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
});

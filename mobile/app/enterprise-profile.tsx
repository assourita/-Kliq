import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  getEnterpriseProfile,
  updateEnterpriseProfile,
  type EnterpriseProfile,
} from '../src/api/enterprise';
import { uploadProfilePicture } from '../src/api/profile';
import { Input } from '../src/components/buttons';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  GradientButton,
  HeroCard,
  Panel,
  ScreenIntro,
  SectionHeader,
} from '../src/components/premium';
import { colors, radius, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import { formatXOF } from '../src/constants/africa';
import { useAuth } from '../src/context/AuthContext';

export default function EnterpriseProfileScreen() {
  const { user, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<EnterpriseProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoUri, setLogoUri] = useState<string | null>(user?.profile_picture || null);
  const [form, setForm] = useState({
    company_name: '',
    rccm: '',
    ifu: '',
    company_email: '',
    company_phone: '',
    website: '',
    address: '',
    city: '',
  });

  const load = useCallback(async () => {
    try {
      const p = await getEnterpriseProfile();
      setProfile(p);
      if (p) {
        setForm({
          company_name: p.company_name || '',
          rccm: p.rccm || '',
          ifu: p.ifu || '',
          company_email: p.company_email || '',
          company_phone: p.company_phone || '',
          website: p.website || '',
          address: p.address || '',
          city: p.city || '',
        });
      }
      setLogoUri(user?.profile_picture || null);
    } finally {
      setLoading(false);
    }
  }, [user?.profile_picture]);

  useEffect(() => { load(); }, [load]);

  const pickLogo = () => {
    Alert.alert('Photo entreprise', 'Choisir une source', [
      { text: 'Galerie', onPress: () => uploadFrom(false) },
      { text: 'Appareil photo', onPress: () => uploadFrom(true) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const uploadFrom = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', 'Autorisez l\'accès pour changer la photo.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    if (result.canceled || !result.assets?.[0]) return;

    setUploading(true);
    try {
      const asset = result.assets[0];
      const updated = await uploadProfilePicture({
        uri: asset.uri,
        name: 'enterprise-logo.jpg',
        type: 'image/jpeg',
      });
      setLogoUri(updated.profile_picture || asset.uri);
      await refreshProfile?.();
      Alert.alert('Succès', 'Photo entreprise mise à jour.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Upload impossible');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form.company_name || !form.address || !form.city) {
      Alert.alert('Champs requis', 'Raison sociale, adresse et ville sont obligatoires.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateEnterpriseProfile(form);
      setProfile(updated);
      Alert.alert('Succès', 'Profil entreprise mis à jour.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Sauvegarde impossible');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <AppLayout title="Mon entreprise" showBack><Loader /></AppLayout>;
  }

  const initials = (form.company_name || 'E').slice(0, 2).toUpperCase();

  return (
    <AppLayout title="Mon entreprise" showBack>
      <ScreenIntro
        eyebrow="Compte"
        title="Profil entreprise"
        subtitle="Logo, informations légales et contact"
      />

      <Panel style={styles.logoCard}>
        <Pressable onPress={pickLogo} disabled={uploading} style={styles.logoPress}>
          {logoUri ? (
            <Image source={{ uri: logoUri }} style={styles.logo} />
          ) : (
            <View style={styles.logoFallback}>
              <Text style={styles.logoLetter}>{initials}</Text>
            </View>
          )}
          <Text style={styles.logoHint}>{uploading ? 'Upload…' : 'Changer la photo'}</Text>
        </Pressable>
      </Panel>

      {profile && (
        <HeroCard
          icon="shield-checkmark"
          label="Caution disponible"
          amount={formatXOF(Number(profile.deposit_balance ?? 0))}
          caption={`${profile.total_employees ?? 0} employé(s) dans l’équipe`}
          stats={[
            { icon: 'people', value: profile.total_employees ?? 0, label: 'Employés' },
            { icon: 'briefcase', value: profile.total_missions_posted ?? 0, label: 'Missions' },
            { icon: 'star', value: Math.round(profile.reputation_score ?? 0), label: 'Réputation' },
          ]}
        />
      )}

      <SectionHeader title="Informations" />
      <Panel style={styles.form}>
        <Input placeholder="Raison sociale *" value={form.company_name} onChangeText={(v) => setForm({ ...form, company_name: v })} />
        <Input placeholder="RCCM" value={form.rccm} onChangeText={(v) => setForm({ ...form, rccm: v })} />
        <Input placeholder="IFU" value={form.ifu} onChangeText={(v) => setForm({ ...form, ifu: v })} />
        <Input placeholder="Email entreprise" keyboardType="email-address" autoCapitalize="none" value={form.company_email} onChangeText={(v) => setForm({ ...form, company_email: v })} />
        <Input placeholder="Téléphone" value={form.company_phone} onChangeText={(v) => setForm({ ...form, company_phone: v })} />
        <Input placeholder="Site web" autoCapitalize="none" value={form.website} onChangeText={(v) => setForm({ ...form, website: v })} />
        <Input placeholder="Adresse *" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} />
        <Input placeholder="Ville *" value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} />
        <GradientButton
          label={saving ? 'Enregistrement…' : 'Enregistrer'}
          icon="checkmark"
          onPress={() => { if (!saving) save(); }}
        />
      </Panel>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  logoCard: { alignItems: 'center', marginBottom: spacing.md, paddingVertical: spacing.lg },
  logoPress: { alignItems: 'center' },
  logo: { width: 96, height: 96, borderRadius: radius.lg },
  logoFallback: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    backgroundColor: colors.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: { fontSize: 28, fontWeight: '800', color: '#92400e' },
  logoHint: { marginTop: spacing.sm, color: colors.primary, fontWeight: '700' },
  form: { gap: spacing.sm, marginBottom: spacing.lg },
});

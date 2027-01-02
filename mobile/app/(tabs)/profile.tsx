import { useDirectPayment } from '../../src/api/paymentMode';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { changePassword, submitKyc, updateProfile, updateProviderProfile, toggleAvailability, uploadProfilePicture, requestPhoneVerification, confirmPhoneVerification } from '../../src/api/profile';
import { getProviderProfile } from '../../src/api/deposits';
import { shareOwnProfile } from '../../src/utils/shareProfile';
import { createPaymentMethod, getPaymentMethods } from '../../src/api/payments';
import { getStats } from '../../src/api/missions';
import { getCategories, type Category } from '../../src/api/categories';
import { PrimaryButton, SecondaryButton, Input, PasswordInput } from '../../src/components/buttons';
import { ChipGroup, FieldLabel, MultiChipGroup } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { MoreMenu } from '../../src/components/layout/MoreMenu';
import { SoftCard, TabBar } from '../../src/components/widgets';
import {
  Avatar,
  ListRow,
  Panel,
  SectionHeader,
  SoftButton,
  StatStrip,
  StatusPill,
  type IconName,
} from '../../src/components/premium';
import { DEFAULT_ID_LABEL, DEFAULT_PHONE_PREFIX, MOBILE_MONEY_OPERATORS, formatXOF } from '../../src/constants/africa';
import { profileFieldLabel, KYC_FIELDS } from '../../src/constants/profileFields';
import { colors, gradients, radius, shadow, shadowHero, spacing } from '../../src/constants/theme';
import { ApiError } from '../../src/api/client';
import { mediaUrl } from '../../src/constants/config';
import { isAdminAccount, isEnterpriseAccount } from '../../src/utils/roles';
import type { MissionStats, UserRole } from '../../src/types';

type TabId = 'info' | 'identity' | 'provider' | 'security' | 'activity';
type PhotoSlot = 'idFront' | 'idBack' | 'selfie';

const OPERATOR_OPTIONS = MOBILE_MONEY_OPERATORS.map((o) => ({ id: o.id, label: o.name }));

const ROLE_LABELS: Record<string, string> = {
  client: 'Client',
  provider: 'Prestataire',
  enterprise: 'Entreprise',
  admin: 'Administrateur',
};

export default function ProfileScreen() {
  const directPayment = useDirectPayment();
  const { user, activeRole, logout, switchRole, refreshProfile } = useAuth();
  const isProvider = activeRole === 'provider';
  const isEnterprise = activeRole === 'enterprise' || isEnterpriseAccount(user);
  const isAdmin = activeRole === 'admin' || isAdminAccount(user);
  const missing = user?.profile_missing_fields || [];
  const blocked = user?.can_access_platform === false;

  const [tab, setTab] = useState<TabId>('info');
  const [stats, setStats] = useState<MissionStats | null>(null);

  // ── Onglet infos ──
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone_number || DEFAULT_PHONE_PREFIX);
  const [country, setCountry] = useState(user?.country || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.address || '');
  const [savingInfo, setSavingInfo] = useState(false);

  // ── Prestataire (skills / catégories / paiement) ──
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(user?.provider_profile?.categories || []);
  const [operator, setOperator] = useState('orange');
  const [payPhone, setPayPhone] = useState('');
  const [hasPaymentMethod, setHasPaymentMethod] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [depositBalance, setDepositBalance] = useState(0);
  const [depositLocked, setDepositLocked] = useState(0);
  const [savingProvider, setSavingProvider] = useState(false);
  const [togglingAvail, setTogglingAvail] = useState(false);

  // ── Onglet identité (KYC) ──
  const [nina, setNina] = useState(user?.nina || '');
  const [photos, setPhotos] = useState<Record<PhotoSlot, { uri: string; name: string; type: string } | null>>({
    idFront: null,
    idBack: null,
    selfie: null,
  });
  const [savingKyc, setSavingKyc] = useState(false);
  const [verifyPhone, setVerifyPhone] = useState(user?.phone_number || DEFAULT_PHONE_PREFIX);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [simulationOtp, setSimulationOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [confirmingOtp, setConfirmingOtp] = useState(false);

  // ── Onglet sécurité ──
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // "Vérifié" uniquement si le profil est complet ET validé par l'admin (KYC vérifié + accès plateforme).
  const kycVerified = ['verified', 'approved'].includes((user?.kyc_status || '').toLowerCase());
  const verified = kycVerified && user?.can_access_platform === true;

  const loadStats = useCallback(async () => {
    try {
      setStats(await getStats(activeRole));
    } catch {
      setStats(null);
    }
  }, [activeRole]);

  useEffect(() => {
    loadStats();
    if (isProvider) {
      getCategories().then(setCategories).catch(() => {});
      getPaymentMethods().then((m) => setHasPaymentMethod(m.length > 0)).catch(() => {});
      getProviderProfile().then((p) => {
        if (p) {
          setIsAvailable(p.is_available !== false);
          setDepositBalance(Number(p.deposit_balance ?? 0));
          setDepositLocked(Number(p.deposit_locked ?? 0));
        }
      }).catch(() => {});
    }
  }, [loadStats, isProvider]);

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) =>
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const focusFirstMissing = () => {
    if (missing.some((f) => ['phone_number', 'city', 'address'].includes(f))) {
      setTab('info');
    } else if (missing.some((f) => ['categories', 'payment_method'].includes(f))) {
      setTab('provider');
    } else if (missing.some((f) => KYC_FIELDS.includes(f))) {
      setTab('identity');
    } else {
      setTab('info');
    }
  };

  // ── Sauvegarde infos perso (+ prestataire) ──
  const saveInfo = async () => {
    setSavingInfo(true);
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        country: country.trim(),
        city: city.trim(),
        address: address.trim(),
      });
      const updated = await refreshProfile();
      Alert.alert('Enregistré', updated.can_access_platform
        ? 'Profil complété. Vous avez accès à la plateforme.'
        : 'Informations mises à jour.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Enregistrement impossible');
    } finally {
      setSavingInfo(false);
    }
  };

  const saveProvider = async () => {
    setSavingProvider(true);
    try {
      if (selectedCategories.length > 0) {
        // Les compétences sont dérivées des catégories choisies (côté serveur)
        await updateProviderProfile({ categories: selectedCategories });
      }
      if (!hasPaymentMethod && payPhone.trim()) {
        const digits = payPhone.replace(/\s/g, '');
        await createPaymentMethod({
          type: 'mobile_money',
          operator,
          phone_number: digits.startsWith('+') ? digits : `${DEFAULT_PHONE_PREFIX}${digits}`,
          is_default: true,
        });
        setHasPaymentMethod(true);
      }
      const updated = await refreshProfile();
      Alert.alert('Enregistré', updated.can_access_platform
        ? 'Profil prestataire mis à jour.'
        : 'Informations mises à jour.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Enregistrement impossible');
    } finally {
      setSavingProvider(false);
    }
  };

  const handleToggleAvail = async () => {
    setTogglingAvail(true);
    try {
      const res = await toggleAvailability() as { is_available?: boolean };
      setIsAvailable(res.is_available ?? !isAvailable);
      await refreshProfile();
    } catch {
      Alert.alert('Erreur', 'Impossible de changer la disponibilité');
    } finally {
      setTogglingAvail(false);
    }
  };

  const pickPhotoFrom = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', "Autorisez l'accès à la caméra ou aux photos.");
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    setUploadingPhoto(true);
    try {
      await uploadProfilePicture({
        uri: a.uri,
        name: a.fileName || 'profile.jpg',
        type: a.mimeType || 'image/jpeg',
      });
      await refreshProfile();
      Alert.alert('Succès', 'Photo de profil mise à jour.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Upload impossible');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const pickProfilePhoto = () => {
    Alert.alert('Photo de profil', 'Choisissez une source', [
      { text: 'Galerie', onPress: () => pickPhotoFrom(false) },
      { text: 'Appareil photo', onPress: () => pickPhotoFrom(true) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  // ── KYC ──
  const pickPhoto = async (slot: PhotoSlot, useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', "Autorisez l'accès à la caméra ou aux photos.");
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    setPhotos((p) => ({ ...p, [slot]: { uri: a.uri, name: a.fileName || `${slot}.jpg`, type: a.mimeType || 'image/jpeg' } }));
  };

  const submitKycForm = async () => {
    if (!user?.phone_verified) {
      Alert.alert(
        'Téléphone non vérifié',
        'Vérifiez d\'abord votre numéro de téléphone (section ci-dessus) avant de soumettre le dossier KYC.',
        [{ text: 'OK' }],
      );
      return;
    }
    setSavingKyc(true);
    try {
      await submitKyc({
        nina: nina.trim(),
        idFront: photos.idFront || undefined,
        idBack: photos.idBack || undefined,
        selfie: photos.selfie || undefined,
      });
      await refreshProfile();
      Alert.alert('Soumis', 'Votre dossier KYC est en cours de vérification.');
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Soumission impossible';
      const needsPhone = /téléphone|telephone|phone_verified/i.test(msg);
      if (needsPhone) {
        Alert.alert('Erreur', msg, [
          {
            text: 'Vérifier mon téléphone',
            onPress: () => setTab('identity'),
          },
          { text: 'OK', style: 'cancel' },
        ]);
      } else {
        Alert.alert('Erreur', msg);
      }
    } finally {
      setSavingKyc(false);
    }
  };

  const sendPhoneOtp = async () => {
    if (!verifyPhone.trim()) {
      Alert.alert('Téléphone requis', 'Saisissez votre numéro de téléphone.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await requestPhoneVerification(nina.trim(), verifyPhone.trim());
      setOtpSent(true);
      setSimulationOtp(res.simulation_otp || '');
      Alert.alert('Code envoyé', res.message || 'Vérifiez le code reçu par SMS.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Envoi impossible');
    } finally {
      setSendingOtp(false);
    }
  };

  const confirmPhoneOtp = async () => {
    if (otpCode.trim().length < 6) {
      Alert.alert('Code OTP', 'Saisissez le code à 6 chiffres.');
      return;
    }
    setConfirmingOtp(true);
    try {
      await confirmPhoneVerification(otpCode.trim());
      await refreshProfile();
      setOtpSent(false);
      setOtpCode('');
      setSimulationOtp('');
      Alert.alert('Succès', 'Téléphone vérifié.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Code incorrect');
    } finally {
      setConfirmingOtp(false);
    }
  };

  // ── Mot de passe ──
  const submitPassword = async () => {
    if (newPwd.length < 8) {
      Alert.alert('Mot de passe', 'Le nouveau mot de passe doit faire au moins 8 caractères.');
      return;
    }
    if (newPwd !== confirmPwd) {
      Alert.alert('Mot de passe', 'La confirmation ne correspond pas.');
      return;
    }
    setSavingPwd(true);
    try {
      await changePassword({ old_password: oldPwd, new_password: newPwd, new_password_confirm: confirmPwd });
      setOldPwd(''); setNewPwd(''); setConfirmPwd('');
      Alert.alert('Succès', 'Mot de passe modifié.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Modification impossible');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleSwitch = async (role: UserRole) => {
    try {
      await switchRole(role);
      router.replace('/(tabs)');
    } catch {
      Alert.alert('Erreur', 'Changement de rôle impossible');
    }
  };

  const isFieldMissing = (f: string) => missing.includes(f);

  const primaryRole = (user?.user_type as UserRole) ?? 'client';
  const secondaryRole = (user?.secondary_role as UserRole | undefined) ?? null;
  const targetRole: UserRole | null = secondaryRole
    ? activeRole === secondaryRole
      ? primaryRole
      : secondaryRole
    : null;

  const initials = (user?.first_name?.[0] || '') + (user?.last_name?.[0] || '');
  const avatarUri = mediaUrl(user?.profile_picture);
  const roleLabel = (
    ROLE_LABELS[activeRole || user?.user_type || 'client'] || 'Client'
  ).toUpperCase();

  return (
    <AppLayout
      scroll
      footer={
        blocked ? (
          <View style={styles.bar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.barTitle}>Profil incomplet — accès restreint</Text>
              <Text style={styles.barText} numberOfLines={3}>
                {user?.kyc_block_message ||
                  "Complétez votre profil pour accéder à la plateforme."}
                {missing.length > 0 && user?.kyc_access_status === 'incomplete'
                  ? ` Manquant : ${missing.map(profileFieldLabel).join(', ')}.`
                  : ''}
              </Text>
            </View>
            <Pressable style={styles.barBtn} onPress={focusFirstMissing}>
              <Text style={styles.barBtnText}>Compléter</Text>
            </Pressable>
          </View>
        ) : undefined
      }
    >
      {/* En-tête identité */}
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.banner, shadowHero]}
      >
        <View style={styles.bannerOrb} />
        <Pressable
          style={styles.avatarWrap}
          onPress={pickProfilePhoto}
          disabled={uploadingPhoto}
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || 'U'}</Text>
            </View>
          )}
          <View style={styles.avatarEdit}>
            {uploadingPhoto ? (
              <Text style={styles.avatarEditText}>…</Text>
            ) : (
              <Ionicons name="camera" size={14} color={colors.primary} />
            )}
          </View>
        </Pressable>
        <Text style={styles.name}>{user?.first_name} {user?.last_name}</Text>
        <View style={styles.roleWrap}>
          <Text style={styles.roleBadge}>{roleLabel}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{user?.email}</Text>
          <Text style={styles.meta}>{user?.phone_number || 'Tél. non renseigné'}</Text>
          <Text style={styles.meta}>{(user?.city || 'Ville')}, {(user?.country || 'Pays')}</Text>
        </View>
        <View style={styles.pills}>
          <View style={[styles.pill, verified ? styles.pillOk : styles.pillWarn]}>
            <Text style={[styles.pillText, verified ? styles.pillTextOk : styles.pillTextWarn]}>
              {verified
                ? 'Identité vérifiée'
                : user?.kyc_access_status === 'pending_review'
                  ? 'En attente de validation'
                  : user?.kyc_access_status === 'rejected'
                    ? 'KYC rejeté'
                    : 'Profil à compléter'}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Remplace l'ancienne barre latérale : raccourcis, changement de rôle, abonnement. */}
      {!blocked ? <MoreMenu /> : null}

      <Text style={styles.settingsHeading}>Mon compte</Text>
      <TabBar
        tabs={[
          { id: 'info', label: 'Infos' },
          { id: 'identity', label: 'Identité' },
          ...(isProvider ? [{ id: 'provider', label: 'Prestataire' }] : []),
          { id: 'security', label: 'Sécurité' },
          { id: 'activity', label: 'Activité' },
        ]}
        value={tab}
        onChange={(id) => setTab(id as TabId)}
      />

      {/* ─────────── Onglet 1 : Informations personnelles ─────────── */}
      {tab === 'info' && (
        <SoftCard>
          <Row>
            <Field label="Prénom" required missing={isFieldMissing('first_name')}>
              <Input placeholder="Votre prénom" value={firstName} onChangeText={setFirstName} />
            </Field>
            <Field label="Nom" required missing={isFieldMissing('last_name')}>
              <Input placeholder="Votre nom" value={lastName} onChangeText={setLastName} />
            </Field>
          </Row>
          <Field label="Téléphone" required missing={isFieldMissing('phone_number')}>
            <Input placeholder="+223 ..." keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          </Field>
          <Row>
            <Field label="Pays" missing={isFieldMissing('country')}>
              <Input placeholder="Pays" value={country} onChangeText={setCountry} />
            </Field>
            <Field label="Ville" required missing={isFieldMissing('city')}>
              <Input placeholder="Ville" value={city} onChangeText={setCity} />
            </Field>
          </Row>
          <Field label="Adresse" required missing={isFieldMissing('address')}>
            <Input placeholder="Quartier, rue, repère..." value={address} onChangeText={setAddress} />
          </Field>

          <PrimaryButton label="Enregistrer" onPress={saveInfo} loading={savingInfo} />
        </SoftCard>
      )}

      {/* ─────────── Onglet Profil prestataire ─────────── */}
      {tab === 'provider' && isProvider && (
        <SoftCard>
          <Text style={styles.section}>Compétences & missions</Text>
          <Text style={styles.hint}>
            Choisissez les types de missions que vous savez faire : vous serez recommandé en priorité aux clients
            qui créent une mission dans ces catégories.
          </Text>
          <Field label="Mes compétences" required missing={isFieldMissing('categories')}>
            <MultiChipGroup
              options={categories.map((c) => ({ id: c.slug || c.id, label: c.name }))}
              values={selectedCategories}
              onToggle={(id) => toggle(selectedCategories, setSelectedCategories, id)}
            />
          </Field>

          {!hasPaymentMethod && (
            <Field label="Méthode de paiement (Mobile Money)" required missing={isFieldMissing('payment_method')}>
              <ChipGroup options={OPERATOR_OPTIONS} value={operator} onChange={setOperator} />
              <Input placeholder="Numéro Mobile Money" keyboardType="phone-pad" value={payPhone} onChangeText={setPayPhone} />
            </Field>
          )}

          <View style={styles.sep} />
          <Text style={styles.section}>Disponibilité</Text>
          <View style={styles.availRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.availTitle}>Accepter de nouvelles missions</Text>
              <Text style={styles.availDesc}>Désactivez temporairement si vous n'êtes pas disponible.</Text>
            </View>
            <Pressable
              style={[styles.availBtn, isAvailable ? styles.availOn : styles.availOff, togglingAvail && { opacity: 0.6 }]}
              onPress={handleToggleAvail}
              disabled={togglingAvail}
            >
              <Text style={[styles.availBtnText, isAvailable && styles.availBtnTextOn]}>
                {isAvailable ? 'Disponible' : 'Indisponible'}
              </Text>
            </Pressable>
          </View>

          {!directPayment ? (<>
          <View style={styles.sep} />
          <Text style={styles.section}>Caution</Text>
          <View style={styles.depositRow}>
            <View style={[styles.depositCard, styles.depositAvail]}>
              <Text style={styles.depositValue}>{formatXOF(depositBalance)}</Text>
              <Text style={styles.depositLabel}>Solde caution</Text>
            </View>
            <View style={[styles.depositCard, styles.depositLock]}>
              <Text style={styles.depositValue}>{formatXOF(depositLocked)}</Text>
              <Text style={styles.depositLabel}>Caution bloquée</Text>
            </View>
          </View>
          <Pressable onPress={() => router.push('/deposit')}>
            <Text style={styles.depositLink}>Gérer ma caution ›</Text>
          </Pressable>
          </>) : null}

          <PrimaryButton label="Enregistrer le profil" onPress={saveProvider} loading={savingProvider} />
        </SoftCard>
      )}

      {/* ─────────── Onglet 2 : Vérification identité ─────────── */}
      {tab === 'identity' && (
        <SoftCard>
          <Text style={styles.tabIntro}>
            La vérification d'identité est obligatoire pour débloquer la plateforme. Votre téléphone
            et vos documents seront vérifiés.
          </Text>

          {kycVerified ? (
            <View style={[styles.pill, styles.pillOk, { alignSelf: 'flex-start', marginBottom: spacing.md }]}>
              <Text style={[styles.pillText, styles.pillTextOk]}>Identité vérifiée par l'équipe Kliq</Text>
            </View>
          ) : user?.kyc_access_status === 'pending_review' ? (
            <View style={styles.infoBox}>
              <Text style={styles.infoBoxText}>Votre dossier est en cours de validation par l'équipe Kliq.</Text>
            </View>
          ) : (
            <>
              {user?.kyc_access_status === 'rejected' && user?.kyc_block_message ? (
                <View style={styles.rejectBox}>
                  <Text style={styles.rejectText}>{user.kyc_block_message}</Text>
                </View>
              ) : null}

              <Text style={styles.section}>Étape 1 — Téléphone</Text>
              <Text style={styles.tabIntroSmall}>
                Vous recevrez un code par SMS pour confirmer votre numéro.
              </Text>

              <FieldLabel>Numéro {DEFAULT_ID_LABEL} (facultatif)</FieldLabel>
              <Input
                placeholder="Ex. ML1234567890"
                value={nina}
                onChangeText={setNina}
                editable={!user?.phone_verified}
              />

              <FieldLabel>Numéro de téléphone</FieldLabel>
              <Input
                placeholder={DEFAULT_PHONE_PREFIX}
                value={verifyPhone}
                onChangeText={setVerifyPhone}
                keyboardType="phone-pad"
                editable={!user?.phone_verified}
              />

              {user?.phone_verified ? (
                <View style={[styles.pill, styles.pillOk, { alignSelf: 'flex-start', marginBottom: spacing.md }]}>
                  <Text style={[styles.pillText, styles.pillTextOk]}>Téléphone vérifié</Text>
                </View>
              ) : (
                <>
                  <PrimaryButton
                    label={otpSent ? 'Renvoyer le code SMS' : 'Vérifier le téléphone'}
                    onPress={sendPhoneOtp}
                    loading={sendingOtp}
                  />
                  {simulationOtp ? (
                    <Text style={styles.simOtp}>Mode test — code : {simulationOtp}</Text>
                  ) : null}
                  {otpSent ? (
                    <>
                      <FieldLabel>Code reçu par SMS</FieldLabel>
                      <Input
                        placeholder="000000"
                        value={otpCode}
                        onChangeText={setOtpCode}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                      <PrimaryButton
                        label="Confirmer le code"
                        onPress={confirmPhoneOtp}
                        loading={confirmingOtp}
                      />
                    </>
                  ) : null}
                </>
              )}

              <Text style={[styles.section, { marginTop: spacing.md }]}>Étape 2 — Documents</Text>

              {(['idFront', 'idBack', 'selfie'] as PhotoSlot[]).map((slot) => (
                <View key={slot} style={styles.slot}>
                  <Text style={styles.slotLabel}>
                    {slot === 'idFront' ? "Pièce d'identité (recto)" : slot === 'idBack' ? "Pièce d'identité (verso)" : 'Selfie de vérification'}
                  </Text>
                  <View style={{ marginBottom: 6 }}>
                    <StatusPill label={photos[slot] ? 'Photo ajoutée' : 'À ajouter'} tone={photos[slot] ? 'success' : 'warning'} />
                  </View>
                  <View style={styles.slotBtns}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton label="Photo" onPress={() => pickPhoto(slot, true)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton label="Galerie" onPress={() => pickPhoto(slot, false)} />
                    </View>
                  </View>
                </View>
              ))}

              <PrimaryButton label="Soumettre le dossier KYC" onPress={submitKycForm} loading={savingKyc} />
            </>
          )}
        </SoftCard>
      )}

      {/* ─────────── Onglet 3 : Sécurité ─────────── */}
      {tab === 'security' && (
        <SoftCard>
          <Text style={styles.section}>Changer le mot de passe</Text>
          <FieldLabel>Mot de passe actuel</FieldLabel>
          <PasswordInput placeholder="••••••••" value={oldPwd} onChangeText={setOldPwd} />
          <FieldLabel>Nouveau mot de passe</FieldLabel>
          <PasswordInput placeholder="••••••••" value={newPwd} onChangeText={setNewPwd} />
          <FieldLabel>Confirmer le nouveau mot de passe</FieldLabel>
          <PasswordInput placeholder="••••••••" value={confirmPwd} onChangeText={setConfirmPwd} />
          <PrimaryButton label="Modifier le mot de passe" onPress={submitPassword} loading={savingPwd} />
          <View style={styles.sep} />
          <SecondaryButton label="Supprimer mon compte" danger onPress={() => router.push('/delete-account')} />
        </SoftCard>
      )}

      {/* ─────────── Onglet 4 : Activité ─────────── */}
      {tab === 'activity' && (
        <>
          <StatStrip
            items={[
              { icon: 'flash', value: stats?.active_missions ?? 0, label: 'En cours' },
              { icon: 'checkmark-done', value: stats?.completed_missions ?? 0, label: 'Terminées' },
              { icon: 'time', value: stats?.pending_missions ?? 0, label: 'En attente' },
            ]}
          />
          <Panel style={{ paddingVertical: 2 }}>
            <ListRow
              leading={<Avatar icon={isProvider ? 'wallet' : 'card'} size={40} />}
              title={isProvider ? 'Total gagné' : 'Total dépensé'}
              subtitle={directPayment
                ? (isProvider ? 'Payés directement par vos clients' : 'Payés directement à vos prestataires')
                : (isProvider ? 'Revenus versés sur Kliq' : 'Paiements sécurisés par escrow')}
              value={formatXOF((isProvider ? stats?.total_earned : stats?.total_spent) ?? 0)}
              last
              onPress={() => router.push(isProvider ? '/earnings' : directPayment ? '/(tabs)/missions' : '/payments')}
            />
          </Panel>

          <SoftCard>
            <Text style={styles.section}>Informations du compte</Text>
            <InfoLine label="Membre depuis" value={user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'} />
            <InfoLine label="Email vérifié" ok={!!user?.email_verified} />
            <InfoLine label="Téléphone vérifié" ok={!!user?.phone_verified} />
            <InfoLine label="Statut KYC" value={user?.kyc_status || '—'} />
          </SoftCard>
        </>
      )}

      {/* Raccourcis & espace */}
      <SectionHeader title="Raccourcis" />
      <Panel style={{ paddingVertical: 2 }}>
        {isProvider ? (
          <>
            <ShortcutRow icon="cash" label="Mes revenus" onPress={() => router.push('/earnings')} />
            {directPayment
              ? <ShortcutRow icon="star" label="Abonnement Pro" onPress={() => router.push('/subscription')} />
              : <ShortcutRow icon="shield-checkmark" label="Ma caution" onPress={() => router.push('/deposit')} />}
            <ShortcutRow icon="star" label="Réputation" onPress={() => router.push('/reputation')} />
            <ShortcutRow icon="share-social" label="Partager mon profil sur WhatsApp" onPress={() => void shareOwnProfile(user?.id)} />
          </>
        ) : isEnterprise ? (
          <>
            <ShortcutRow icon="business" label="Mon entreprise" onPress={() => router.push('/enterprise-profile')} />
            <ShortcutRow icon="people" label="Employés" onPress={() => router.push('/employees')} />
            <ShortcutRow icon="clipboard" label="Affectations" onPress={() => router.push('/assignments')} />
            <ShortcutRow icon="wallet" label="Finances" onPress={() => router.push('/finances')} />
            {directPayment
              ? <ShortcutRow icon="star" label="Abonnement" onPress={() => router.push('/subscription')} />
              : <ShortcutRow icon="shield-checkmark" label="Caution entreprise" onPress={() => router.push('/deposit')} />}
          </>
        ) : (
          <>
            <ShortcutRow icon="card" label="Paiements" onPress={() => router.push('/payments')} />
            {directPayment ? <ShortcutRow icon="star" label="Client régulier" onPress={() => router.push('/subscription')} /> : null}
            <ShortcutRow icon="navigate" label="Suivi en temps réel" onPress={() => router.push('/tracking')} />
          </>
        )}
        <ShortcutRow icon="paper-plane" label="Sollicitations" onPress={() => router.push('/solicitations')} />
        <ShortcutRow icon="alert-circle" label="Litiges" onPress={() => router.push('/disputes')} last />
      </Panel>

      {targetRole ? (
        <SoftCard>
          <Text style={styles.section}>Espace</Text>
          <View style={styles.spaceCurrent}>
            <Text style={styles.spaceCurrentLabel}>Espace actuel</Text>
            <View style={styles.spaceCurrentPill}>
              <Text style={styles.spaceCurrentPillText}>{ROLE_LABELS[activeRole] || activeRole}</Text>
            </View>
          </View>
          <SecondaryButton
            label={`Passer en espace ${ROLE_LABELS[targetRole] || targetRole}`}
            onPress={() => handleSwitch(targetRole)}
          />
        </SoftCard>
      ) : null}

      <SoftButton label="Se déconnecter" icon="log-out-outline" danger onPress={handleLogout} />
      <View style={{ height: blocked ? 96 : spacing.md }} />
    </AppLayout>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

function Field({
  label,
  children,
  required,
  missing,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  missing?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
        {missing ? <Text style={styles.missingTag}>  À compléter</Text> : null}
      </Text>
      {children}
    </View>
  );
}

function StatCard({ value, label, tint }: { value: number | string; label: string; tint: string }) {
  return (
    <View style={[styles.statCard, shadow, { backgroundColor: `${tint}14` }]}>
      <Text style={[styles.statValue, { color: tint }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function InfoLine({ label, value, ok }: { label: string; value?: string; ok?: boolean }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      {ok === undefined ? (
        <Text style={styles.infoValue}>{value}</Text>
      ) : (
        <Text style={[styles.infoValue, { color: ok ? colors.success : colors.danger }]}>{ok ? 'Oui' : 'Non'}</Text>
      )}
    </View>
  );
}

function ShortcutRow({
  label,
  icon,
  onPress,
  last,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  last?: boolean;
}) {
  return <ListRow leading={<Avatar icon={icon} size={36} />} title={label} onPress={onPress} last={last} />;
}

const styles = StyleSheet.create({
  settingsHeading: { fontSize: 15, fontWeight: '800', color: '#3D4866', marginBottom: 8 },
  hint: { color: colors.textMuted, fontSize: 12, marginBottom: 8, lineHeight: 17 },
  banner: {
    borderRadius: 26,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  bannerOrb: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -90,
    right: -70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.6)',
    backgroundColor: colors.primary,
  },
  avatarEdit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditText: { fontSize: 12, color: colors.primary, fontWeight: '800' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 26 },
  name: { fontSize: 21, fontWeight: '800', color: '#fff', marginBottom: 8, textAlign: 'center', letterSpacing: -0.4 },
  roleWrap: { alignItems: 'center', width: '100%', marginBottom: 4 },
  roleBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
    textAlign: 'center',
    color: '#fff',
  },
  metaRow: { alignItems: 'center', marginTop: spacing.sm, gap: 2 },
  meta: { color: 'rgba(255,255,255,0.82)', fontSize: 12.5 },
  pills: { flexDirection: 'row', gap: 8, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  pillOk: { backgroundColor: 'rgba(16,185,129,0.28)' },
  pillWarn: { backgroundColor: 'rgba(251,191,36,0.28)' },
  pillText: { fontSize: 12, fontWeight: '800' },
  pillTextOk: { color: '#D1FAE5' },
  pillTextWarn: { color: '#FEF3C7' },

  section: { fontWeight: '800', marginBottom: spacing.sm, color: colors.text, fontSize: 15, letterSpacing: -0.2 },
  tabIntro: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, marginBottom: spacing.md },
  tabIntroSmall: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, marginBottom: spacing.sm },
  simOtp: { color: colors.info, fontSize: 13, marginBottom: spacing.sm, fontWeight: '600' },
  row: { flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1, marginBottom: spacing.sm },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  req: { color: colors.danger },
  missingTag: { color: colors.danger, fontSize: 11, fontWeight: '700' },
  sep: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },

  availRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  availTitle: { fontWeight: '700', color: colors.text, fontSize: 14 },
  availDesc: { color: colors.textMuted, fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  availBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5 },
  availOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  availOff: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  availBtnText: { fontWeight: '700', fontSize: 12, color: colors.textMuted },
  availBtnTextOn: { color: '#fff' },

  depositRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  depositCard: { flex: 1, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center' },
  depositAvail: { backgroundColor: colors.primarySoft },
  depositLock: { backgroundColor: colors.warningLight },
  depositValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  depositLabel: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  depositLink: { color: colors.primary, fontWeight: '700', marginBottom: spacing.md },

  slot: { marginTop: spacing.sm, marginBottom: 4 },
  slotLabel: { fontWeight: '700', color: colors.text, marginBottom: 2 },
  slotStatus: { color: colors.textMuted, fontSize: 12.5, marginBottom: 6 },
  slotBtns: { flexDirection: 'row', gap: spacing.sm },

  infoBox: { backgroundColor: colors.infoLight, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  infoBoxText: { color: '#1e40af', fontSize: 13.5, lineHeight: 19 },
  rejectBox: { backgroundColor: colors.dangerLight, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  rejectText: { color: '#991b1b', fontSize: 13.5, lineHeight: 19 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    minHeight: 88,
    justifyContent: 'flex-end',
  },
  statAccent: { width: 28, height: 4, borderRadius: 2, marginBottom: spacing.sm },
  statValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  statLabel: { fontSize: 12, color: colors.textMuted, marginTop: 4, fontWeight: '600' },

  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoLabel: { color: colors.textMuted, fontSize: 14 },
  infoValue: { color: colors.text, fontWeight: '700', fontSize: 14 },

  spaceCurrent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  spaceCurrentLabel: { color: colors.textMuted, fontSize: 14 },
  spaceCurrentPill: {
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  spaceCurrentPillText: { color: colors.primary, fontWeight: '800', fontSize: 13 },

  shortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  shortcutLabel: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  shortcutArrow: { color: colors.primary, fontSize: 18, fontWeight: '700' },

  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#FED7AA',
  },
  barTitle: { color: '#9A3412', fontWeight: '800', fontSize: 14 },
  barText: { color: '#C2410C', fontSize: 12, marginTop: 3, lineHeight: 17 },
  barBtn: { backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  barBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});

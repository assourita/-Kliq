import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../../src/components/ui';
import { Input, PrimaryButton } from '../../../src/components/buttons';
import { Avatar, InfoBanner, Panel, SectionHeader, SoftButton, StatusPill, type Tone } from '../../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, FieldTitle, KeyValue, notify, shortDate, ToggleRow } from '../../../src/components/admin';
import {
  approveKyc,
  deleteUser,
  getUser,
  KYC_LABELS,
  resetUserPassword,
  updateUser,
  USER_TYPE_LABELS,
  type AdminUser,
  type AdminUserType,
} from '../../../src/api/admin';
import { colors, spacing } from '../../../src/constants/theme';

const KYC_TONE: Record<string, Tone> = { verified: 'success', pending: 'warning', rejected: 'danger' };

export default function AdminUserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    user_type: 'client' as AdminUserType,
    kyc_status: 'pending',
    is_active: true,
  });

  const load = useCallback(async () => {
    try {
      const u = await getUser(String(id));
      setUser(u);
      setForm({
        first_name: u.first_name || '',
        last_name: u.last_name || '',
        email: u.email || '',
        phone_number: u.phone_number || '',
        user_type: u.user_type,
        kyc_status: u.kyc_status,
        is_active: u.is_active,
      });
    } catch (e) {
      notify('Compte introuvable', errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const u = await updateUser(String(id), form);
      setUser(u);
      notify('Compte mis à jour');
    } catch (e) {
      notify('Erreur', errorMessage(e, 'Enregistrement impossible'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async () => {
    if (!user) return;
    const next = !user.is_active;
    if (!(await confirmAction(next ? 'Réactiver ce compte ?' : 'Désactiver ce compte ?', `${user.email}`, next ? 'Réactiver' : 'Désactiver', !next))) return;
    try {
      const u = await updateUser(user.id, { is_active: next });
      setUser(u);
      set('is_active', u.is_active);
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  const verify = async () => {
    if (!user) return;
    try {
      const u = await approveKyc(user.id);
      setUser(u);
      set('kyc_status', u.kyc_status);
      notify('KYC approuvé');
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  const reset = async () => {
    if (!user) return;
    if (!(await confirmAction('Réinitialiser le mot de passe ?', `Un mot de passe temporaire sera généré pour ${user.email}.`, 'Réinitialiser'))) return;
    try {
      const r = await resetUserPassword(user.id);
      setTempPassword(r.temporary_password);
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  const remove = async () => {
    if (!user) return;
    if (!(await confirmAction('Supprimer définitivement ce compte ?', `${user.first_name} ${user.last_name} — cette action est irréversible.`, 'Supprimer', true))) return;
    try {
      await deleteUser(user.id);
      notify('Compte supprimé');
      router.back();
    } catch (e) {
      notify('Erreur', errorMessage(e, 'Suppression impossible'));
    }
  };

  if (loading) {
    return (
      <AppLayout showBack title="Compte">
        <Loader />
      </AppLayout>
    );
  }
  if (!user) {
    return (
      <AppLayout showBack title="Compte">
        <InfoBanner icon="alert-circle" text="Ce compte est introuvable." />
      </AppLayout>
    );
  }

  return (
    <AppLayout showBack title="Compte">
      <Panel style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
        <Avatar name={`${user.first_name} ${user.last_name}`} uri={user.profile_picture} size={72} />
        <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text, marginTop: 10 }}>
          {`${user.first_name} ${user.last_name}`.trim() || user.username}
        </Text>
        <Text style={{ color: colors.textMuted, marginTop: 2 }}>{user.email}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          <StatusPill label={USER_TYPE_LABELS[user.user_type] || user.user_type} tone="violet" />
          <StatusPill label={KYC_LABELS[user.kyc_status] || user.kyc_status} tone={KYC_TONE[user.kyc_status] || 'neutral'} />
          <StatusPill label={user.is_active ? 'Actif' : 'Désactivé'} tone={user.is_active ? 'success' : 'danger'} />
        </View>
      </Panel>

      <SectionHeader title="Informations" />
      <Panel>
        <KeyValue label="Identifiant" value={user.username} />
        <KeyValue label="Téléphone" value={user.phone_number} />
        <KeyValue label="Email vérifié" value={user.email_verified ? 'Oui' : 'Non'} />
        <KeyValue label="NINA" value={user.nina} />
        <KeyValue label="Portefeuille" value={user.wallet_address} />
        <KeyValue label="Inscrit le" value={shortDate(user.created_at)} />
        <KeyValue label="Dernière connexion" value={shortDate(user.last_login)} last />
      </Panel>

      <SectionHeader title="Actions rapides" />
      <Panel>
        <ActionRow>
          {user.kyc_status !== 'verified' ? <SoftButton label="Approuver le KYC" icon="shield-checkmark" onPress={verify} /> : null}
          <SoftButton label="Pièces d'identité" icon="images" onPress={() => router.push(`/admin/kyc/${user.id}`)} />
          <SoftButton label={user.is_active ? 'Désactiver' : 'Réactiver'} icon={user.is_active ? 'pause-circle' : 'play-circle'} danger={user.is_active} onPress={toggleActive} />
          <SoftButton label="Mot de passe temporaire" icon="key" onPress={reset} />
          <SoftButton label="Supprimer" icon="trash" danger onPress={remove} />
        </ActionRow>
        {tempPassword ? (
          <View style={{ marginTop: spacing.md }}>
            <InfoBanner icon="key" title="Mot de passe temporaire" text={`${tempPassword}\nCopiez-le maintenant et transmettez-le à l'utilisateur : il ne sera plus affiché.`} />
          </View>
        ) : null}
      </Panel>

      <SectionHeader title="Modifier le compte" />
      <Panel>
        <FieldTitle>Prénom</FieldTitle>
        <Input value={form.first_name} onChangeText={(v) => set('first_name', v)} />
        <FieldTitle>Nom</FieldTitle>
        <Input value={form.last_name} onChangeText={(v) => set('last_name', v)} />
        <FieldTitle>Email</FieldTitle>
        <Input value={form.email} onChangeText={(v) => set('email', v)} autoCapitalize="none" keyboardType="email-address" />
        <FieldTitle>Téléphone</FieldTitle>
        <Input value={form.phone_number} onChangeText={(v) => set('phone_number', v)} keyboardType="phone-pad" />
        <FieldTitle>Type de compte</FieldTitle>
        <ChipGroup
          options={Object.entries(USER_TYPE_LABELS).map(([k, label]) => ({ id: k, label }))}
          value={form.user_type}
          onChange={(v) => set('user_type', v as AdminUserType)}
        />
        <FieldTitle>Statut KYC</FieldTitle>
        <ChipGroup
          options={['pending', 'verified', 'rejected', 'not_required'].map((k) => ({ id: k, label: KYC_LABELS[k] }))}
          value={form.kyc_status}
          onChange={(v) => set('kyc_status', v)}
        />
        <ToggleRow label="Compte actif" value={form.is_active} onChange={(v) => set('is_active', v)} last />
        <View style={{ height: spacing.sm }} />
        <PrimaryButton label="Enregistrer" onPress={save} loading={saving} />
      </Panel>
    </AppLayout>
  );
}

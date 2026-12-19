import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { ChipGroup } from '../../../src/components/ui';
import { Input, PasswordInput, PrimaryButton } from '../../../src/components/buttons';
import { Panel, ScreenIntro } from '../../../src/components/premium';
import { errorMessage, FieldTitle, notify, ToggleRow } from '../../../src/components/admin';
import { createUser, KYC_LABELS, USER_TYPE_LABELS, type AdminUserType } from '../../../src/api/admin';
import { spacing } from '../../../src/constants/theme';

export default function AdminNewUserScreen() {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    password: '',
    password_confirm: '',
    phone_number: '',
    user_type: 'client' as AdminUserType,
    kyc_status: 'not_required',
    is_active: true,
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const valid =
    form.first_name.trim() && form.last_name.trim() && /\S+@\S+\.\S+/.test(form.email) && form.username.trim()
    && form.password.length >= 8 && form.password === form.password_confirm;

  const submit = async () => {
    if (!valid) {
      notify('Formulaire incomplet', 'Renseignez tous les champs. Le mot de passe doit faire au moins 8 caractères et être confirmé.');
      return;
    }
    setSaving(true);
    try {
      const r = await createUser(form);
      const u = 'user' in r ? r.user : r;
      notify('Compte créé', `${u.first_name} ${u.last_name}`);
      router.replace(`/admin/users/${u.id}`);
    } catch (e) {
      notify('Création impossible', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout showBack title="Nouveau compte">
      <ScreenIntro eyebrow="Utilisateurs" title="Créer un compte" subtitle="Le compte est utilisable tout de suite avec ce mot de passe." />
      <Panel>
        <FieldTitle>Prénom *</FieldTitle>
        <Input value={form.first_name} onChangeText={(v) => set('first_name', v)} />
        <FieldTitle>Nom *</FieldTitle>
        <Input value={form.last_name} onChangeText={(v) => set('last_name', v)} />
        <FieldTitle>Email *</FieldTitle>
        <Input value={form.email} onChangeText={(v) => set('email', v)} autoCapitalize="none" keyboardType="email-address" />
        <FieldTitle>Identifiant *</FieldTitle>
        <Input value={form.username} onChangeText={(v) => set('username', v)} autoCapitalize="none" />
        <FieldTitle>Téléphone</FieldTitle>
        <Input value={form.phone_number} onChangeText={(v) => set('phone_number', v)} keyboardType="phone-pad" placeholder="+223…" />
        <FieldTitle>Mot de passe * (8 caractères minimum)</FieldTitle>
        <PasswordInput value={form.password} onChangeText={(v) => set('password', v)} />
        <FieldTitle>Confirmer le mot de passe *</FieldTitle>
        <PasswordInput value={form.password_confirm} onChangeText={(v) => set('password_confirm', v)} />
        <FieldTitle>Type de compte</FieldTitle>
        <ChipGroup
          options={Object.entries(USER_TYPE_LABELS).map(([k, label]) => ({ id: k, label }))}
          value={form.user_type}
          onChange={(v) => set('user_type', v as AdminUserType)}
        />
        <FieldTitle>Statut KYC</FieldTitle>
        <ChipGroup
          options={['not_required', 'pending', 'verified'].map((k) => ({ id: k, label: KYC_LABELS[k] }))}
          value={form.kyc_status}
          onChange={(v) => set('kyc_status', v)}
        />
        <ToggleRow label="Compte actif" value={form.is_active} onChange={(v) => set('is_active', v)} last />
        <View style={{ height: spacing.sm }} />
        <PrimaryButton label="Créer le compte" onPress={submit} loading={saving} disabled={!valid} />
      </Panel>
    </AppLayout>
  );
}

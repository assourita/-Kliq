import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../src/components/ui';
import { Input, PrimaryButton } from '../../src/components/buttons';
import { InfoBanner, Panel, ScreenIntro, SectionHeader } from '../../src/components/premium';
import { confirmAction, errorMessage, FieldTitle, notify, shortDate, ToggleRow } from '../../src/components/admin';
import { getPlatformSettings, updatePlatformSettings, type PlatformSettings } from '../../src/api/admin';
import { spacing } from '../../src/constants/theme';

/** Paramètres globaux de la plateforme (mêmes réglages que le web). */
export default function AdminSettingsScreen() {
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [initial, setInitial] = useState<PlatformSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPlatformSettings()
      .then((r) => {
        setS(r);
        setInitial(r);
      })
      .catch((e) => notify('Erreur', errorMessage(e)));
  }, []);

  if (!s) return <AppLayout><Loader /></AppLayout>;

  const set = <K extends keyof PlatformSettings>(k: K, v: PlatformSettings[K]) => setS((x) => (x ? { ...x, [k]: v } : x));
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  const save = async () => {
    if (s.maintenance_mode && !initial?.maintenance_mode) {
      if (!(await confirmAction('Activer la maintenance ?', 'Les utilisateurs ne pourront plus utiliser la plateforme tant que ce mode est actif.', 'Activer', true))) return;
    }
    setSaving(true);
    try {
      const { updated_at: _u, ...payload } = s;
      const r = await updatePlatformSettings(payload);
      setS(r);
      setInitial(r);
      notify('Paramètres enregistrés');
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <ScreenIntro eyebrow="Plateforme" title="Paramètres" subtitle={`Réglages globaux appliqués à tous les espaces. Dernière modification : ${shortDate(s.updated_at)}.`} />

      {s.maintenance_mode ? <InfoBanner icon="construct" text="La plateforme est en maintenance : seuls les administrateurs y ont accès." /> : null}

      <SectionHeader title="Accès" />
      <Panel>
        <ToggleRow label="Mode maintenance" hint="Bloque l'accès aux utilisateurs pendant une intervention." value={s.maintenance_mode} onChange={(v) => set('maintenance_mode', v)} />
        <ToggleRow label="Inscriptions ouvertes" hint="Autorise la création de nouveaux comptes." value={s.registration_open} onChange={(v) => set('registration_open', v)} />
        <ToggleRow label="KYC obligatoire" hint="Exige la vérification d'identité avant d'utiliser la plateforme." value={s.require_kyc} onChange={(v) => set('require_kyc', v)} />
        <ToggleRow label="Double authentification admin" hint="Impose la 2FA aux comptes administrateurs." value={s.require_2fa_admin} onChange={(v) => set('require_2fa_admin', v)} last />
      </Panel>

      <SectionHeader title="Notifications" />
      <Panel>
        <ToggleRow label="Notifications par email" hint="Envoi des emails transactionnels (missions, paiements, litiges)." value={s.email_notifications} onChange={(v) => set('email_notifications', v)} last />
      </Panel>

      <SectionHeader title="Tarification" />
      <Panel>
        <FieldTitle>Frais de service (%)</FieldTitle>
        <Input keyboardType="decimal-pad" value={String(s.service_fee_percent)} onChangeText={(v) => set('service_fee_percent', v.replace(',', '.').replace(/[^0-9.]/g, ''))} />
        <FieldTitle>Devise par défaut</FieldTitle>
        <ChipGroup options={['XOF', 'EUR', 'USD'].map((c) => ({ id: c, label: c }))} value={s.default_currency} onChange={(v) => set('default_currency', v)} />
      </Panel>

      <View style={{ height: spacing.md }} />
      <PrimaryButton label={dirty ? 'Enregistrer les modifications' : 'Aucune modification'} onPress={save} loading={saving} disabled={!dirty} />
    </AppLayout>
  );
}

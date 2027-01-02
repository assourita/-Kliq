import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { ApiError } from '../src/api/client';
import { deleteAccount, getDeletionStatus } from '../src/api/profile';
import { Input, PasswordInput, SecondaryButton } from '../src/components/buttons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { InfoBanner, Panel } from '../src/components/premium';
import { FieldLabel, Loader } from '../src/components/ui';
import { colors, spacing } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';

/** Suppression du compte dans l'appli (règle Google Play). */
export default function DeleteAccountScreen() {
  const { logout } = useAuth();
  const [status, setStatus] = useState<{ blockers: string[]; password_required: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDeletionStatus().then(setStatus).catch(() => setFailed(true));
  }, []);

  const submit = async () => {
    if (busy) return;
    if (confirm.trim().toUpperCase() !== 'SUPPRIMER') {
      Alert.alert('Confirmation', 'Écrivez SUPPRIMER pour confirmer.');
      return;
    }
    setBusy(true);
    try {
      const res = await deleteAccount({ confirm, password });
      await logout();
      Alert.alert('Compte supprimé', res.message);
      router.replace('/login');
    } catch (e) {
      Alert.alert('Suppression impossible', e instanceof ApiError ? e.message : 'Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout title="Supprimer mon compte" showBack scroll>
      <Panel>
        <Text style={styles.title}>Ce qui est effacé</Text>
        <Text style={styles.text}>
          Nom, e-mail, téléphone, adresse, photo, pièces d’identité, position, moyens de paiement et notifications.
          C’est immédiat et définitif.
        </Text>
        <Text style={styles.title}>Ce qui est conservé</Text>
        <Text style={styles.text}>
          Les missions, paiements et avis déjà échangés, sous le nom « Compte supprimé ».
        </Text>
      </Panel>

      {failed ? <InfoBanner icon="alert-circle" text="Connexion impossible. Réessayez plus tard." /> : null}
      {!status && !failed ? <Loader /> : null}
      {status?.blockers.map((b) => <InfoBanner key={b} icon="alert-circle" text={b} />)}

      {status && !status.blockers.length ? (
        <Panel>
          {status.password_required ? (
            <>
              <FieldLabel>Mot de passe</FieldLabel>
              <PasswordInput placeholder="••••••••" value={password} onChangeText={setPassword} />
            </>
          ) : null}
          <FieldLabel>Écrivez SUPPRIMER pour confirmer</FieldLabel>
          <Input autoCapitalize="characters" value={confirm} onChangeText={setConfirm} />
          <SecondaryButton danger label={busy ? 'Suppression…' : 'Supprimer définitivement'} onPress={submit} />
        </Panel>
      ) : null}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 4 },
  text: { fontSize: 13.5, lineHeight: 20, color: colors.textMuted, marginBottom: spacing.sm },
});

import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { fundDeposit, getDeposits, getProviderProfile, type ProviderDeposit } from '../src/api/deposits';
import { fundEnterpriseDeposit, getEnterpriseProfile } from '../src/api/enterprise';
import { getPaymentMethods } from '../src/api/payments';
import { useAuth } from '../src/context/AuthContext';
import { PrimaryButton } from '../src/components/buttons';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  HeroCard,
  InfoBanner,
  ListRow,
  Panel,
  SectionHeader,
  SecureBanner,
  StatusPill,
  type Tone,
} from '../src/components/premium';
import { DEFAULT_PHONE_PREFIX, formatXOF, MOBILE_MONEY_OPERATORS } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import type { Operator } from '../src/types';

const STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  locked: 'Bloquée',
  released: 'Libérée',
  forfeited: 'Perdue',
};

export default function DepositScreen() {
  const { activeRole } = useAuth();
  const isEnterprise = activeRole === 'enterprise';
  const [balance, setBalance] = useState(0);
  const [locked, setLocked] = useState(0);
  const [deposits, setDeposits] = useState<ProviderDeposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [amount, setAmount] = useState('10000');
  const [phone, setPhone] = useState('');
  const [operator, setOperator] = useState<Operator>('orange');
  const [otp, setOtp] = useState('1234');
  const [showForm, setShowForm] = useState(false);
  const [funding, setFunding] = useState(false);

  const load = useCallback(async () => {
    try {
      if (isEnterprise) {
        const profile = await getEnterpriseProfile();
        setBalance(Number(profile?.deposit_balance ?? 0));
        setLocked(Number(profile?.deposit_locked ?? 0));
        setDeposits([]);
      } else {
        const [profile, list] = await Promise.all([getProviderProfile(), getDeposits()]);
        setBalance(Number(profile?.deposit_balance ?? 0));
        setLocked(Number(profile?.deposit_locked ?? 0));
        setDeposits(list);
      }
    } catch {
      setBalance(0);
      setLocked(0);
      setDeposits([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isEnterprise]);

  useEffect(() => {
    load();
    getPaymentMethods()
      .then((methods) => {
        const mm = methods.find((m) => m.is_default) || methods[0];
        if (mm?.phone_number) setPhone(mm.phone_number);
        if (mm?.operator) setOperator(mm.operator as Operator);
      })
      .catch(() => {});
  }, [load]);

  const submitDeposit = async () => {
    const value = Number(amount.replace(/\s/g, ''));
    if (!value || value < 1000) {
      Alert.alert('Montant', 'Minimum 1 000 XOF.');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Mobile Money', 'Saisissez votre numéro Mobile Money.');
      return;
    }
    setFunding(true);
    try {
      const payload = {
        amount: value,
        phone_number: phone.trim(),
        operator,
        otp: otp.trim() || undefined,
      };
      const res = isEnterprise
        ? await fundEnterpriseDeposit(payload)
        : await fundDeposit(payload);
      setBalance(res.deposit_balance);
      setLocked(res.deposit_locked);
      setShowForm(false);
      await load();
      Alert.alert('Succès', res.message || 'Paiement Mobile Money confirmé — caution alimentée.');
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Paiement impossible';
      Alert.alert('Erreur', msg);
    } finally {
      setFunding(false);
    }
  };

  const presets = [5000, 10000, 25000, 50000];

  return (
    <AppLayout
      title={isEnterprise ? 'Caution entreprise' : 'Caution'}
      showBack
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {loading ? (
        <Loader />
      ) : (
        <>
          <HeroCard
            icon="shield-checkmark"
            label="Caution disponible"
            amount={formatXOF(balance)}
            caption={isEnterprise ? 'Utilisable pour accepter des missions' : 'Utilisable pour postuler aux missions qui l’exigent'}
            actionLabel={showForm ? 'Fermer' : 'Déposer'}
            onAction={() => setShowForm((v) => !v)}
            stats={[
              { icon: 'lock-closed', value: formatXOF(locked), label: 'Bloquée' },
              { icon: 'layers', value: deposits.length, label: 'Dépôts' },
            ]}
          />

          {locked > 0 ? (
            <SecureBanner
              title="Caution sécurisée"
              text={`${formatXOF(locked)} bloqués pendant vos missions en cours, libérés à leur validation.`}
            />
          ) : null}

          {showForm ? (
            <Panel>
              <Text style={styles.formTitle}>Alimenter ma caution</Text>
              <Text style={styles.formHint}>Débit depuis votre compte Orange Money ou Moov Money.</Text>

              <Text style={styles.formLabel}>Montant</Text>
              <View style={styles.presets}>
                {presets.map((p) => {
                  const on = Number(amount.replace(/\s/g, '')) === p;
                  return (
                    <Pressable key={p} style={[styles.preset, on && styles.presetOn]} onPress={() => setAmount(String(p))}>
                      <Text style={[styles.presetText, on && styles.presetTextOn]}>{formatXOF(p)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput style={styles.input} keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="Autre montant (min. 1 000)" placeholderTextColor="#A3A3B8" />

              <Text style={styles.formLabel}>Opérateur</Text>
              <View style={styles.ops}>
                {MOBILE_MONEY_OPERATORS.map((op) => {
                  const on = operator === op.id;
                  return (
                    <Pressable
                      key={op.id}
                      style={[styles.opBtn, on && { borderColor: op.color, backgroundColor: `${op.color}14` }]}
                      onPress={() => setOperator(op.id)}
                    >
                      <View style={[styles.opDot, { backgroundColor: op.color }]} />
                      <Text style={[styles.opText, on && { color: colors.text }]}>{op.name}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.formLabel}>Numéro Mobile Money</Text>
              <TextInput
                style={styles.input}
                keyboardType="phone-pad"
                placeholder={`${DEFAULT_PHONE_PREFIX} 70 00 00 00`}
                placeholderTextColor="#A3A3B8"
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.formLabel}>Code de confirmation</Text>
              <TextInput style={styles.input} keyboardType="number-pad" value={otp} onChangeText={setOtp} maxLength={6} />
              <Text style={styles.otpHint}>Mode test : 1234</Text>

              <PrimaryButton label={`Payer ${formatXOF(Number(amount.replace(/\s/g, '')) || 0)}`} loading={funding} onPress={submitDeposit} />
            </Panel>
          ) : null}

          <SectionHeader title="Historique" />
          <Panel style={{ paddingVertical: deposits.length ? 2 : 14 }}>
            {deposits.length === 0 ? (
              <PremiumEmpty
                icon="shield-outline"
                title={isEnterprise ? 'Historique disponible sur le web' : 'Aucun dépôt pour l’instant'}
                text={isEnterprise ? undefined : 'Déposez une caution pour accéder aux missions qui l’exigent.'}
                actionLabel={isEnterprise || showForm ? undefined : 'Déposer'}
                onAction={isEnterprise || showForm ? undefined : () => setShowForm(true)}
              />
            ) : (
              deposits.map((d, i) => (
                <ListRow
                  key={d.id}
                  leading={<Avatar icon={d.status === 'locked' ? 'lock-closed' : 'shield-checkmark'} size={40} />}
                  title={formatXOF(Number(d.amount))}
                  subtitle={new Date(d.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  meta={d.deposit_tx_hash ? `Réf. ${d.deposit_tx_hash}` : null}
                  pill={<StatusPill label={STATUS_LABELS[d.status] || d.status} tone={STATUS_TONES[d.status] || 'neutral'} />}
                  last={i === deposits.length - 1}
                  chevron={false}
                />
              ))
            )}
          </Panel>

          <InfoBanner
            icon="help-circle"
            title="À quoi sert la caution ?"
            text={isEnterprise
              ? "Elle est bloquée lorsque l'entreprise accepte une mission, avant l'affectation d'un employé, puis libérée à la validation."
              : 'Elle garantit la bonne exécution de vos missions : bloquée pendant la mission, libérée à la fin si tout se passe bien.'}
          />
        </>
      )}
    </AppLayout>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  active: 'success',
  locked: 'warning',
  released: 'violet',
  forfeited: 'danger',
};

const styles = StyleSheet.create({
  formTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  formHint: { fontSize: 12, color: colors.textMuted, marginTop: 2, marginBottom: spacing.sm },
  formLabel: { fontWeight: '700', color: colors.text, fontSize: 13, marginBottom: 7, marginTop: spacing.sm },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  preset: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: colors.surface },
  presetOn: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  presetText: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted },
  presetTextOn: { color: colors.primary },
  input: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 4,
    backgroundColor: colors.surface,
    fontSize: 15,
    color: colors.text,
  },
  ops: { flexDirection: 'row', gap: spacing.sm },
  opBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: colors.surface,
  },
  opDot: { width: 10, height: 10, borderRadius: 5 },
  opText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  otpHint: { fontSize: 11.5, color: colors.textMuted, marginBottom: 4 },
});

import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  createPaymentMethod,
  deletePaymentMethod,
  getPaymentMethods,
  getPayments,
  requestRefund,
  setDefaultPaymentMethod,
} from '../src/api/payments';
import { Ionicons } from '@expo/vector-icons';
import { Input, PrimaryButton } from '../src/components/buttons';
import { ChipGroup, FieldLabel, Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  EmptyState as PremiumEmpty,
  HeroCard,
  Panel,
  ScreenIntro,
  SectionHeader,
  SoftButton,
  StatusPill,
  type Tone,
} from '../src/components/premium';
import { DEFAULT_PHONE_PREFIX, formatXOF, MOBILE_MONEY_OPERATORS } from '../src/constants/africa';
import { colors } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import type { Payment, PaymentMethod } from '../src/types';

const OPERATOR_OPTIONS = MOBILE_MONEY_OPERATORS.map((o) => ({ id: o.id, label: o.name, color: o.color }));

const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  completed: { label: 'Payé', tone: 'success' },
  pending: { label: 'En attente', tone: 'warning' },
  processing: { label: 'En cours', tone: 'info' },
  failed: { label: 'Échoué', tone: 'danger' },
  refunded: { label: 'Remboursé', tone: 'neutral' },
};

export default function PaymentsScreen() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [operator, setOperator] = useState('orange');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([getPaymentMethods(), getPayments()]);
      setMethods(m);
      setPayments(p);
    } catch {
      setMethods([]);
      setPayments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addMethod = async () => {
    const digits = phone.replace(/\s/g, '');
    if (!digits) {
      Alert.alert('Numéro requis', 'Saisissez un numéro Mobile Money.');
      return;
    }
    setSaving(true);
    try {
      await createPaymentMethod({
        type: 'mobile_money',
        operator,
        phone_number: digits.startsWith('+') ? digits : `${DEFAULT_PHONE_PREFIX}${digits}`,
        is_default: methods.length === 0,
      });
      setPhone('');
      setShowAdd(false);
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Ajout impossible');
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (id: string) => {
    try {
      await setDefaultPaymentMethod(id);
      await load();
    } catch {
      Alert.alert('Erreur', 'Action impossible');
    }
  };

  const removeMethod = (id: string) => {
    Alert.alert('Supprimer', 'Retirer cette méthode de paiement ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePaymentMethod(id);
            await load();
          } catch {
            Alert.alert('Erreur', 'Suppression impossible');
          }
        },
      },
    ]);
  };

  const refund = (payment: Payment) => {
    Alert.alert('Remboursement', `Demander le remboursement de ${formatXOF(payment.amount)} ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Demander',
        onPress: async () => {
          try {
            await requestRefund(payment.id, 'other', 'Demande via app mobile');
            Alert.alert('OK', 'Demande de remboursement envoyée.');
            await load();
          } catch (e) {
            Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Remboursement impossible');
          }
        },
      },
    ]);
  };

  const paidTotal = payments.filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);
  const pendingCount = payments.filter((p) => p.status === 'pending' || p.status === 'processing').length;
  const refundedCount = payments.filter((p) => p.status === 'refunded').length;

  return (
    <AppLayout refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <ScreenIntro
        eyebrow="Finance"
        title="Paiements"
        subtitle="Vos paiements Mobile Money, sécurisés en escrow jusqu'à la validation."
      />

      {loading ? (
        <Loader />
      ) : (
        <>
          <HeroCard
            icon="card"
            label="Total payé"
            amount={formatXOF(paidTotal)}
            caption="Fonds bloqués en escrow puis versés au prestataire"
            stats={[
              { icon: 'receipt', value: payments.length, label: 'Paiements' },
              { icon: 'time', value: pendingCount, label: 'En attente' },
              { icon: 'return-down-back', value: refundedCount, label: 'Remboursés' },
            ]}
          />

          <SectionHeader
            title="Moyens de paiement"
            actionLabel={showAdd ? 'Fermer' : 'Ajouter'}
            onAction={() => setShowAdd((v) => !v)}
          />

          {showAdd ? (
            <Panel>
              <Text style={styles.formTitle}>Nouveau compte Mobile Money</Text>
              <FieldLabel>Opérateur</FieldLabel>
              <ChipGroup options={OPERATOR_OPTIONS} value={operator} onChange={setOperator} />
              <FieldLabel>Numéro</FieldLabel>
              <Input
                placeholder="70 XX XX XX"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
              <PrimaryButton label="Enregistrer" onPress={addMethod} loading={saving} />
            </Panel>
          ) : null}

          <Panel style={{ paddingVertical: 4 }}>
            {methods.length === 0 ? (
              <PremiumEmpty
                icon="phone-portrait"
                title="Aucun moyen de paiement"
                text="Ajoutez un compte Orange Money ou Moov Money pour financer vos missions."
                actionLabel={showAdd ? undefined : 'Ajouter un compte'}
                onAction={showAdd ? undefined : () => setShowAdd(true)}
              />
            ) : (
              methods.map((m, i) => {
                const op = MOBILE_MONEY_OPERATORS.find((o) => o.id === m.operator);
                return (
                  <View key={m.id} style={[styles.method, i < methods.length - 1 && styles.methodBorder]}>
                    <View style={[styles.opDot, { backgroundColor: `${op?.color || colors.primary}1A` }]}>
                      <Ionicons name="phone-portrait" size={18} color={op?.color || colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.methodName} numberOfLines={1}>{op?.name || m.display_name || m.operator}</Text>
                      <Text style={styles.methodSub}>{m.phone_number}</Text>
                    </View>
                    {m.is_default ? (
                      <StatusPill label="Par défaut" tone="violet" />
                    ) : (
                      <Pressable onPress={() => makeDefault(m.id)} hitSlop={6}>
                        <Text style={styles.link}>Par défaut</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => removeMethod(m.id)} hitSlop={8} style={styles.trash}>
                      <Ionicons name="trash-outline" size={17} color={colors.danger} />
                    </Pressable>
                  </View>
                );
              })
            )}
          </Panel>

          <SectionHeader title="Historique" />
          <Panel style={{ paddingVertical: 4 }}>
            {payments.length === 0 ? (
              <PremiumEmpty icon="receipt" title="Aucun paiement" text="Vos paiements de missions apparaîtront ici." />
            ) : (
              payments.map((p, i) => {
                const st = PAYMENT_STATUS[p.status] || { label: p.status, tone: 'neutral' as Tone };
                const canRefund = p.status === 'completed';
                const op = MOBILE_MONEY_OPERATORS.find((o) => o.id === p.operator);
                return (
                  <View key={p.id} style={[styles.pay, i < payments.length - 1 && styles.methodBorder]}>
                    <View style={styles.payTop}>
                      <View style={styles.payIcon}>
                        <Ionicons name="arrow-up" size={16} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.payAmount}>{formatXOF(p.amount)}</Text>
                        <Text style={styles.methodSub}>
                          {op?.name || p.operator || 'Mobile Money'} · {new Date(p.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </Text>
                      </View>
                      <StatusPill label={st.label} tone={st.tone} />
                    </View>
                    {p.escrow_tx_hash ? (
                      <View style={styles.hashRow}>
                        <Ionicons name="lock-closed" size={11} color={colors.textMuted} />
                        <Text style={styles.hash} numberOfLines={1}>Escrow {p.escrow_tx_hash}</Text>
                      </View>
                    ) : null}
                    {canRefund ? (
                      <View style={styles.payActions}>
                        <SoftButton label="Demander un remboursement" icon="return-down-back" onPress={() => refund(p)} />
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </Panel>
        </>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  formTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  methodBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EFF6' },
  opDot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  methodName: { fontWeight: '800', color: colors.text, fontSize: 14 },
  methodSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  link: { color: colors.primary, fontWeight: '800', fontSize: 12 },
  trash: { padding: 6, marginLeft: 2 },
  pay: { paddingVertical: 12 },
  payTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payAmount: { fontWeight: '800', fontSize: 15.5, color: colors.text, letterSpacing: -0.2 },
  hashRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, marginLeft: 50 },
  hash: { color: colors.textMuted, fontSize: 11, flex: 1 },
  payActions: { marginTop: 10, marginLeft: 50, alignItems: 'flex-start' },
});

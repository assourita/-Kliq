import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ApiError } from '../src/api/client';
import { getPaymentMethods } from '../src/api/payments';
import {
  buy, getOffers, listPurchases, syncPurchase,
  type Purchase, type PurchaseKind, type SubscriptionOffers,
} from '../src/api/subscriptions';
import { PrimaryButton } from '../src/components/buttons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { InfoBanner, Panel, SectionHeader, StatusPill } from '../src/components/premium';
import { Loader } from '../src/components/ui';
import { formatXOF, MOBILE_MONEY_OPERATORS } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import type { Operator } from '../src/types';

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '');

/** Abonnement, mise en avant et quota (paiement direct). Params optionnels : kind, missionId. */
export default function SubscriptionScreen() {
  const params = useLocalSearchParams<{ kind?: PurchaseKind; missionId?: string }>();
  const [offers, setOffers] = useState<SubscriptionOffers | null>(null);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PurchaseKind | null>(params.kind || null);
  const [phone, setPhone] = useState('');
  const [operator, setOperator] = useState<Operator>('orange');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Purchase | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, p] = await Promise.all([getOffers(), listPurchases()]);
      setOffers(o);
      setPurchases(p);
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Chargement impossible');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    getPaymentMethods()
      .then((methods) => {
        const mm = methods.find((m) => m.is_default) || methods[0];
        if (mm?.phone_number) setPhone(mm.phone_number);
        if (mm?.operator) setOperator(mm.operator as Operator);
      })
      .catch(() => {});
  }, [load]);

  const pay = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const p = await buy({
        kind: selected,
        mission_id: selected === 'mission_boost' ? params.missionId : undefined,
        phone_number: phone.trim(),
        operator,
      });
      if (p.status === 'paid') {
        Alert.alert('Paiement reçu', `Actif jusqu’au ${fmtDate(p.ends_at)}.`);
        setSelected(null);
        void load();
      } else {
        setPending(p);
        if (p.checkout_url) void Linking.openURL(p.checkout_url);
      }
    } catch (e) {
      Alert.alert('Paiement impossible', e instanceof ApiError ? e.message : 'Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const p = await syncPurchase(pending.id);
      if (p.status === 'paid') {
        Alert.alert('Paiement reçu', `Actif jusqu’au ${fmtDate(p.ends_at)}.`);
        setPending(null);
        setSelected(null);
        void load();
      } else if (p.status === 'failed') {
        Alert.alert('Paiement échoué', 'Le paiement n’a pas abouti.');
        setPending(null);
      } else {
        Alert.alert('En attente', 'Le paiement n’est pas encore confirmé.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading || !offers) {
    return <AppLayout title="Abonnement" showBack><Loader /></AppLayout>;
  }

  const subKind = offers.subscription_kind;
  const cards: { kind: PurchaseKind; perks: string; activeUntil?: string | null }[] = params.kind === 'mission_boost'
    ? [{ kind: 'mission_boost', perks: 'Votre mission s’affiche en tête de la liste des missions disponibles.' }]
    : [
        { kind: subKind, perks: 'Candidatures illimitées, sans commission sur vos missions.', activeUntil: offers.active_subscription?.ends_at },
        { kind: 'profile_boost' as const, perks: 'Votre profil remonte en tête des suggestions faites aux clients.', activeUntil: offers.profile_boost_until },
        {
          kind: 'client_regular' as const,
          perks: 'Un conseiller joignable sur WhatsApp, qui vous aide à trouver un prestataire vérifié, et un bilan de vos missions chaque mois.',
          activeUntil: offers.client_regular?.ends_at,
        },
      ].filter((c) => offers.kinds.includes(c.kind));
  const sellsToProviders = offers.kinds.includes('profile_boost');
  const regular = offers.client_regular;

  return (
    <AppLayout title={params.kind === 'mission_boost' ? 'Mettre en avant' : 'Abonnement'} showBack>
      {params.kind !== 'mission_boost' && sellsToProviders ? (
        <InfoBanner
          icon="paper-plane-outline"
          title={offers.launch_free_until ? 'Période de lancement' : 'Candidatures ce mois-ci'}
          text={offers.launch_free_until
            ? `Candidatures illimitées et gratuites jusqu’au ${fmtDate(offers.launch_free_until)}.`
            : offers.quota.unlimited
            ? 'Illimitées grâce à votre abonnement.'
            : `${offers.quota.used} / ${offers.quota.limit} gratuites utilisées (${offers.quota.remaining} restantes).`}
        />
      ) : null}

      {cards.map((c) => (
        <Panel key={c.kind}>
          <Text style={styles.title}>{offers.labels[c.kind]}</Text>
          <Text style={styles.price}>
            {formatXOF(offers.prices[c.kind])}
            <Text style={styles.per}> / {offers.durations[c.kind]} jours</Text>
          </Text>
          <Text style={styles.perks}>{c.perks}</Text>
          {c.activeUntil ? <Text style={styles.active}>Actif jusqu’au {fmtDate(c.activeUntil)}</Text> : null}
          <PrimaryButton
            compact
            label={selected === c.kind ? 'Sélectionné' : (c.activeUntil ? 'Prolonger' : 'Choisir')}
            onPress={() => { setSelected(c.kind); setPending(null); }}
          />
        </Panel>
      ))}

      {regular && params.kind !== 'mission_boost' ? (
        <Panel>
          <Text style={styles.title}>Mon bilan du mois</Text>
          <Text style={styles.perks}>
            {regular.summary.published} mission(s) publiée(s), {regular.summary.completed} terminée(s), {formatXOF(regular.summary.spent)} de prestations.
          </Text>
          {regular.whatsapp_url ? (
            <PrimaryButton compact label="Écrire à mon conseiller" onPress={() => void Linking.openURL(regular.whatsapp_url)} />
          ) : null}
        </Panel>
      ) : null}

      {selected && !pending ? (
        <Panel>
          <Text style={styles.label}>Opérateur</Text>
          <View style={styles.ops}>
            {MOBILE_MONEY_OPERATORS.map((op) => {
              const on = operator === op.id;
              return (
                <Pressable key={op.id} style={[styles.op, on && { borderColor: op.color }]} onPress={() => setOperator(op.id as Operator)}>
                  <Text style={styles.opText}>{op.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.label}>Numéro Mobile Money</Text>
          <TextInput style={styles.input} keyboardType="phone-pad" value={phone} onChangeText={setPhone}
            placeholder="+223 70 00 00 00" placeholderTextColor="#A3A3B8" />
          <PrimaryButton
            label={`Payer ${formatXOF(offers.prices[selected])}`}
            onPress={pay}
            loading={busy}
            disabled={!phone.trim()}
          />
        </Panel>
      ) : null}

      {pending ? (
        <Panel>
          <Text style={styles.perks}>
            {pending.message || 'Validez le paiement sur votre téléphone ou sur la page de paiement.'}
          </Text>
          <PrimaryButton label="J’ai validé, vérifier" onPress={check} loading={busy} />
        </Panel>
      ) : null}

      {purchases.length ? <SectionHeader title="Historique" /> : null}
      {purchases.map((p) => (
        <View key={p.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{p.kind_label}{p.mission_title ? ` — ${p.mission_title}` : ''}</Text>
            <Text style={styles.rowSub}>{formatXOF(Number(p.amount))} · {fmtDate(p.created_at)}</Text>
          </View>
          <StatusPill label={p.status_label} tone={p.status === 'paid' ? 'success' : p.status === 'failed' ? 'danger' : 'warning'} />
        </View>
      ))}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  price: { fontSize: 22, fontWeight: '800', color: colors.text, marginVertical: spacing.sm },
  per: { fontSize: 14, fontWeight: '400', color: colors.textMuted },
  perks: { color: colors.textMuted, marginBottom: spacing.sm },
  active: { color: '#166534', fontWeight: '700', marginBottom: spacing.sm },
  label: { fontWeight: '700', color: colors.text, marginTop: spacing.sm, marginBottom: spacing.sm },
  ops: { flexDirection: 'row', gap: 8 },
  op: { flex: 1, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: spacing.sm, alignItems: 'center' },
  opText: { color: colors.text, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: spacing.md, color: colors.text, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  rowTitle: { color: colors.text, fontWeight: '600' },
  rowSub: { color: colors.textMuted, fontSize: 12 },
});

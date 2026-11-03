import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  acceptEnterpriseInvite,
  getMyEnterpriseInvites,
  rejectEnterpriseInvite,
  type EnterpriseInvite,
} from '../src/api/enterprise';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  FilterChips,
  GradientButton,
  Panel,
  SoftButton,
  StatusPill,
  type Tone,
} from '../src/components/premium';
import { colors, shadowSoft, spacing } from '../src/constants/theme';
import { useScreenLoad } from '../src/utils/useScreenLoad';
import { useAuth } from '../src/context/AuthContext';
import { ApiError } from '../src/api/client';

const ROLE_LABELS: Record<string, string> = {
  agent: 'Agent terrain',
  manager: 'Manager',
  admin: 'Administrateur',
  hr: 'RH',
  accountant: 'Comptable',
};

const FILTERS = [
  { id: 'pending', label: 'En attente' },
  { id: 'accepted', label: 'Acceptées' },
  { id: 'rejected', label: 'Refusées' },
  { id: 'cancelled', label: 'Annulées' },
  { id: 'expired', label: 'Expirées' },
  { id: 'all', label: 'Tout' },
];

export default function ProviderInvitationsScreen() {
  const { activeRole } = useAuth();
  const [status, setStatus] = useState('pending');
  const [invites, setInvites] = useState<EnterpriseInvite[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (activeRole !== 'provider') return;
    const list = await getMyEnterpriseInvites(status).catch(() => [] as EnterpriseInvite[]);
    setInvites(list);
  }, [activeRole, status]);

  const { loading, refreshing, refresh } = useScreenLoad(load, [load]);

  const respond = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) {
        await acceptEnterpriseInvite(id);
        Alert.alert('Bienvenue', 'Vous avez rejoint cette entreprise.');
      } else {
        await rejectEnterpriseInvite(id);
      }
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
    } finally {
      setBusyId(null);
    }
  };

  if (activeRole !== 'provider') {
    return (
      <AppLayout title="Invitations" showBack>
        <Panel>
          <PremiumEmpty icon="mail" title="Réservé aux prestataires" />
        </Panel>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Invitations" showBack refreshing={refreshing} onRefresh={refresh}>
      <PageHeader
        title="Invitations"
        subtitle="Entreprises qui souhaitent vous intégrer à leur équipe."
        action={(
          <Pressable onPress={() => router.push('/appels')} hitSlop={8}>
            <Text style={styles.headerLink}>Appels</Text>
          </Pressable>
        )}
      />

      <FilterChips
        options={FILTERS}
        value={status}
        onChange={(id) => {
          setStatus(id);
          setExpandedId(null);
        }}
      />

      {loading ? (
        <Loader />
      ) : invites.length === 0 ? (
        <Panel>
          <PremiumEmpty
            icon="mail-open"
            title="Aucune invitation"
            text="Aucune invitation pour ce filtre. Vous pouvez aussi répondre aux appels à candidature."
            actionLabel="Voir les appels"
            onAction={() => router.push('/appels')}
          />
        </Panel>
      ) : (
        invites.map((inv) => {
          const ent = inv.enterprise;
          const pending = inv.status === 'pending';
          const open = expandedId === inv.id;
          return (
            <View key={inv.id} style={[styles.card, shadowSoft]}>
              <View style={styles.head}>
                <Avatar name={inv.enterprise_name} uri={ent?.logo} icon={ent?.logo ? undefined : 'business'} size={48} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.title} numberOfLines={1}>{inv.enterprise_name}</Text>
                  <Text style={styles.meta}>
                    {inv.position || ROLE_LABELS[inv.role] || inv.role}
                    {ent?.city ? ` · ${ent.city}` : ''}
                  </Text>
                </View>
                <StatusPill label={statusLabel(inv)} tone={STATUS_TONES[inv.status] || 'neutral'} />
              </View>

              {inv.message ? <Text style={styles.message}>« {inv.message} »</Text> : null}

              {open && ent ? (
                <View style={styles.details}>
                  {ent.description ? <Text style={styles.detailText}>{ent.description}</Text> : null}
                  {[ent.address, [ent.city, ent.country].filter(Boolean).join(', ')].filter(Boolean).map((line) => (
                    <View key={line} style={styles.detailRow}>
                      <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.detailText}>{line}</Text>
                    </View>
                  ))}
                  {ent.company_phone ? (
                    <View style={styles.detailRow}>
                      <Ionicons name="call-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.detailText}>{ent.company_phone}</Text>
                    </View>
                  ) : null}
                  {ent.company_email ? (
                    <View style={styles.detailRow}>
                      <Ionicons name="mail-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.detailText}>{ent.company_email}</Text>
                    </View>
                  ) : null}
                  {ent.website ? (
                    <View style={styles.detailRow}>
                      <Ionicons name="globe-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.detailText}>{ent.website}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.actions}>
                <Pressable onPress={() => setExpandedId(open ? null : inv.id)} hitSlop={6} style={styles.toggle}>
                  <Text style={styles.toggleText}>{open ? 'Masquer' : "L'entreprise"}</Text>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.primary} />
                </Pressable>
                {pending ? (
                  <View style={styles.respond}>
                    <SoftButton
                      label="Refuser"
                      danger
                      disabled={busyId === inv.id}
                      onPress={() => respond(inv.id, false)}
                    />
                    <GradientButton
                      label={busyId === inv.id ? '…' : 'Accepter'}
                      icon="checkmark"
                      small
                      onPress={() => (busyId ? undefined : respond(inv.id, true))}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          );
        })
      )}
    </AppLayout>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  pending: 'warning',
  accepted: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
  expired: 'neutral',
};

function statusLabel(inv: EnterpriseInvite): string {
  const map: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    rejected: 'Refusée',
    cancelled: 'Annulée',
    expired: 'Expirée',
  };
  return map[inv.status] || inv.status;
}

const styles = StyleSheet.create({
  headerLink: { color: colors.primary, fontWeight: '800', fontSize: 13, marginTop: 6 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  meta: { fontSize: 12, color: colors.textMuted },
  message: {
    marginTop: 10,
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.text,
    lineHeight: 19,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    padding: 10,
  },
  details: { marginTop: 10, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 10, gap: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 12.5, color: colors.text, flexShrink: 1, lineHeight: 18 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggleText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
  respond: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

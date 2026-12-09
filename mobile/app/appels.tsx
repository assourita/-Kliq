import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import {
  applyToRecruitmentCall,
  getMyRecruitmentApplications,
  listOpenRecruitmentCalls,
  type RecruitmentApplication,
  type RecruitmentCall,
} from '../src/api/enterprise';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton } from '../src/components/buttons';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  FilterChips,
  ListRow,
  Panel,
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

const TABS = [
  { id: 'open', label: 'Appels ouverts' },
  { id: 'mine', label: 'Mes candidatures' },
];

export default function ProviderAppelsScreen() {
  const { activeRole } = useAuth();
  const [tab, setTab] = useState('open');
  const [calls, setCalls] = useState<RecruitmentCall[]>([]);
  const [applications, setApplications] = useState<RecruitmentApplication[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (activeRole !== 'provider') return;
    if (tab === 'open') {
      setCalls(await listOpenRecruitmentCalls().catch(() => [] as RecruitmentCall[]));
      return;
    }
    setApplications(await getMyRecruitmentApplications().catch(() => [] as RecruitmentApplication[]));
  }, [activeRole, tab]);

  const { loading, refreshing, refresh } = useScreenLoad(load, [load]);

  const apply = async (call: RecruitmentCall) => {
    setBusyId(call.id);
    try {
      await applyToRecruitmentCall(call.id, messages[call.id] || '');
      Alert.alert('Envoyé', 'Votre candidature a été transmise.');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Candidature impossible');
    } finally {
      setBusyId(null);
    }
  };

  if (activeRole !== 'provider') {
    return (
      <AppLayout title="Appels à candidature" showBack>
        <Panel>
          <PremiumEmpty icon="megaphone" title="Réservé aux prestataires" />
        </Panel>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Appels à candidature" showBack refreshing={refreshing} onRefresh={refresh}>
      <PageHeader
        title="Rejoindre une entreprise"
        subtitle="Postulez aux appels ouverts des entreprises qui recrutent."
        action={(
          <Pressable onPress={() => router.push('/invitations')} hitSlop={8}>
            <Text style={styles.headerLink}>Invitations</Text>
          </Pressable>
        )}
      />

      <FilterChips options={TABS} value={tab} onChange={setTab} />

      {loading ? (
        <Loader />
      ) : tab === 'open' ? (
        calls.length === 0 ? (
          <Panel>
            <PremiumEmpty icon="megaphone" title="Aucun appel ouvert" text="Revenez bientôt : les entreprises publient ici leurs besoins d'équipe." />
          </Panel>
        ) : (
          calls.map((call) => {
            const applied = call.my_application?.status === 'pending' || call.my_application?.status === 'accepted';
            return (
              <View key={call.id} style={[styles.card, shadowSoft]}>
                <View style={styles.head}>
                  <Avatar name={call.enterprise_name} icon="business" size={46} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.title} numberOfLines={2}>{call.title}</Text>
                    <Text style={styles.ent} numberOfLines={1}>
                      {call.enterprise_name}{call.city ? ` · ${call.city}` : ''}
                    </Text>
                  </View>
                  <StatusPill label="Ouvert" tone="success" />
                </View>

                <View style={styles.tags}>
                  <View style={styles.tag}><Text style={styles.tagText}>{ROLE_LABELS[call.role] || call.role}</Text></View>
                  {call.position ? <View style={styles.tag}><Text style={styles.tagText}>{call.position}</Text></View> : null}
                  {call.expires_at ? (
                    <View style={styles.tag}>
                      <Ionicons name="time-outline" size={11} color={colors.textMuted} />
                      <Text style={styles.tagText}>Jusqu'au {new Date(call.expires_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</Text>
                    </View>
                  ) : null}
                </View>

                {call.description ? <Text style={styles.desc} numberOfLines={4}>{call.description}</Text> : null}
                {call.requirements ? (
                  <View style={styles.reqBox}>
                    <Text style={styles.reqTitle}>Prérequis</Text>
                    <Text style={styles.reqText}>{call.requirements}</Text>
                  </View>
                ) : null}

                {applied ? (
                  <View style={styles.appliedRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#15803D" />
                    <Text style={styles.applied}>
                      {call.my_application?.status === 'accepted' ? 'Candidature acceptée' : 'Candidature envoyée'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.apply}>
                    <TextInput
                      style={styles.input}
                      placeholder="Message de motivation (optionnel)"
                      placeholderTextColor="#A3A3B8"
                      multiline
                      value={messages[call.id] || ''}
                      onChangeText={(v) => setMessages((m) => ({ ...m, [call.id]: v }))}
                    />
                    <PrimaryButton
                      label={busyId === call.id ? 'Envoi…' : 'Postuler'}
                      onPress={() => apply(call)}
                      disabled={busyId === call.id}
                    />
                  </View>
                )}
              </View>
            );
          })
        )
      ) : applications.length === 0 ? (
        <Panel>
          <PremiumEmpty
            icon="document-text"
            title="Aucune candidature"
            text="Parcourez les appels ouverts pour postuler."
            actionLabel="Voir les appels"
            onAction={() => setTab('open')}
          />
        </Panel>
      ) : (
        <Panel style={{ paddingVertical: 2 }}>
          {applications.map((app, i) => (
            <ListRow
              key={app.id}
              leading={<Avatar name={app.call?.enterprise_name} icon="business" size={42} />}
              title={app.call?.title || 'Appel'}
              subtitle={app.call?.enterprise_name}
              meta={app.message ? `« ${app.message} »` : app.call?.position || ROLE_LABELS[app.call?.role || ''] || null}
              pill={<StatusPill label={statusLabel(app.status)} tone={STATUS_TONES[app.status] || 'neutral'} />}
              last={i === applications.length - 1}
              chevron={false}
            />
          ))}
        </Panel>
      )}
    </AppLayout>
  );
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    rejected: 'Refusée',
    withdrawn: 'Retirée',
  };
  return map[status] || status;
}

const STATUS_TONES: Record<string, Tone> = {
  pending: 'warning',
  accepted: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
};

const styles = StyleSheet.create({
  headerLink: { color: colors.primary, fontWeight: '800', fontSize: 13, marginTop: 6 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, marginBottom: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.3, lineHeight: 19 },
  ent: { fontWeight: '700', color: colors.textMuted, fontSize: 12.5 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tagText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  desc: { color: colors.text, marginTop: 10, fontSize: 13.5, lineHeight: 20 },
  reqBox: { marginTop: 10, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 10 },
  reqTitle: { fontSize: 12, fontWeight: '800', color: colors.primary, marginBottom: 3 },
  reqText: { fontSize: 12.5, color: colors.text, lineHeight: 18 },
  appliedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  applied: { color: '#15803D', fontWeight: '800', fontSize: 13 },
  apply: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F0EFF6' },
  input: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.text,
  },
});

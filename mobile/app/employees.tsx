import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  cancelEnterpriseInvite,
  createEmployee,
  getAssignments,
  getEmployees,
  inviteProvider,
  listEnterpriseInvites,
  type EmployeeAssignment,
  type EnterpriseEmployee,
  type EnterpriseInvite,
} from '../src/api/enterprise';
import { PrimaryButton, SecondaryButton, Input } from '../src/components/buttons';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  EmptyState as PremiumEmpty,
  FilterChips,
  GradientButton,
  Panel,
  ScreenIntro,
  SoftButton,
  StatusPill,
} from '../src/components/premium';
import { colors, spacing } from '../src/constants/theme';
import { useEnterpriseGuard } from '../src/hooks/useEnterpriseGuard';
import { assignmentStatusLabel } from '../src/utils/enterprise';
import { ApiError } from '../src/api/client';

const ROLE_OPTIONS = [
  { id: 'agent', label: 'Agent terrain' },
  { id: 'manager', label: 'Manager' },
  { id: 'admin', label: 'Administrateur' },
  { id: 'hr', label: 'RH' },
  { id: 'accountant', label: 'Comptable' },
];

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  ROLE_OPTIONS.map((r) => [r.id, r.label]),
);

type PageTab = 'employees' | 'assignments' | 'invites';
type EmployeeFilter = 'all' | 'active' | 'inactive';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  position: '',
  role: 'agent',
};

const EMPTY_INVITE = {
  email: '',
  position: 'Agent terrain',
  role: 'agent',
  message: '',
};

export default function EmployeesScreen() {
  const { redirect: guardRedirect } = useEnterpriseGuard();
  const [pageTab, setPageTab] = useState<PageTab>('employees');
  const [filter, setFilter] = useState<EmployeeFilter>('all');
  const [employees, setEmployees] = useState<EnterpriseEmployee[]>([]);
  const [assignments, setAssignments] = useState<EmployeeAssignment[]>([]);
  const [pendingInvites, setPendingInvites] = useState<EnterpriseInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [inviteForm, setInviteForm] = useState(EMPTY_INVITE);

  const load = useCallback(async () => {
    try {
      const [emps, assigns, invites] = await Promise.all([
        getEmployees(),
        getAssignments(),
        listEnterpriseInvites('pending').catch(() => [] as EnterpriseInvite[]),
      ]);
      setEmployees(emps);
      setAssignments(assigns);
      setPendingInvites(invites);
    } catch {
      setEmployees([]);
      setAssignments([]);
      setPendingInvites([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const activeCount = useMemo(
    () => employees.filter((e) => e.is_active).length,
    [employees],
  );

  const filtered = useMemo(() => {
    if (filter === 'active') return employees.filter((e) => e.is_active);
    if (filter === 'inactive') return employees.filter((e) => !e.is_active);
    return employees;
  }, [employees, filter]);

  const save = async () => {
    if (!form.first_name || !form.last_name || !form.email) {
      Alert.alert('Champs requis', 'Prénom, nom et email sont obligatoires.');
      return;
    }
    setSaving(true);
    try {
      const res = await createEmployee(form);
      Alert.alert(
        'Employé créé',
        res.temporary_password
          ? `Mot de passe temporaire : ${res.temporary_password}\nCommuniquez-le pour la première connexion.`
          : 'Compte employé créé.',
      );
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Enregistrement impossible';
      if (/existe déjà/i.test(msg)) {
        Alert.alert(
          'Compte existant',
          'Cet email existe déjà. Utilisez « Inviter » pour lier un prestataire existant.',
        );
      } else {
        Alert.alert('Erreur', msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const sendInvite = async () => {
    if (!inviteForm.email.trim()) {
      Alert.alert('Email requis', 'Saisissez l’email du prestataire à inviter.');
      return;
    }
    setInviting(true);
    try {
      await inviteProvider(inviteForm);
      Alert.alert('Invitation envoyée', 'Le prestataire devra accepter avant d’être lié.');
      setInviteForm(EMPTY_INVITE);
      setShowInviteForm(false);
      setPageTab('invites');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Invitation impossible');
    } finally {
      setInviting(false);
    }
  };

  const cancelInvite = async (id: string) => {
    try {
      await cancelEnterpriseInvite(id);
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Annulation impossible');
    }
  };

  if (guardRedirect) return guardRedirect;

  return (
    <AppLayout
      title="Employés"
      showBack
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <ScreenIntro
        eyebrow="Organisation"
        title="Employés"
        subtitle={`${activeCount} actif(s) · ${employees.length} au total`}
      />

      {pageTab === 'employees' ? (
        <View style={styles.headerActions}>
          <View style={{ flex: 1 }}>
            <SoftButton
              label={showInviteForm ? 'Fermer' : 'Inviter'}
              icon="mail-outline"
              onPress={() => {
                setShowInviteForm((v) => !v);
                setShowForm(false);
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <GradientButton
              small
              label={showForm ? 'Fermer' : 'Ajouter'}
              icon={showForm ? 'close' : 'add'}
              onPress={() => {
                setShowForm((v) => !v);
                setShowInviteForm(false);
              }}
            />
          </View>
        </View>
      ) : null}

      <View style={{ marginBottom: spacing.md }}>
        <SoftButton label="Gérer les salaires" icon="cash-outline" onPress={() => router.push('/payroll')} />
      </View>

      <FilterChips
        value={pageTab}
        onChange={setPageTab}
        options={[
          { id: 'employees', label: `Liste · ${employees.length}` },
          { id: 'invites', label: `Invitations · ${pendingInvites.length}` },
          { id: 'assignments', label: `Affectations · ${assignments.length}` },
        ]}
      />

      {pageTab === 'employees' && (
        <>
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Tous' },
              { id: 'active', label: 'Actifs' },
              { id: 'inactive', label: 'Inactifs' },
            ]}
          />

          {showInviteForm && (
            <Panel style={styles.form}>
              <Text style={styles.formTitle}>Inviter un prestataire</Text>
              <Text style={styles.hint}>
                Pour un compte existant : il devra accepter l’invitation avant d’être lié.
              </Text>
              <Input
                placeholder="Email *"
                keyboardType="email-address"
                autoCapitalize="none"
                value={inviteForm.email}
                onChangeText={(v) => setInviteForm({ ...inviteForm, email: v })}
              />
              <Input
                placeholder="Poste"
                value={inviteForm.position}
                onChangeText={(v) => setInviteForm({ ...inviteForm, position: v })}
              />
              <Input
                placeholder="Message (optionnel)"
                value={inviteForm.message}
                onChangeText={(v) => setInviteForm({ ...inviteForm, message: v })}
              />
              <View style={styles.roleRow}>
                {ROLE_OPTIONS.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => setInviteForm({ ...inviteForm, role: r.id })}
                    style={[styles.roleChip, inviteForm.role === r.id && styles.roleChipActive]}
                  >
                    <Text style={[styles.roleText, inviteForm.role === r.id && styles.roleTextActive]}>{r.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.formActions}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton label="Envoyer l’invitation" loading={inviting} onPress={sendInvite} />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton label="Annuler" onPress={() => setShowInviteForm(false)} />
                </View>
              </View>
            </Panel>
          )}

          {showForm && (
            <Panel style={styles.form}>
              <Text style={styles.formTitle}>Nouvel employé</Text>
              <Input placeholder="Prénom *" value={form.first_name} onChangeText={(v) => setForm({ ...form, first_name: v })} />
              <Input placeholder="Nom *" value={form.last_name} onChangeText={(v) => setForm({ ...form, last_name: v })} />
              <Input
                placeholder="Email *"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                onChangeText={(v) => setForm({ ...form, email: v })}
              />
              <Input placeholder="Téléphone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
              <Input placeholder="Poste" value={form.position} onChangeText={(v) => setForm({ ...form, position: v })} />
              <View style={styles.roleRow}>
                {ROLE_OPTIONS.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => setForm({ ...form, role: r.id })}
                    style={[styles.roleChip, form.role === r.id && styles.roleChipActive]}
                  >
                    <Text style={[styles.roleText, form.role === r.id && styles.roleTextActive]}>{r.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.formActions}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton label="Créer le compte" loading={saving} onPress={save} />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton label="Annuler" onPress={() => setShowForm(false)} />
                </View>
              </View>
            </Panel>
          )}

          {loading ? (
            <Loader />
          ) : filtered.length === 0 ? (
            <Panel>
              <PremiumEmpty icon="people" title="Aucun employé" text="Aucun employé ne correspond à ce filtre." />
            </Panel>
          ) : (
            filtered.map((e) => (
              <Pressable key={e.id} onPress={() => router.push(`/employee/${e.id}`)}>
                <Panel style={styles.card}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{e.first_name[0]}{e.last_name[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{e.first_name} {e.last_name}</Text>
                    <Text style={styles.meta}>{ROLE_LABELS[e.role] || e.role} · {e.email}</Text>
                    <Text style={styles.meta}>{e.missions_completed ?? 0} mission(s)</Text>
                  </View>
                  <StatusPill label={e.is_active ? 'Actif' : 'Inactif'} tone={e.is_active ? 'success' : 'neutral'} />
                </Panel>
              </Pressable>
            ))
          )}
        </>
      )}

      {pageTab === 'invites' && (
        loading ? (
          <Loader />
        ) : (
          <>
            <Pressable onPress={() => router.push('/enterprise-invitations')}>
              <Text style={styles.link}>Voir l'historique des invitations →</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/enterprise-appels')}>
              <Text style={styles.link}>Publier un appel à candidature →</Text>
            </Pressable>
            {pendingInvites.length === 0 ? (
              <Panel>
                <PremiumEmpty icon="mail-open" title="Aucune invitation" text="Les invitations en attente apparaîtront ici." />
              </Panel>
            ) : (
              pendingInvites.map((inv) => (
                <Panel key={inv.id} style={styles.assignCard}>
                  <Text style={styles.name}>{inv.email}</Text>
                  <Text style={styles.meta}>
                    {ROLE_LABELS[inv.role] || inv.role}
                    {inv.position ? ` · ${inv.position}` : ''}
                    {inv.user_exists ? ' · compte existant' : ' · nouvel email'}
                  </Text>
                  {inv.expires_at ? (
                    <Text style={styles.meta}>
                      Expire le {new Date(inv.expires_at).toLocaleDateString('fr-FR')}
                    </Text>
                  ) : null}
                  <View style={styles.formActions}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton label="Annuler l’invitation" onPress={() => cancelInvite(inv.id)} />
                    </View>
                  </View>
                </Panel>
              ))
            )}
          </>
        )
      )}

      {pageTab === 'assignments' && (
        loading ? (
          <Loader />
        ) : assignments.length === 0 ? (
          <Panel>
            <PremiumEmpty icon="clipboard" title="Aucune affectation" text="Les missions confiées à l’équipe apparaîtront ici." />
          </Panel>
        ) : (
          assignments.map((a) => (
            <Pressable key={a.id} onPress={() => a.mission && router.push(`/mission/${a.mission}`)}>
              <Panel style={styles.assignCard}>
                <Text style={styles.name}>{a.mission_title || 'Mission'}</Text>
                <Text style={styles.meta}>Employé : {a.employee_name || '—'}</Text>
                <Text style={styles.meta}>
                  {assignmentStatusLabel(a.assignment_status)}
                  {a.assigned_at ? ` · ${new Date(a.assigned_at).toLocaleString('fr-FR')}` : ''}
                </Text>
                <Text style={styles.link}>Voir la mission ›</Text>
              </Panel>
            </Pressable>
          ))
        )
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: spacing.sm },
  form: { marginBottom: spacing.md, gap: spacing.sm },
  formTitle: { fontWeight: '700', fontSize: 16, color: colors.text, marginBottom: 4 },
  hint: { fontSize: 12, color: colors.textMuted, marginBottom: 4 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  roleText: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  roleTextActive: { color: colors.primary },
  formActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  assignCard: { marginBottom: spacing.sm },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.primary, fontWeight: '800' },
  name: { fontWeight: '700', color: colors.text, fontSize: 15 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  link: { color: colors.primary, fontWeight: '700', marginTop: 8, fontSize: 13 },
});

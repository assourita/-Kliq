import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useDirectPayment } from '../../api/paymentMode';
import { sectionsFor, type NavItem } from '../../navigation/navConfig';
import { footerHrefs } from './AppFooter';
import { colors, gradients } from '../../constants/theme';
import type { UserRole } from '../../types';

const ROLE_LABELS: Record<string, string> = {
  client: 'Mode client',
  provider: 'Mode prestataire',
  enterprise: 'Mode entreprise',
  admin: 'Administration',
};

/** Couleurs des tuiles, en rotation (fond clair + icône foncée, contraste suffisant). */
const TINTS = [
  { bg: '#EEF3FF', fg: '#1D4FD6' },
  { bg: '#FFF1E6', fg: '#C2410C' },
  { bg: '#E8F7EE', fg: '#15803D' },
  { bg: '#F3EEFF', fg: '#6D28D9' },
  { bg: '#FDECEC', fg: '#B42318' },
  { bg: '#EEF0F5', fg: '#3D4866' },
];

/** Libellés courts pour tenir dans une tuile. */
const SHORT: Record<string, string> = {
  'Sécurité & confidentialité': 'Sécurité',
  'Aide & Support': 'Aide',
  'Catalogue services': 'Catalogue',
  'Attribuer un prestataire': 'Prestataires',
  'Suivi en temps réel': 'Suivi',
  'Missions disponibles': 'Disponibles',
  'Appels à candidature': 'Appels',
  'Abonnement Pro': 'Abonnement',
  'Cautions & registre': 'Cautions',
  'Escrow & transactions': 'Escrow',
  'Vérifications KYC': 'KYC',
  'Base de données': 'Données',
  'Tarifs indicatifs': 'Tarifs',
};

/**
 * Remplace la barre latérale : tout ce qui n'est pas dans la barre d'onglets
 * du bas est rangé ici, sous forme de tuiles, sur la page Profil.
 */
export function MoreMenu() {
  const { user, activeRole, switchRole, logout } = useAuth();
  const directPayment = useDirectPayment();
  const [switching, setSwitching] = useState(false);

  const skip = new Set([...footerHrefs(activeRole), '/(tabs)', '/(tabs)/profile']);
  const seen = new Set<string>();
  const tiles: NavItem[] = [];
  for (const section of sectionsFor(activeRole, directPayment)) {
    for (const item of section.items) {
      if (skip.has(item.href) || seen.has(item.href)) continue;
      seen.add(item.href);
      tiles.push(item);
    }
  }
  tiles.push({ label: 'Conditions', href: '/terms', match: '/terms', icon: 'document-text-outline' });

  const primaryRole = (user?.user_type as UserRole) ?? 'client';
  const secondaryRole = (user?.secondary_role as UserRole | null) ?? null;
  const roles: UserRole[] = secondaryRole ? [primaryRole, secondaryRole] : [];

  const onSwitch = async (role: UserRole) => {
    if (role === activeRole || switching) return;
    setSwitching(true);
    try {
      await switchRole(role);
      router.replace('/(tabs)');
    } catch {
      /* noop */
    } finally {
      setSwitching(false);
    }
  };

  const onLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <View style={styles.root}>
      {roles.length === 2 ? (
        <View style={styles.segment} accessibilityRole="radiogroup">
          {roles.map((r) => {
            const on = r === activeRole;
            return (
              <Pressable
                key={r}
                onPress={() => onSwitch(r)}
                style={[styles.segBtn, on && styles.segBtnOn]}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, busy: switching }}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>{ROLE_LABELS[r] ?? r}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {directPayment && activeRole !== 'admin' ? (
        <Pressable
          onPress={() => router.push('/subscription' as never)}
          style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}
          accessibilityRole="button"
        >
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pro}>
            <View style={styles.proOrb} />
            <View style={styles.proIcon}>
              <Ionicons name="star" size={20} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.proTitle}>{activeRole === 'client' ? 'Client régulier' : 'Passer Pro'}</Text>
              <Text style={styles.proText}>{activeRole === 'client' ? 'Un conseiller sur WhatsApp et un bilan mensuel' : 'Candidatures illimitées et mise en avant'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </LinearGradient>
        </Pressable>
      ) : null}

      <Text style={styles.heading}>Tout le reste, ici</Text>
      <View style={styles.grid}>
        {tiles.map((item, i) => {
          const tint = TINTS[i % TINTS.length];
          return (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as never)}
              style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <View style={[styles.tileIcon, { backgroundColor: tint.bg }]}>
                <Ionicons name={item.icon} size={21} color={tint.fg} />
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>
                {SHORT[item.label] ?? item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={onLogout} style={styles.logout} accessibilityRole="button">
        <Ionicons name="log-out-outline" size={18} color="#B42318" />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, marginBottom: 18 },
  segment: { flexDirection: 'row', backgroundColor: '#DCE3F1', borderRadius: 14, padding: 4, gap: 4 },
  segBtn: { flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: {
    backgroundColor: colors.surface,
    shadowColor: '#0B1B3F',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segText: { fontSize: 13, fontWeight: '700', color: '#3D4866' },
  segTextOn: { color: colors.text },
  pro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 22,
    overflow: 'hidden',
  },
  proOrb: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  proIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  proText: { color: '#DCE6FF', fontSize: 13, marginTop: 2 },
  heading: { fontSize: 15, fontWeight: '800', color: '#3D4866', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '31.4%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0B1B3F',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  tilePressed: { transform: [{ scale: 0.96 }] },
  tileIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  logoutText: { fontSize: 14, fontWeight: '700', color: '#B42318' },
});

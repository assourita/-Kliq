import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listConversations } from '../../api/chat';
import { colors, gradients } from '../../constants/theme';
import type { IconName } from '../../navigation/navConfig';

/** @deprecated Prefer useFooterVisibility().contentInset */
export { APP_FOOTER_CONTENT_INSET } from '../../context/FooterVisibilityContext';

const AUTH_PREFIXES = ['/login', '/register', '/forgot-password', '/verify-email'];

/**
 * Pages de détail ou de saisie : la barre d'onglets laisse la place
 * à la barre d'action de la page (ex. « J'ai payé », « Signaler »).
 */
const DETAIL_PATTERNS: RegExp[] = [
  /^\/mission\//,
  /^\/create-mission/,
  /^\/report/,
  /^\/rate/,
  /^\/disputes\/.+/,
  /^\/provider\//,
  /^\/client\//,
  /^\/employee\//,
  /^\/tracking\/.+/,
  /^\/solicitations\/.+/,
  /^\/payroll\/.+/,
  /^\/my-enterprise\//,
  /^\/receipt/,
  /^\/kyc/,
  /^\/verify-phone/,
  /^\/profile-completion/,
  /^\/profile-edit/,
];

/** Vrai quand la barre d'onglets du bas ne doit pas s'afficher. */
export function isFooterHidden(pathname: string, user: any): boolean {
  if (!user) return true;
  if (pathname === '/' || pathname === '') return true;
  if (AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  if (DETAIL_PATTERNS.some((re) => re.test(pathname))) return true;

  // Un administrateur n'a pas de KYC à fournir : sa barre reste toujours visible.
  if (user?.user_type === 'admin') return false;
  const isProfileComplete = user?.first_name && user?.last_name && user?.phone_number;
  const isVerified = user?.kyc_status === 'verified' || user?.identity_verified === true;
  return !isProfileComplete || !isVerified;
}

function isDashboardRoute(pathname: string, segments: string[]) {
  if (pathname === '/' || pathname === '/(tabs)') return true;
  return segments[0] === '(tabs)' && (!segments[1] || segments[1] === 'index');
}

interface TabDef {
  key: string;
  label: string;
  icon: IconName;
  iconActive: IconName;
  href: string;
  /** Préfixes de route qui rendent l'onglet actif. */
  match?: string[];
  /** Gros bouton central. */
  center?: boolean;
  badge?: boolean;
}

const HOME: TabDef = { key: 'home', label: 'Accueil', icon: 'home-outline', iconActive: 'home', href: '/(tabs)' };
const MISSIONS: TabDef = {
  key: 'missions',
  label: 'Missions',
  icon: 'briefcase-outline',
  iconActive: 'briefcase',
  href: '/(tabs)/missions',
  match: ['/missions'],
};
const MESSAGES: TabDef = {
  key: 'messages',
  label: 'Messages',
  icon: 'chatbubbles-outline',
  iconActive: 'chatbubbles',
  href: '/(tabs)/messages',
  match: ['/messages'],
  badge: true,
};
const PROFILE: TabDef = {
  key: 'profile',
  label: 'Profil',
  icon: 'person-outline',
  iconActive: 'person',
  href: '/(tabs)/profile',
  match: ['/profile'],
};
const CREATE: TabDef = {
  key: 'create',
  label: 'Publier une mission',
  icon: 'add',
  iconActive: 'add',
  href: '/create-mission',
  center: true,
};

export const FOOTER_TABS: Record<string, TabDef[]> = {
  client: [HOME, MISSIONS, CREATE, MESSAGES, PROFILE],
  provider: [
    HOME,
    MISSIONS,
    {
      key: 'find',
      label: 'Trouver une mission',
      icon: 'search',
      iconActive: 'search',
      href: '/(tabs)/available',
      match: ['/available'],
      center: true,
    },
    MESSAGES,
    PROFILE,
  ],
  enterprise: [
    HOME,
    MISSIONS,
    CREATE,
    { key: 'employees', label: 'Employés', icon: 'people-outline', iconActive: 'people', href: '/employees', match: ['/employees'] },
    PROFILE,
  ],
  admin: [
    HOME,
    { key: 'users', label: 'Comptes', icon: 'people-outline', iconActive: 'people', href: '/admin/users', match: ['/admin/users', '/admin/kyc', '/admin/enterprises'] },
    { key: 'admin-missions', label: 'Missions', icon: 'briefcase-outline', iconActive: 'briefcase', href: '/admin/missions', match: ['/admin/missions'] },
    { key: 'disputes', label: 'Litiges', icon: 'hammer-outline', iconActive: 'hammer', href: '/admin/disputes', match: ['/admin/disputes'] },
    PROFILE,
  ],
};

/** Routes déjà présentes dans la barre du bas (pour ne pas les répéter dans Profil). */
export function footerHrefs(role: string | null | undefined): string[] {
  return (FOOTER_TABS[role ?? 'client'] ?? FOOTER_TABS.client).map((t) => t.href);
}

export function AppFooter() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const { user, activeRole } = useAuth();
  const [unread, setUnread] = useState(0);

  const hidden = isFooterHidden(pathname, user);

  useEffect(() => {
    if (hidden || !user?.id) return;
    let active = true;
    listConversations()
      .then((list) => active && setUnread(list.reduce((s, c) => s + (c.unread_count || 0), 0)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hidden, user?.id, pathname]);

  if (hidden) return null;

  const tabs = FOOTER_TABS[activeRole] ?? FOOTER_TABS.client;
  const bottom = Math.max(insets.bottom, 12);

  const isActive = (t: TabDef) => {
    if (t.key === 'home') return isDashboardRoute(pathname, segments);
    return (t.match ?? []).some((m) => pathname.includes(m));
  };

  return (
    <View style={[styles.bar, { bottom }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = isActive(t);
        const onPress = () => router.push(t.href as never);

        if (t.center) {
          return (
            <View key={t.key} style={styles.centerSlot}>
              <Pressable
                onPress={onPress}
                style={({ pressed }) => [styles.centerPress, pressed && styles.centerPressed]}
                accessibilityRole="button"
                accessibilityLabel={t.label}
              >
                <LinearGradient
                  colors={gradients.hero}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.centerBtn}
                >
                  <Ionicons name={t.icon} size={26} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          );
        }

        const showBadge = t.badge && unread > 0;
        return (
          <Pressable
            key={t.key}
            onPress={onPress}
            style={({ pressed }) => [styles.tab, active && styles.tabActive, pressed && styles.tabPressed]}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: active }}
          >
            <View>
              <Ionicons name={active ? t.iconActive : t.icon} size={22} color={active ? colors.primary : '#5B6785'} />
              {showBadge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 70,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderRadius: 26,
    paddingHorizontal: 6,
    shadowColor: '#0B1B3F',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 18,
  },
  tab: {
    flex: 1,
    maxWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: 16,
  },
  tabActive: { backgroundColor: colors.primaryLight },
  tabPressed: { transform: [{ scale: 0.94 }] },
  label: { fontSize: 11, fontWeight: '600', color: '#5B6785' },
  labelActive: { color: colors.primary, fontWeight: '800' },
  badge: {
    position: 'absolute',
    top: -5,
    right: -9,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: 9,
    backgroundColor: '#F97316',
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#0B1B3F' },
  centerSlot: { flex: 1, maxWidth: 72, alignItems: 'center' },
  centerPress: { marginTop: -36 },
  centerPressed: { transform: [{ scale: 0.93 }] },
  centerBtn: {
    width: 62,
    height: 62,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderColor: colors.background,
    shadowColor: '#2F6BFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
});

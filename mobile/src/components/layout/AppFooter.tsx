import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useFooterVisibility } from '../../context/FooterVisibilityContext';
import { useSidebar } from '../../context/SidebarContext';
import { colors, gradients, shadowHero, spacing } from '../../constants/theme';

/** @deprecated Prefer useFooterVisibility().contentInset */
export { APP_FOOTER_CONTENT_INSET } from '../../context/FooterVisibilityContext';

type IconName = keyof typeof Ionicons.glyphMap;

const HIDDEN_PREFIXES = ['/', '/login', '/register', '/forgot-password', '/verify-email'];

function isHiddenRoute(pathname: string, hasUser: boolean, user: any) {
  if (!hasUser) return true;
  if (pathname === '/' || pathname === '') return true;
  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;

  const isProfileComplete = user?.first_name && user?.last_name && user?.phone_number;
  const isVerified = user?.kyc_status === 'verified' || user?.identity_verified === true;

  // Un administrateur n'a pas de KYC à fournir : son menu reste toujours visible.
  if (user?.user_type === 'admin') return false;
  if (!isProfileComplete || !isVerified) return true;

  return false;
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
  href?: string;
  /** Préfixes de route qui rendent l'onglet actif. */
  match?: string[];
  center?: boolean;
  more?: boolean;
}

const HOME: TabDef = { key: 'home', label: 'Accueil', icon: 'home-outline', iconActive: 'home', href: '/(tabs)' };
const MISSIONS: TabDef = {
  key: 'missions',
  label: 'Missions',
  icon: 'list-outline',
  iconActive: 'list',
  href: '/(tabs)/missions',
  match: ['/missions', '/available', '/mission/'],
};
const MORE: TabDef = { key: 'more', label: 'Plus', icon: 'ellipsis-horizontal', iconActive: 'ellipsis-horizontal', more: true };

const TABS: Record<string, TabDef[]> = {
  admin: [
    HOME,
    { key: 'users', label: 'Comptes', icon: 'people-outline', iconActive: 'people', href: '/admin/users', match: ['/admin/users', '/admin/kyc', '/admin/enterprises'] },
    { key: 'missions', label: 'Missions', icon: 'briefcase-outline', iconActive: 'briefcase', href: '/admin/missions', match: ['/admin/missions'] },
    { key: 'disputes', label: 'Litiges', icon: 'hammer-outline', iconActive: 'hammer', href: '/admin/disputes', match: ['/admin/disputes'] },
    MORE,
  ],
  enterprise: [
    HOME,
    MISSIONS,
    { key: 'employees', label: 'Employés', icon: 'people-outline', iconActive: 'people', href: '/employees', match: ['/employee'] },
    { key: 'finances', label: 'Dépenses', icon: 'wallet-outline', iconActive: 'wallet', href: '/finances', match: ['/finances', '/payroll'] },
    MORE,
  ],
  provider: [
    HOME,
    MISSIONS,
    { key: 'map', label: 'Carte', icon: 'map-outline', iconActive: 'map', href: '/map', match: ['/map'] },
    { key: 'earnings', label: 'Revenus', icon: 'cash-outline', iconActive: 'cash', href: '/earnings', match: ['/earnings'] },
    MORE,
  ],
  client: [
    HOME,
    MISSIONS,
    { key: 'create', label: 'Créer', icon: 'add', iconActive: 'add', href: '/create-mission', match: ['/create-mission'], center: true },
    { key: 'map', label: 'Carte', icon: 'map-outline', iconActive: 'map', href: '/map', match: ['/map'] },
    MORE,
  ],
};

export function AppFooter() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const { user, activeRole } = useAuth();
  const { collapsed, expand } = useFooterVisibility();
  const { open: openSidebar } = useSidebar();

  useEffect(() => {
    if (collapsed) expand();
  }, [collapsed, expand]);

  if (isHiddenRoute(pathname, !!user, user)) return null;

  const tabs = TABS[activeRole] ?? TABS.client;
  const bottomPad = Math.max(insets.bottom, spacing.sm);

  const isActive = (t: TabDef) => {
    if (t.key === 'home') return isDashboardRoute(pathname, segments);
    return (t.match ?? []).some((m) => pathname.includes(m));
  };

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {tabs.map((t) => {
        const active = isActive(t);
        const onPress = () => (t.more ? openSidebar() : router.push(t.href as never));

        if (t.center) {
          return (
            <Pressable
              key={t.key}
              onPress={onPress}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t.label}
            >
              <LinearGradient
                colors={gradients.hero}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.centerBtn, shadowHero, { shadowOpacity: 0.3 }]}
              >
                <Ionicons name="add" size={26} color="#fff" />
              </LinearGradient>
              <Text style={[styles.label, active && styles.labelActive]}>{t.label}</Text>
            </Pressable>
          );
        }

        return (
          <Pressable
            key={t.key}
            onPress={onPress}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: active }}
          >
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Ionicons name={active ? t.iconActive : t.icon} size={21} color={active ? colors.primary : colors.textMuted} />
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    paddingHorizontal: 6,
    shadowColor: '#0B1B3F',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 16,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  pressed: { opacity: 0.7 },
  iconWrap: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.primaryLight },
  label: { fontSize: 10.5, fontWeight: '600', color: colors.textMuted },
  labelActive: { color: colors.primary, fontWeight: '800' },
  centerBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    borderWidth: 4,
    borderColor: colors.surface,
  },
});

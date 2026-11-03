import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import { mediaUrl } from '../../constants/config';
import { BrandMark } from '../BrandMark';
import { colors, gradients, spacing } from '../../constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

interface NavItem {
  label: string;
  href: string;
  match: string;
  icon: IconName;
  exact?: boolean;
}

const HOME: NavItem = { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true };

const CLIENT_NAV: NavItem[] = [
  HOME,
  { label: 'Mes missions créées', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
  { label: 'Nouvelle mission', href: '/create-mission', match: '/create-mission', icon: 'add-circle-outline' },
  { label: 'Attribuer une mission', href: '/providers', match: '/providers', icon: 'person-add-outline' },
  { label: 'Sollicitations envoyées', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
  { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
  { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline' },
  { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
  { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
];

const PROVIDER_NAV: NavItem[] = [
  HOME,
  { label: 'Mes missions assignées', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
  { label: 'Missions disponibles', href: '/(tabs)/available', match: '/available', icon: 'search-outline' },
  { label: 'Mes entreprises', href: '/my-enterprises', match: '/my-enterprises', icon: 'business-outline' },
  { label: 'Appels à candidature', href: '/appels', match: '/appels', icon: 'megaphone-outline' },
  { label: 'Invitations', href: '/invitations', match: '/invitations', icon: 'mail-open-outline' },
  { label: 'Mes sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
  { label: 'Suivi GPS', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
  { label: 'Mes revenus', href: '/earnings', match: '/earnings', icon: 'cash-outline' },
  { label: 'Réputation', href: '/reputation', match: '/reputation', icon: 'star-outline' },
  { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline' },
  { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
  { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
];

const ENTERPRISE_NAV: NavItem[] = [
  HOME,
  { label: 'Missions', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
  { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
  { label: 'Attribuer un prestataire', href: '/providers', match: '/providers', icon: 'person-add-outline' },
  { label: 'Employés', href: '/employees', match: '/employees', icon: 'people-outline' },
  { label: 'Équipes', href: '/teams', match: '/teams', icon: 'git-network-outline' },
  { label: 'Appels à candidature', href: '/enterprise-appels', match: '/enterprise-appels', icon: 'megaphone-outline' },
  { label: 'Invitations', href: '/enterprise-invitations', match: '/enterprise-invitations', icon: 'mail-open-outline' },
  { label: 'Affectations', href: '/assignments', match: '/assignments', icon: 'clipboard-outline' },
  { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
  { label: 'Finances', href: '/finances', match: '/finances', icon: 'wallet-outline' },
  { label: 'Salaires', href: '/payroll', match: '/payroll', icon: 'cash-outline' },
  { label: 'Analytics', href: '/analytics', match: '/analytics', icon: 'bar-chart-outline' },
  { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline' },
  { label: 'Mon entreprise', href: '/enterprise-profile', match: '/enterprise-profile', icon: 'business-outline' },
  { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline' },
  { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
  { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
  { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
];

const ROLE_LABELS: Record<string, string> = {
  client: 'Client',
  provider: 'Prestataire',
  enterprise: 'Entreprise',
  admin: 'Administrateur',
};

const SCREEN_WIDTH = Dimensions.get('window').width;
const PANEL_WIDTH = Math.min(320, Math.round(SCREEN_WIDTH * 0.82));

export function Sidebar() {
  const insets = useSafeAreaInsets();
  const { isOpen, close } = useSidebar();
  const { user, activeRole } = useAuth();
  const pathname = usePathname();
  const translateX = useRef(new Animated.Value(-PANEL_WIDTH)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: isOpen ? 0 : -PANEL_WIDTH,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: isOpen ? 1 : 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOpen, translateX, backdrop]);

  if (!user) return null;

  const navItems = activeRole === 'admin'
    ? ADMIN_NAV
    : activeRole === 'provider'
      ? PROVIDER_NAV
      : activeRole === 'enterprise'
        ? ENTERPRISE_NAV
        : CLIENT_NAV;

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.match || (item.match === '/' && pathname === '/(tabs)');
    if (item.match === '/missions' && (pathname === '/create-mission' || pathname.includes('create-mission'))) {
      return true;
    }
    if (item.match === '/employees' && (pathname.includes('/employees') || pathname.includes('/employee/'))) {
      return true;
    }
    return pathname === item.match || pathname.startsWith(`${item.match}/`);
  };

  const go = (href: string) => {
    close();
    setTimeout(() => router.push(href as never), 60);
  };

  const avatarUri = mediaUrl(user.profile_picture);
  const initials = (user.first_name?.[0] || '') + (user.last_name?.[0] || '');

  return (
    <Modal visible={isOpen} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>

        <Animated.View style={[styles.panel, { width: PANEL_WIDTH, transform: [{ translateX }] }]}>
          <LinearGradient
            colors={gradients.hero}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.panelHeader, { paddingTop: insets.top + spacing.md }]}
          >
            <View style={styles.orb} />
            <View style={styles.headerTop}>
              <View style={styles.brand}>
                <BrandMark size={22} />
                <Text style={styles.brandText}>BlockTask</Text>
              </View>
              <Pressable onPress={close} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Fermer le menu">
                <Ionicons name="close" size={18} color="#fff" />
              </Pressable>
            </View>
            <View style={styles.userInfo}>
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarText}>{initials || 'U'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user.first_name} {user.last_name}
                </Text>
                <View style={styles.rolePill}>
                  <Text style={styles.roleText}>Espace {ROLE_LABELS[activeRole] || activeRole}</Text>
                </View>
              </View>
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.nav}
            contentContainerStyle={{ paddingVertical: spacing.sm, paddingBottom: insets.bottom + spacing.lg }}
          >
            {navItems.map((item) => {
              const active = isActive(item);
              return (
                <Pressable
                  key={item.href}
                  onPress={() => go(item.href)}
                  style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && { opacity: 0.75 }]}
                >
                  <View style={[styles.navIcon, active && styles.navIconActive]}>
                    <Ionicons
                      name={active ? (item.icon.replace('-outline', '') as IconName) : item.icon}
                      size={18}
                      color={active ? '#fff' : colors.primary}
                    />
                  </View>
                  <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {active ? <View style={styles.activeDot} /> : null}
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => go('/help')}
              style={({ pressed }) => [styles.helpCard, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="help-buoy" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.helpTitle}>Besoin d'aide ?</Text>
                <Text style={styles.helpText}>Centre d'aide BlockTask</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,16,48,0.5)' },
  panel: {
    backgroundColor: colors.surface,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  panelHeader: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: -80,
    right: -70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: -0.3 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  userName: { fontWeight: '800', color: '#fff', fontSize: 16, letterSpacing: -0.2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  roleText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  nav: { flex: 1, paddingHorizontal: spacing.sm },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginVertical: 1,
  },
  navItemActive: { backgroundColor: colors.primaryLight },
  navIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconActive: { backgroundColor: colors.primary },
  navLabel: { color: colors.text, fontWeight: '600', fontSize: 14, flex: 1 },
  navLabelActive: { color: colors.primary, fontWeight: '800' },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: spacing.md,
    marginHorizontal: 4,
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#F7F6FC',
  },
  helpTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  helpText: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
});

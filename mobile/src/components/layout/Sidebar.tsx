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
import { useDirectPayment } from '../../api/paymentMode';
import { colors, gradients, spacing } from '../../constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

interface NavItem {
  label: string;
  href: string;
  match: string;
  icon: IconName;
  exact?: boolean;
  /** Masqué en paiement direct (PAYMENT_MODE=direct) : paiement plateforme, caution, escrow. */
  escrowOnly?: boolean;
  /** Visible seulement en paiement direct : abonnements et mises en avant. */
  directOnly?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const CLIENT_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Mes missions', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Créer une mission', href: '/create-mission', match: '/create-mission', icon: 'add-circle-outline' },
      { label: 'Attribuer un prestataire', href: '/providers', match: '/providers', icon: 'person-add-outline' },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { label: 'Catalogue services', href: '/explore', match: '/explore', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
    ],
  },
  {
    title: 'Suivi & argent',
    items: [
      { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline', escrowOnly: true },
      { label: 'Abonnement', href: '/subscription', match: '/subscription', icon: 'star-outline', directOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

const PROVIDER_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Missions assignées', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Missions disponibles', href: '/(tabs)/available', match: '/available', icon: 'search-outline' },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { label: 'Mon catalogue', href: '/catalog', match: '/catalog', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
    ],
  },
  {
    title: 'Emploi & réseau',
    items: [
      { label: 'Mes entreprises', href: '/my-enterprises', match: '/my-enterprises', icon: 'business-outline' },
      { label: 'Appels à candidature', href: '/appels', match: '/appels', icon: 'megaphone-outline' },
      { label: 'Invitations', href: '/invitations', match: '/invitations', icon: 'mail-open-outline' },
    ],
  },
  {
    title: 'Terrain & gains',
    items: [
      { label: 'Suivi GPS', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Mes revenus', href: '/earnings', match: '/earnings', icon: 'cash-outline' },
      { label: 'Réputation', href: '/reputation', match: '/reputation', icon: 'star-outline' },
      { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline', escrowOnly: true },
      { label: 'Abonnement Pro', href: '/subscription', match: '/subscription', icon: 'star-outline', directOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

const ENTERPRISE_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Missions', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Catalogue services', href: '/explore', match: '/explore', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
      { label: 'Attribuer un prestataire', href: '/providers', match: '/providers', icon: 'person-add-outline' },
    ],
  },
  {
    title: 'Organisation',
    items: [
      { label: 'Employés', href: '/employees', match: '/employees', icon: 'people-outline' },
      { label: 'Équipes', href: '/teams', match: '/teams', icon: 'git-network-outline' },
      { label: 'Affectations', href: '/assignments', match: '/assignments', icon: 'clipboard-outline' },
      { label: 'Appels à candidature', href: '/enterprise-appels', match: '/enterprise-appels', icon: 'megaphone-outline' },
      { label: 'Invitations', href: '/enterprise-invitations', match: '/enterprise-invitations', icon: 'mail-open-outline' },
    ],
  },
  {
    title: 'Ops & finance',
    items: [
      { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Finances', href: '/finances', match: '/finances', icon: 'wallet-outline' },
      { label: 'Salaires', href: '/payroll', match: '/payroll', icon: 'cash-outline' },
      { label: 'Analytics', href: '/analytics', match: '/analytics', icon: 'bar-chart-outline' },
      { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline', escrowOnly: true },
      { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline', escrowOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon entreprise', href: '/enterprise-profile', match: '/enterprise-profile', icon: 'business-outline' },
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

const ADMIN_SECTIONS: NavSection[] = [
  {
    title: 'Pilotage',
    items: [
      { label: "Vue d'ensemble", href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
      { label: 'Statistiques', href: '/admin/analytics', match: '/admin/analytics', icon: 'stats-chart-outline' },
    ],
  },
  {
    title: 'Utilisateurs',
    items: [
      { label: 'Comptes', href: '/admin/users', match: '/admin/users', icon: 'people-outline' },
      { label: 'Vérifications KYC', href: '/admin/kyc', match: '/admin/kyc', icon: 'shield-checkmark-outline' },
      { label: 'Entreprises', href: '/admin/enterprises', match: '/admin/enterprises', icon: 'business-outline' },
    ],
  },
  {
    title: 'Activité',
    items: [
      { label: 'Missions', href: '/admin/missions', match: '/admin/missions', icon: 'briefcase-outline' },
      { label: 'Litiges', href: '/admin/disputes', match: '/admin/disputes', icon: 'hammer-outline' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { label: 'Cautions & registre', href: '/admin/finance', match: '/admin/finance', icon: 'receipt-outline', escrowOnly: true },
      { label: 'Escrow & transactions', href: '/admin/escrow', match: '/admin/escrow', icon: 'wallet-outline', escrowOnly: true },
    ],
  },
  {
    title: 'Plateforme',
    items: [
      { label: 'Catégories', href: '/admin/categories', match: '/admin/categories', icon: 'pricetags-outline' },
      { label: 'Base de données', href: '/admin/data', match: '/admin/data', icon: 'server-outline' },
      { label: 'Paramètres', href: '/admin/settings', match: '/admin/settings', icon: 'options-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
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
  const directPayment = useDirectPayment();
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

  const roleSections =
    activeRole === 'admin'
      ? ADMIN_SECTIONS
      : activeRole === 'provider'
        ? PROVIDER_SECTIONS
        : activeRole === 'enterprise'
          ? ENTERPRISE_SECTIONS
          : CLIENT_SECTIONS;
  const sections = roleSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => (directPayment ? !item.escrowOnly : !item.directOnly)),
    }))
    .filter((section) => section.items.length > 0);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.match || (item.match === '/' && pathname === '/(tabs)');
    if (item.match === '/employees' && (pathname.includes('/employees') || pathname.includes('/employee/'))) {
      return true;
    }
    if (item.match === '/payroll' && pathname.includes('/payroll')) return true;
    if (item.match === '/my-enterprises' && pathname.includes('/my-enterprise')) return true;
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
            {sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.items.map((item) => {
                  const active = isActive(item);
                  return (
                    <Pressable
                      key={`${section.title}-${item.href}`}
                      onPress={() => go(item.href)}
                      style={({ pressed }) => [
                        styles.navItem,
                        active && styles.navItemActive,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <View style={[styles.navIcon, active && styles.navIconActive]}>
                        <Ionicons
                          name={active ? (item.icon.replace('-outline', '') as IconName) : item.icon}
                          size={18}
                          color={active ? '#fff' : '#9CC0FF'}
                        />
                      </View>
                      <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
                        {item.label}
                      </Text>
                      {active ? <View style={styles.activeDot} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Pressable
              onPress={() => go('/help')}
              style={({ pressed }) => [styles.helpCard, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="help-buoy" size={20} color="#9CC0FF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.helpTitle}>Besoin d'aide ?</Text>
                <Text style={styles.helpText}>Centre d'aide BlockTask</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8EA2CC" />
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11,27,63,0.48)' },
  panel: {
    backgroundColor: '#0A1733',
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
    backgroundColor: 'rgba(47,107,255,0.22)',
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
    backgroundColor: 'rgba(47,107,255,0.35)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  roleText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  nav: { flex: 1, paddingHorizontal: spacing.sm },
  section: { marginBottom: spacing.sm },
  sectionTitle: {
    marginTop: spacing.sm,
    marginBottom: 4,
    marginHorizontal: 12,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.08,
    textTransform: 'uppercase',
    color: '#7086B2',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginVertical: 1,
  },
  navItemActive: { backgroundColor: 'rgba(59,123,255,0.26)' },
  navIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconActive: { backgroundColor: colors.primary },
  navLabel: { color: '#C9D5EE', fontWeight: '600', fontSize: 14, flex: 1 },
  navLabelActive: { color: '#fff', fontWeight: '800' },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22D3EE' },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: spacing.md,
    marginHorizontal: 4,
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(59,123,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  helpTitle: { fontSize: 13.5, fontWeight: '800', color: '#fff' },
  helpText: { fontSize: 11.5, color: '#8EA2CC', marginTop: 1 },
});

import { ReactNode, useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from './AppHeader';
import { isFooterHidden } from './AppFooter';
import { useAuth } from '../../context/AuthContext';
import { useFooterVisibility } from '../../context/FooterVisibilityContext';
import { guardPlatformAccess } from '../../utils/navigation';
import { colors, shadowSoft, spacing } from '../../constants/theme';

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: ViewStyle;
  showBack?: boolean;
  footer?: ReactNode;
}

export function AppLayout({
  children,
  title,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
  showBack,
  footer,
}: AppLayoutProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { contentInset } = useFooterVisibility();

  useEffect(() => {
    guardPlatformAccess(pathname, user);
  }, [pathname, user]);

  // Sur une page de détail la barre d'onglets est masquée : pas besoin de réserver sa place.
  const footerSpace = isFooterHidden(pathname, user) ? 0 : contentInset;
  const contentPad = [styles.content, { paddingBottom: spacing.xl + footerSpace }, contentStyle];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader />
      {showBack || title ? (
        <View style={styles.titleRow}>
          {showBack ? (
            <Pressable
              style={({ pressed }) => [styles.backBtn, shadowSoft, pressed && { opacity: 0.8 }]}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Retour"
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
          ) : null}
          {title ? (
            <Text style={styles.pageTitle} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={contentPad}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, ...contentPad]}>{children}</View>
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    paddingBottom: 6,
    backgroundColor: colors.background,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
});

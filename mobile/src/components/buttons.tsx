import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, gradients, shadowHero, spacing } from '../constants/theme';

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  compact,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.primaryWrap,
        compact && styles.primaryWrapCompact,
        !inactive && !compact && shadowHero,
        !inactive && !compact && styles.primaryShadow,
        inactive && styles.disabled,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={inactive}
    >
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.primary, compact && styles.primaryCompact]}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={[styles.primaryText, compact && styles.primaryTextCompact]}>{label}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  compact,
  danger,
}: {
  label: string;
  onPress: () => void;
  compact?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.secondary,
        compact && styles.secondaryCompact,
        danger && styles.secondaryDanger,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.secondaryText,
          compact && styles.secondaryTextCompact,
          danger && styles.secondaryTextDanger,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[styles.input, focused && styles.inputFocused, props.style]}
      placeholderTextColor="#A3A3B8"
    />
  );
}

/** Champ mot de passe avec bouton afficher/masquer. */
export function PasswordInput(props: Omit<TextInputProps, 'secureTextEntry'>) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.passwordWrap}>
      <TextInput
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[styles.input, styles.passwordInput, focused && styles.inputFocused, props.style]}
        placeholderTextColor="#A3A3B8"
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable
        style={styles.eyeBtn}
        onPress={() => setVisible((v) => !v)}
        hitSlop={10}
        accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      >
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  primaryWrap: { marginTop: spacing.sm, borderRadius: 16 },
  primaryWrapCompact: { marginTop: 0, flexGrow: 0 },
  primaryShadow: { shadowOpacity: 0.22, shadowRadius: 14, elevation: 6 },
  primary: {
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCompact: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15.5, letterSpacing: 0.1 },
  primaryTextCompact: { fontSize: 13 },
  secondary: {
    borderWidth: 1.5,
    borderColor: '#E4E0FA',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
  },
  secondaryCompact: {
    marginTop: 0,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexGrow: 0,
  },
  secondaryDanger: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  secondaryText: { color: colors.primary, fontWeight: '700', fontSize: 14.5 },
  secondaryTextCompact: { fontSize: 13 },
  secondaryTextDanger: { color: colors.danger },
  disabled: { opacity: 0.55 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: '#ECEAF5',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: spacing.sm,
    color: colors.text,
    fontSize: 15,
  },
  inputFocused: { borderColor: colors.primary, backgroundColor: '#FCFBFF' },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 52 },
  eyeBtn: {
    position: 'absolute',
    right: 14,
    top: 0,
    bottom: spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});

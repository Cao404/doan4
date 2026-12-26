import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';

export default function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  dark = false,
  style,
}) {
  const isLightText = variant === 'primary' || variant === 'danger' || (dark && (variant === 'secondary' || variant === 'ghost'));
  const iconColor = isLightText ? '#fff' : COLORS.primaryDark;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        dark && variant === 'secondary' && styles.secondaryDark,
        dark && variant === 'ghost' && styles.ghostDark,
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isLightText ? '#fff' : COLORS.primary} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={iconColor} />}
          <Text
            style={[
              styles.text,
              styles[`${variant}Text`],
              dark && (variant === 'secondary' || variant === 'ghost') && styles.darkText,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 54, borderRadius: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primary: { backgroundColor: COLORS.primary },
  secondary: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line },
  secondaryDark: { backgroundColor: COLORS.obsidianSoft, borderWidth: 1, borderColor: COLORS.obsidianLine },
  ghost: { backgroundColor: 'transparent' },
  ghostDark: { backgroundColor: 'rgba(148, 163, 184, 0.08)' },
  danger: { backgroundColor: COLORS.danger },
  text: { fontSize: 15, fontWeight: '700' },
  primaryText: { color: '#fff' },
  secondaryText: { color: COLORS.primaryDark },
  ghostText: { color: COLORS.primaryDark },
  darkText: { color: '#f8fafc' },
  dangerText: { color: '#fff' },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.88 },
  disabled: { opacity: 0.55 },
});

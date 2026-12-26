import { Animated, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useEffect, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, STATUS_LABELS } from '../utils/constants';
import emptyParking from '../../assets/visuals/empty-parking.webp';

export const Card = ({ children, style, dark = false }) => (
  <View style={[styles.bezel, dark && styles.bezelDark]}>
    <View style={[styles.card, dark && styles.darkCard, style]}>{children}</View>
  </View>
);

export const Divider = ({ dark = false }) => <View style={[styles.divider, dark && styles.dividerDark]} />;

export function StatusBadge({ status }) {
  const positive = ['ACTIVE', 'PAID', 'APPROVED', 'COMPLETED', 'RESOLVED'].includes(status);
  const negative = ['REJECTED', 'EXPIRED', 'LOCKED', 'FAILED', 'ABNORMAL', 'REVOKED'].includes(status);
  const info = ['PARKING', 'REFUNDED'].includes(status);
  return (
    <View style={[styles.badge, positive && styles.good, negative && styles.bad, info && styles.info]}>
      <View style={[styles.dot, positive && styles.goodDot, negative && styles.badDot, info && styles.infoDot]} />
      <Text style={[styles.badgeText, positive && styles.goodText, negative && styles.badText, info && styles.infoText]}>
        {STATUS_LABELS[status] || status}
      </Text>
    </View>
  );
}

export function EmptyState({ title = 'Chưa có dữ liệu', message, actionLabel, onAction, dark = false }) {
  return (
    <View style={[styles.empty, dark && styles.emptyDark]}>
      <Image source={emptyParking} style={styles.emptyImage} resizeMode="contain" />
      <Text style={[styles.emptyTitle, dark && styles.emptyTitleDark]}>{title}</Text>
      {message ? <Text style={[styles.emptyText, dark && styles.emptyTextDark]}>{message}</Text> : null}
      {onAction ? (
        <Pressable onPress={onAction} style={styles.emptyAction}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.emptyActionText}>{actionLabel || 'Tạo mới'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Loading() {
  const opacity = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <View style={styles.loading} accessibilityLabel="Đang tải dữ liệu">
      <Animated.View style={[styles.skeletonHero, { opacity }]} />
      {[1, 2, 3].map((x) => (
        <Animated.View key={x} style={[styles.skeletonRow, { opacity }]} />
      ))}
    </View>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <View style={styles.empty}>
      <View style={styles.errorIcon}>
        <Ionicons name="cloud-offline-outline" size={28} color={COLORS.danger} />
      </View>
      <Text style={styles.emptyTitle}>Không tải được dữ liệu</Text>
      <Text style={styles.emptyText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retryButton}>
          <Ionicons name="refresh" size={17} color={COLORS.primary} />
          <Text style={styles.retry}>Thử lại</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Field({ label, error, multiline, dark = false, style, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, dark && styles.labelDark]}>{label}</Text>
      <TextInput
        placeholderTextColor={dark ? '#64748b' : '#94a3b8'}
        style={[
          styles.input,
          dark && styles.inputDark,
          multiline && styles.textarea,
          error && styles.inputError,
          style,
        ]}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function MenuRow({ icon, title, subtitle, onPress, accent, last = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menu, last && { borderBottomWidth: 0 }, pressed && styles.pressed]}
    >
      <View style={[styles.menuIcon, accent && styles.menuAccent]}>
        <Ionicons name={icon} size={20} color={accent ? '#fff' : COLORS.primary} />
      </View>
      <View style={styles.menuCopy}>
        <Text style={styles.menuTitle}>{title}</Text>
        {subtitle ? <Text style={styles.menuSub}>{subtitle}</Text> : null}
      </View>
      <View style={styles.chevron}>
        <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
      </View>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, dark = false }) {
  return (
    <View style={[styles.segment, dark && styles.segmentDark]}>
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          onPress={() => onChange(key)}
          style={[styles.segmentItem, value === key && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, dark && styles.segmentDarkText, value === key && styles.segmentActiveText]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bezel: {
    padding: 3,
    borderRadius: 21,
    backgroundColor: 'rgba(15, 23, 42, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
  },
  bezelDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: COLORS.obsidianLine,
  },
  card: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    shadowColor: '#0b1220',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 2,
  },
  darkCard: {
    backgroundColor: COLORS.obsidianSoft,
  },
  divider: { height: 1, backgroundColor: COLORS.line, marginVertical: 14 },
  dividerDark: { backgroundColor: COLORS.obsidianLine },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#f1f5f9',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.muted },
  badgeText: { color: COLORS.slate, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  good: { backgroundColor: COLORS.successSoft },
  goodDot: { backgroundColor: COLORS.success },
  goodText: { color: COLORS.success },
  bad: { backgroundColor: COLORS.dangerSoft },
  badDot: { backgroundColor: COLORS.danger },
  badText: { color: COLORS.danger },
  info: { backgroundColor: COLORS.infoSoft },
  infoDot: { backgroundColor: COLORS.info },
  infoText: { color: COLORS.info },
  empty: {
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 24,
    paddingVertical: 30,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    borderRadius: 18,
    backgroundColor: COLORS.surface,
  },
  emptyDark: {
    borderColor: COLORS.obsidianLine,
    backgroundColor: COLORS.obsidianSoft,
  },
  emptyImage: { width: 180, height: 118 },
  emptyTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  emptyTitleDark: { color: '#f8fafc' },
  emptyText: { maxWidth: 290, color: COLORS.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  emptyTextDark: { color: '#94a3b8' },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 99,
    backgroundColor: COLORS.primary,
  },
  emptyActionText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  loading: { gap: 12, paddingVertical: 20 },
  skeletonHero: { height: 156, borderRadius: 18, backgroundColor: '#dce4ef' },
  skeletonRow: { height: 74, borderRadius: 14, backgroundColor: '#e4ebf4' },
  errorIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: COLORS.dangerSoft,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
  },
  retry: { color: COLORS.primary, fontWeight: '800' },
  field: { gap: 7 },
  label: { color: COLORS.slate, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  labelDark: { color: '#94a3b8' },
  input: {
    minHeight: 52,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceSoft,
    color: COLORS.ink,
    fontSize: 15,
  },
  inputDark: {
    borderColor: COLORS.obsidianLine,
    backgroundColor: '#0f1a2f',
    color: '#f8fafc',
  },
  textarea: { minHeight: 106, paddingTop: 14 },
  inputError: { borderColor: COLORS.danger },
  error: { color: COLORS.danger, fontSize: 11 },
  menu: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  menuIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
  },
  menuAccent: { backgroundColor: COLORS.primary },
  menuCopy: { flex: 1 },
  menuTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  menuSub: { marginTop: 2, color: COLORS.muted, fontSize: 11.5 },
  chevron: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: COLORS.surfaceSoft,
  },
  segment: {
    flexDirection: 'row',
    gap: 5,
    padding: 5,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    backgroundColor: '#e2e8f0',
  },
  segmentDark: { borderColor: COLORS.obsidianLine, backgroundColor: '#0f1a2f' },
  segmentItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  segmentActive: { backgroundColor: COLORS.primary },
  segmentText: { color: COLORS.slate, fontSize: 13, fontWeight: '800' },
  segmentDarkText: { color: '#94a3b8' },
  segmentActiveText: { color: '#fff' },
});

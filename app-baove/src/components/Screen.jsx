import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../utils/constants';

export default function Screen({
  title,
  eyebrow,
  children,
  navigation,
  scroll = true,
  refreshing = false,
  onRefresh,
  right,
  dark = false,
  footer = null,
}) {
  const insets = useSafeAreaInsets();
  const content = <View style={styles.content}>{children}</View>;

  return (
    <View style={[styles.safe, dark && styles.dark, { paddingTop: insets.top }]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={styles.header}>
        {navigation?.canGoBack() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={() => navigation.goBack()}
            style={[styles.back, dark && styles.darkBack]}
          >
            <Ionicons name="arrow-back" size={20} color={dark ? '#fff' : COLORS.ink} />
          </Pressable>
        ) : null}
        <View style={styles.titleWrap}>
          {eyebrow ? <Text style={[styles.eyebrow, dark && styles.darkEyebrow]}>{eyebrow}</Text> : null}
          <Text style={[styles.title, dark && styles.darkText]} numberOfLines={2}>
            {title}
          </Text>
        </View>
        {right}
      </View>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, footer && { paddingBottom: 142 }]}
          refreshControl={
            onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} /> : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  dark: { backgroundColor: COLORS.obsidian },
  header: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10 },
  back: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 13,
    backgroundColor: COLORS.surface,
  },
  darkBack: { borderColor: COLORS.obsidianLine, backgroundColor: COLORS.obsidianSoft },
  titleWrap: { flex: 1 },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  darkEyebrow: { color: '#60a5fa' },
  title: { color: COLORS.ink, fontSize: 25, lineHeight: 30, fontWeight: '900', letterSpacing: -0.7 },
  darkText: { color: '#f8fafc' },
  scroll: { paddingBottom: 48 },
  content: { flexGrow: 1, gap: 15, paddingHorizontal: 18 },
});

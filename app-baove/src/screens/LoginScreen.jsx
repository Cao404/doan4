import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { FadeSlideIn } from '../components/MotionUI';
import { Field, Segmented } from '../components/UI';
import { useAuth } from '../store/AuthContext';
import { COLORS } from '../utils/constants';
import parkingHero from '../../assets/visuals/mobile-parking-hero.webp';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('LOGIN');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('resident1@parking.local');
  const [password, setPassword] = useState('Parking@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) return setError('Vui lòng nhập email và mật khẩu.');
    if (mode === 'REGISTER' && (fullName.trim().length < 2 || password.length < 8)) {
      return setError('Nhập họ tên (≥ 2 ký tự) và mật khẩu tối thiểu 8 ký tự.');
    }
    setLoading(true);
    try {
      if (mode === 'LOGIN') await login(email, password);
      else await register({ fullName, email, password, phone });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
    >
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <FadeSlideIn style={styles.brand}>
          <View style={styles.mark}>
            <Ionicons name="business" size={23} color="#fff" />
          </View>
          <Text style={styles.brandName}>PARK / OPS MOBILE</Text>
          <Text style={styles.brandSub}>VẬN HÀNH BÃI XE CHUNG CƯ</Text>
          <Image source={parkingHero} style={styles.hero} resizeMode="contain" />
        </FadeSlideIn>

        <FadeSlideIn delay={80} style={styles.panelBezel}>
          <View style={styles.panel}>
            <Segmented
              value={mode}
              onChange={(next) => {
                setMode(next);
                setError('');
                if (next === 'REGISTER' && email === 'resident1@parking.local') {
                  setEmail('');
                  setPassword('');
                }
              }}
              options={[
                ['LOGIN', 'Đăng nhập'],
                ['REGISTER', 'Đăng ký cư dân'],
              ]}
            />
            <Text style={styles.title}>{mode === 'LOGIN' ? 'Truy cập an toàn.' : 'Tạo hồ sơ cư dân.'}</Text>
            <Text style={styles.subtitle}>
              {mode === 'LOGIN'
                ? 'Một ứng dụng cho cư dân và bảo vệ. Hệ thống mở đúng không gian theo vai trò.'
                : 'Sau khi tạo tài khoản, liên hệ Ban quản lý để xác minh và liên kết căn hộ.'}
            </Text>

            {error ? (
              <View style={styles.error}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {mode === 'REGISTER' ? (
              <>
                <Field label="HỌ VÀ TÊN" value={fullName} onChangeText={setFullName} placeholder="Nguyễn Minh Anh" />
                <Field label="SỐ ĐIỆN THOẠI (TÙY CHỌN)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              </>
            ) : null}

            <Field
              label="EMAIL"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <View>
              <Field
                label="MẬT KHẨU"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!show}
                autoComplete="current-password"
              />
              <Text onPress={() => setShow(!show)} style={styles.show}>
                {show ? 'Ẩn' : 'Hiện'}
              </Text>
            </View>
            <Button
              title={mode === 'LOGIN' ? 'Đăng nhập' : 'Đăng ký & Vào ứng dụng'}
              icon="arrow-forward"
              loading={loading}
              onPress={submit}
            />
            {mode === 'LOGIN' ? (
              <Text style={styles.demo}>Demo: resident1@parking.local hoặc guard1@parking.local · Parking@123</Text>
            ) : null}
          </View>
        </FadeSlideIn>

        <Text style={styles.footer}>QR xác thực trực tiếp tại máy chủ · Token lưu trong SecureStore</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  scroll: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 16, gap: 16 },
  brand: { minHeight: 158, marginTop: 18, overflow: 'hidden' },
  mark: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: COLORS.primary,
  },
  brandName: { marginTop: 14, color: '#f8fafc', fontSize: 19, fontWeight: '900', letterSpacing: 1.2 },
  brandSub: { marginTop: 4, maxWidth: 230, color: '#94a3b8', fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  hero: { position: 'absolute', right: -16, bottom: -14, width: 196, height: 168, opacity: 0.92 },
  panelBezel: {
    padding: 4,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  panel: { gap: 14, padding: 20, borderRadius: 21, backgroundColor: COLORS.surface },
  title: { color: COLORS.ink, fontSize: 28, lineHeight: 33, fontWeight: '900', letterSpacing: -0.9 },
  subtitle: { color: COLORS.muted, fontSize: 13, lineHeight: 19 },
  error: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
    backgroundColor: COLORS.dangerSoft,
  },
  errorText: { flex: 1, color: COLORS.danger, fontSize: 12 },
  show: { position: 'absolute', right: 14, bottom: 17, color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  demo: { color: COLORS.muted, fontSize: 10.5, lineHeight: 16, textAlign: 'center' },
  footer: { color: '#64748b', fontSize: 10.5, textAlign: 'center', marginTop: 4 },
});

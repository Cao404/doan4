import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import Button from './Button';
import { COLORS } from '../utils/constants';

export default function QRScanner({ active = true, locked = false, onScanned, checklist = null }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const laserY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || locked) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserY, { toValue: 196, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(laserY, { toValue: 4, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, locked, laserY]);

  if (!permission) {
    return (
      <View style={styles.permission}>
        <Text style={styles.permissionText}>Đang kiểm tra quyền camera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permission}>
        <Ionicons name="camera-outline" size={38} color={COLORS.primary} />
        <Text style={styles.permissionTitle}>Cần quyền truy cập camera</Text>
        <Text style={styles.permissionText}>Ứng dụng dùng camera để đọc mã QR trên vé tháng.</Text>
        <Button title="Cho phép camera" onPress={requestPermission} />
      </View>
    );
  }

  if (!active && checklist) {
    return (
      <View style={styles.standby}>
        <Ionicons name="shield-checkmark-outline" size={32} color="#60a5fa" />
        <Text style={styles.standbyTitle}>Hoàn tất đối chiếu để bật camera</Text>
        <View style={styles.checkList}>
          {checklist.map((item) => (
            <View key={item.label} style={styles.checkRow}>
              <Ionicons
                name={item.done ? 'checkmark-circle' : 'ellipse-outline'}
                size={18}
                color={item.done ? COLORS.success : '#64748b'}
              />
              <Text style={[styles.checkLabel, item.done && styles.checkDone]}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {active && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          active={active}
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={locked ? undefined : ({ data }) => onScanned(data)}
        />
      )}
      <View pointerEvents="none" style={styles.shade}>
        <View style={styles.scanBox}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          {!locked && <Animated.View style={[styles.laser, { transform: [{ translateY: laserY }] }]} />}
        </View>
        <Text style={styles.hint}>{locked ? 'Đang đối chiếu vé với máy chủ...' : 'Đưa mã QR vào giữa khung quét'}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={torch ? 'Tắt đèn pin' : 'Bật đèn pin'}
        onPress={() => setTorch((value) => !value)}
        style={styles.torch}
      >
        <Ionicons name={torch ? 'flash' : 'flash-outline'} size={21} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 300, flex: 1, overflow: 'hidden', borderRadius: 20, backgroundColor: COLORS.camera },
  shade: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7, 13, 24, 0.34)' },
  scanBox: { width: 214, height: 214, position: 'relative', overflow: 'hidden' },
  corner: { position: 'absolute', width: 32, height: 32, borderColor: '#38bdf8' },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 8 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 8 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 8 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 8 },
  laser: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 3,
    borderRadius: 99,
    backgroundColor: '#38bdf8',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 10,
  },
  hint: {
    marginTop: 22,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    overflow: 'hidden',
    backgroundColor: 'rgba(11, 18, 32, 0.84)',
    color: '#e0f2fe',
    fontSize: 12,
    fontWeight: '700',
  },
  torch: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: 'rgba(11, 18, 32, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  standby: {
    flex: 1,
    minHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#0e172a',
    borderWidth: 1,
    borderColor: COLORS.obsidianLine,
  },
  standbyTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  checkList: { gap: 9, width: '100%', maxWidth: 260, marginTop: 4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkLabel: { color: '#94a3b8', fontSize: 12.5, fontWeight: '600' },
  checkDone: { color: '#e2e8f0' },
  permission: {
    flex: 1,
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 26,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
  },
  permissionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  permissionText: { color: COLORS.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});

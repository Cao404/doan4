import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import Button from '../../components/Button';
import QRScanner from '../../components/QRScanner';
import Screen from '../../components/Screen';
import { BottomDock, FadeSlideIn, LivePulseDot } from '../../components/MotionUI';
import { Card, EmptyState, ErrorState, Field, Loading, Segmented, StatusBadge } from '../../components/UI';
import { useAsync } from '../../hooks/useAsync';
import { guardApi } from '../../api/mobile.api';
import { useAuth } from '../../store/AuthContext';
import { showAlert } from '../../utils/alert';
import { COLORS, VIOLATION_TYPES } from '../../utils/constants';
import { formatDate, formatMoney, formatTime } from '../../utils/format';

const Body = ({ state, children }) =>
  state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : children;

const GUARD_DOCK = [
  { route: 'GuardHome', label: 'Quét mã', icon: 'scan-outline', activeIcon: 'scan' },
  { route: 'GuardHistory', label: 'Lịch sử', icon: 'time-outline', activeIcon: 'time' },
  { route: 'GuardViolations', label: 'Vi phạm', icon: 'warning-outline', activeIcon: 'warning' },
  { route: 'Profile', label: 'Tài khoản', icon: 'person-outline', activeIcon: 'person' },
];

export function GuardHomeScreen({ navigation }) {
  const { user } = useAuth();
  const focused = useIsFocused();
  const lock = useRef(false);
  const lockTimer = useRef(null);
  const pending = useRef(null);
  const [mode, setMode] = useState('IN');
  const [gate, setGate] = useState('Cổng A');
  const [areaId, setArea] = useState(null);
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const areas = useAsync(guardApi.areas, [], false);

  useEffect(() => {
    if (focused && !loading) {
      if (lockTimer.current) {
        clearTimeout(lockTimer.current);
        lockTimer.current = null;
      }
      lock.current = false;
    }
  }, [focused, loading]);

  useEffect(
    () => () => {
      if (lockTimer.current) clearTimeout(lockTimer.current);
    },
    [],
  );

  const areaReady = Boolean(areaId);
  const gateReady = gate.trim().length >= 2;
  const plateReady = plate.trim().length >= 4;
  const scannerActive = focused && areaReady && gateReady && plateReady;

  const scan = async (raw) => {
    if (lock.current) return;
    if (!gateReady || !areaReady || !plateReady) {
      return showAlert('Cần đối chiếu xe', 'Chọn bãi đang trực, nhập cổng và biển số thực tế trước khi quét.');
    }
    if (!raw || raw.length < 20) {
      return showAlert('QR không hợp lệ', 'Mã QR không đúng định dạng của hệ thống.');
    }
    lock.current = true;
    setLoading(true);
    const details = { areaId, licensePlate: plate.trim().toUpperCase(), gate: gate.trim(), mode };
    const fingerprint = JSON.stringify({ raw, ...details });
    let ticket;
    try {
      const retry = pending.current?.fingerprint === fingerprint ? pending.current : null;
      ticket = retry?.ticket || (await guardApi.verifyQr(raw, details));
      const confirmed = await new Promise((resolve) =>
        showAlert(
          mode === 'IN' ? 'Xác nhận cho xe vào?' : 'Xác nhận xe đã ra?',
          `Biển số trên vé: ${ticket.vehicle.licensePlate}\nBãi: ${ticket.area.name}\nHãy đối chiếu xe thực tế trước khi xác nhận.${
            ticket.status === 'EXPIRED' ? '\nVé đã hết hạn: chỉ cho phép ra bãi.' : ''
          }`,
          [
            { text: 'Hủy', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Đã đối chiếu', onPress: () => resolve(true) },
          ],
          { cancelable: false },
        ),
      );
      if (!confirmed) return;
      const attempt = retry || {
        fingerprint,
        ticket,
        requestId: `scan-${mode}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
      pending.current = attempt;
      const session =
        mode === 'IN'
          ? await guardApi.checkIn(raw, details.gate, attempt.requestId, details)
          : await guardApi.checkOut(raw, details.gate, attempt.requestId, details);
      pending.current = null;
      navigation.navigate('GuardResult', { success: true, mode, ticket, session });
    } catch (e) {
      if (!e.isNetwork && !['NETWORK_ERROR', 'API_TIMEOUT'].includes(e.code)) pending.current = null;
      navigation.navigate('GuardResult', {
        success: false,
        mode,
        ticket,
        message: e.message,
        code: e.code,
        networkError: e.isNetwork,
      });
    } finally {
      setLoading(false);
      if (lockTimer.current) clearTimeout(lockTimer.current);
      lockTimer.current = setTimeout(() => {
        lock.current = false;
        lockTimer.current = null;
      }, 1000);
    }
  };

  return (
    <Screen
      title={user.fullName}
      eyebrow="Đang trong ca · Bảo vệ"
      dark
      right={
        <View style={s.headerRight}>
          <Pressable
            onPress={() => navigation.navigate('Notifications')}
            style={s.bellBtn}
            accessibilityLabel="Thông báo vận hành"
          >
            <Ionicons name="notifications-outline" size={16} color="#e2e8f0" />
          </Pressable>
          <View style={s.shiftPill}>
            <LivePulseDot color="#10b981" size={7} />
            <Text style={s.shiftPillText}>CA TRỰC</Text>
          </View>
        </View>
      }
      footer={<BottomDock items={GUARD_DOCK} activeRoute="GuardHome" navigation={navigation} dark />}
    >
      <View style={s.controls}>
        <Segmented
          dark
          value={mode}
          onChange={setMode}
          options={[
            ['IN', 'VÀO BÃI'],
            ['OUT', 'RA BÃI'],
          ]}
        />
        <Text style={s.hintLabel}>BÃI ĐANG TRỰC</Text>
        {areas.loading ? (
          <Loading />
        ) : areas.error ? (
          <ErrorState message={areas.error} onRetry={areas.reload} />
        ) : (
          <View style={s.chips}>
            {areas.data?.map((area) => (
              <Pressable
                key={area.id}
                onPress={() => setArea(area.id)}
                style={[s.chipDark, areaId === area.id && s.chipActive]}
              >
                <Text style={s.chipDarkText}>
                  {area.name}
                  {area.status !== 'ACTIVE' ? ' · Chỉ ra' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={s.inputPair}>
          <View style={{ flex: 0.85 }}>
            <Field dark label="CỔNG" value={gate} onChangeText={setGate} placeholder="Cổng A" />
          </View>
          <View style={{ flex: 1.15 }}>
            <Field
              dark
              label="BIỂN SỐ QUAN SÁT"
              value={plate}
              onChangeText={setPlate}
              autoCapitalize="characters"
              placeholder="VD: 30A-12345"
            />
          </View>
        </View>
      </View>

      <View style={s.camera}>
        <QRScanner
          active={scannerActive}
          locked={loading}
          onScanned={scan}
          checklist={[
            { label: 'Chọn bãi đang trực', done: areaReady },
            { label: 'Nhập tên cổng (≥ 2 ký tự)', done: gateReady },
            { label: 'Nhập biển số xe thực tế (≥ 4 ký tự)', done: plateReady },
          ]}
        />
      </View>
      <Text style={s.hintFooter}>
        Chỉ ghi nhận sau khi đối chiếu xe thực tế. Mất QR hoặc vé bị khóa: liên hệ Quản lý xác minh tại Web Admin.
      </Text>
    </Screen>
  );
}

export function GuardResultScreen({ navigation, route }) {
  const { success, mode, ticket, session, message, code, networkError } = route.params;
  const uncertain = networkError || ['NETWORK_ERROR', 'API_TIMEOUT'].includes(code);

  return (
    <Screen
      title={success ? 'Vé hợp lệ' : uncertain ? 'Chưa thể xác thực' : 'Từ chối qua cổng'}
      eyebrow="Kết quả xác thực"
      navigation={navigation}
    >
      <FadeSlideIn>
        <Card style={[s.result, success ? s.resultGood : uncertain ? s.resultWarn : s.resultBad]}>
          <View
            style={[
              s.resultIcon,
              { backgroundColor: success ? COLORS.success : uncertain ? COLORS.warning : COLORS.danger },
            ]}
          >
            <Ionicons name={success ? 'checkmark' : uncertain ? 'cloud-offline-outline' : 'close'} size={36} color="#fff" />
          </View>
          <Text style={s.resultTitle}>
            {success
              ? mode === 'IN'
                ? 'ĐÃ GHI NHẬN VÀO'
                : 'ĐÃ GHI NHẬN RA'
              : uncertain
                ? 'CHƯA CÓ KẾT QUẢ'
                : 'QR KHÔNG HỢP LỆ'}
          </Text>
          <Text style={s.resultMessage}>{success ? 'Dữ liệu đã được ghi nhận tại máy chủ.' : message}</Text>
          {success ? (
            <>
              <Text style={s.resultPlate}>{ticket.vehicle.licensePlate}</Text>
              <StatusBadge status={ticket.status} />
              <Info label="Mã vé" value={ticket.ticketCode} />
              <Info label="Bãi xe" value={ticket.area.name} />
              <Info label="Cổng" value={mode === 'IN' ? session.checkInGate : session.checkOutGate} />
            </>
          ) : (
            <Info label="Mã lỗi" value={code || 'UNKNOWN'} />
          )}
        </Card>
      </FadeSlideIn>
      <Button
        title={uncertain ? 'Thử quét lại khi có mạng' : 'Quét vé tiếp theo'}
        icon="scan-outline"
        onPress={() => navigation.popToTop()}
      />
      {!success && !uncertain ? (
        <Button
          variant="danger"
          title="Lập biên bản vi phạm"
          icon="document-text-outline"
          onPress={() =>
            navigation.navigate('GuardViolationForm', {
              reason: message,
              vehicleId: ticket?.vehicleId,
              ticketId: ticket?.id,
            })
          }
        />
      ) : null}
    </Screen>
  );
}

const Info = ({ label, value }) => (
  <View style={s.info}>
    <Text style={s.infoLabel}>{label}</Text>
    <Text style={s.infoValue}>{value ?? '-'}</Text>
  </View>
);

export function GuardHistoryScreen({ navigation }) {
  const state = useAsync(guardApi.sessions, [], true);
  return (
    <Screen
      title="Lịch sử ra vào"
      eyebrow="Toàn bộ bãi xe"
      navigation={navigation}
      dark
      refreshing={state.refreshing}
      onRefresh={state.refresh}
      footer={<BottomDock items={GUARD_DOCK} activeRoute="GuardHistory" navigation={navigation} dark />}
    >
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Card key={x.id} dark>
              <View style={s.row}>
                <Text style={[s.date, { color: '#94a3b8' }]}>{formatDate(x.checkInAt)}</Text>
                <StatusBadge status={x.status} />
              </View>
              <Text style={[s.plate, { color: '#f8fafc' }]}>{x.vehicle.licensePlate}</Text>
              <DarkInfo label="Vào" value={`${formatTime(x.checkInAt)} · ${x.checkInGate}`} />
              <DarkInfo label="Ra" value={x.checkOutAt ? `${formatTime(x.checkOutAt)} · ${x.checkOutGate}` : 'Chưa rời bãi'} />
              <DarkInfo label="Khu vực" value={x.area.name} />
            </Card>
          ))
        ) : (
          <EmptyState dark title="Chưa có lượt ra vào" />
        )}
      </Body>
    </Screen>
  );
}

const DarkInfo = ({ label, value }) => (
  <View style={s.info}>
    <Text style={{ color: '#94a3b8', fontSize: 11.5 }}>{label}</Text>
    <Text style={{ flex: 1, color: '#e2e8f0', fontSize: 11.5, fontWeight: '700', textAlign: 'right' }}>
      {value ?? '-'}
    </Text>
  </View>
);

export function GuardViolationsScreen({ navigation }) {
  const state = useAsync(guardApi.violations, [], true);
  return (
    <Screen
      title="Biên bản vi phạm"
      eyebrow="Ghi nhận tại cổng"
      navigation={navigation}
      dark
      refreshing={state.refreshing}
      onRefresh={state.refresh}
      right={
        <Pressable onPress={() => navigation.navigate('GuardViolationForm')} style={s.add}>
          <Ionicons name="add" size={23} color="#fff" />
        </Pressable>
      }
      footer={<BottomDock items={GUARD_DOCK} activeRoute="GuardViolations" navigation={navigation} dark />}
    >
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Card key={x.id} dark>
              <View style={s.row}>
                <Text style={s.code}>BB-{String(x.id).padStart(5, '0')}</Text>
                <StatusBadge status={x.status} />
              </View>
              <Text style={[s.plate, { color: '#f8fafc' }]}>{x.vehicle.licensePlate}</Text>
              <Text style={[s.description, { color: '#cbd5e1' }]}>{x.description}</Text>
              <DarkInfo label="Loại" value={VIOLATION_TYPES.find(([k]) => k === x.type)?.[1] || x.type} />
              <DarkInfo label="Thời gian" value={formatDate(x.occurredAt, true)} />
              <DarkInfo label="Mức phạt" value={formatMoney(x.fineAmount)} />
            </Card>
          ))
        ) : (
          <EmptyState dark title="Chưa có biên bản" />
        )}
      </Body>
    </Screen>
  );
}

export function GuardViolationFormScreen({ navigation, route }) {
  const requestId = useRef(`violation-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [licensePlate, setLicensePlate] = useState('');
  const vehicleId = route.params?.vehicleId;
  const ticketId = route.params?.ticketId;
  const [type, setType] = useState('OTHER');
  const [description, setDescription] = useState(route.params?.reason || '');
  const [fine, setFine] = useState('0');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if ((!vehicleId && licensePlate.trim().length < 4) || description.trim().length < 3) {
      return showAlert('Thiếu thông tin', 'Nhập biển số thực tế và mô tả ít nhất 3 ký tự.');
    }
    setLoading(true);
    try {
      const resolvedVehicleId = vehicleId || (await guardApi.lookupVehicle(licensePlate.trim())).id;
      await guardApi.createViolation({
        vehicleId: Number(resolvedVehicleId),
        ...(ticketId ? { ticketId: Number(ticketId) } : {}),
        type,
        description: description.trim(),
        fineAmount: Number(fine || 0),
        requestId: requestId.current,
      });
      showAlert('Đã lập biên bản', 'Cư dân sẽ nhận được thông báo.', [
        { text: 'Hoàn tất', onPress: () => navigation.replace('GuardViolations') },
      ]);
    } catch (e) {
      showAlert('Không thể lưu', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen title="Lập biên bản" eyebrow="Xử lý tại cổng" navigation={navigation} dark>
      <Card dark style={s.form}>
        {vehicleId ? (
          <Text style={s.verifiedVehicleDark}>Phương tiện đã đối chiếu từ mã QR (sẽ tự liên kết vé nếu có)</Text>
        ) : (
          <Field
            dark
            label="BIỂN SỐ / MÃ XE THỰC TẾ"
            value={licensePlate}
            onChangeText={setLicensePlate}
            autoCapitalize="characters"
            placeholder="Tra cứu tự động trong hệ thống"
          />
        )}
        <Text style={s.labelDark}>LOẠI VI PHẠM</Text>
        <View style={s.chips}>
          {VIOLATION_TYPES.map(([key, label]) => (
            <Pressable key={key} onPress={() => setType(key)} style={[s.chipDark, type === key && s.chipActive]}>
              <Text style={[s.chipDarkText, type === key && s.chipTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Field dark label="MÔ TẢ SỰ VIỆC" value={description} onChangeText={setDescription} multiline />
        <Field dark label="MỨC PHẠT DỰ KIẾN (VND)" value={fine} onChangeText={setFine} keyboardType="number-pad" />
      </Card>
      <Button title="Lưu biên bản" loading={loading} onPress={submit} />
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { gap: 10 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: {
    width: 32,
    height: 32,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.obsidianLine,
    backgroundColor: COLORS.obsidianSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.obsidianLine,
    backgroundColor: COLORS.obsidianSoft,
  },
  shiftPillText: { color: '#e2e8f0', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  hintLabel: { color: '#94a3b8', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  inputPair: { flexDirection: 'row', gap: 10 },
  camera: {
    minHeight: 300,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.obsidianLine,
    borderRadius: 24,
    backgroundColor: '#070d18',
  },
  hintFooter: { color: '#94a3b8', fontSize: 11, textAlign: 'center', lineHeight: 16 },
  result: { alignItems: 'center', gap: 12, paddingVertical: 28 },
  resultGood: { backgroundColor: COLORS.successSoft },
  resultWarn: { backgroundColor: COLORS.warningSoft },
  resultBad: { backgroundColor: COLORS.dangerSoft },
  resultIcon: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  resultTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '900', letterSpacing: 0.4 },
  resultMessage: { maxWidth: 290, color: COLORS.slate, fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
  resultPlate: { color: COLORS.ink, fontSize: 30, fontWeight: '900' },
  info: { width: '100%', minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  infoLabel: { color: COLORS.muted, fontSize: 11.5 },
  infoValue: { flex: 1, color: COLORS.ink, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  date: { color: COLORS.ink, fontSize: 13, fontWeight: '800' },
  plate: { marginVertical: 8, color: COLORS.ink, fontSize: 22, fontWeight: '900' },
  add: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: COLORS.primary },
  code: { color: '#94a3b8', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  description: { marginBottom: 8, color: COLORS.ink, fontSize: 12.5, lineHeight: 18 },
  form: { gap: 15 },
  verifiedVehicle: { padding: 12, borderRadius: 12, backgroundColor: COLORS.primarySoft, color: COLORS.primaryDark, fontSize: 12.5, fontWeight: '700' },
  verifiedVehicleDark: { padding: 12, borderRadius: 12, backgroundColor: 'rgba(37, 99, 235, 0.22)', color: '#93c5fd', fontSize: 12.5, fontWeight: '700' },
  label: { color: COLORS.slate, fontSize: 11, fontWeight: '800' },
  labelDark: { color: '#94a3b8', fontSize: 11, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, backgroundColor: COLORS.surfaceSoft },
  chipDark: { paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: COLORS.obsidianLine, borderRadius: 10, backgroundColor: COLORS.obsidianSoft },
  chipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  chipText: { color: COLORS.slate, fontSize: 11.5, fontWeight: '700' },
  chipDarkText: { color: '#f8fafc', fontSize: 11.5, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
});

import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from '../../components/Button';
import Screen from '../../components/Screen';
import { BottomDock, FadeSlideIn, ParkingPassCard3D } from '../../components/MotionUI';
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../../components/UI';
import { useAsync } from '../../hooks/useAsync';
import { residentApi } from '../../api/mobile.api';
import { useAuth } from '../../store/AuthContext';
import { showAlert } from '../../utils/alert';
import { COLORS, VEHICLE_TYPES, VIOLATION_TYPES } from '../../utils/constants';
import { formatDate, formatMoney, formatTime } from '../../utils/format';
import { Meta, RESIDENT_DOCK } from './HomeScreens';

const Body = ({ state, children }) =>
  state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : children;

export function TicketsScreen({ navigation }) {
  const state = useAsync(async () => {
    const [tickets, plans, areas] = await Promise.all([
      residentApi.tickets(),
      residentApi.plans(),
      residentApi.areas(),
    ]);
    return {
      tickets,
      plans: plans.filter((p) => p.status === 'ACTIVE'),
      areas: areas.filter((a) => a.status === 'ACTIVE' && a.capacity > 0),
    };
  }, [], true);

  const [renewTarget, setRenewTarget] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const openRenew = (ticket) => {
    setRenewTarget(ticket);
    setSelectedPlanId(ticket.planId);
    setSelectedAreaId(ticket.areaId);
  };

  const confirmRenew = async () => {
    if (!renewTarget) return;
    setSubmitting(true);
    try {
      await residentApi.renewTicket(renewTarget.id, {
        ...(selectedPlanId ? { planId: Number(selectedPlanId) } : {}),
        ...(selectedAreaId ? { areaId: Number(selectedAreaId) } : {}),
      });
      setRenewTarget(null);
      showAlert('Đã gửi yêu cầu gia hạn', 'Hồ sơ RENEWAL đang chờ Ban quản lý duyệt và giữ chỗ.');
      state.reload();
    } catch (e) {
      showAlert('Không thể gia hạn', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const compatiblePlans = renewTarget
    ? (state.data?.plans || []).filter((p) => p.vehicleType === renewTarget.vehicle.type)
    : [];

  return (
    <Screen
      title="Vé tháng"
      eyebrow="Quyền ra vào"
      navigation={navigation}
      refreshing={state.refreshing}
      onRefresh={state.refresh}
      footer={<BottomDock items={RESIDENT_DOCK} activeRoute="Tickets" navigation={navigation} />}
    >
      <Body state={state}>
        {state.data?.tickets?.length ? (
          state.data.tickets.map((x, idx) => (
            <FadeSlideIn key={x.id} delay={idx * 45}>
              <Card>
                <View style={s.row}>
                  <Text style={s.code}>{x.ticketCode}</Text>
                  <StatusBadge status={x.status} />
                </View>
                <Text style={s.plate}>{x.vehicle.licensePlate}</Text>
                <Meta label="Loại xe" value={VEHICLE_TYPES[x.vehicle.type]} />
                <Meta label="Bãi xe" value={x.area.name} />
                <Meta label="Hiệu lực" value={`${formatDate(x.startDate)} - ${formatDate(x.endDate)}`} />
                {x.status === 'LOCKED' && x.lockReason ? (
                  <Text style={s.lockNote}>Lý do khóa: {x.lockReason}</Text>
                ) : null}
                <View style={s.actions}>
                  {x.status === 'ACTIVE' ? (
                    <Button
                      style={s.flex}
                      title="Hiển thị QR"
                      icon="qr-code-outline"
                      onPress={() => navigation.navigate('TicketQR', { ticket: x })}
                    />
                  ) : null}
                  {x.status === 'ACTIVE' || (x.status === 'LOCKED' && x.lostReportedAt) ? (
                    <Button
                      style={s.flex}
                      variant="secondary"
                      title={x.status === 'LOCKED' ? 'Cấp lại QR' : 'Báo mất'}
                      onPress={() => navigation.navigate('LostQR', { ticket: x })}
                    />
                  ) : null}
                </View>
                {['ACTIVE', 'EXPIRED'].includes(x.status) ? (
                  <Button
                    style={{ marginTop: 8 }}
                    variant="ghost"
                    title="Tạo yêu cầu gia hạn"
                    onPress={() => openRenew(x)}
                  />
                ) : null}
              </Card>
            </FadeSlideIn>
          ))
        ) : (
          <EmptyState
            title="Chưa có vé tháng"
            message="Vé được cấp sau khi đăng ký được duyệt và thanh toán được xác nhận."
          />
        )}
      </Body>

      <Modal visible={Boolean(renewTarget)} transparent animationType="slide" onRequestClose={() => !submitting && setRenewTarget(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Gia hạn vé {renewTarget?.vehicle.licensePlate}</Text>
            <Text style={s.modalSub}>
              Hiệu lực mới sẽ nối tiếp từ {formatDate(renewTarget?.endDate)} (hoặc từ hôm nay nếu vé đã hết hạn).
            </Text>
            <Text style={s.modalLabel}>CHỌN GÓI GIA HẠN</Text>
            <View style={s.chips}>
              {compatiblePlans.map((plan) => (
                <Pressable
                  key={plan.id}
                  onPress={() => setSelectedPlanId(plan.id)}
                  style={[s.chip, selectedPlanId === plan.id && s.chipActive]}
                >
                  <Text style={[s.chipText, selectedPlanId === plan.id && s.chipTextActive]}>
                    {plan.name} · {formatMoney(plan.monthlyPrice)}/tháng
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.modalLabel}>CHỌN BÃI XE</Text>
            <View style={s.chips}>
              {(state.data?.areas || []).map((area) => (
                <Pressable
                  key={area.id}
                  onPress={() => setSelectedAreaId(area.id)}
                  style={[s.chip, selectedAreaId === area.id && s.chipActive]}
                >
                  <Text style={[s.chipText, selectedAreaId === area.id && s.chipTextActive]}>{area.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.actions}>
              <Button style={s.flex} variant="secondary" title="Để sau" disabled={submitting} onPress={() => setRenewTarget(null)} />
              <Button style={s.flex} title="Gửi gia hạn" loading={submitting} onPress={confirmRenew} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

export function TicketQRScreen({ navigation, route }) {
  const ticket = route.params.ticket;
  const state = useAsync(() => residentApi.ticketQr(ticket.id), [ticket.id], true);

  return (
    <Screen title="Mã QR vé tháng" eyebrow="Đưa bảo vệ quét" navigation={navigation}>
      <Body state={state}>
        {state.data && (
          <FadeSlideIn>
            <ParkingPassCard3D>
              <View style={s.passHeader}>
                <View>
                  <Text style={s.passLabel}>SMART PARKING PASS</Text>
                  <Text style={s.bigPlate}>{ticket.vehicle.licensePlate}</Text>
                </View>
                <StatusBadge status={ticket.status} />
              </View>
              <View style={s.qrFrame}>
                <View style={s.qrCornerA} />
                <View style={s.qrCornerB} />
                <Image source={{ uri: state.data.dataUrl }} style={s.qr} resizeMode="contain" />
              </View>
              <View style={s.passMetaDark}>
                <PassDarkMeta label="Chủ xe" value={ticket.vehicle.resident?.user?.fullName} />
                <PassDarkMeta label="Mã vé" value={ticket.ticketCode} />
                <PassDarkMeta label="Bãi xe" value={ticket.area?.name} />
                <PassDarkMeta label="Hết hạn" value={formatDate(ticket.endDate)} />
              </View>
              <Text style={s.passNote}>
                QR chứa token bảo mật ngẫu nhiên do máy chủ cấp. Không chia sẻ ảnh này cho người khác.
              </Text>
            </ParkingPassCard3D>
          </FadeSlideIn>
        )}
      </Body>
    </Screen>
  );
}

const PassDarkMeta = ({ label, value }) => (
  <View style={s.darkMetaRow}>
    <Text style={s.darkMetaLabel}>{label}</Text>
    <Text style={s.darkMetaValue}>{value ?? '-'}</Text>
  </View>
);

export function LostQRScreen({ navigation, route }) {
  const [done, setDone] = useState(Boolean(route.params.ticket.lostReportedAt));
  const [loading, setLoading] = useState(false);
  const ticket = route.params.ticket;

  const report = async () => {
    setLoading(true);
    try {
      await residentApi.reportLost(ticket.id);
      setDone(true);
      showAlert('QR cũ đã bị vô hiệu', 'Vé đang khóa. Hãy tạo QR mới để tiếp tục sử dụng.');
    } catch (e) {
      showAlert('Không thể báo mất', e.message);
    } finally {
      setLoading(false);
    }
  };

  const regenerate = async () => {
    setLoading(true);
    try {
      const updated = await residentApi.regenerateQr(ticket.id);
      navigation.replace('TicketQR', { ticket: { ...ticket, ...updated, status: 'ACTIVE' } });
    } catch (e) {
      showAlert('Không thể tạo QR mới', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen title="Báo mất QR" eyebrow="Bảo vệ vé của bạn" navigation={navigation}>
      <Card>
        <Ionicons name={done ? 'shield-checkmark' : 'warning'} size={40} color={done ? COLORS.success : COLORS.primary} />
        <Text style={s.lostTitle}>{done ? 'QR cũ đã bị khóa' : 'Bạn chắc chắn đã mất QR?'}</Text>
        <Text style={s.lostText}>
          {done
            ? 'Máy chủ đã vô hiệu token cũ. Tạo QR mới để mở lại vé (trừ trường hợp quản lý đang khóa xác minh).'
            : 'Sau khi xác nhận, QR cũ sẽ lập tức không thể dùng để ra vào bãi.'}
        </Text>
      </Card>
      <Button
        title={done ? 'Tạo QR mới' : 'Khóa QR cũ ngay'}
        variant={done ? 'primary' : 'danger'}
        loading={loading}
        onPress={done ? regenerate : report}
      />
    </Screen>
  );
}

export function PaymentsScreen({ navigation }) {
  const state = useAsync(residentApi.payments, [], true);
  return (
    <Screen title="Thanh toán" eyebrow="Tiền mặt hoặc chuyển khoản" navigation={navigation} refreshing={state.refreshing} onRefresh={state.refresh}>
      <Card style={s.info}>
        <Ionicons name="information-circle" size={20} color={COLORS.primary} />
        <Text style={s.infoText}>
          Ban quản lý xác nhận sau khi thực tế nhận đủ tiền. Với chuyển khoản, sử dụng đúng thông tin chính thức của Ban quản lý; ứng dụng không tự tạo số tài khoản.
        </Text>
      </Card>
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Card key={x.id}>
              <View style={s.row}>
                <Text style={s.code}>{x.paymentCode}</Text>
                <StatusBadge status={x.status} />
              </View>
              <Meta label="Đăng ký" value={`#${x.registrationId}`} />
              <Meta label="Gói" value={x.registration.plan.name} />
              <Meta label="Số tiền" value={formatMoney(x.amount)} />
              <Meta label="Phương thức" value={x.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'} />
              {x.reference ? <Meta label="Chứng từ" value={x.reference} /> : null}
            </Card>
          ))
        ) : (
          <EmptyState title="Chưa có thanh toán" message="Đăng ký được duyệt sẽ được Ban quản lý hướng dẫn thanh toán." />
        )}
      </Body>
    </Screen>
  );
}

export function HistoryScreen({ navigation }) {
  const state = useAsync(residentApi.sessions, [], true);
  return (
    <Screen title="Lịch sử ra vào" eyebrow="Dữ liệu chỉ đọc" navigation={navigation} refreshing={state.refreshing} onRefresh={state.refresh}>
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Card key={x.id}>
              <View style={s.row}>
                <Text style={s.date}>{formatDate(x.checkInAt)}</Text>
                <StatusBadge status={x.status} />
              </View>
              <Text style={s.plate}>{x.vehicle.licensePlate}</Text>
              <View style={s.timeline}>
                <Text style={s.timelineText}>
                  VÀO · {formatTime(x.checkInAt)} · {x.checkInGate}
                </Text>
                <Text style={s.timelineText}>
                  RA · {formatTime(x.checkOutAt)} · {x.checkOutGate || 'Chưa rời bãi'}
                </Text>
              </View>
              <Meta label="Khu vực" value={x.area.name} />
              {x.abnormalReason ? <Text style={s.lockNote}>Ghi chú: {x.abnormalReason}</Text> : null}
            </Card>
          ))
        ) : (
          <EmptyState title="Chưa có lượt ra vào" />
        )}
      </Body>
    </Screen>
  );
}

export function ResidentViolationsScreen({ navigation }) {
  const state = useAsync(residentApi.violations, [], true);
  return (
    <Screen
      title="Biên bản vi phạm"
      eyebrow="Phương tiện của bạn"
      navigation={navigation}
      refreshing={state.refreshing}
      onRefresh={state.refresh}
    >
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Card key={x.id}>
              <View style={s.row}>
                <Text style={s.code}>BB-{String(x.id).padStart(5, '0')}</Text>
                <StatusBadge status={x.status} />
              </View>
              <Text style={s.plate}>{x.vehicle.licensePlate}</Text>
              <Text style={s.vioDesc}>{x.description}</Text>
              <Meta label="Loại vi phạm" value={VIOLATION_TYPES.find(([k]) => k === x.type)?.[1] || x.type} />
              <Meta label="Thời gian" value={formatDate(x.occurredAt, true)} />
              <Meta label="Mức phạt" value={x.fineAmount ? formatMoney(x.fineAmount) : 'Không phạt tiền'} />
              {x.resolution ? <Meta label="Kết quả xử lý" value={x.resolution} /> : null}
            </Card>
          ))
        ) : (
          <EmptyState title="Không có biên bản vi phạm" message="Các phương tiện của bạn chưa ghi nhận vi phạm nào." />
        )}
      </Body>
    </Screen>
  );
}

export function NotificationsScreen({ navigation }) {
  const { user } = useAuth();
  const isGuard = user?.role === 'GUARD';
  const state = useAsync(residentApi.notifications, [], true);
  const open = async (x) => {
    if (!x.readAt) {
      await residentApi.readNotification(x.id);
      state.reload();
    }
  };
  return (
    <Screen
      title="Thông báo"
      eyebrow={isGuard ? 'Điều hành ca trực' : 'Cập nhật hệ thống'}
      navigation={navigation}
      dark={isGuard}
      refreshing={state.refreshing}
      onRefresh={state.refresh}
      right={
        <Pressable
          onPress={async () => {
            await residentApi.readAllNotifications();
            state.reload();
          }}
        >
          <Text style={[s.readAll, isGuard && { color: '#60a5fa' }]}>Đọc tất cả</Text>
        </Pressable>
      }
    >
      <Body state={state}>
        {state.data?.length ? (
          state.data.map((x) => (
            <Pressable key={x.id} onPress={() => open(x)}>
              <Card dark={isGuard} style={!x.readAt && s.unread}>
                <View style={s.row}>
                  <Text style={[s.notificationTitle, isGuard && { color: '#f8fafc' }]}>{x.title}</Text>
                  {!x.readAt ? <View style={s.dot} /> : null}
                </View>
                <Text style={[s.notificationText, isGuard && { color: '#cbd5e1' }]}>{x.message}</Text>
                <Text style={s.notificationTime}>{formatDate(x.createdAt, true)}</Text>
              </Card>
            </Pressable>
          ))
        ) : (
          <EmptyState dark={isGuard} title="Chưa có thông báo" />
        )}
      </Body>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  code: { color: COLORS.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  plate: { marginVertical: 9, color: COLORS.ink, fontSize: 22, fontWeight: '900' },
  lockNote: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: COLORS.warningSoft, color: '#92400e', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  passHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  passLabel: { color: '#60a5fa', fontSize: 9.5, fontWeight: '800', letterSpacing: 1.4 },
  bigPlate: { marginTop: 4, color: '#ffffff', fontSize: 28, fontWeight: '900' },
  qrFrame: {
    alignSelf: 'center',
    padding: 13,
    borderRadius: 20,
    backgroundColor: '#ffffff',
  },
  qr: { width: 248, height: 248, backgroundColor: '#ffffff' },
  qrCornerA: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: 32,
    height: 32,
    zIndex: 1,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#38bdf8',
    borderTopLeftRadius: 20,
  },
  qrCornerB: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    zIndex: 1,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderColor: '#38bdf8',
    borderBottomRightRadius: 20,
  },
  passMetaDark: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.22)',
    gap: 6,
  },
  darkMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  darkMetaLabel: { color: '#94a3b8', fontSize: 12 },
  darkMetaValue: { color: '#f8fafc', fontSize: 12.5, fontWeight: '700' },
  passNote: { marginTop: 14, color: '#94a3b8', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  lostTitle: { marginTop: 14, color: COLORS.ink, fontSize: 22, fontWeight: '900' },
  lostText: { marginTop: 8, color: COLORS.muted, fontSize: 13, lineHeight: 20 },
  info: { flexDirection: 'row', gap: 10, backgroundColor: COLORS.primarySoft },
  infoText: { flex: 1, color: '#1e3a8a', fontSize: 12, lineHeight: 18 },
  date: { color: COLORS.ink, fontSize: 14, fontWeight: '900' },
  timeline: { gap: 7, marginVertical: 8, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: COLORS.primary },
  timelineText: { color: COLORS.ink, fontSize: 11.5, fontWeight: '700' },
  vioDesc: { marginBottom: 8, color: COLORS.slate, fontSize: 13, lineHeight: 19 },
  readAll: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  unread: { borderLeftWidth: 4, borderLeftColor: COLORS.primary },
  notificationTitle: { flex: 1, color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  notificationText: { marginTop: 6, color: COLORS.muted, fontSize: 12.5, lineHeight: 18 },
  notificationTime: { marginTop: 8, color: '#94a3b8', fontSize: 10.5 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11, 18, 32, 0.55)' },
  modalSheet: {
    padding: 22,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.surface,
    gap: 12,
  },
  modalTitle: { fontSize: 19, fontWeight: '900', color: COLORS.ink },
  modalSub: { fontSize: 12.5, color: COLORS.muted, lineHeight: 18 },
  modalLabel: { marginTop: 4, fontSize: 10, fontWeight: '800', color: COLORS.slate, letterSpacing: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.surfaceSoft },
  chipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.slate },
  chipTextActive: { color: '#fff' },
});

import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from '../../components/Button';
import Screen from '../../components/Screen';
import { BottomDock, FadeSlideIn, LivePulseDot, ParkingPassCard3D } from '../../components/MotionUI';
import { Card, Divider, EmptyState, ErrorState, Field, Loading, MenuRow, StatusBadge } from '../../components/UI';
import { useAsync } from '../../hooks/useAsync';
import { authApi } from '../../api/auth.api';
import { residentApi } from '../../api/mobile.api';
import { useAuth } from '../../store/AuthContext';
import { showAlert } from '../../utils/alert';
import { COLORS, STATUS_LABELS } from '../../utils/constants';
import { daysUntil, formatDate } from '../../utils/format';
import parkingHero from '../../../assets/visuals/mobile-parking-hero.webp';

const Body = ({ state, children }) =>
  state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : children;

export const Meta = ({ label, value, dark = false }) => (
  <View style={s.meta}>
    <Text style={[s.metaLabel, dark && s.metaLabelDark]}>{label}</Text>
    <Text style={[s.metaValue, dark && s.metaValueDark]}>{value ?? '-'}</Text>
  </View>
);

export const RESIDENT_DOCK = [
  { route: 'ResidentHome', label: 'Trang chủ', icon: 'home-outline', activeIcon: 'home' },
  { route: 'Vehicles', label: 'Phương tiện', icon: 'car-outline', activeIcon: 'car' },
  { route: 'Tickets', label: 'Vé xe', icon: 'ticket-outline', activeIcon: 'ticket' },
  { route: 'Profile', label: 'Tài khoản', icon: 'person-outline', activeIcon: 'person' },
];

const formatName = (fullName) => {
  const clean = fullName?.trim();
  if (!clean) return 'bạn';
  const parts = clean.split(/\s+/);
  return parts.length <= 2 ? clean : parts.slice(-2).join(' ');
};

export function ResidentHomeScreen({ navigation }) {
  const { user } = useAuth();
  const state = useAsync(async () => {
    const [profile, vehicles, tickets, notifications, violations] = await Promise.all([
      residentApi.getProfile(user.resident.id),
      residentApi.vehicles(),
      residentApi.tickets(),
      residentApi.notifications(),
      residentApi.violations(),
    ]);
    return { profile, vehicles, tickets, notifications, violations };
  }, [user.resident.id], true);

  const activeTickets = state.data?.tickets.filter((x) => x.status === 'ACTIVE') || [];
  const soonest = activeTickets
    .map((t) => ({ ticket: t, days: daysUntil(t.endDate) }))
    .filter((x) => x.days !== null && x.days >= 0 && x.days <= 7)
    .sort((a, b) => a.days - b.days)[0];
  const unread = state.data?.notifications.filter((x) => !x.readAt).length || 0;
  const openViolations = state.data?.violations.filter((x) => x.status === 'OPEN').length || 0;

  return (
    <Screen
      title={`Chào ${formatName(user.fullName)}`}
      eyebrow="Cư dân"
      refreshing={state.refreshing}
      onRefresh={state.refresh}
      right={
        <Pressable onPress={() => navigation.navigate('Notifications')} style={s.bell}>
          <Ionicons name="notifications-outline" size={21} color={COLORS.ink} />
          {unread ? <Text style={s.bellCount}>{unread}</Text> : null}
        </Pressable>
      }
      footer={<BottomDock items={RESIDENT_DOCK} activeRoute="ResidentHome" navigation={navigation} />}
    >
      <Body state={state}>
        {state.data && (
          <>
            <FadeSlideIn>
              <View style={s.residentHero}>
                <View style={s.residentHeroCopy}>
                  <Text style={s.heroKicker}>KHÔNG GIAN CƯ DÂN</Text>
                  <Text style={s.apartment}>
                    {state.data.profile.apartment
                      ? `Tòa ${state.data.profile.apartment.building} · Căn ${state.data.profile.apartment.apartmentNumber}`
                      : 'Chưa liên kết căn hộ'}
                  </Text>
                  <Text style={s.heroText}>Theo dõi vé tháng, phương tiện và mã QR ra vào tầng hầm.</Text>
                </View>
                <Image source={parkingHero} style={s.heroImage} resizeMode="contain" />
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={60}>
              {activeTickets.length ? (
                activeTickets.length === 1 ? (
                  <ActivePassCard ticket={activeTickets[0]} onOpenQr={() => navigation.navigate('TicketQR', { ticket: activeTickets[0] })} />
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.passSlider}>
                    {activeTickets.map((ticket) => (
                      <ActivePassCard
                        key={ticket.id}
                        ticket={ticket}
                        compact
                        onOpenQr={() => navigation.navigate('TicketQR', { ticket })}
                      />
                    ))}
                  </ScrollView>
                )
              ) : (
                <EmptyState
                  title="Chưa có vé hoạt động"
                  message="Tạo đăng ký gửi xe tháng để nhận thẻ QR thông minh."
                  actionLabel="Đăng ký ngay"
                  onAction={() => navigation.navigate('RegistrationForm')}
                />
              )}
            </FadeSlideIn>

            {soonest ? (
              <FadeSlideIn delay={100}>
                <Pressable onPress={() => navigation.navigate('Tickets')} style={s.warning}>
                  <Ionicons name="warning" size={21} color={COLORS.warning} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.warningTitle}>
                      Vé {soonest.ticket.vehicle.licensePlate} sắp hết hạn ({soonest.days} ngày)
                    </Text>
                    <Text style={s.warningText}>Gia hạn sớm để nối tiếp hiệu lực không gián đoạn.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.warning} />
                </Pressable>
              </FadeSlideIn>
            ) : null}

            <FadeSlideIn delay={130} style={s.stats}>
              <Pressable onPress={() => navigation.navigate('Vehicles')} style={s.stat}>
                <Text style={s.statLabel}>PHƯƠNG TIỆN</Text>
                <Text style={s.statValue}>{state.data.vehicles.length}</Text>
                <Text style={s.statUnit}>xe đã đăng ký</Text>
              </Pressable>
              <Pressable onPress={() => navigation.navigate('ResidentViolations')} style={s.stat}>
                <Text style={s.statLabel}>VI PHẠM MỞ</Text>
                <Text style={[s.statValue, openViolations > 0 && { color: COLORS.danger }]}>{openViolations}</Text>
                <Text style={s.statUnit}>biên bản cần biết</Text>
              </Pressable>
            </FadeSlideIn>

            <FadeSlideIn delay={160}>
              <Text style={s.sectionLabel}>TRUY CẬP NHANH</Text>
              <View style={s.serviceGrid}>
                <Service icon="add-circle-outline" label="Đăng ký" onPress={() => navigation.navigate('RegistrationForm')} />
                <Service icon="ticket-outline" label="Vé tháng" onPress={() => navigation.navigate('Tickets')} />
                <Service icon="car-outline" label="Phương tiện" onPress={() => navigation.navigate('Vehicles')} />
                <Service icon="time-outline" label="Lịch sử" onPress={() => navigation.navigate('History')} />
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={200}>
              <Card>
                <MenuRow
                  icon="document-text-outline"
                  title="Đăng ký của tôi"
                  subtitle="Theo dõi trạng thái duyệt giữ chỗ"
                  onPress={() => navigation.navigate('Registrations')}
                />
                <MenuRow
                  icon="card-outline"
                  title="Thanh toán"
                  subtitle="Lịch sử thu phí & hoàn tiền"
                  onPress={() => navigation.navigate('Payments')}
                />
                <MenuRow
                  icon="warning-outline"
                  title="Biên bản vi phạm"
                  subtitle={openViolations ? `${openViolations} biên bản chưa xử lý` : 'Tra cứu lịch sử vi phạm'}
                  onPress={() => navigation.navigate('ResidentViolations')}
                />
                <MenuRow
                  icon="person-outline"
                  title="Hồ sơ & Căn hộ"
                  subtitle="Xem và cập nhật thông tin cá nhân"
                  onPress={() => navigation.navigate('Profile')}
                  last
                />
              </Card>
            </FadeSlideIn>
          </>
        )}
      </Body>
    </Screen>
  );
}

function ActivePassCard({ ticket, onOpenQr, compact = false }) {
  return (
    <ParkingPassCard3D onPress={onOpenQr} style={compact ? { width: 295 } : undefined}>
      <View style={s.row}>
        <View style={s.passBadgeRow}>
          <LivePulseDot color="#10b981" size={7} />
          <Text style={s.passKicker}>VÉ THÁNG HOẠT ĐỘNG</Text>
        </View>
        <StatusBadge status={ticket.status} />
      </View>
      <Text style={s.passPlate}>{ticket.vehicle.licensePlate}</Text>
      <Text style={s.passMetaLine}>
        {ticket.area?.name} · Hết hạn {formatDate(ticket.endDate)}
      </Text>
      <Button title="Mở mã QR" icon="qr-code-outline" onPress={onOpenQr} />
    </ParkingPassCard3D>
  );
}

function Service({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.service, pressed && s.servicePressed]}>
      <View style={s.serviceIcon}>
        <Ionicons name={icon} size={22} color={COLORS.primary} />
      </View>
      <Text style={s.serviceLabel}>{label}</Text>
    </Pressable>
  );
}

export function ProfileScreen({ navigation }) {
  const { user, logout, refreshUser } = useAuth();
  const isResident = user.role === 'RESIDENT';
  const state = useAsync(
    () => (isResident ? residentApi.getProfile(user.resident.id) : Promise.resolve({ user })),
    [user.id],
    true,
  );
  const p = state.data;

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.fullName || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [identityNumber, setIdentityNumber] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [activeSessions, setActiveSessions] = useState(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .sessions()
      .then((res) => {
        if (!active) return;
        setActiveSessions(res?.activeCount ?? res?.sessions?.length ?? 0);
      })
      .catch(() => {
        if (active) setActiveSessions(null);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  useEffect(() => {
    if (!p) return;
    setFullName(p.user?.fullName ?? user.fullName ?? '');
    setPhone(p.user?.phone ?? user.phone ?? '');
    setIdentityNumber(p.identityNumber ?? '');
    setAddress(p.address ?? '');
  }, [p, user.fullName, user.phone]);

  const saveProfile = async () => {
    if (fullName.trim().length < 2) return showAlert('Thiếu họ tên', 'Họ và tên cần tối thiểu 2 ký tự.');
    setSaving(true);
    try {
      await residentApi.updateProfile(user.resident.id, {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        identityNumber: identityNumber.trim() || null,
        address: address.trim() || null,
      });
      await refreshUser();
      state.reload();
      setEditing(false);
      showAlert('Đã lưu hồ sơ', 'Thông tin cá nhân đã được cập nhật.');
    } catch (e) {
      showAlert('Không thể cập nhật', e.message);
    } finally {
      setSaving(false);
    }
  };

  const submitPassword = async () => {
    if (!currentPassword) return showAlert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại.');
    if (newPassword.length < 8) return showAlert('Mật khẩu quá ngắn', 'Mật khẩu mới cần tối thiểu 8 ký tự.');
    if (newPassword !== confirmPassword) return showAlert('Chưa khớp', 'Xác nhận mật khẩu mới không trùng khớp.');
    if (currentPassword === newPassword) return showAlert('Mật khẩu trùng lặp', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    setPwdSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setChangingPwd(false);
      setActiveSessions(0);
      showAlert('Đổi mật khẩu thành công', 'Mật khẩu đã được cập nhật và các phiên đăng nhập cũ đã bị thu hồi.');
    } catch (e) {
      showAlert('Không thể đổi mật khẩu', e.message);
    } finally {
      setPwdSaving(false);
    }
  };

  const confirmLogoutAll = () => {
    showAlert(
      'Đăng xuất mọi thiết bị?',
      'Toàn bộ phiên đăng nhập trên thiết bị này và các thiết bị khác sẽ bị thu hồi ngay.',
      [
        { text: 'Ở lại', style: 'cancel' },
        {
          text: 'Đăng xuất tất cả',
          style: 'destructive',
          onPress: async () => {
            setLoggingOutAll(true);
            try {
              await authApi.logoutAll();
            } catch (e) {
              setLoggingOutAll(false);
              showAlert('Không thể thu hồi phiên', e.message);
              return;
            }
            try {
              await logout();
            } finally {
              setLoggingOutAll(false);
            }
          },
        },
      ],
    );
  };

  const guardDock = [
    { route: 'GuardHome', label: 'Quét mã', icon: 'scan-outline', activeIcon: 'scan' },
    { route: 'GuardHistory', label: 'Lịch sử', icon: 'time-outline', activeIcon: 'time' },
    { route: 'GuardViolations', label: 'Vi phạm', icon: 'warning-outline', activeIcon: 'warning' },
    { route: 'Profile', label: 'Tài khoản', icon: 'person-outline', activeIcon: 'person' },
  ];

  return (
    <Screen
      title="Tài khoản"
      eyebrow={isResident ? 'Cư dân' : 'Bảo vệ'}
      navigation={navigation}
      dark={!isResident}
      footer={
        <BottomDock
          items={isResident ? RESIDENT_DOCK : guardDock}
          activeRoute="Profile"
          navigation={navigation}
          dark={!isResident}
        />
      }
    >
      <Body state={state}>
        {p && (
          <>
            <Card dark={!isResident}>
              <Text style={[s.profileName, !isResident && { color: '#f8fafc' }]}>{user.fullName}</Text>
              <Text style={[s.muted, !isResident && { color: '#94a3b8' }]}>{user.email}</Text>
              <Divider dark={!isResident} />
              <Meta dark={!isResident} label="Vai trò" value={isResident ? 'Cư dân' : 'Bảo vệ'} />
              <Meta dark={!isResident} label="Điện thoại" value={p.user?.phone || user.phone || '-'} />
              <Meta
                dark={!isResident}
                label="Phiên hoạt động"
                value={activeSessions === null ? 'Đang kiểm tra...' : `${activeSessions} thiết bị`}
              />
              {p.residentCode ? <Meta dark={!isResident} label="Mã cư dân" value={p.residentCode} /> : null}
              {isResident ? <Meta label="CCCD" value={p.identityNumber || '-'} /> : null}
              {isResident ? <Meta label="Địa chỉ" value={p.address || '-'} /> : null}
              {isResident && !editing ? (
                <Button
                  style={{ marginTop: 14 }}
                  variant="secondary"
                  title="Chỉnh sửa hồ sơ cá nhân"
                  icon="create-outline"
                  onPress={() => setEditing(true)}
                />
              ) : null}
              {!changingPwd ? (
                <Button
                  style={{ marginTop: 10 }}
                  variant="secondary"
                  dark={!isResident}
                  title="Đổi mật khẩu"
                  icon="key-outline"
                  onPress={() => setChangingPwd(true)}
                />
              ) : null}
            </Card>

            {changingPwd ? (
              <Card dark={!isResident}>
                <Text style={[s.sectionTitle, !isResident && { color: '#f8fafc' }]}>Đổi mật khẩu tài khoản</Text>
                <View style={{ gap: 12 }}>
                  <Field
                    dark={!isResident}
                    label="MẬT KHẨU HIỆN TẠI"
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry
                    placeholder="Nhập mật khẩu hiện tại"
                  />
                  <Field
                    dark={!isResident}
                    label="MẬT KHẨU MỚI (≥ 8 KÝ TỰ)"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    placeholder="Nhập mật khẩu mới"
                  />
                  <Field
                    dark={!isResident}
                    label="XÁC NHẬN MẬT KHẨU MỚI"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    placeholder="Nhập lại mật khẩu mới"
                  />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button
                      style={{ flex: 1 }}
                      variant="secondary"
                      dark={!isResident}
                      title="Hủy"
                      onPress={() => {
                        setChangingPwd(false);
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                      }}
                    />
                    <Button style={{ flex: 1 }} title="Cập nhật" loading={pwdSaving} onPress={submitPassword} />
                  </View>
                </View>
              </Card>
            ) : null}

            {isResident && editing ? (
              <Card>
                <Text style={s.sectionTitle}>Cập nhật hồ sơ</Text>
                <View style={{ gap: 12 }}>
                  <Field label="HỌ VÀ TÊN" value={fullName} onChangeText={setFullName} />
                  <Field label="SỐ ĐIỆN THOẠI" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
                  <Field label="CCCD" value={identityNumber} onChangeText={setIdentityNumber} />
                  <Field label="ĐỊA CHỈ" value={address} onChangeText={setAddress} />
                  <Text style={s.muted}>Lưu ý: Liên kết căn hộ và trạng thái hồ sơ do Ban quản lý xác minh.</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button style={{ flex: 1 }} variant="secondary" title="Hủy" onPress={() => setEditing(false)} />
                    <Button style={{ flex: 1 }} title="Lưu" loading={saving} onPress={saveProfile} />
                  </View>
                </View>
              </Card>
            ) : null}

            {p.apartment ? (
              <Card>
                <Text style={s.sectionTitle}>Căn hộ liên kết</Text>
                <Meta label="Tòa" value={p.apartment.building} />
                <Meta label="Số căn" value={p.apartment.apartmentNumber} />
                <Meta label="Tầng" value={p.apartment.floor} />
                <Meta label="Chủ hộ" value={p.apartment.ownerName} />
                <Button
                  style={{ marginTop: 12 }}
                  variant="secondary"
                  title="Xem chi tiết căn hộ"
                  onPress={() => navigation.navigate('Apartment')}
                />
              </Card>
            ) : null}

            <Button
              title="Đăng xuất mọi thiết bị"
              variant="secondary"
              dark={!isResident}
              icon="shield-checkmark-outline"
              loading={loggingOutAll}
              onPress={confirmLogoutAll}
            />

            <Button
              style={{ marginTop: 10 }}
              title="Đăng xuất"
              variant="secondary"
              dark={!isResident}
              icon="log-out-outline"
              onPress={() =>
                showAlert('Đăng xuất?', 'Bạn sẽ cần đăng nhập lại.', [
                  { text: 'Ở lại', style: 'cancel' },
                  { text: 'Đăng xuất', style: 'destructive', onPress: logout },
                ])
              }
            />
          </>
        )}
      </Body>
    </Screen>
  );
}

export function ApartmentScreen({ navigation }) {
  const { user } = useAuth();
  const state = useAsync(() => residentApi.getProfile(user.resident.id), [user.resident.id], true);
  return (
    <Screen title="Căn hộ" eyebrow="Thông tin cư trú" navigation={navigation}>
      <Body state={state}>
        {state.data?.apartment ? (
          <Card>
            <Text style={s.apartmentBig}>
              {state.data.apartment.building} / {state.data.apartment.apartmentNumber}
            </Text>
            <Divider />
            <Meta label="Tầng" value={state.data.apartment.floor} />
            <Meta label="Chủ hộ" value={state.data.apartment.ownerName} />
            <Meta label="Trạng thái" value={STATUS_LABELS[state.data.apartment.status]} />
          </Card>
        ) : (
          <EmptyState title="Chưa liên kết căn hộ" message="Liên hệ Ban quản lý để xác minh và gán căn hộ." />
        )}
      </Body>
    </Screen>
  );
}

const s = StyleSheet.create({
  residentHero: {
    minHeight: 136,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    paddingLeft: 18,
    borderRadius: 20,
    backgroundColor: COLORS.obsidian,
  },
  residentHeroCopy: { zIndex: 1, flex: 1, paddingVertical: 14 },
  heroKicker: { color: '#60a5fa', fontSize: 9.5, fontWeight: '800', letterSpacing: 1.3 },
  apartment: { marginTop: 6, color: '#fff', fontSize: 18, fontWeight: '900' },
  heroText: { maxWidth: 196, marginTop: 6, color: '#94a3b8', fontSize: 11.5, lineHeight: 17 },
  heroImage: { width: 136, height: 124, marginRight: -16, marginBottom: -8 },
  bell: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 13,
    backgroundColor: COLORS.surface,
  },
  bellCount: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: COLORS.primary,
    color: '#fff',
    fontSize: 9.5,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '900',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  passSlider: { gap: 12, paddingRight: 6 },
  passBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  passKicker: { color: '#93c5fd', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  passPlate: { marginTop: 12, color: '#ffffff', fontSize: 30, fontWeight: '900', letterSpacing: 0.4 },
  passMetaLine: { marginTop: 4, marginBottom: 16, color: '#cbd5e1', fontSize: 13 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fde68a',
    backgroundColor: COLORS.warningSoft,
  },
  warningTitle: { color: '#92400e', fontSize: 13.5, fontWeight: '800' },
  warningText: { marginTop: 2, color: '#b45309', fontSize: 11.5 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
  },
  statLabel: { color: COLORS.muted, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  statValue: { marginTop: 8, color: COLORS.ink, fontSize: 30, fontWeight: '900' },
  statUnit: { color: COLORS.muted, fontSize: 11.5 },
  sectionLabel: { marginBottom: 9, color: COLORS.muted, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.2 },
  serviceGrid: { flexDirection: 'row', gap: 8 },
  service: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
  },
  servicePressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  serviceIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
  },
  serviceLabel: { color: COLORS.ink, fontSize: 10.5, fontWeight: '800' },
  meta: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  metaLabel: { color: COLORS.muted, fontSize: 12.5 },
  metaLabelDark: { color: '#94a3b8' },
  metaValue: { flex: 1, color: COLORS.ink, fontSize: 12.5, fontWeight: '700', textAlign: 'right' },
  metaValueDark: { color: '#f8fafc' },
  profileName: { color: COLORS.ink, fontSize: 23, fontWeight: '900' },
  muted: { color: COLORS.muted, fontSize: 12, lineHeight: 18 },
  sectionTitle: { marginBottom: 10, color: COLORS.ink, fontSize: 16, fontWeight: '900' },
  apartmentBig: { color: COLORS.ink, fontSize: 28, fontWeight: '900' },
});

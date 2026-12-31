import { NativeModules, Platform } from 'react-native';
import { resolveApiUrl } from './apiUrl';

export const COLORS = {
  background: '#eef2f7',
  surface: '#ffffff',
  surfaceSoft: '#f8fafc',
  ink: '#0b1220',
  slate: '#334155',
  muted: '#64748b',
  line: '#dbe3ee',
  primary: '#2563eb',
  primaryDark: '#1d4ed8',
  primarySoft: '#eff6ff',
  obsidian: '#0b1220',
  obsidianSoft: '#132038',
  obsidianLine: '#233554',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  info: '#0284c7',
  infoSoft: '#f0f9ff',
  camera: '#070d18',
};

export const API_URL = resolveApiUrl({
  envUrl: process.env.EXPO_PUBLIC_API_URL,
  platformOS: Platform.OS,
  scriptURL: NativeModules?.SourceCode?.scriptURL,
  webHostname: globalThis.location?.hostname,
});

export const ACCESS_TOKEN_KEY = 'parkhub_mobile_access';
export const REFRESH_TOKEN_KEY = 'parkhub_mobile_refresh';
export const USER_KEY = 'parkhub_mobile_user';
export const MOBILE_ROLES = ['RESIDENT', 'GUARD'];

export const VEHICLE_TYPES = {
  MOTORBIKE: 'Xe máy',
  CAR: 'Ô tô',
  BICYCLE: 'Xe đạp',
  ELECTRIC_BIKE: 'Xe điện',
};

export const STATUS_LABELS = {
  PENDING: 'Đang chờ',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  CANCELLED: 'Đã hủy',
  PAID: 'Đã thanh toán',
  FAILED: 'Thất bại',
  REFUNDED: 'Đã hoàn tiền',
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  EXPIRED: 'Đã hết hạn',
  LOCKED: 'Đã khóa',
  REVOKED: 'Đã thu hồi',
  PARKING: 'Trong bãi',
  COMPLETED: 'Đã rời bãi',
  ABNORMAL: 'Bất thường',
  OPEN: 'Chưa xử lý',
  RESOLVED: 'Đã xử lý',
};

export const VIOLATION_TYPES = [
  ['INVALID_QR', 'QR không hợp lệ'],
  ['EXPIRED_TICKET', 'Vé hết hạn'],
  ['WRONG_VEHICLE', 'Không đúng xe'],
  ['UNAUTHORIZED_VEHICLE', 'Xe chưa đăng ký'],
  ['OTHER', 'Khác'],
];

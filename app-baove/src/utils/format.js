const VN_OFFSET = 7 * 60 * 60 * 1000;

const startOfVnDay = (date) => {
  const local = new Date(date.getTime() + VN_OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - VN_OFFSET);
};

export const formatDate = (value, withTime = false) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat(
    'vi-VN',
    withTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' },
  ).format(new Date(value));
};

export const formatTime = (value) =>
  value ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '-';

export const formatMoney = (value) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(
    Number(value || 0),
  );

// Synced with backend utils/date.ts (calendar days in Vietnam UTC+7)
export const daysUntil = (value, now = new Date()) => {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((startOfVnDay(target).getTime() - startOfVnDay(now).getTime()) / 86400000);
};

import { describe, expect, it } from 'vitest';
import { addMonths, dateRange, daysUntil, startOfDay } from '../../src/utils/date.js';

describe('Tiện ích ngày tháng nghiệp vụ UTC+7 (utils/date.ts)', () => {
  it('addMonths cộng tháng thông thường và không làm biến đổi Date gốc', () => {
    const input = new Date('2026-03-15T08:30:00+07:00');
    const result = addMonths(input, 1);

    expect(result.toISOString()).toBe(new Date('2026-04-15T08:30:00+07:00').toISOString());
    expect(input.toISOString()).toBe(new Date('2026-03-15T08:30:00+07:00').toISOString());
  });

  it('addMonths kẹp ngày 31/01 + 1 tháng đúng cho năm thường và năm nhuận', () => {
    const nonLeapJan31 = new Date('2025-01-31T00:00:00+07:00');
    expect(addMonths(nonLeapJan31, 1).toISOString()).toBe(
      new Date('2025-02-28T00:00:00+07:00').toISOString(),
    );

    const leapJan31 = new Date('2024-01-31T00:00:00+07:00');
    expect(addMonths(leapJan31, 1).toISOString()).toBe(
      new Date('2024-02-29T00:00:00+07:00').toISOString(),
    );

    const leapFeb29 = new Date('2024-02-29T10:15:00+07:00');
    expect(addMonths(leapFeb29, 12).toISOString()).toBe(
      new Date('2025-02-28T10:15:00+07:00').toISOString(),
    );
  });

  it('addMonths xử lý chuẩn ranh giới nửa đêm theo múi giờ UTC+7', () => {
    // 2026-01-30T17:30:00.000Z tương ứng 2026-01-31 00:30:00 giờ Việt Nam (UTC+7)
    const vnJan31 = new Date('2026-01-30T17:30:00.000Z');
    const added = addMonths(vnJan31, 1);
    expect(added.toISOString()).toBe('2026-02-27T17:30:00.000Z');

    // Ngày 31/03 + 1 tháng -> 30/04 và hỗ trợ trừ tháng
    const mar31 = new Date('2026-03-31T09:00:00+07:00');
    expect(addMonths(mar31, 1).toISOString()).toBe(
      new Date('2026-04-30T09:00:00+07:00').toISOString(),
    );
    expect(addMonths(mar31, -1).toISOString()).toBe(
      new Date('2026-02-28T09:00:00+07:00').toISOString(),
    );
    expect(addMonths(mar31, 0).toISOString()).toBe(mar31.toISOString());
  });

  it('startOfDay trả về 00:00:00.000+07:00 đúng theo ngày Việt Nam', () => {
    // 16:59:59.999Z ngày 10/05 là 23:59:59.999+07:00 cùng ngày 10/05
    const lateNightVn = new Date('2026-05-10T16:59:59.999Z');
    expect(startOfDay(lateNightVn).toISOString()).toBe('2026-05-09T17:00:00.000Z');

    // 17:00:00.000Z ngày 10/05 đã sang 00:00:00+07:00 ngày 11/05
    const midnightVn = new Date('2026-05-10T17:00:00.000Z');
    expect(startOfDay(midnightVn).toISOString()).toBe('2026-05-10T17:00:00.000Z');
  });

  it('daysUntil tính chính xác số ngày chênh lệch theo lịch UTC+7', () => {
    const todayEarly = new Date('2026-06-10T00:05:00+07:00');
    const todayLate = new Date('2026-06-10T23:55:00+07:00');
    const tomorrowEarly = new Date('2026-06-11T00:10:00+07:00');
    const yesterdayLate = new Date('2026-06-09T23:50:00+07:00');
    const after7Days = new Date('2026-06-17T12:00:00+07:00');

    expect(daysUntil(todayLate, todayEarly)).toBe(0);
    expect(daysUntil(tomorrowEarly, todayLate)).toBe(1);
    expect(daysUntil(yesterdayLate, todayEarly)).toBe(-1);
    expect(daysUntil(after7Days, todayEarly)).toBe(7);
  });

  it('dateRange tạo bộ lọc Prisma chính xác theo from/to', () => {
    const from = new Date('2026-07-01T00:00:00+07:00');
    const to = new Date('2026-07-31T23:59:59.999+07:00');

    expect(dateRange()).toBeUndefined();
    expect(dateRange(from)).toEqual({ gte: from });
    expect(dateRange(undefined, to)).toEqual({ lte: to });
    expect(dateRange(from, to)).toEqual({ gte: from, lte: to });
  });
});

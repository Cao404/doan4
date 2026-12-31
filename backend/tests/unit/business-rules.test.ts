import { describe, expect, it } from 'vitest';
import {
  openSessionWhere,
  peakOccupancy,
  registrationPeriod,
  transactionOptions,
} from '../../src/services/business-rules.js';
import { addMonths } from '../../src/utils/date.js';

describe('Quy tắc thuần trong business-rules.ts', () => {
  it('openSessionWhere và transactionOptions giữ đúng điều kiện phiên mở và mức cô lập giao dịch', () => {
    expect(openSessionWhere).toEqual({
      OR: [
        { status: 'PARKING' },
        { status: 'ABNORMAL', checkOutAt: null },
      ],
    });
    expect(transactionOptions).toEqual({
      isolationLevel: 'ReadCommitted',
      maxWait: 10000,
      timeout: 20000,
    });
  });

  it('registrationPeriod chọn mốc bắt đầu lớn nhất giữa now, requestedStartDate và previousTicket.endDate', () => {
    const now = new Date('2026-05-10T03:00:00.000Z');

    // Trường hợp 1: now lớn nhất (đăng ký trễ hoặc gia hạn vé đã hết hạn)
    const expiredRenewal = registrationPeriod(
      {
        requestedStartDate: new Date('2026-05-01T00:00:00.000Z'),
        previousTicket: { endDate: new Date('2026-05-05T00:00:00.000Z') },
        plan: { durationMonths: 1 },
      },
      now,
    );
    expect(expiredRenewal.start).toEqual(now);
    expect(expiredRenewal.end).toEqual(addMonths(now, 1));

    // Trường hợp 2: requestedStartDate trong tương lai lớn nhất
    const futureStart = new Date('2026-06-01T17:00:00.000Z');
    const scheduled = registrationPeriod(
      {
        requestedStartDate: futureStart,
        previousTicket: null,
        plan: { durationMonths: 3 },
      },
      now,
    );
    expect(scheduled.start).toEqual(futureStart);
    expect(scheduled.end).toEqual(addMonths(futureStart, 3));

    // Trường hợp 3: gia hạn vé còn hạn -> nối tiếp ngay từ previousTicket.endDate
    const activeEnd = new Date('2026-05-25T17:00:00.000Z');
    const continuous = registrationPeriod(
      {
        requestedStartDate: new Date('2026-05-10T00:00:00.000Z'),
        previousTicket: { endDate: activeEnd },
        plan: { durationMonths: 2 },
      },
      now,
    );
    expect(continuous.start).toEqual(activeEnd);
    expect(continuous.end).toEqual(addMonths(activeEnd, 2));
  });

  it('peakOccupancy tính đúng đỉnh chiếm chỗ qua nhiều khoảng giao nhau', () => {
    const d = (day: number) => new Date(Date.UTC(2026, 6, day, 0, 0, 0));
    const windowStart = d(1);
    const windowEnd = d(30);

    const intervals = [
      { start: d(1), end: d(10) },
      { start: d(5), end: d(15) },
      { start: d(7), end: d(9) }, // Đỉnh tại [7, 9): 3 khoảng cùng giao nhau
      { start: d(12), end: d(20) },
      { start: d(25), end: d(35) }, // Cắt bớt phần ngoài windowEnd
    ];

    expect(peakOccupancy(intervals, windowStart, windowEnd)).toBe(3);
    expect(peakOccupancy([], windowStart, windowEnd)).toBe(0);
    // Cửa sổ nằm ngoài toàn bộ khoảng
    expect(peakOccupancy(intervals, d(40), d(50))).toBe(0);
  });

  it('peakOccupancy coi các khoảng liền kề [a, b) và [b, c) là không chồng lấn', () => {
    const t1 = new Date('2026-07-01T00:00:00.000Z');
    const t2 = new Date('2026-08-01T00:00:00.000Z');
    const t3 = new Date('2026-09-01T00:00:00.000Z');
    const t4 = new Date('2026-10-01T00:00:00.000Z');

    // Ba vé nối tiếp nhau ở cùng một ranh giới thời gian chỉ chiếm tối đa 1 chỗ
    const sequential = [
      { start: t1, end: t2 },
      { start: t2, end: t3 },
      { start: t3, end: t4 },
    ];
    expect(peakOccupancy(sequential, t1, t4)).toBe(1);

    // Khoảng suy biến start >= end không được cộng vào công suất
    expect(
      peakOccupancy(
        [
          { start: t2, end: t2 },
          { start: t3, end: t2 },
          { start: t1, end: t3 },
        ],
        t1,
        t4,
      ),
    ).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import {
  auditLogQuery,
  lockBody,
  manualCheckoutBody,
  notificationBroadcast,
  parkingBody,
  parkingSessionQuery,
  qrVerifyBody,
  reportQuery,
  resolveBody,
  sessionCorrectionBody,
  ticketQuery,
  violationBody,
  violationPatch,
  violationQuery,
} from '../../src/validators/schemas.js';

describe('Zod schema nhóm QR, lượt ra vào, vi phạm, thông báo và báo cáo', () => {
  it('qrVerifyBody và parkingBody kiểm tra độ dài qrToken, mode mặc định, gate và requestId', () => {
    const token = 'q'.repeat(24);
    expect(qrVerifyBody.parse({ qrToken: token, licensePlate: '  29A-12345  ' })).toEqual({
      qrToken: token,
      mode: 'IN',
      licensePlate: '29A-12345',
    });
    expect(qrVerifyBody.safeParse({ qrToken: 'short-token' }).success).toBe(false);
    expect(qrVerifyBody.safeParse({ qrToken: token, mode: 'HOLD' }).success).toBe(false);

    const checkIn = parkingBody.parse({
      qrToken: token,
      mode: 'OUT',
      gate: '  Cổng A1  ',
      requestId: 'req-12345678',
    });
    expect(checkIn).toEqual({
      qrToken: token,
      mode: 'OUT',
      gate: 'Cổng A1',
      requestId: 'req-12345678',
    });
    expect(parkingBody.safeParse({ qrToken: token, gate: 'A' }).success).toBe(false);
    expect(parkingBody.safeParse({ qrToken: token, gate: 'A1', requestId: '1234567' }).success).toBe(false);
  });

  it('manualCheckoutBody và sessionCorrectionBody kiểm tra lý do, cổng và ngày hiệu chỉnh', () => {
    expect(manualCheckoutBody.parse({ gate: '  Cổng B2 ', reason: '  Mất thẻ QR lúc ra  ' })).toEqual({
      gate: 'Cổng B2',
      reason: 'Mất thẻ QR lúc ra',
    });
    expect(manualCheckoutBody.safeParse({ gate: 'A', reason: 'Hợp lệ' }).success).toBe(false);
    expect(manualCheckoutBody.safeParse({ gate: 'A1', reason: 'OK' }).success).toBe(false);

    const corrected = sessionCorrectionBody.parse({
      reason: '  Đối chiếu camera cổng sau  ',
      checkInGate: '  A1 ',
      checkOutGate: null,
      checkInAt: '2026-09-15',
      checkOutAt: null,
      status: 'ABNORMAL',
      abnormalReason: 'Xe chưa quét lúc ra',
    });
    expect(corrected).toEqual({
      reason: 'Đối chiếu camera cổng sau',
      checkInGate: 'A1',
      checkOutGate: null,
      checkInAt: new Date('2026-09-14T17:00:00.000Z'),
      checkOutAt: null,
      status: 'ABNORMAL',
      abnormalReason: 'Xe chưa quét lúc ra',
    });
    expect(
      sessionCorrectionBody.safeParse({
        reason: 'Kiểm tra ngày sai',
        checkInAt: '2026-02-30',
      }).success,
    ).toBe(false);
    expect(
      sessionCorrectionBody.safeParse({
        reason: 'Trạng thái lạ',
        status: 'CLOSED',
      }).success,
    ).toBe(false);
  });

  it('violationBody, violationPatch, resolveBody và lockBody kiểm tra ràng buộc vi phạm và khóa vé', () => {
    const vio = violationBody.parse({
      vehicleId: 7,
      ticketId: 3,
      sessionId: 9,
      type: 'WRONG_VEHICLE',
      description: 'Biển số xe không khớp vé tháng',
      fineAmount: 0,
      requestId: 'vio-12345678',
    });
    expect(vio.fineAmount).toBe(0);
    expect(
      violationBody.safeParse({
        vehicleId: 7,
        type: 'WRONG_VEHICLE',
        description: 'Phạt âm',
        fineAmount: -1000,
      }).success,
    ).toBe(false);
    expect(
      violationBody.safeParse({
        vehicleId: 7,
        type: 'UNKNOWN_TYPE',
        description: 'Sai enum',
      }).success,
    ).toBe(false);

    expect(violationPatch.parse({ fineAmount: null })).toEqual({ fineAmount: null });
    expect(violationPatch.safeParse({ fineAmount: -1 }).success).toBe(false);
    expect(resolveBody.safeParse({ resolution: 'OK' }).success).toBe(false);
    expect(resolveBody.safeParse({ resolution: 'Đã nhắc nhở cư dân' }).success).toBe(true);
    expect(lockBody.safeParse({ reason: '12' }).success).toBe(false);
    expect(lockBody.safeParse({ reason: 'Tạm khóa đối soát' }).success).toBe(true);
  });

  it('notificationBroadcast ràng buộc areaId/residentId theo audience và chuẩn hóa nội dung', () => {
    const allResidents = notificationBroadcast.parse({
      audience: 'ALL_RESIDENTS',
      title: '  Thông báo bảo trì  ',
      message: '  Hệ thống bảo trì từ 22h đến 23h.  ',
    });
    expect(allResidents).toEqual({
      audience: 'ALL_RESIDENTS',
      type: 'SYSTEM',
      title: 'Thông báo bảo trì',
      message: 'Hệ thống bảo trì từ 22h đến 23h.',
    });

    // AREA_RESIDENTS bắt buộc có areaId
    const areaMissing = notificationBroadcast.safeParse({
      audience: 'AREA_RESIDENTS',
      title: 'Bảo trì bãi xe',
      message: 'Đề nghị di chuyển xe khỏi tầng hầm.',
    });
    expect(areaMissing.success).toBe(false);
    if (!areaMissing.success) {
      expect(areaMissing.error.issues[0]?.path).toEqual(['areaId']);
    }
    expect(
      notificationBroadcast.safeParse({
        audience: 'AREA_RESIDENTS',
        areaId: 2,
        title: 'Bảo trì bãi xe',
        message: 'Đề nghị di chuyển xe khỏi tầng hầm.',
      }).success,
    ).toBe(true);

    // RESIDENT bắt buộc có residentId
    const residentMissing = notificationBroadcast.safeParse({
      audience: 'RESIDENT',
      title: 'Nhắc nhở cá nhân',
      message: 'Vui lòng liên hệ văn phòng BQL.',
    });
    expect(residentMissing.success).toBe(false);
    if (!residentMissing.success) {
      expect(residentMissing.error.issues[0]?.path).toEqual(['residentId']);
    }
    expect(
      notificationBroadcast.safeParse({
        audience: 'RESIDENT',
        residentId: 5,
        type: 'VIOLATION',
        title: 'Nhắc nhở vi phạm',
        message: 'Xe đỗ sai quy định tại khu B1.',
      }).success,
    ).toBe(true);

    expect(
      notificationBroadcast.safeParse({
        audience: 'ALL_GUARDS',
        title: 'AB',
        message: 'Nội dung hợp lệ',
      }).success,
    ).toBe(false);
  });

  it('reportQuery, auditLogQuery, parkingSessionQuery, ticketQuery và violationQuery kiểm tra lọc và chặn from > to', () => {
    const rep = reportQuery.parse({
      from: '2026-10-01',
      to: '2026-10-31',
      vehicleType: '',
    });
    expect(rep).toEqual({
      from: new Date('2026-09-30T17:00:00.000Z'),
      to: new Date('2026-10-31T16:59:59.999Z'),
      vehicleType: undefined,
    });

    // Chặn from > to và ngày không tồn tại
    expect(reportQuery.safeParse({ from: '2026-10-15', to: '2026-10-10' }).success).toBe(false);
    expect(reportQuery.safeParse({ from: '2026-02-30' }).success).toBe(false);

    expect(auditLogQuery.parse({ entity: '  ParkingTicket  ', action: '   ' })).toEqual({
      entity: 'ParkingTicket',
      action: undefined,
      from: undefined,
      to: undefined,
    });
    expect(auditLogQuery.safeParse({ from: '2026-11-20', to: '2026-11-01' }).success).toBe(false);

    expect(parkingSessionQuery.parse({ status: 'PARKING', areaId: '3' })).toEqual({
      status: 'PARKING',
      areaId: 3,
      from: undefined,
      to: undefined,
    });
    expect(parkingSessionQuery.safeParse({ from: '2026-11-20', to: '2026-11-01' }).success).toBe(false);

    expect(ticketQuery.parse({ status: 'ACTIVE', areaId: '2', expiringDays: '7' })).toEqual({
      status: 'ACTIVE',
      areaId: 2,
      expiringDays: 7,
    });
    expect(ticketQuery.safeParse({ expiringDays: 0 }).success).toBe(false);
    expect(ticketQuery.safeParse({ expiringDays: 3651 }).success).toBe(false);

    expect(violationQuery.parse({ status: 'OPEN', type: 'INVALID_QR' })).toEqual({
      status: 'OPEN',
      type: 'INVALID_QR',
      from: undefined,
      to: undefined,
    });
    expect(violationQuery.safeParse({ from: '2026-12-10', to: '2026-12-01' }).success).toBe(false);
  });
});

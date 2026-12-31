import { describe, expect, it } from 'vitest';
import {
  paymentBody,
  paymentQuery,
  paymentStatusBody,
  planBody,
  planPatch,
  priceBody,
  pricePatch,
  registrationBody,
  registrationQuery,
  rejectBody,
  renewalBody,
} from '../../src/validators/schemas.js';

describe('Zod schema nhóm gói cước, bảng giá, đăng ký và thanh toán', () => {
  it('planBody và planPatch kiểm tra loại xe, giá dương và số tháng nguyên dương', () => {
    const valid = planBody.parse({
      code: 'XM-1T',
      name: 'Gói xe máy 1 tháng',
      vehicleType: 'MOTORBIKE',
      monthlyPrice: 120000,
      durationMonths: 1,
      description: 'Gửi xe máy theo tháng',
    });
    expect(valid).toMatchObject({
      code: 'XM-1T',
      vehicleType: 'MOTORBIKE',
      monthlyPrice: 120000,
      durationMonths: 1,
    });

    expect(
      planBody.safeParse({
        code: 'XM-0',
        name: 'Giá bằng 0',
        vehicleType: 'MOTORBIKE',
        monthlyPrice: 0,
        durationMonths: 1,
      }).success,
    ).toBe(false);
    expect(
      planBody.safeParse({
        code: 'XM-NEG',
        name: 'Giá âm',
        vehicleType: 'CAR',
        monthlyPrice: -50000,
        durationMonths: 1,
      }).success,
    ).toBe(false);
    expect(
      planBody.safeParse({
        code: 'XM-DEC',
        name: 'Tháng lẻ',
        vehicleType: 'CAR',
        monthlyPrice: 100000,
        durationMonths: 1.5,
      }).success,
    ).toBe(false);
    expect(
      planBody.safeParse({
        code: 'XM-TYPE',
        name: 'Sai loại xe',
        vehicleType: 'TRUCK',
        monthlyPrice: 100000,
        durationMonths: 1,
      }).success,
    ).toBe(false);

    expect(planPatch.parse({ status: 'INACTIVE', monthlyPrice: 150000 })).toEqual({
      status: 'INACTIVE',
      monthlyPrice: 150000,
    });
  });

  it('priceBody và pricePatch kiểm tra giá dương và chặn ngày lịch không tồn tại qua businessDate', () => {
    const validPrice = priceBody.parse({
      planId: 1,
      areaId: null,
      amount: 150000,
      effectiveFrom: '2027-01-01',
      effectiveTo: '2027-02-01',
    });
    expect(validPrice.effectiveFrom).toEqual(new Date('2026-12-31T17:00:00.000Z'));
    expect(validPrice.effectiveTo).toEqual(new Date('2027-01-31T17:00:00.000Z'));
    expect(validPrice.areaId).toBeNull();

    // Năm nhuận hợp lệ
    expect(
      priceBody.safeParse({
        planId: 1,
        amount: 100000,
        effectiveFrom: '2024-02-29',
      }).success,
    ).toBe(true);

    // Chặn ngày lịch không tồn tại
    for (const invalidDate of ['2026-02-30', '2026-04-31', '2025-02-29', '2026-13-01']) {
      expect(
        priceBody.safeParse({
          planId: 1,
          amount: 100000,
          effectiveFrom: invalidDate,
        }).success,
      ).toBe(false);
    }

    // Giá <= 0 bị từ chối
    expect(
      priceBody.safeParse({
        planId: 1,
        amount: -1000,
        effectiveFrom: '2026-06-01',
      }).success,
    ).toBe(false);
    expect(
      priceBody.safeParse({
        planId: 1,
        amount: 0,
        effectiveFrom: '2026-06-01',
      }).success,
    ).toBe(false);

    expect(pricePatch.parse({ effectiveTo: null, status: 'INACTIVE' })).toEqual({
      effectiveTo: null,
      status: 'INACTIVE',
    });
  });

  it('registrationBody, registrationQuery, rejectBody và renewalBody kiểm tra ràng buộc đầu vào', () => {
    const reg = registrationBody.parse({
      vehicleId: 10,
      planId: 2,
      areaId: 3,
      requestedStartDate: '2026-07-01',
      note: 'Đăng ký gửi xe tháng 7',
      previousTicketId: 5,
    });
    expect(reg.requestedStartDate).toEqual(new Date('2026-06-30T17:00:00.000Z'));
    expect(
      registrationBody.safeParse({
        vehicleId: 10,
        planId: 2,
        areaId: 3,
        requestedStartDate: '2026-02-30',
      }).success,
    ).toBe(false);
    expect(
      registrationBody.safeParse({
        vehicleId: 0,
        planId: 2,
        areaId: 3,
      }).success,
    ).toBe(false);

    expect(registrationQuery.parse({ status: '', type: 'RENEWAL', areaId: '4' })).toEqual({
      status: undefined,
      type: 'RENEWAL',
      areaId: 4,
    });
    expect(registrationQuery.safeParse({ status: 'UNKNOWN' }).success).toBe(false);

    expect(rejectBody.safeParse({ reason: 'OK' }).success).toBe(false);
    expect(rejectBody.safeParse({ reason: 'Thiếu giấy tờ xe' }).success).toBe(true);

    expect(renewalBody.parse({})).toEqual({});
    expect(renewalBody.safeParse({ planId: -1 }).success).toBe(false);
  });

  it('paymentBody, paymentStatusBody và paymentQuery kiểm tra enum, idempotencyKey và khoảng ngày', () => {
    const defaultPaid = paymentBody.parse({
      registrationId: 12,
      method: 'CASH',
      idempotencyKey: 'pay-1234',
    });
    expect(defaultPaid.status).toBe('PAID');
    expect(defaultPaid.idempotencyKey).toBe('pay-1234');

    expect(
      paymentBody.parse({
        registrationId: 12,
        method: 'BANK_TRANSFER',
        status: 'PENDING',
        reference: 'VCB-998877',
      }),
    ).toMatchObject({ method: 'BANK_TRANSFER', status: 'PENDING', reference: 'VCB-998877' });

    // idempotencyKey tối thiểu 8 ký tự, tối đa 100 ký tự
    expect(
      paymentBody.safeParse({
        registrationId: 12,
        method: 'CASH',
        idempotencyKey: 'short7',
      }).success,
    ).toBe(false);
    expect(
      paymentBody.safeParse({
        registrationId: 12,
        method: 'CASH',
        idempotencyKey: 'k'.repeat(101),
      }).success,
    ).toBe(false);

    // Sai phương thức hoặc trạng thái không hợp lệ khi tạo giao dịch
    expect(
      paymentBody.safeParse({
        registrationId: 12,
        method: 'CREDIT_CARD',
      }).success,
    ).toBe(false);
    expect(
      paymentBody.safeParse({
        registrationId: 12,
        method: 'CASH',
        status: 'REFUNDED',
      }).success,
    ).toBe(false);

    // paymentStatusBody chấp nhận đầy đủ 4 trạng thái thanh toán
    for (const status of ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const) {
      expect(paymentStatusBody.parse({ status })).toEqual({ status });
    }
    expect(paymentStatusBody.safeParse({ status: 'CANCELLED' }).success).toBe(false);

    // paymentQuery hỗ trợ lọc hợp lệ và chặn from > to
    const query = paymentQuery.parse({
      status: 'PAID',
      method: 'BANK_TRANSFER',
      from: '2026-08-01',
      to: '2026-08-31',
    });
    expect(query.from).toEqual(new Date('2026-07-31T17:00:00.000Z'));
    expect(query.to).toEqual(new Date('2026-08-31T16:59:59.999Z'));

    expect(
      paymentQuery.safeParse({
        from: '2026-09-10',
        to: '2026-09-01',
      }).success,
    ).toBe(false);
  });
});

import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler, notFoundHandler } from '../../src/middlewares/error.middleware.js';
import { AppError, forbidden, notFound } from '../../src/utils/app-error.js';
import { ok } from '../../src/utils/response.js';

const createMockResponse = () => {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
};

describe('Lớp lỗi AppError và helper phản hồi HTTP (app-error.ts, response.ts)', () => {
  it('AppError khởi tạo đúng Error, statusCode, errorCode, message và errors', () => {
    const simple = new AppError(400, 'BAD_REQUEST', 'Yêu cầu không hợp lệ');
    expect(simple).toBeInstanceOf(Error);
    expect(simple).toBeInstanceOf(AppError);
    expect(simple.statusCode).toBe(400);
    expect(simple.errorCode).toBe('BAD_REQUEST');
    expect(simple.message).toBe('Yêu cầu không hợp lệ');
    expect(simple.errors).toEqual([]);

    const details = [{ path: ['email'], message: 'Email không hợp lệ' }];
    const withErrors = new AppError(422, 'VALIDATION_ERROR', 'Dữ liệu sai', details);
    expect(withErrors.statusCode).toBe(422);
    expect(withErrors.errors).toEqual(details);
  });

  it('helper notFound và forbidden trả về AppError đúng chuẩn mã HTTP', () => {
    const defaultNotFound = notFound();
    expect(defaultNotFound).toBeInstanceOf(AppError);
    expect(defaultNotFound.statusCode).toBe(404);
    expect(defaultNotFound.errorCode).toBe('NOT_FOUND');
    expect(defaultNotFound.message).toBe('Dữ liệu không tồn tại');

    const customNotFound = notFound('Vé tháng');
    expect(customNotFound.statusCode).toBe(404);
    expect(customNotFound.message).toBe('Vé tháng không tồn tại');

    const forbiddenErr = forbidden();
    expect(forbiddenErr).toBeInstanceOf(AppError);
    expect(forbiddenErr.statusCode).toBe(403);
    expect(forbiddenErr.errorCode).toBe('FORBIDDEN');
    expect(forbiddenErr.message).toBe('Bạn không có quyền thực hiện thao tác này');
  });

  it('ok đóng gói phản hồi thành công chuẩn { success, message, data }', () => {
    const res1 = createMockResponse();
    ok(res1, { id: 1, code: 'TKT-1' });
    expect(res1.status).toHaveBeenCalledWith(200);
    expect(res1.json).toHaveBeenCalledWith({
      success: true,
      message: 'Thành công',
      data: { id: 1, code: 'TKT-1' },
    });

    const res2 = createMockResponse();
    ok(res2, null, 'Đăng xuất thành công', 201);
    expect(res2.status).toHaveBeenCalledWith(201);
    expect(res2.json).toHaveBeenCalledWith({
      success: true,
      message: 'Đăng xuất thành công',
      data: null,
    });
  });

  it('notFoundHandler và errorHandler chuẩn hóa phản hồi lỗi JSON', () => {
    const resNotFound = createMockResponse();
    notFoundHandler(
      { method: 'GET', originalUrl: '/api/v1/unknown' } as Request,
      resNotFound,
      vi.fn(),
    );
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resNotFound.json).toHaveBeenCalledWith({
      success: false,
      message: 'Không tìm thấy GET /api/v1/unknown',
      errorCode: 'ROUTE_NOT_FOUND',
      errors: [],
    });

    const resAppErr = createMockResponse();
    errorHandler(
      new AppError(409, 'ACTIVE_TICKET_EXISTS', 'Xe đã có vé hiệu lực', [{ field: 'vehicleId' }]),
      {} as Request,
      resAppErr,
      vi.fn(),
    );
    expect(resAppErr.status).toHaveBeenCalledWith(409);
    expect(resAppErr.json).toHaveBeenCalledWith({
      success: false,
      message: 'Xe đã có vé hiệu lực',
      errorCode: 'ACTIVE_TICKET_EXISTS',
      errors: [{ field: 'vehicleId' }],
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  apartmentBody,
  apartmentPatch,
  authSchemas,
  idParams,
  pagination,
  residentCreate,
  residentUpdate,
  userCreate,
  userPatch,
  vehicleBody,
  vehicleLookupQuery,
  vehiclePatch,
} from '../../src/validators/schemas.js';

describe('Zod schema nhóm tài khoản, cư dân, căn hộ và phương tiện', () => {
  it('idParams, pagination và vehicleLookupQuery ép kiểu và chuẩn hóa đúng', () => {
    expect(idParams.parse({ id: '15' })).toEqual({ id: 15 });
    expect(idParams.safeParse({ id: '0' }).success).toBe(false);
    expect(idParams.safeParse({ id: '1.5' }).success).toBe(false);
    expect(idParams.safeParse({ id: 'abc' }).success).toBe(false);

    expect(pagination.parse({ search: '  29A  ' })).toEqual({
      page: 1,
      limit: 20,
      search: '29A',
    });
    expect(pagination.safeParse({ limit: 101 }).success).toBe(false);
    expect(pagination.safeParse({ page: 0 }).success).toBe(false);

    expect(vehicleLookupQuery.parse({ licensePlate: '  29A-12345  ' })).toEqual({
      licensePlate: '29A-12345',
    });
    expect(vehicleLookupQuery.safeParse({ licensePlate: '  29A  ' }).success).toBe(false);
  });

  it('authSchemas.register chuẩn hóa chuỗi rỗng thành undefined và chặn dữ liệu sai', () => {
    const parsed = authSchemas.register.parse({
      email: 'resident.new@example.com',
      password: 'Password@123',
      fullName: '  Nguyễn Văn An  ',
      phone: '',
      identityNumber: null,
      apartmentId: 3,
    });
    expect(parsed).toEqual({
      email: 'resident.new@example.com',
      password: 'Password@123',
      fullName: 'Nguyễn Văn An',
      phone: undefined,
      identityNumber: undefined,
      apartmentId: 3,
    });

    const trimmedPhone = authSchemas.register.parse({
      email: 'resident2@example.com',
      password: 'Password@123',
      fullName: 'Trần Bình',
      phone: '  0901234567  ',
      identityNumber: '  001099000123  ',
    });
    expect(trimmedPhone.phone).toBe('0901234567');
    expect(trimmedPhone.identityNumber).toBe('001099000123');

    expect(
      authSchemas.register.safeParse({
        email: 'khong-hop-le',
        password: 'Password@123',
        fullName: 'Nguyễn An',
      }).success,
    ).toBe(false);
    expect(
      authSchemas.register.safeParse({
        email: 'a@example.com',
        password: 'short',
        fullName: 'Nguyễn An',
      }).success,
    ).toBe(false);
    expect(
      authSchemas.register.safeParse({
        email: 'a@example.com',
        password: 'Password@123',
        fullName: 'A',
        phone: '12345',
      }).success,
    ).toBe(false);
  });

  it('authSchemas.login, token, changePassword và updateProfile kiểm tra ràng buộc chặt chẽ', () => {
    expect(authSchemas.token.safeParse({ refreshToken: 'short-token' }).success).toBe(false);
    expect(authSchemas.token.safeParse({ refreshToken: 't'.repeat(20) }).success).toBe(true);

    expect(
      authSchemas.changePassword.safeParse({ currentPassword: '', newPassword: 'Password@123' })
        .success,
    ).toBe(false);
    expect(
      authSchemas.changePassword.safeParse({ currentPassword: 'old', newPassword: '123' }).success,
    ).toBe(false);

    // updateProfile: chuỗi trắng ở phone -> null, chặn trường lạ (.strict) và chặn object rỗng
    expect(authSchemas.updateProfile.parse({ phone: '   ' })).toEqual({ phone: null });
    expect(authSchemas.updateProfile.parse({ fullName: '  Lê Minh  ', phone: ' 0988111222 ' })).toEqual({
      fullName: 'Lê Minh',
      phone: '0988111222',
    });
    expect(authSchemas.updateProfile.safeParse({}).success).toBe(false);
    expect(
      authSchemas.updateProfile.safeParse({ fullName: 'Lê Minh', role: 'ADMIN' }).success,
    ).toBe(false);
    expect(authSchemas.updateProfile.safeParse({ phone: '1234567' }).success).toBe(false);
  });

  it('residentCreate và residentUpdate phân biệt optionalText và nullableText', () => {
    const created = residentCreate.parse({
      email: 'cu.dan@example.com',
      password: 'Password@123',
      fullName: '  Phạm Thị Hoa ',
      phone: '',
      apartmentId: null,
      identityNumber: '',
      address: null,
    });
    expect(created.fullName).toBe('Phạm Thị Hoa');
    expect(created.phone).toBeUndefined();
    expect(created.identityNumber).toBeUndefined();
    expect(created.address).toBeUndefined();
    expect(created.apartmentId).toBeNull();

    const updated = residentUpdate.parse({
      phone: '   ',
      identityNumber: '  ',
      address: '  Tầng 5, Tòa A  ',
      status: 'INACTIVE',
    });
    expect(updated).toEqual({
      phone: null,
      identityNumber: null,
      address: 'Tầng 5, Tòa A',
      status: 'INACTIVE',
    });
  });

  it('userCreate và userPatch kiểm tra vai trò và trạng thái nhân sự', () => {
    const guard = userCreate.parse({
      email: 'guard.new@parking.local',
      password: 'Password@123',
      fullName: '  Bảo vệ ca đêm ',
      role: 'GUARD',
    });
    expect(guard.status).toBe('ACTIVE');
    expect(guard.fullName).toBe('Bảo vệ ca đêm');

    expect(
      userCreate.safeParse({
        email: 'resident.role@parking.local',
        password: 'Password@123',
        fullName: 'Sai vai trò',
        role: 'RESIDENT',
      }).success,
    ).toBe(false);

    expect(userPatch.parse({ status: 'LOCKED', phone: '' })).toEqual({
      status: 'LOCKED',
      phone: null,
    });
  });

  it('apartmentBody, apartmentPatch, vehicleBody và vehiclePatch kiểm tra giới hạn trường', () => {
    expect(
      apartmentBody.parse({
        building: 'B1',
        floor: 0,
        apartmentNumber: '0102',
        ownerName: 'Chủ hộ B1',
      }),
    ).toMatchObject({ building: 'B1', floor: 0 });
    expect(
      apartmentBody.safeParse({
        building: 'B1',
        floor: -1,
        apartmentNumber: '0102',
        ownerName: 'Chủ hộ B1',
      }).success,
    ).toBe(false);
    expect(apartmentPatch.parse({ status: 'INACTIVE' })).toEqual({ status: 'INACTIVE' });

    expect(
      vehicleBody.parse({
        licensePlate: '29A-99999',
        type: 'CAR',
        brand: 'Toyota',
      }),
    ).toMatchObject({ licensePlate: '29A-99999', type: 'CAR' });
    expect(vehicleBody.safeParse({ licensePlate: '29A', type: 'CAR' }).success).toBe(false);
    expect(vehicleBody.safeParse({ licensePlate: '29A-1234', type: 'TRUCK' }).success).toBe(false);
    expect(vehiclePatch.parse({ status: 'INACTIVE' })).toEqual({ status: 'INACTIVE' });
  });
});

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { code, hashToken, normalizePlate, randomToken } from '../../src/utils/security.js';

describe('Tiện ích bảo mật và chuẩn hóa dữ liệu (utils/security.ts)', () => {
  it('randomToken tạo chuỗi base64url đúng độ dài và duy nhất', () => {
    const defaultToken = randomToken();
    expect(defaultToken).toMatch(/^[A-Za-z0-9_-]{64}$/);

    const customToken = randomToken(32);
    expect(customToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const batch = new Set(Array.from({ length: 100 }, () => randomToken(24)));
    expect(batch.size).toBe(100);
  });

  it('hashToken băm SHA-256 ổn định ra hex 64 ký tự', () => {
    const input = 'qr-secret-token-2026';
    const expected = createHash('sha256').update(input).digest('hex');

    const first = hashToken(input);
    const second = hashToken(input);

    expect(first).toBe(expected);
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(`${input}!`)).not.toBe(first);
  });

  it('normalizePlate chuẩn hóa biển số xe máy và ô tô Việt Nam', () => {
    expect(normalizePlate('  29z1 123.45  ')).toBe('29Z1-12345');
    expect(normalizePlate('59X3-00123')).toBe('59X3-00123');
    expect(normalizePlate('29md1 67890')).toBe('29MD1-67890');
    expect(normalizePlate('30a 123.45')).toBe('30A-12345');
    expect(normalizePlate('51f-9999')).toBe('51F-9999');
    expect(normalizePlate('30ab / 1234')).toBe('30AB-1234');
  });

  it('code sinh mã định danh theo tiền tố, timestamp base36 và hậu tố hex duy nhất', () => {
    const generated = Array.from({ length: 30 }, () => code('PAY'));
    for (const item of generated) {
      expect(item).toMatch(/^PAY-[0-9A-Z]+-[0-9A-F]{6}$/);
    }
    expect(new Set(generated).size).toBe(30);
    expect(code('TKT').startsWith('TKT-')).toBe(true);
  });
});

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const DEFAULT_ADMIN_PIN = '0000';

export function isValidAdminPin(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

export function hashAdminPin(pin: string) {
  const salt = randomBytes(16).toString('hex');
  return {
    salt,
    hash: scryptSync(pin, salt, 64).toString('hex'),
    version: randomBytes(16).toString('hex'),
  };
}

export function verifyAdminPin(pin: string, salt: string, expectedHash: string) {
  if (!isValidAdminPin(pin) || !/^[a-f\d]{128}$/i.test(expectedHash)) return false;
  const actualHash = scryptSync(pin, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return timingSafeEqual(actualHash, expected);
}

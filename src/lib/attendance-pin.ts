import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashAttendancePin(pin: string, salt = randomBytes(16).toString('hex')) {
  return {
    salt,
    hash: scryptSync(pin, salt, 64).toString('hex'),
  };
}

export function verifyAttendancePin(pin: string, salt: string, expectedHash: string) {
  const actualHash = scryptSync(pin, salt, 64).toString('hex');
  const left = createHash('sha256').update(actualHash).digest();
  const right = createHash('sha256').update(expectedHash).digest();
  return timingSafeEqual(left, right);
}

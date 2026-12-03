import { describe, expect, it } from 'vitest';
import { hashAttendancePin, verifyAttendancePin } from './attendance-pin';

describe('attendance PIN hashing', () => {
  it('hashes with a random salt so the same PIN produces different hashes', () => {
    const first = hashAttendancePin('1234');
    const second = hashAttendancePin('1234');
    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
  });

  it('verifies the correct PIN and rejects wrong ones', () => {
    const credential = hashAttendancePin('4821');
    expect(verifyAttendancePin('4821', credential.salt, credential.hash)).toBe(true);
    expect(verifyAttendancePin('4822', credential.salt, credential.hash)).toBe(false);
    expect(verifyAttendancePin('1234', credential.salt, credential.hash)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { hashAdminPin, isValidAdminPin, verifyAdminPin } from './admin-pin';

describe('admin PIN hashing', () => {
  it('accepts only four numeric digits', () => {
    expect(isValidAdminPin('0000')).toBe(true);
    expect(isValidAdminPin('0123')).toBe(true);
    expect(isValidAdminPin('123')).toBe(false);
    expect(isValidAdminPin('12a4')).toBe(false);
  });

  it('hashes PINs with a random salt and verifies only the matching PIN', () => {
    const first = hashAdminPin('0000');
    const second = hashAdminPin('0000');

    expect(first.salt).not.toBe(second.salt);
    expect(verifyAdminPin('0000', first.salt, first.hash)).toBe(true);
    expect(verifyAdminPin('1111', first.salt, first.hash)).toBe(false);
  });
});

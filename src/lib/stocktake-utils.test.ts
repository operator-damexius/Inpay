import { describe, expect, it } from 'vitest';
import {
  getStocktakeDifference,
  hasStocktakeBalanceChanged,
  matchesStocktakeCode,
} from './stocktake-utils';

describe('stocktake quantity helpers', () => {
  it('calculates positive, negative, and zero differences', () => {
    expect(getStocktakeDifference(8, 11)).toBe(3);
    expect(getStocktakeDifference(8, 5)).toBe(-3);
    expect(getStocktakeDifference(8, 8)).toBe(0);
  });

  it('rejects invalid quantities before they can become stock adjustments', () => {
    expect(() => getStocktakeDifference(2, -1)).toThrow();
    expect(() => getStocktakeDifference(2, 1.5)).toThrow();
  });

  it('detects stock movement since the count began', () => {
    expect(hasStocktakeBalanceChanged(4, 4)).toBe(false);
    expect(hasStocktakeBalanceChanged(4, 5)).toBe(true);
  });

  it('matches scanned barcodes and falls back to the SKU', () => {
    const entry = { sku: 'ITEM-12', barcode: '0123456789' };
    expect(matchesStocktakeCode(entry, ' 0123456789 ')).toBe(true);
    expect(matchesStocktakeCode(entry, 'item-12')).toBe(true);
    expect(matchesStocktakeCode(entry, 'unknown')).toBe(false);
  });
});

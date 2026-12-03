export function getStocktakeDifference(expectedQty: number, countedQty: number) {
  if (
    !Number.isInteger(expectedQty) ||
    expectedQty < 0 ||
    !Number.isInteger(countedQty) ||
    countedQty < 0
  ) {
    throw new Error('Stocktake quantities must be non-negative whole numbers.');
  }

  return countedQty - expectedQty;
}

export function hasStocktakeBalanceChanged(expectedQty: number, currentQty: number) {
  return expectedQty !== currentQty;
}

export function matchesStocktakeCode(
  entry: { sku: string; barcode?: string },
  code: string
) {
  const normalizedCode = code.trim().toLowerCase();
  return Boolean(normalizedCode) && (
    entry.barcode?.trim().toLowerCase() === normalizedCode ||
    entry.sku.trim().toLowerCase() === normalizedCode
  );
}

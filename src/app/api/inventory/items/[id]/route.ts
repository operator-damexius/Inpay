import { NextResponse } from 'next/server';
import Item from '@/models/Item';
import StockBalance from '@/models/StockBalance';
import Unit from '@/models/Unit';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const PUT = withErrorHandler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError('Invalid item.', 400);
  }
  await connectToDatabase();
  const body = await req.json();
  if (body.barcode !== undefined && typeof body.barcode !== 'string') {
    throw new ApiError('Barcode must be text.', 400);
  }
  const barcode = typeof body.barcode === 'string' ? body.barcode.trim().toUpperCase() : '';
  const price = Number(body.price || 0);
  const sellingPrice = Number(body.sellingPrice || 0);
  const reorderLevel = Number(body.reorderLevel || 0);
  if (!Number.isFinite(price) || price < 0 || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
    throw new ApiError('Inventory and selling prices must be valid non-negative amounts.', 400);
  }
  if (!Number.isInteger(reorderLevel) || reorderLevel < 0) {
    throw new ApiError('Reorder level must be a non-negative whole number.', 400);
  }
  if (barcode.length > 128) {
    throw new ApiError('Barcode must be 128 characters or fewer.', 400);
  }
  if (barcode && await Item.exists({
    _id: { $ne: id },
    $or: [{ sku: barcode }, { barcode }],
  })) {
    throw new ApiError('That barcode is already assigned to another item or SKU.', 409);
  }
  if (!mongoose.isValidObjectId(body.unit) || !(await Unit.exists({ _id: body.unit }))) {
    throw new ApiError('Choose a valid unit of measure for the item.', 400);
  }
  const update = {
    sku: body.sku,
    ...(barcode ? { barcode } : {}),
    name: body.name,
    category: body.category || null,
    unit: body.unit || null,
    location: body.location || null,
    price,
    sellingPrice,
    reorderLevel,
    icon: body.icon || null,
    notes: body.notes || null,
    isActive: body.isActive !== false,
  };
  const item = await Item.findByIdAndUpdate(
    id,
    barcode ? update : { $set: update, $unset: { barcode: 1 } },
    { new: true }
  );
  if (!item) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(item);
});

export const DELETE = withErrorHandler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  await connectToDatabase();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await StockBalance.deleteMany({ item: id }, { session });
      await Item.findByIdAndDelete(id, { session });
    });
  } finally {
    await session.endSession();
  }
  return NextResponse.json({ ok: true });
});

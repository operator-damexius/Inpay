import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Item from '@/models/Item';
import Location from '@/models/Location';
import StockBalance from '@/models/StockBalance';
import Stocktake from '@/models/Stocktake';
import '@/models/Unit';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const stocktakes = await Stocktake.find()
    .populate('location', 'name')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return NextResponse.json(stocktakes);
});

export const POST = withErrorHandler(async (req: Request) => {
  if (!isSameOriginRequest(req)) throw new ApiError('Invalid request origin.', 403);
  await connectToDatabase();
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('locationId' in body)) {
    throw new ApiError('Choose a location to start the stocktake.', 400);
  }
  const locationId = body.locationId;
  if (typeof locationId !== 'string' || !mongoose.isValidObjectId(locationId)) {
    throw new ApiError('Select a valid stock location.', 400);
  }
  if (!(await Location.exists({ _id: locationId }))) {
    throw new ApiError('The selected location no longer exists.', 400);
  }

  const user = await getAuthenticatedUser(req);
  if (!user) throw new ApiError('Admin login required.', 401);

  const id = new mongoose.Types.ObjectId();
  const reference = `ST-${id.toString().slice(-8).toUpperCase()}`;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const items = await Item.find({ isActive: true })
        .select('_id sku barcode name unit location stockOnHand')
        .populate('unit', 'name code')
        .sort({ sku: 1 })
        .session(session)
        .lean();
      if (items.length === 0) throw new ApiError('Add an active item before starting a stocktake.', 400);

      const balances = await StockBalance.find({ item: { $in: items.map((item) => item._id) } })
        .select('item location quantity')
        .session(session)
        .lean();
      const quantities = new Map<string, number>();
      const itemsWithBalances = new Set<string>();
      for (const balance of balances) {
        const itemId = String(balance.item);
        itemsWithBalances.add(itemId);
        if (String(balance.location) === locationId) {
          quantities.set(itemId, Number(balance.quantity));
        }
      }
      const entries = items.map((item) => {
        const itemId = String(item._id);
        const legacyLocationStock = !itemsWithBalances.has(itemId) && String(item.location ?? '') === locationId
          ? Number(item.stockOnHand)
          : 0;
        const quantity = quantities.get(itemId) ?? legacyLocationStock;
        if (!Number.isInteger(quantity) || quantity < 0) {
          throw new ApiError(`Stock balance for ${item.sku} is invalid.`, 409);
        }
        const unit = item.unit as unknown as { name?: string; code?: string } | null;
        return {
          item: item._id,
          sku: item.sku,
          barcode: item.barcode || '',
          itemName: item.name,
          unitLabel: unit?.code || unit?.name || '',
          expectedQty: quantity,
        };
      });

      await Stocktake.create([{
        _id: id,
        reference,
        location: locationId,
        status: 'InProgress',
        entries,
        createdBy: user.username,
      }], { session });
    });
  } finally {
    await session.endSession();
  }

  const stocktake = await Stocktake.findById(id).populate('location', 'name').lean();
  if (!stocktake) throw new ApiError('Stocktake could not be loaded after creation.', 500);
  return NextResponse.json(stocktake, { status: 201 });
});

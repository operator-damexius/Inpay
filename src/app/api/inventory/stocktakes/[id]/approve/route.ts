import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Item from '@/models/Item';
import StockAdjustment from '@/models/StockAdjustment';
import StockBalance from '@/models/StockBalance';
import Stocktake, { IStocktakeEntry } from '@/models/Stocktake';
import { connectToDatabase } from '@/lib/mongoose';
import { addStock, removeStock } from '@/lib/stock-balances';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';
import { getStocktakeDifference, hasStocktakeBalanceChanged } from '@/lib/stocktake-utils';

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withErrorHandler(async (req: Request, { params }: RouteContext) => {
  if (!isSameOriginRequest(req)) throw new ApiError('Invalid request origin.', 403);
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid stocktake ID.', 400);
  await connectToDatabase();
  const user = await getAuthenticatedUser(req);
  if (!user) throw new ApiError('Admin login required.', 401);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const stocktake = await Stocktake.findById(id).session(session);
      if (!stocktake) throw new ApiError('Stocktake not found.', 404);
      if (stocktake.status !== 'Submitted') {
        throw new ApiError('Only a submitted stocktake can be approved.', 409);
      }
      const entries = stocktake.entries as IStocktakeEntry[];
      if (entries.some((entry) => entry.countedQty === undefined || entry.countedQty === null)) {
        throw new ApiError('The stocktake has incomplete counts.', 409);
      }

      const itemIds = entries.map((entry) => entry.item);
      const [balances, items] = await Promise.all([
        StockBalance.find({ location: stocktake.location, item: { $in: itemIds } })
          .select('item quantity')
          .session(session)
          .lean(),
        Item.find({ _id: { $in: itemIds } })
          .select('_id stockOnHand')
          .session(session)
          .lean(),
      ]);
      const quantities = new Map(
        balances.map((balance) => [String(balance.item), Number(balance.quantity)])
      );
      const itemById = new Map(items.map((item) => [String(item._id), item]));
      const adjustments: Array<{
        item: mongoose.Types.ObjectId;
        location: mongoose.Types.ObjectId;
        type: 'Add' | 'Subtract';
        qty: number;
        reason: string;
        refNo: string;
        createdBy: string;
      }> = [];
      const differences = entries.map((entry) => {
        const itemId = String(entry.item);
        const currentQty = quantities.get(itemId) ?? 0;
        const difference = getStocktakeDifference(entry.expectedQty, entry.countedQty!);
        if (
          !Number.isInteger(currentQty) ||
          currentQty < 0 ||
          hasStocktakeBalanceChanged(entry.expectedQty, currentQty)
        ) {
          throw new ApiError(
            `Stock for ${entry.sku} changed while this count was open. Start a new stocktake before applying it.`,
            409
          );
        }
        if (!itemById.has(itemId)) {
          throw new ApiError(`Item ${entry.sku} no longer exists. The count was not applied.`, 409);
        }
        return { entry, difference, itemId };
      });

      for (const { entry, difference, itemId } of differences) {
        if (difference === 0) continue;

        if (difference < 0) {
          const removed = await removeStock(
            entry.item,
            stocktake.location,
            -difference,
            session
          );
          if (!removed) {
            throw new ApiError(`Stock for ${entry.sku} changed during approval. Nothing was applied.`, 409);
          }
        } else {
          await addStock(entry.item, stocktake.location, difference, session);
        }

        const itemUpdate = await Item.updateOne(
          difference < 0
            ? { _id: entry.item, stockOnHand: { $gte: -difference } }
            : { _id: entry.item },
          { $inc: { stockOnHand: difference } },
          { session }
        );
        if (itemUpdate.modifiedCount !== 1) {
          throw new ApiError(
            `Total stock for ${entry.sku} changed during approval. Nothing was applied.`,
            409
          );
        }

        adjustments.push({
          item: entry.item,
          location: stocktake.location,
          type: difference > 0 ? 'Add' : 'Subtract',
          qty: Math.abs(difference),
          reason: `Stocktake ${stocktake.reference} count difference`,
          refNo: stocktake.reference,
          createdBy: user.username,
        });
      }

      if (adjustments.length > 0) {
        await StockAdjustment.create(adjustments, { session });
      }
      stocktake.status = 'Approved';
      stocktake.approvedBy = user.username;
      stocktake.approvedAt = new Date();
      stocktake.adjustmentsApplied = adjustments.length;
      await stocktake.save({ session });
    });
  } finally {
    await session.endSession();
  }

  const stocktake = await Stocktake.findById(id).populate('location', 'name').lean();
  if (!stocktake) throw new ApiError('Stocktake could not be loaded after approval.', 500);
  return NextResponse.json(stocktake);
});

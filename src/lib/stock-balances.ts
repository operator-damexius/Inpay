import type { ClientSession, Types } from 'mongoose';
import StockBalance from '@/models/StockBalance';

type Id = string | Types.ObjectId;

export async function addStock(
  itemId: Id,
  locationId: Id,
  quantity: number,
  session: ClientSession
) {
  await StockBalance.updateOne(
    { item: itemId, location: locationId },
    {
      $setOnInsert: { item: itemId, location: locationId },
      $inc: { quantity },
      $set: { updatedAt: new Date() },
    },
    { upsert: true, session }
  );
}

export async function removeStock(
  itemId: Id,
  locationId: Id,
  quantity: number,
  session: ClientSession
) {
  const balance = await StockBalance.collection.findOne(
    { item: itemId, location: locationId },
    { session }
  );
  if (!balance) return false;

  const available = Number(balance.quantity);
  if (!Number.isFinite(available) || available < 0) {
    throw new Error(`Invalid stock balance for item ${itemId} at location ${locationId}.`);
  }
  if (available < quantity) return false;

  const result = await StockBalance.collection.updateOne(
    { _id: balance._id, quantity: { $gte: quantity } },
    {
      $inc: { quantity: -quantity },
      $set: { updatedAt: new Date() },
    },
    { session }
  );

  return result.modifiedCount === 1;
}

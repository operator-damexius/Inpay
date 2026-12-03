import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Stocktake, { IStocktakeEntry } from '@/models/Stocktake';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import { getAuthenticatedUser, isSameOriginRequest } from '@/lib/admin-auth';

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandler(async (_req: Request, { params }: RouteContext) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid stocktake ID.', 400);
  await connectToDatabase();
  const stocktake = await Stocktake.findById(id).populate('location', 'name').lean();
  if (!stocktake) throw new ApiError('Stocktake not found.', 404);
  return NextResponse.json(stocktake);
});

export const PATCH = withErrorHandler(async (req: Request, { params }: RouteContext) => {
  if (!isSameOriginRequest(req)) throw new ApiError('Invalid request origin.', 403);
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid stocktake ID.', 400);
  await connectToDatabase();

  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('action' in body) || typeof body.action !== 'string') {
    throw new ApiError('Choose a stocktake action.', 400);
  }
  const user = await getAuthenticatedUser(req);
  if (!user) throw new ApiError('Admin login required.', 401);

  if (body.action === 'count') {
    if (
      !('itemId' in body) ||
      typeof body.itemId !== 'string' ||
      !mongoose.isValidObjectId(body.itemId) ||
      !('countedQty' in body) ||
      typeof body.countedQty !== 'number' ||
      !Number.isInteger(body.countedQty) ||
      body.countedQty < 0
    ) {
      throw new ApiError('Enter a non-negative whole-number count for a valid item.', 400);
    }

    const update = await Stocktake.updateOne(
      { _id: id, status: 'InProgress', 'entries.item': body.itemId },
      { $set: { 'entries.$.countedQty': body.countedQty } }
    );
    if (update.matchedCount !== 1) {
      const stocktake = await Stocktake.findById(id).select('status');
      if (!stocktake) throw new ApiError('Stocktake not found.', 404);
      if (stocktake.status !== 'InProgress') {
        throw new ApiError('Counts can only be changed while a stocktake is in progress.', 409);
      }
      throw new ApiError('This item is not part of the stocktake.', 404);
    }
  } else if (body.action === 'submit') {
    const stocktake = await Stocktake.findById(id);
    if (!stocktake) throw new ApiError('Stocktake not found.', 404);
    if (stocktake.status !== 'InProgress') {
      throw new ApiError('Only an in-progress stocktake can be submitted.', 409);
    }
    if (stocktake.entries.some((entry: IStocktakeEntry) =>
      entry.countedQty === undefined || entry.countedQty === null
    )) {
      throw new ApiError('Count every listed item before submitting for review.', 400);
    }

    const update = await Stocktake.updateOne(
      { _id: id, status: 'InProgress' },
      { $set: { status: 'Submitted', submittedBy: user.username, submittedAt: new Date() } }
    );
    if (update.matchedCount !== 1) {
      throw new ApiError('The stocktake changed. Refresh and try again.', 409);
    }
  } else {
    throw new ApiError('Unsupported stocktake action.', 400);
  }

  const stocktake = await Stocktake.findById(id).populate('location', 'name').lean();
  if (!stocktake) throw new ApiError('Stocktake not found after updating.', 404);
  return NextResponse.json(stocktake);
});

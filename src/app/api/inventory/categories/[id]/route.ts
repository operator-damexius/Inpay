import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Category from '@/models/Category';
import Item from '@/models/Item';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const PUT = withErrorHandler(async (
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError('Invalid category.', 400);
  }
  await connectToDatabase();
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) {
    throw new ApiError('Category name is required and must be 100 characters or fewer.', 400);
  }
  if (await Category.exists({ name, _id: { $ne: id } })) {
    throw new ApiError('A category with this name already exists.', 409);
  }
  const category = await Category.findByIdAndUpdate(id, { name }, { new: true, runValidators: true });
  if (!category) {
    throw new ApiError('Category not found.', 404);
  }
  return NextResponse.json(category);
});

export const DELETE = withErrorHandler(async (
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError('Invalid category.', 400);
  }
  await connectToDatabase();
  if (await Item.exists({ category: id })) {
    throw new ApiError('This category is assigned to items. Reassign those items before deleting it.', 409);
  }
  const category = await Category.findByIdAndDelete(id);
  if (!category) {
    throw new ApiError('Category not found.', 404);
  }
  return NextResponse.json({ ok: true });
});

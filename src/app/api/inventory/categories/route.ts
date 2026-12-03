import { NextResponse } from 'next/server';
import Category from '@/models/Category';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';

export const GET = withErrorHandler(async () => {
  await connectToDatabase();
  const cats = await Category.find().sort({ name: 1 }).lean();
  return NextResponse.json(cats);
});

export const POST = withErrorHandler(async (req: Request) => {
  await connectToDatabase();
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) {
    throw new ApiError('Category name is required and must be 100 characters or fewer.', 400);
  }
  if (await Category.exists({ name })) {
    throw new ApiError('A category with this name already exists.', 409);
  }
  const cat = await Category.create({ name });
  return NextResponse.json(cat, { status: 201 });
});

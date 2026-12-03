import mongoose, { Schema, Document } from 'mongoose';

export interface IReleaseNote extends Document {
  version: string;
  date: string;
  iso: string;
  title: string;
  body: string;
  latest: boolean;
}

const ReleaseNoteSchema = new Schema<IReleaseNote>(
  {
    version: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true },
    iso: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    latest: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export default mongoose.models.ReleaseNote ||
  mongoose.model<IReleaseNote>('ReleaseNote', ReleaseNoteSchema);

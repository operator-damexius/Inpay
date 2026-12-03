import mongoose, { Document, Schema } from 'mongoose';

export type StocktakeStatus = 'InProgress' | 'Submitted' | 'Approved';

export interface IStocktakeEntry {
  item: mongoose.Types.ObjectId;
  sku: string;
  barcode?: string;
  itemName: string;
  unitLabel: string;
  expectedQty: number;
  countedQty?: number;
}

export interface IStocktake extends Document {
  reference: string;
  location: mongoose.Types.ObjectId;
  status: StocktakeStatus;
  entries: IStocktakeEntry[];
  createdBy: string;
  submittedBy?: string;
  submittedAt?: Date;
  approvedBy?: string;
  approvedAt?: Date;
  adjustmentsApplied: number;
  createdAt: Date;
  updatedAt: Date;
}

const StocktakeEntrySchema = new Schema<IStocktakeEntry>({
  item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
  sku: { type: String, required: true },
  barcode: { type: String, trim: true, default: '' },
  itemName: { type: String, required: true },
  unitLabel: { type: String, default: '' },
  expectedQty: { type: Number, required: true, min: 0 },
  countedQty: { type: Number, min: 0 },
});

const StocktakeSchema = new Schema<IStocktake>({
  reference: { type: String, required: true, unique: true },
  location: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
  status: {
    type: String,
    enum: ['InProgress', 'Submitted', 'Approved'],
    default: 'InProgress',
    required: true,
  },
  entries: { type: [StocktakeEntrySchema], default: [] },
  createdBy: { type: String, required: true },
  submittedBy: { type: String },
  submittedAt: { type: Date },
  approvedBy: { type: String },
  approvedAt: { type: Date },
  adjustmentsApplied: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

StocktakeSchema.index({ status: 1, createdAt: -1 });
StocktakeSchema.index({ location: 1, createdAt: -1 });

const existingStocktakeModel = mongoose.models.Stocktake;
if (existingStocktakeModel && !existingStocktakeModel.schema.path('entries.barcode')) {
  delete mongoose.models.Stocktake;
}

export default mongoose.models.Stocktake || mongoose.model<IStocktake>('Stocktake', StocktakeSchema);

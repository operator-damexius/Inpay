import mongoose, { Document, Schema } from 'mongoose';

export type CommissionSaleStatus = 'Pending' | 'Approved' | 'Voided';

export interface ICommissionSale extends Document {
  employee: mongoose.Types.ObjectId;
  saleDate: Date;
  reference?: string;
  netSalesAmount: number;
  commissionRate: number;
  status: CommissionSaleStatus;
  payrollRun?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CommissionSaleSchema = new Schema<ICommissionSale>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    saleDate: { type: Date, required: true },
    reference: { type: String, trim: true, maxlength: 100 },
    netSalesAmount: { type: Number, required: true, min: 0.01, max: 100000000 },
    commissionRate: { type: Number, required: true, min: 0.01, max: 100 },
    status: { type: String, enum: ['Pending', 'Approved', 'Voided'], default: 'Pending' },
    payrollRun: { type: Schema.Types.ObjectId, ref: 'PayrollRun', default: null },
  },
  { timestamps: true }
);

CommissionSaleSchema.index({ employee: 1, saleDate: 1, status: 1 });
CommissionSaleSchema.index({ payrollRun: 1 });

const existingCommissionSaleModel = mongoose.models.CommissionSale;
if (
  existingCommissionSaleModel &&
  (!existingCommissionSaleModel.schema.path('payrollRun') ||
    !existingCommissionSaleModel.schema.path('netSalesAmount') ||
    !existingCommissionSaleModel.schema.path('commissionRate'))
) {
  delete mongoose.models.CommissionSale;
}

export default mongoose.models.CommissionSale ||
  mongoose.model<ICommissionSale>('CommissionSale', CommissionSaleSchema);

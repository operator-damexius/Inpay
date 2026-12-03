import mongoose, { Schema, Document } from 'mongoose';

export interface IPayrollRun extends Document {
  periodStart: Date;
  periodEnd: Date;
  datePaid?: Date;
  status: 'Open' | 'Review' | 'Closed' | 'Paid';
  approvedBy?: string;
  approvedAt?: Date;
  createdAt: Date;
}

const PayrollRunSchema = new Schema<IPayrollRun>({
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
  datePaid: { type: Date },
  status: { type: String, enum: ['Open', 'Review', 'Closed', 'Paid'], default: 'Open' },
  approvedBy: { type: String, maxlength: 100 },
  approvedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

PayrollRunSchema.index({ periodStart: -1 });

export default mongoose.models.PayrollRun ||
  mongoose.model<IPayrollRun>('PayrollRun', PayrollRunSchema);

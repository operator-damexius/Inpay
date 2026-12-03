import mongoose, { Document, Schema } from 'mongoose';
import type { PointTaskPaymentType } from '@/lib/pay-methods';

export type PointTaskStatus = 'Assigned' | 'Submitted' | 'Rejected' | 'Approved';

export interface IPointTask extends Document {
  employee: mongoose.Types.ObjectId;
  title: string;
  instructions?: string;
  paymentType: PointTaskPaymentType;
  points: number;
  fixedPay: number;
  unitRate: number;
  units?: number;
  status: PointTaskStatus;
  employeeNote?: string;
  reviewNote?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
  payrollRun?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const PointTaskSchema = new Schema<IPointTask>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    instructions: { type: String, trim: true, maxlength: 1000 },
    paymentType: { type: String, enum: ['points', 'fixed', 'piece'], default: 'points' },
    points: { type: Number, required: true, min: 0, max: 1000000, default: 0 },
    fixedPay: { type: Number, min: 0, max: 100000000, default: 0 },
    unitRate: { type: Number, min: 0, max: 100000000, default: 0 },
    units: { type: Number, min: 0, max: 1000000 },
    status: {
      type: String,
      enum: ['Assigned', 'Submitted', 'Rejected', 'Approved'],
      default: 'Assigned',
    },
    employeeNote: { type: String, trim: true, maxlength: 500 },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    submittedAt: { type: Date },
    reviewedAt: { type: Date },
    payrollRun: { type: Schema.Types.ObjectId, ref: 'PayrollRun', default: null },
  },
  { timestamps: true }
);

PointTaskSchema.index({ employee: 1, status: 1, submittedAt: 1 });
PointTaskSchema.index({ payrollRun: 1 });

const existingPointTaskModel = mongoose.models.PointTask;
const pointTaskPaths = ['paymentType', 'fixedPay', 'unitRate', 'units'];
if (existingPointTaskModel && pointTaskPaths.some((path) => !existingPointTaskModel.schema.path(path))) {
  delete mongoose.models.PointTask;
}

export default mongoose.models.PointTask ||
  mongoose.model<IPointTask>('PointTask', PointTaskSchema);

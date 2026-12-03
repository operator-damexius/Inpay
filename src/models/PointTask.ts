import mongoose, { Document, Schema } from 'mongoose';

export type PointTaskStatus = 'Assigned' | 'Submitted' | 'Rejected' | 'Approved';

export interface IPointTask extends Document {
  employee: mongoose.Types.ObjectId;
  title: string;
  instructions?: string;
  points: number;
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
    points: { type: Number, required: true, min: 0.01, max: 1000000 },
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

export default mongoose.models.PointTask ||
  mongoose.model<IPointTask>('PointTask', PointTaskSchema);

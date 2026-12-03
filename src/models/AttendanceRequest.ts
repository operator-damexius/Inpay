import mongoose, { Document, Schema } from 'mongoose';

export type AttendanceRequestKind = 'leave' | 'correction';
export type AttendanceRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export interface IAttendanceRequest extends Document {
  employee: mongoose.Types.ObjectId;
  kind: AttendanceRequestKind;
  leaveStartDate?: Date;
  leaveEndDate?: Date;
  workDate?: Date;
  requestedTimeIn?: string;
  requestedTimeOut?: string;
  reason: string;
  status: AttendanceRequestStatus;
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewNote?: string;
}

const AttendanceRequestSchema = new Schema<IAttendanceRequest>({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  kind: { type: String, enum: ['leave', 'correction'], required: true },
  leaveStartDate: { type: Date },
  leaveEndDate: { type: Date },
  workDate: { type: Date },
  requestedTimeIn: { type: String },
  requestedTimeOut: { type: String },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  submittedAt: { type: Date, default: Date.now },
  reviewedAt: { type: Date },
  reviewedBy: { type: String, trim: true },
  reviewNote: { type: String, trim: true, maxlength: 500 },
});

AttendanceRequestSchema.index({ employee: 1, submittedAt: -1 });
AttendanceRequestSchema.index({ status: 1, submittedAt: -1 });

export default mongoose.models.AttendanceRequest ||
  mongoose.model<IAttendanceRequest>('AttendanceRequest', AttendanceRequestSchema);

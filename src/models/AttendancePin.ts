import mongoose, { Schema, Document } from 'mongoose';

export interface IAttendancePin extends Document {
  employee: mongoose.Types.ObjectId;
  pinSalt: string;
  pinHash: string;
  updatedAt: Date;
}

const AttendancePinSchema = new Schema<IAttendancePin>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, unique: true },
    pinSalt: { type: String, required: true },
    pinHash: { type: String, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export default mongoose.models.AttendancePin ||
  mongoose.model<IAttendancePin>('AttendancePin', AttendancePinSchema);

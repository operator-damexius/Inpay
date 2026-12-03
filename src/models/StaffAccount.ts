import mongoose, { Schema, Document } from 'mongoose';

export type StaffRole = 'payrollManager' | 'inventoryManager';

export interface IStaffAccount extends Document {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  role: StaffRole;
  isActive: boolean;
  sessionVersion: string;
  createdAt: Date;
  updatedAt: Date;
}

const StaffAccountSchema = new Schema<IStaffAccount>(
  {
    username: { type: String, required: true, trim: true, minlength: 3, maxlength: 64, unique: true },
    passwordSalt: { type: String, required: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['payrollManager', 'inventoryManager'], required: true },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.models.StaffAccount ||
  mongoose.model<IStaffAccount>('StaffAccount', StaffAccountSchema);

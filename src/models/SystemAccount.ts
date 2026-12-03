import mongoose, { Schema, Document } from 'mongoose';

export interface ISystemAccount extends Document {
  key: 'admin';
  username: string;
  passwordSalt: string;
  passwordHash: string;
  pinSalt?: string;
  pinHash?: string;
  pinVersion?: string;
  sessionVersion: string;
  updatedAt: Date;
}

const SystemAccountSchema = new Schema<ISystemAccount>(
  {
    key: { type: String, enum: ['admin'], unique: true, required: true, default: 'admin' },
    username: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    passwordSalt: { type: String, required: true },
    passwordHash: { type: String, required: true },
    pinSalt: { type: String },
    pinHash: { type: String },
    pinVersion: { type: String },
    sessionVersion: { type: String, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

SystemAccountSchema.index({ username: 1 }, { unique: true });

const existingSystemAccountModel = mongoose.models.SystemAccount;
const settingsPinPaths = ['pinSalt', 'pinHash', 'pinVersion'];
if (
  existingSystemAccountModel &&
  settingsPinPaths.some((path) => !existingSystemAccountModel.schema.path(path))
) {
  delete mongoose.models.SystemAccount;
}

export default mongoose.models.SystemAccount ||
  mongoose.model<ISystemAccount>('SystemAccount', SystemAccountSchema);

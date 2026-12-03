import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditEvent extends Document {
  actor: string;
  role: 'systemAdmin' | 'payrollManager' | 'inventoryManager';
  action: string;
  resource: string;
  createdAt: Date;
}

const AuditEventSchema = new Schema<IAuditEvent>({
  actor: { type: String, required: true, maxlength: 100 },
  role: {
    type: String,
    enum: ['systemAdmin', 'payrollManager', 'inventoryManager'],
    required: true,
  },
  action: { type: String, required: true, maxlength: 10 },
  resource: { type: String, required: true, maxlength: 200 },
  createdAt: { type: Date, default: Date.now },
});

AuditEventSchema.index({ createdAt: -1 });

export default mongoose.models.AuditEvent ||
  mongoose.model<IAuditEvent>('AuditEvent', AuditEventSchema);

import mongoose, { Schema, Document } from 'mongoose';

export interface IAppSettings extends Document {
  key: 'global';
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail: string;
  fiscalYearStartMonth: number;
  fiscalYearStartDay: number;
  currency: 'PHP';
  timezone: string;
  payrollOvertimeEnabled: boolean;
  payrollOvertimeMultiplier: number;
  payrollHoursPerDay: number;
  payrollUnpaidBreakHours: number;
  payrollSssEnabled: boolean;
  payrollSssRate: number;
  payrollSssEmployerRate: number;
  payrollSssMonthlyMinimumBase: number;
  payrollSssMonthlyMaximumBase: number;
  payrollSssBasis: 'grossPay' | 'basicPay';
  payrollPhilHealthEnabled: boolean;
  payrollPhilHealthRate: number;
  payrollPhilHealthEmployerRate: number;
  payrollPhilHealthMonthlyMinimumBase: number;
  payrollPhilHealthMonthlyMaximumBase: number;
  payrollPhilHealthBasis: 'grossPay' | 'basicPay';
  payrollPagIbigEnabled: boolean;
  payrollPagIbigRate: number;
  payrollPagIbigEmployerRate: number;
  payrollPagIbigMonthlyMinimumBase: number;
  payrollPagIbigMonthlyMaximumBase: number;
  payrollPagIbigBasis: 'grossPay' | 'basicPay';
  payrollThirteenthEnabled: boolean;
  payrollThirteenthRate: number;
  payrollPointValue: number;
  backupScheduleEnabled: boolean;
  backupScheduleCadence: 'daily' | 'weekly';
  backupScheduleDay: number;
  backupScheduleRetention: number;
  lastScheduledBackupAt?: Date;
  updatedAt: Date;
}

const AppSettingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, enum: ['global'], unique: true, default: 'global' },
    businessName: { type: String, trim: true, default: 'Inpay' },
    businessAddress: { type: String, trim: true, default: '' },
    businessPhone: { type: String, trim: true, default: '' },
    businessEmail: { type: String, trim: true, default: '' },
    fiscalYearStartMonth: { type: Number, min: 1, max: 12, default: 1 },
    fiscalYearStartDay: { type: Number, min: 1, max: 31, default: 1 },
    currency: { type: String, enum: ['PHP'], default: 'PHP' },
    timezone: { type: String, default: 'Asia/Manila' },
    payrollOvertimeEnabled: { type: Boolean, default: true },
    payrollOvertimeMultiplier: { type: Number, min: 1, max: 10, default: 1.3 },
    payrollHoursPerDay: { type: Number, min: 0.1, max: 24, default: 8 },
    payrollUnpaidBreakHours: { type: Number, min: 0, max: 4, default: 1 },
    payrollSssEnabled: { type: Boolean, default: true },
    payrollSssRate: { type: Number, min: 0, max: 1, default: 0.045 },
    payrollSssEmployerRate: { type: Number, min: 0, max: 1, default: 0 },
    payrollSssMonthlyMinimumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollSssMonthlyMaximumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollSssBasis: { type: String, enum: ['grossPay', 'basicPay'], default: 'grossPay' },
    payrollPhilHealthEnabled: { type: Boolean, default: false },
    payrollPhilHealthRate: { type: Number, min: 0, max: 1, default: 0 },
    payrollPhilHealthEmployerRate: { type: Number, min: 0, max: 1, default: 0 },
    payrollPhilHealthMonthlyMinimumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollPhilHealthMonthlyMaximumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollPhilHealthBasis: { type: String, enum: ['grossPay', 'basicPay'], default: 'grossPay' },
    payrollPagIbigEnabled: { type: Boolean, default: false },
    payrollPagIbigRate: { type: Number, min: 0, max: 1, default: 0 },
    payrollPagIbigEmployerRate: { type: Number, min: 0, max: 1, default: 0 },
    payrollPagIbigMonthlyMinimumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollPagIbigMonthlyMaximumBase: { type: Number, min: 0, max: 1000000000, default: 0 },
    payrollPagIbigBasis: { type: String, enum: ['grossPay', 'basicPay'], default: 'grossPay' },
    payrollThirteenthEnabled: { type: Boolean, default: true },
    payrollThirteenthRate: { type: Number, min: 0, max: 1, default: 1 / 12 },
    payrollPointValue: { type: Number, min: 0, max: 1000000, default: 0 },
    backupScheduleEnabled: { type: Boolean, default: false },
    backupScheduleCadence: { type: String, enum: ['daily', 'weekly'], default: 'daily' },
    backupScheduleDay: { type: Number, min: 0, max: 6, default: 1 },
    backupScheduleRetention: { type: Number, min: 1, max: 50, default: 14 },
    lastScheduledBackupAt: { type: Date },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

const existingAppSettingsModel = mongoose.models.AppSettings;
const payrollSettingPaths = [
  'payrollOvertimeEnabled',
  'payrollOvertimeMultiplier',
  'payrollHoursPerDay',
  'payrollUnpaidBreakHours',
  'payrollSssEnabled',
  'payrollSssRate',
  'payrollSssEmployerRate',
  'payrollSssMonthlyMinimumBase',
  'payrollSssMonthlyMaximumBase',
  'payrollSssBasis',
  'payrollPhilHealthEnabled',
  'payrollPhilHealthRate',
  'payrollPhilHealthEmployerRate',
  'payrollPhilHealthMonthlyMinimumBase',
  'payrollPhilHealthMonthlyMaximumBase',
  'payrollPhilHealthBasis',
  'payrollPagIbigEnabled',
  'payrollPagIbigRate',
  'payrollPagIbigEmployerRate',
  'payrollPagIbigMonthlyMinimumBase',
  'payrollPagIbigMonthlyMaximumBase',
  'payrollPagIbigBasis',
  'payrollThirteenthEnabled',
  'payrollThirteenthRate',
  'payrollPointValue',
  'backupScheduleEnabled',
  'backupScheduleCadence',
  'backupScheduleDay',
  'backupScheduleRetention',
];
if (
  existingAppSettingsModel &&
  payrollSettingPaths.some((path) => !existingAppSettingsModel.schema.path(path))
) {
  delete mongoose.models.AppSettings;
}

export default mongoose.models.AppSettings ||
  mongoose.model<IAppSettings>('AppSettings', AppSettingsSchema);

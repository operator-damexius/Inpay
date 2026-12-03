import mongoose, { Schema, Document } from 'mongoose';
import type { EmployeeBasePayMethod, EmployeePayMethod } from '@/lib/pay-methods';

export interface IPayrollDetail extends Document {
  run: mongoose.Types.ObjectId;
  employee: mongoose.Types.ObjectId;
  regularPay: number;
  overtimePay: number;
  pointPay: number;
  pointsEarned: number;
  pointValue: number;
  taskPay: number;
  piecePay: number;
  pieceUnits: number;
  commissionPay: number;
  commissionableSales: number;
  commissionRate: number;
  payMethod: EmployeePayMethod;
  hybridBasePayMethod?: EmployeeBasePayMethod;
  taskCount: number;
  sssDeduction: number;
  sssEmployerContribution: number;
  philHealthDeduction: number;
  philHealthEmployerContribution: number;
  pagIbigDeduction: number;
  pagIbigEmployerContribution: number;
  totalDeductions: number;
  employerCost: number;
  thirteenth: number;
  grossPay: number;
  netPay: number;
  baseHoursPaid?: number;
  overtimeHours?: number;
  breakHours?: number;
  ratePerDay?: number;
  hourlyRate?: number;
  overtimeMultiplier?: number;
  sssRate?: number;
  sssEmployerRate?: number;
  philHealthRate?: number;
  philHealthEmployerRate?: number;
  pagIbigRate?: number;
  pagIbigEmployerRate?: number;
  sssContributionBase?: number;
  philHealthContributionBase?: number;
  pagIbigContributionBase?: number;
  thirteenthRate?: number;
  notes?: string;
}

const PayrollDetailSchema = new Schema<IPayrollDetail>({
  run: { type: Schema.Types.ObjectId, ref: 'PayrollRun', required: true },
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  regularPay: { type: Number, default: 0 },
  overtimePay: { type: Number, default: 0 },
  pointPay: { type: Number, default: 0 },
  pointsEarned: { type: Number, default: 0 },
  pointValue: { type: Number, default: 0 },
  taskPay: { type: Number, default: 0 },
  piecePay: { type: Number, default: 0 },
  pieceUnits: { type: Number, default: 0 },
  commissionPay: { type: Number, default: 0 },
  commissionableSales: { type: Number, default: 0 },
  commissionRate: { type: Number, default: 0 },
  payMethod: { type: String, enum: ['time', 'hourly', 'points', 'task', 'piece', 'commission', 'hybrid'], default: 'time' },
  hybridBasePayMethod: { type: String, enum: ['time', 'hourly'] },
  taskCount: { type: Number, default: 0 },
  sssDeduction: { type: Number, default: 0 },
  sssEmployerContribution: { type: Number, default: 0 },
  philHealthDeduction: { type: Number, default: 0 },
  philHealthEmployerContribution: { type: Number, default: 0 },
  pagIbigDeduction: { type: Number, default: 0 },
  pagIbigEmployerContribution: { type: Number, default: 0 },
  totalDeductions: { type: Number, default: 0 },
  employerCost: { type: Number, default: 0 },
  thirteenth: { type: Number, default: 0 },
  grossPay: { type: Number, default: 0 },
  netPay: { type: Number, default: 0 },
  baseHoursPaid: { type: Number },
  overtimeHours: { type: Number },
  breakHours: { type: Number },
  ratePerDay: { type: Number },
  hourlyRate: { type: Number },
  overtimeMultiplier: { type: Number },
  sssRate: { type: Number },
  sssEmployerRate: { type: Number },
  philHealthRate: { type: Number },
  philHealthEmployerRate: { type: Number },
  pagIbigRate: { type: Number },
  pagIbigEmployerRate: { type: Number },
  sssContributionBase: { type: Number },
  philHealthContributionBase: { type: Number },
  pagIbigContributionBase: { type: Number },
  thirteenthRate: { type: Number },
  notes: { type: String },
});

PayrollDetailSchema.index({ run: 1, employee: 1 }, { unique: true });

const existingPayrollDetailModel = mongoose.models.PayrollDetail;
const payrollDetailPaths = [
  'breakHours',
  'ratePerDay',
  'pointPay',
  'pointsEarned',
  'payMethod',
  'taskPay',
  'piecePay',
  'pieceUnits',
  'commissionPay',
  'commissionableSales',
  'commissionRate',
  'hybridBasePayMethod',
  'taskCount',
  'sssEmployerContribution',
  'philHealthDeduction',
  'philHealthEmployerContribution',
  'pagIbigDeduction',
  'pagIbigEmployerContribution',
  'employerCost',
  'sssContributionBase',
  'philHealthContributionBase',
  'pagIbigContributionBase',
];
if (existingPayrollDetailModel && payrollDetailPaths.some((path) => !existingPayrollDetailModel.schema.path(path))) {
  delete mongoose.models.PayrollDetail;
}

export default mongoose.models.PayrollDetail ||
  mongoose.model<IPayrollDetail>('PayrollDetail', PayrollDetailSchema);

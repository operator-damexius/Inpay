import mongoose, { Schema, Document } from 'mongoose';
import type { EmployeeBasePayMethod, EmployeePayMethod } from '@/lib/pay-methods';

export interface IEmployeeShiftSchedule {
  days: number[];
  startTime: string;
  endTime: string;
}

export interface IEmployee extends Document {
  employeeNo: string;
  firstname: string;
  lastname: string;
  shift: string;
  shiftSchedule?: IEmployeeShiftSchedule;
  payMethod: EmployeePayMethod;
  ratePerDay: number;
  hourlyRate: number;
  commissionRate: number;
  hybridBasePayMethod: EmployeeBasePayMethod;
  dateHired?: Date;
  isActive: boolean;
  createdAt: Date;
}

const ShiftScheduleSchema = new Schema<IEmployeeShiftSchedule>(
  {
    days: { type: [Number], required: true, validate: (days: number[]) =>
      days.length > 0 && days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  },
  { _id: false }
);

const EmployeeSchema = new Schema<IEmployee>({
  employeeNo: { type: String, required: true, unique: true, trim: true },
  firstname: { type: String, required: true, trim: true },
  lastname: { type: String, required: true, trim: true },
  shift: { type: String, required: true, default: '1st' },
  shiftSchedule: { type: ShiftScheduleSchema, default: undefined },
  payMethod: { type: String, enum: ['time', 'hourly', 'points', 'task', 'piece', 'commission', 'hybrid'], default: 'time' },
  ratePerDay: { type: Number, required: true, default: 0 },
  hourlyRate: { type: Number, required: true, default: 0, min: 0 },
  commissionRate: { type: Number, required: true, default: 0, min: 0, max: 100 },
  hybridBasePayMethod: { type: String, enum: ['time', 'hourly'], default: 'time' },
  dateHired: { type: Date },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

const existingEmployeeModel = mongoose.models.Employee;
if (
  existingEmployeeModel &&
  (!existingEmployeeModel.schema.path('payMethod') ||
    !existingEmployeeModel.schema.path('shiftSchedule') ||
    !existingEmployeeModel.schema.path('hourlyRate') ||
    !existingEmployeeModel.schema.path('commissionRate') ||
    !existingEmployeeModel.schema.path('hybridBasePayMethod'))
) {
  delete mongoose.models.Employee;
}

export default mongoose.models.Employee ||
  mongoose.model<IEmployee>('Employee', EmployeeSchema);

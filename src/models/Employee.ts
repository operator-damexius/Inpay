import mongoose, { Schema, Document } from 'mongoose';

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
  payMethod: 'time' | 'points';
  ratePerDay: number;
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
  payMethod: { type: String, enum: ['time', 'points'], default: 'time' },
  ratePerDay: { type: Number, required: true, default: 0 },
  dateHired: { type: Date },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

const existingEmployeeModel = mongoose.models.Employee;
if (
  existingEmployeeModel &&
  (!existingEmployeeModel.schema.path('payMethod') ||
    !existingEmployeeModel.schema.path('shiftSchedule'))
) {
  delete mongoose.models.Employee;
}

export default mongoose.models.Employee ||
  mongoose.model<IEmployee>('Employee', EmployeeSchema);

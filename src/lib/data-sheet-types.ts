import { z } from 'zod';
import { EMPLOYEE_PAY_METHODS } from '@/lib/pay-methods';

const employeePayMethodSchema = z.enum(EMPLOYEE_PAY_METHODS);

const employeeSummarySchema = z.object({
  _id: z.string().optional(),
  employeeNo: z.string(),
  firstname: z.string(),
  lastname: z.string(),
  shift: z.string().optional(),
});

export const employeeDataSheetSchema = z.object({
  _id: z.string(),
  employeeNo: z.string(),
  firstname: z.string(),
  lastname: z.string(),
  shift: z.string(),
  payMethod: employeePayMethodSchema.optional(),
  ratePerDay: z.number(),
  hourlyRate: z.number().optional(),
  commissionRate: z.number().optional(),
  hybridBasePayMethod: z.enum(['time', 'hourly']).optional(),
  dateHired: z.string().nullable().optional(),
  isActive: z.boolean(),
  hasAttendancePin: z.boolean().optional(),
}).passthrough();

export const attendanceDataSheetSchema = z.object({
  _id: z.string(),
  employee: employeeSummarySchema.nullable(),
  workDate: z.string(),
  timeIn: z.string().nullable().optional(),
  timeOut: z.string().nullable().optional(),
  totalHours: z.number(),
  overtimeHours: z.number(),
  breakHours: z.number().optional(),
}).passthrough();

export const payrollDataSheetSchema = z.object({
  _id: z.string(),
  employee: employeeSummarySchema.nullable(),
  regularPay: z.number(),
  overtimePay: z.number(),
  pointPay: z.number().optional(),
  pointsEarned: z.number().optional(),
  pointValue: z.number().optional(),
  taskPay: z.number().optional(),
  piecePay: z.number().optional(),
  pieceUnits: z.number().optional(),
  commissionPay: z.number().optional(),
  commissionableSales: z.number().optional(),
  commissionRate: z.number().optional(),
  taskCount: z.number().optional(),
  hybridBasePayMethod: z.enum(['time', 'hourly']).optional(),
  payMethod: employeePayMethodSchema.optional(),
  grossPay: z.number(),
  sssDeduction: z.number(),
  sssEmployerContribution: z.number().optional(),
  philHealthDeduction: z.number().optional(),
  philHealthEmployerContribution: z.number().optional(),
  pagIbigDeduction: z.number().optional(),
  pagIbigEmployerContribution: z.number().optional(),
  totalDeductions: z.number().optional(),
  employerCost: z.number().optional(),
  thirteenth: z.number(),
  netPay: z.number(),
  baseHoursPaid: z.number().optional(),
  overtimeHours: z.number().optional(),
  breakHours: z.number().optional(),
  ratePerDay: z.number().optional(),
  hourlyRate: z.number().optional(),
  overtimeMultiplier: z.number().optional(),
  sssRate: z.number().optional(),
  sssEmployerRate: z.number().optional(),
  philHealthRate: z.number().optional(),
  philHealthEmployerRate: z.number().optional(),
  pagIbigRate: z.number().optional(),
  pagIbigEmployerRate: z.number().optional(),
  thirteenthRate: z.number().optional(),
}).passthrough();

export const payrollRunSchema = z.object({
  _id: z.string(),
  periodStart: z.string(),
  periodEnd: z.string(),
  status: z.enum(['Open', 'Review', 'Closed', 'Paid']),
});

export type EmployeeDataSheetRow = z.infer<typeof employeeDataSheetSchema>;
export type AttendanceDataSheetRow = z.infer<typeof attendanceDataSheetSchema>;
export type PayrollDataSheetRow = z.infer<typeof payrollDataSheetSchema>;
export type PayrollRunRow = z.infer<typeof payrollRunSchema>;

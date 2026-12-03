import mongoose from 'mongoose';
import Attendance from '@/models/Attendance';
import Employee from '@/models/Employee';
import AppSettings from '@/models/AppSettings';
import { ApiError } from '@/lib/api-handler';
import { calculateAttendanceHours, getPayrollWorkDate } from '@/lib/payroll-attendance';
import { normalizePayrollSettings } from '@/lib/payroll-settings';
import { getAttendanceSummary } from './attendance-summary';

export { getAttendanceSummary } from './attendance-summary';

export type AttendanceAction = 'time_in' | 'time_out';

export async function recordAttendance(
  employeeId: string,
  type: AttendanceAction,
  now = new Date()
) {
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ApiError('Choose a valid employee.', 400);
  }

  const employee = await Employee.findById(employeeId);
  if (!employee) throw new ApiError('Employee not found.', 404);

  const appSettings = await AppSettings.findOne({ key: 'global' });
  const settings = normalizePayrollSettings(appSettings ?? {});
  const workDate = getPayrollWorkDate(now, appSettings?.timezone || 'Asia/Manila');

  if (type === 'time_in') {
    if (!employee.isActive) {
      throw new ApiError('Inactive employees cannot clock in.', 409);
    }
    const openRecord = await Attendance.findOne({
      employee: employee._id,
      timeIn: { $exists: true },
      $or: [{ timeOut: { $exists: false } }, { timeOut: null }],
    }).sort({ timeIn: -1 });
    if (openRecord) {
      throw new ApiError('This employee already has an open shift. Clock out before starting another.', 409);
    }

    let record = await Attendance.findOne({ employee: employee._id, workDate });
    if (record && record.timeIn) {
      throw new ApiError('Already timed in on this work date.', 409);
    }
    if (!record) {
      record = await Attendance.create({
        employee: employee._id,
        workDate,
        timeIn: now,
        shift: employee.shift,
      });
    } else {
      record.timeIn = now;
      await record.save();
    }
    return { record, settings };
  }

  const record = await Attendance.findOne({
    employee: employee._id,
    timeIn: { $exists: true },
    $or: [{ timeOut: { $exists: false } }, { timeOut: null }],
  }).sort({ timeIn: -1 });
  if (!record?.timeIn) {
    throw new ApiError('No open shift was found for this employee.', 409);
  }

  let hours: ReturnType<typeof calculateAttendanceHours>;
  try {
    hours = calculateAttendanceHours(
      record.timeIn,
      now,
      settings.payrollHoursPerDay,
      settings.payrollUnpaidBreakHours
    );
  } catch (error) {
    if (error instanceof RangeError) throw new ApiError(error.message, 400);
    throw error;
  }

  record.timeOut = now;
  record.totalHours = hours.totalHours;
  record.overtimeHours = hours.overtimeHours;
  record.breakHours = hours.breakHours;
  await record.save();
  return { record, settings };
}

export async function findOpenShift(employeeId: string) {
  return Attendance.findOne({
    employee: employeeId,
    timeIn: { $exists: true },
    $or: [{ timeOut: { $exists: false } }, { timeOut: null }],
  }).sort({ timeIn: -1 });
}

export async function getRecentAttendance(employeeId: string, limit = 5) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 5, 1), 10);
  const records = await Attendance.find({ employee: employeeId })
    .sort({ workDate: -1, createdAt: -1 })
    .limit(safeLimit)
    .lean();
  return records.map((record) => ({
    _id: String(record._id),
    workDate: record.workDate,
    timeIn: record.timeIn ?? null,
    timeOut: record.timeOut ?? null,
    totalHours: Number(record.totalHours ?? 0),
    overtimeHours: Number(record.overtimeHours ?? 0),
    breakHours: Number(record.breakHours ?? 0),
  }));
}

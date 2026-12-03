import Employee from '@/models/Employee';
import AttendancePin from '@/models/AttendancePin';
import { verifyAttendancePin } from './attendance-pin';

export type KioskEmployee = {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
};

export async function verifyKioskCredentials(
  employeeNo: string,
  pin: string
): Promise<KioskEmployee | null> {
  if (!employeeNo || employeeNo.length > 50 || !/^\d{4}$/.test(pin)) return null;

  const employee = await Employee.findOne({ employeeNo, isActive: true })
    .select('employeeNo firstname lastname');
  if (!employee) return null;

  const credential = await AttendancePin.findOne({ employee: employee._id });
  if (!credential || !verifyAttendancePin(pin, credential.pinSalt, credential.pinHash)) {
    return null;
  }

  return {
    _id: String(employee._id),
    employeeNo: employee.employeeNo,
    firstname: employee.firstname,
    lastname: employee.lastname,
  };
}

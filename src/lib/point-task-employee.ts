import mongoose from 'mongoose';
import AttendancePin from '@/models/AttendancePin';
import Employee from '@/models/Employee';
import { connectToDatabase } from '@/lib/mongoose';
import {
  employeeTaskSessionMatchesPin,
  getEmployeeTaskSession,
} from '@/lib/employee-task-auth';
import { supportsAnyTaskPayment, type EmployeePayMethod } from '@/lib/pay-methods';

export interface PointTaskEmployee {
  _id: string;
  employeeNo: string;
  firstname: string;
  lastname: string;
}

export async function getPointTaskEmployee(request: Request): Promise<PointTaskEmployee | null> {
  const session = getEmployeeTaskSession(request);
  if (!session) return null;

  await connectToDatabase();
  const employee = await Employee.findById(session.employeeId)
    .select('employeeNo firstname lastname payMethod isActive')
    .lean<{
      _id: mongoose.Types.ObjectId;
      employeeNo: string;
      firstname: string;
      lastname: string;
      payMethod: EmployeePayMethod;
      isActive: boolean;
    }>();
  if (!employee || !employee.isActive || !supportsAnyTaskPayment(employee.payMethod)) return null;

  const credential = await AttendancePin.findOne({ employee: employee._id })
    .select('pinHash');
  if (!credential || !employeeTaskSessionMatchesPin(session, credential.pinHash)) return null;

  return {
    _id: String(employee._id),
    employeeNo: employee.employeeNo,
    firstname: employee.firstname,
    lastname: employee.lastname,
  };
}

import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PayrollRun from '@/models/PayrollRun';
import PayrollDetail from '@/models/PayrollDetail';
import PointTask from '@/models/PointTask';
import Attendance from '@/models/Attendance';
import Employee from '@/models/Employee';
import AppSettings from '@/models/AppSettings';
import { connectToDatabase } from '@/lib/mongoose';
import { ApiError, withErrorHandler } from '@/lib/api-handler';
import {
  calculateMonthlyContribution,
  calculatePayroll,
  roundMoney,
  sumAttendanceRecords,
} from '@/lib/payroll-calculations';
import { normalizePayrollSettings } from '@/lib/payroll-settings';

export const POST = withErrorHandler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError('Invalid payroll run.', 400);
  }
  await connectToDatabase();
  const run = await PayrollRun.findById(id);
  if (!run) {
    return NextResponse.json({ error: 'Run not found' }, { status: 404 });
  }
  if (run.status !== 'Open') {
    throw new ApiError('Only an open payroll run can be computed.', 409);
  }

  const attendanceRecords = await Attendance.find({
    workDate: { $gte: run.periodStart, $lte: run.periodEnd },
  }).lean();
  const periodEndExclusive = new Date(run.periodEnd.getTime() + 24 * 60 * 60 * 1000);
  const periodTasks = await PointTask.find({
    status: { $in: ['Submitted', 'Approved'] },
    submittedAt: { $gte: run.periodStart, $lt: periodEndExclusive },
    $or: [{ payrollRun: null }, { payrollRun: run._id }],
  }).select('_id employee points status submittedAt').lean();
  const taskEmployeeIds = [...new Set(periodTasks.map((task) => String(task.employee)))];
  const employees = await Employee.find({
    $or: [
      { isActive: true },
      { _id: { $in: attendanceRecords.map((record) => record.employee) } },
      { _id: { $in: taskEmployeeIds } },
    ],
  }).lean();
  const employeesById = new Map(employees.map((employee) => [String(employee._id), employee]));
  if (periodTasks.some((task) => !employeesById.has(String(task.employee)))) {
    throw new ApiError(
      'An output task in this period refers to a missing employee record. Restore the employee before computing payroll.',
      409
    );
  }
  const missingEmployeeAttendance = attendanceRecords.some(
    (record) => !employeesById.has(String(record.employee))
  );
  if (missingEmployeeAttendance) {
    throw new ApiError(
      'Attendance in this period refers to a missing employee record. Restore the employee before computing payroll.',
      409
    );
  }
  const incompleteAttendance = attendanceRecords.filter((record) => record.timeIn && !record.timeOut);
  const incompleteTimeAttendance = incompleteAttendance.filter(
    (record) => employeesById.get(String(record.employee))?.payMethod !== 'points'
  );
  if (incompleteTimeAttendance.length > 0) {
    const employeeNames = [...new Set(incompleteTimeAttendance.map((record) => {
      const employee = employeesById.get(String(record.employee));
      return employee ? `${employee.employeeNo} (${employee.firstname} ${employee.lastname})` : 'unknown employee';
    }))];
    throw new ApiError(
      `Clock out before computing payroll for: ${employeeNames.join(', ')}.`,
      409
    );
  }

  const employeesWithAttendance = new Set(
    attendanceRecords.map((record) => String(record.employee))
  );
  const employeesWithoutRate = employees.filter(
    (employee) =>
      employee.payMethod !== 'points' &&
      employeesWithAttendance.has(String(employee._id)) &&
      (!Number.isFinite(employee.ratePerDay) || employee.ratePerDay <= 0)
  );
  if (employeesWithoutRate.length > 0) {
    throw new ApiError(
      `Set a positive daily rate for: ${employeesWithoutRate.map((employee) => `${employee.employeeNo} (${employee.firstname} ${employee.lastname})`).join(', ')}.`,
      400
    );
  }

  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) settings = await AppSettings.create({ key: 'global' });
  const payrollSettings = normalizePayrollSettings(settings);

  const attendanceByEmployee = sumAttendanceRecords(attendanceRecords.map((record) => ({
    employeeId: String(record.employee),
    totalHours: record.totalHours,
    overtimeHours: record.overtimeHours,
    breakHours: record.breakHours ?? 0,
  })));

  const monthStart = new Date(Date.UTC(
    run.periodEnd.getUTCFullYear(),
    run.periodEnd.getUTCMonth(),
    1
  ));
  const nextMonthStart = new Date(Date.UTC(
    run.periodEnd.getUTCFullYear(),
    run.periodEnd.getUTCMonth() + 1,
    1
  ));
  const previousRuns = await PayrollRun.find({
    _id: { $ne: run._id },
    status: { $in: ['Closed', 'Paid'] },
    periodEnd: { $gte: monthStart, $lt: nextMonthStart },
  }).select('_id').lean();
  const previousDetails = previousRuns.length > 0
    ? await PayrollDetail.find({ run: { $in: previousRuns.map((previousRun) => previousRun._id) } })
      .select(
        'employee grossPay regularPay pointPay sssContributionBase philHealthContributionBase pagIbigContributionBase sssDeduction sssEmployerContribution philHealthDeduction philHealthEmployerContribution pagIbigDeduction pagIbigEmployerContribution'
      )
      .lean()
    : [];
  const previousDetailsByEmployee = new Map<string, typeof previousDetails>();
  for (const detail of previousDetails) {
    const employeeId = String(detail.employee);
    const employeeDetails = previousDetailsByEmployee.get(employeeId) ?? [];
    employeeDetails.push(detail);
    previousDetailsByEmployee.set(employeeId, employeeDetails);
  }

  const pointEmployeeIds = employees
    .filter((employee) => employee.payMethod === 'points')
    .map((employee) => employee._id);
  const pointEmployeeIdSet = new Set(pointEmployeeIds.map(String));
  const pendingPointTasks = periodTasks.filter((task) => task.status === 'Submitted');
  if (pendingPointTasks.length > 0) {
    const employeeNames = [...new Set(pendingPointTasks.map((task) => {
      const employee = employeesById.get(String(task.employee));
      return employee ? `${employee.employeeNo} (${employee.firstname} ${employee.lastname})` : 'unknown employee';
    }))];
    throw new ApiError(
      `Review submitted output tasks before computing payroll for: ${employeeNames.join(', ')}.`,
      409
    );
  }

  const pointTasks = periodTasks.filter((task) =>
    task.status === 'Approved' && pointEmployeeIdSet.has(String(task.employee))
  );
  const tasksByEmployee = new Map<string, typeof pointTasks>();
  for (const task of pointTasks) {
    const employeeId = String(task.employee);
    const employeeTasks = tasksByEmployee.get(employeeId) ?? [];
    employeeTasks.push(task);
    tasksByEmployee.set(employeeId, employeeTasks);
  }

  await PayrollDetail.deleteMany({
    run: run._id,
    employee: { $nin: employees.map((employee) => employee._id) },
  });

  for (const emp of employees) {
    const payMethod = emp.payMethod === 'points' ? 'points' : 'time';
    const attendance = attendanceByEmployee.get(String(emp._id)) ?? {
      totalHours: 0,
      overtimeHours: 0,
      breakHours: 0,
    };
    const employeeTasks = tasksByEmployee.get(String(emp._id)) ?? [];
    const pointsEarned = payMethod === 'points'
      ? employeeTasks.reduce((sum, task) => sum + task.points, 0)
      : 0;
    if (payMethod === 'points' && pointsEarned > 0 && payrollSettings.payrollPointValue <= 0) {
      throw new ApiError(
        `Set the cash value per point in Settings before computing payroll for ${emp.employeeNo}.`,
        400
      );
    }

    let calculation: ReturnType<typeof calculatePayroll>;
    try {
      calculation = calculatePayroll({
        totalHours: payMethod === 'points' ? 0 : attendance.totalHours,
        overtimeHours: payMethod === 'points' ? 0 : attendance.overtimeHours,
        ratePerDay: payMethod === 'points' ? 0 : emp.ratePerDay,
        hoursPerDay: payrollSettings.payrollHoursPerDay,
        overtimeEnabled: payrollSettings.payrollOvertimeEnabled,
        overtimeMultiplier: payrollSettings.payrollOvertimeMultiplier,
        sssEnabled: false,
        sssRate: 0,
        thirteenthEnabled: payrollSettings.payrollThirteenthEnabled,
        thirteenthRate: payrollSettings.payrollThirteenthRate,
        pointsEarned,
        pointValue: payMethod === 'points' ? payrollSettings.payrollPointValue : 0,
      });
    } catch (error) {
      if (error instanceof RangeError) {
        throw new ApiError(
          `Could not calculate payroll for ${emp.employeeNo}: ${error.message}`,
          400
        );
      }
      throw error;
    }

    const history = previousDetailsByEmployee.get(String(emp._id)) ?? [];
    const previousBase = (
      field: 'sssContributionBase' | 'philHealthContributionBase' | 'pagIbigContributionBase',
      basis: 'grossPay' | 'basicPay'
    ) => history.reduce((sum, detail) => {
      const savedBase = detail[field];
      if (typeof savedBase === 'number' && Number.isFinite(savedBase)) return sum + savedBase;
      return sum + (basis === 'grossPay'
        ? detail.grossPay
        : detail.regularPay + (detail.pointPay ?? 0));
    }, 0);

    const currentBasicPay = calculation.regularPay + calculation.pointPay;
    const calculateContribution = (
      enabled: boolean,
      basis: 'grossPay' | 'basicPay',
      employeeRate: number,
      employerRate: number,
      monthlyMinimumBase: number,
      monthlyMaximumBase: number,
      previousContributionBase: number
    ) => calculateMonthlyContribution({
      currentBase: basis === 'grossPay' ? calculation.grossPay : currentBasicPay,
      previousMonthlyBase: previousContributionBase,
      employeeRate: enabled ? employeeRate : 0,
      employerRate: enabled ? employerRate : 0,
      monthlyMinimumBase: enabled ? monthlyMinimumBase : 0,
      monthlyMaximumBase: enabled ? monthlyMaximumBase : 0,
    });

    const sss = calculateContribution(
      payrollSettings.payrollSssEnabled,
      payrollSettings.payrollSssBasis,
      payrollSettings.payrollSssRate,
      payrollSettings.payrollSssEmployerRate,
      payrollSettings.payrollSssMonthlyMinimumBase,
      payrollSettings.payrollSssMonthlyMaximumBase,
      previousBase('sssContributionBase', payrollSettings.payrollSssBasis)
    );
    const philHealth = calculateContribution(
      payrollSettings.payrollPhilHealthEnabled,
      payrollSettings.payrollPhilHealthBasis,
      payrollSettings.payrollPhilHealthRate,
      payrollSettings.payrollPhilHealthEmployerRate,
      payrollSettings.payrollPhilHealthMonthlyMinimumBase,
      payrollSettings.payrollPhilHealthMonthlyMaximumBase,
      previousBase('philHealthContributionBase', payrollSettings.payrollPhilHealthBasis)
    );
    const pagIbig = calculateContribution(
      payrollSettings.payrollPagIbigEnabled,
      payrollSettings.payrollPagIbigBasis,
      payrollSettings.payrollPagIbigRate,
      payrollSettings.payrollPagIbigEmployerRate,
      payrollSettings.payrollPagIbigMonthlyMinimumBase,
      payrollSettings.payrollPagIbigMonthlyMaximumBase,
      previousBase('pagIbigContributionBase', payrollSettings.payrollPagIbigBasis)
    );
    const totalDeductions = roundMoney(
      sss.employeeContribution + philHealth.employeeContribution + pagIbig.employeeContribution
    );
    if (totalDeductions > calculation.grossPay) {
      throw new ApiError(
        `Configured employee contributions exceed gross pay for ${emp.employeeNo}. Review contribution rates and bases in Settings.`,
        400
      );
    }
    const employerCost = roundMoney(
      calculation.grossPay +
      sss.employerContribution +
      philHealth.employerContribution +
      pagIbig.employerContribution
    );

    await PayrollDetail.findOneAndUpdate(
      { run: run._id, employee: emp._id },
      {
        regularPay: calculation.regularPay,
        overtimePay: calculation.overtimePay,
        pointPay: calculation.pointPay,
        pointsEarned,
        pointValue: calculation.pointValue,
        payMethod,
        sssDeduction: sss.employeeContribution,
        sssEmployerContribution: sss.employerContribution,
        philHealthDeduction: philHealth.employeeContribution,
        philHealthEmployerContribution: philHealth.employerContribution,
        pagIbigDeduction: pagIbig.employeeContribution,
        pagIbigEmployerContribution: pagIbig.employerContribution,
        totalDeductions,
        employerCost,
        thirteenth: calculation.thirteenthAccrual,
        grossPay: calculation.grossPay,
        netPay: roundMoney(calculation.grossPay - totalDeductions),
        baseHoursPaid: calculation.baseHoursPaid,
        overtimeHours: payMethod === 'points' ? 0 : calculation.overtimeHours,
        breakHours: payMethod === 'points' ? 0 : attendance.breakHours,
        ratePerDay: calculation.ratePerDay,
        hourlyRate: calculation.hourlyRate,
        overtimeMultiplier: payrollSettings.payrollOvertimeEnabled
          ? payrollSettings.payrollOvertimeMultiplier
          : 0,
        sssRate: payrollSettings.payrollSssEnabled ? payrollSettings.payrollSssRate : 0,
        sssEmployerRate: payrollSettings.payrollSssEnabled
          ? payrollSettings.payrollSssEmployerRate
          : 0,
        philHealthRate: payrollSettings.payrollPhilHealthEnabled
          ? payrollSettings.payrollPhilHealthRate
          : 0,
        philHealthEmployerRate: payrollSettings.payrollPhilHealthEnabled
          ? payrollSettings.payrollPhilHealthEmployerRate
          : 0,
        pagIbigRate: payrollSettings.payrollPagIbigEnabled ? payrollSettings.payrollPagIbigRate : 0,
        pagIbigEmployerRate: payrollSettings.payrollPagIbigEnabled
          ? payrollSettings.payrollPagIbigEmployerRate
          : 0,
        sssContributionBase: sss.contributionBase,
        philHealthContributionBase: philHealth.contributionBase,
        pagIbigContributionBase: pagIbig.contributionBase,
        thirteenthRate: payrollSettings.payrollThirteenthEnabled
          ? payrollSettings.payrollThirteenthRate
          : 0,
      },
      { upsert: true, new: true }
    );

    if (employeeTasks.length > 0) {
      await PointTask.updateMany(
        { _id: { $in: employeeTasks.map((task) => task._id) }, payrollRun: null },
        { $set: { payrollRun: run._id } }
      );
    }
  }

  run.status = 'Review';
  await run.save();
  return NextResponse.json({ message: 'Payroll preview is ready for review.', run });
});

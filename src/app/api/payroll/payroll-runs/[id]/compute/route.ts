import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import PayrollRun from '@/models/PayrollRun';
import PayrollDetail from '@/models/PayrollDetail';
import PointTask from '@/models/PointTask';
import CommissionSale from '@/models/CommissionSale';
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
import { getBasePayMethod, supportsTaskPayment } from '@/lib/pay-methods';
import { claimCommissionSalesForRun } from '@/lib/payroll-commission-sales';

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
  if (run.status !== 'Open' && run.status !== 'Review') {
    throw new ApiError('Only open or unapproved payroll runs can be computed.', 409);
  }

  const attendanceRecords = await Attendance.find({
    workDate: { $gte: run.periodStart, $lte: run.periodEnd },
  }).lean();
  const periodEndExclusive = new Date(run.periodEnd.getTime() + 24 * 60 * 60 * 1000);
  const periodTasks = await PointTask.find({
    status: { $in: ['Submitted', 'Approved'] },
    submittedAt: { $gte: run.periodStart, $lt: periodEndExclusive },
    $or: [{ payrollRun: null }, { payrollRun: run._id }],
  }).select('_id employee paymentType points fixedPay unitRate units status submittedAt').lean();
  const periodSales = await CommissionSale.find({
    saleDate: { $gte: run.periodStart, $lt: periodEndExclusive },
    status: { $in: ['Pending', 'Approved'] },
    $or: [{ payrollRun: null }, { payrollRun: run._id }],
  }).select('_id employee netSalesAmount commissionRate status saleDate payrollRun').lean();
  const taskEmployeeIds = [...new Set(periodTasks.map((task) => String(task.employee)))];
  const salesEmployeeIds = [...new Set(periodSales.map((sale) => String(sale.employee)))];
  const employees = await Employee.find({
    $or: [
      { isActive: true },
      { _id: { $in: attendanceRecords.map((record) => record.employee) } },
      { _id: { $in: taskEmployeeIds } },
      { _id: { $in: salesEmployeeIds } },
    ],
  }).lean();
  const employeesById = new Map(employees.map((employee) => [String(employee._id), employee]));
  if (periodTasks.some((task) => !employeesById.has(String(task.employee)))) {
    throw new ApiError(
      'A paid task in this period refers to a missing employee record. Restore the employee before computing payroll.',
      409
    );
  }
  if (periodSales.some((sale) => !employeesById.has(String(sale.employee)))) {
    throw new ApiError(
      'A commission sale in this period refers to a missing employee record. Restore the employee before computing payroll.',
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
    (record) => {
      const employee = employeesById.get(String(record.employee));
      return employee
        ? getBasePayMethod(employee.payMethod, employee.hybridBasePayMethod) !== null
        : false;
    }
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
  const employeesWithoutRate = employees.filter((employee) => {
    if (!employeesWithAttendance.has(String(employee._id))) return false;
    const basePayMethod = getBasePayMethod(employee.payMethod, employee.hybridBasePayMethod);
    if (basePayMethod === 'time') {
      return !Number.isFinite(employee.ratePerDay) || employee.ratePerDay <= 0;
    }
    if (basePayMethod === 'hourly') {
      return !Number.isFinite(employee.hourlyRate) || employee.hourlyRate <= 0;
    }
    return false;
  });
  if (employeesWithoutRate.length > 0) {
    throw new ApiError(
      `Set a positive base rate for: ${employeesWithoutRate.map((employee) => `${employee.employeeNo} (${employee.firstname} ${employee.lastname})`).join(', ')}.`,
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
        'employee grossPay regularPay pointPay taskPay piecePay commissionPay sssContributionBase philHealthContributionBase pagIbigContributionBase sssDeduction sssEmployerContribution philHealthDeduction philHealthEmployerContribution pagIbigDeduction pagIbigEmployerContribution'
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

  const pendingTasks = periodTasks.filter((task) => task.status === 'Submitted');
  if (pendingTasks.length > 0) {
    const employeeNames = [...new Set(pendingTasks.map((task) => {
      const employee = employeesById.get(String(task.employee));
      return employee ? `${employee.employeeNo} (${employee.firstname} ${employee.lastname})` : 'unknown employee';
    }))];
    throw new ApiError(
      `Review submitted paid tasks before computing payroll for: ${employeeNames.join(', ')}.`,
      409
    );
  }

  const pendingSales = periodSales.filter((sale) => sale.status === 'Pending');
  if (pendingSales.length > 0) {
    const employeeNames = [...new Set(pendingSales.map((sale) => {
      const employee = employeesById.get(String(sale.employee));
      return employee ? `${employee.employeeNo} (${employee.firstname} ${employee.lastname})` : 'unknown employee';
    }))];
    throw new ApiError(
      `Approve or void commission sales before computing payroll for: ${employeeNames.join(', ')}.`,
      409
    );
  }

  const approvedTasks = periodTasks.filter((task) => task.status === 'Approved');
  for (const task of approvedTasks) {
    const employee = employeesById.get(String(task.employee));
    const paymentType = task.paymentType ?? 'points';
    if (!employee || !supportsTaskPayment(employee.payMethod, paymentType)) {
      throw new ApiError(
        'An approved task does not match the employee pay method. Correct the employee or task before computing payroll.',
        409
      );
    }
    if (
      (paymentType === 'fixed' && (!Number.isFinite(task.fixedPay) || task.fixedPay <= 0)) ||
      (paymentType === 'piece' &&
        (!Number.isFinite(task.unitRate) || task.unitRate <= 0 ||
          typeof task.units !== 'number' || task.units <= 0))
    ) {
      throw new ApiError('An approved task has an invalid amount or quantity. Review the task before computing payroll.', 409);
    }
  }
  const tasksByEmployee = new Map<string, typeof approvedTasks>();
  for (const task of approvedTasks) {
    const employeeId = String(task.employee);
    const employeeTasks = tasksByEmployee.get(employeeId) ?? [];
    employeeTasks.push(task);
    tasksByEmployee.set(employeeId, employeeTasks);
  }
  const approvedSales = periodSales.filter((sale) => sale.status === 'Approved');
  const salesByEmployee = new Map<string, typeof approvedSales>();
  for (const sale of approvedSales) {
    if (
      !Number.isFinite(sale.netSalesAmount) ||
      sale.netSalesAmount <= 0 ||
      !Number.isFinite(sale.commissionRate) ||
      sale.commissionRate <= 0 ||
      sale.commissionRate > 100
    ) {
      throw new ApiError('An approved commission sale has an invalid amount or rate.', 409);
    }
    const employeeId = String(sale.employee);
    const employeeSales = salesByEmployee.get(employeeId) ?? [];
    employeeSales.push(sale);
    salesByEmployee.set(employeeId, employeeSales);
  }

  await PayrollDetail.deleteMany({
    run: run._id,
    employee: { $nin: employees.map((employee) => employee._id) },
  });

  for (const emp of employees) {
    const payMethod = emp.payMethod;
    const basePayMethod = getBasePayMethod(payMethod, emp.hybridBasePayMethod);
    const attendance = attendanceByEmployee.get(String(emp._id)) ?? {
      totalHours: 0,
      overtimeHours: 0,
      breakHours: 0,
    };
    const employeeTasks = tasksByEmployee.get(String(emp._id)) ?? [];
    const employeeSales = salesByEmployee.get(String(emp._id)) ?? [];
    const pointsEarned = employeeTasks.reduce(
      (sum, task) => sum + ((task.paymentType ?? 'points') === 'points' ? task.points : 0),
      0
    );
    const taskPay = employeeTasks.reduce(
      (sum, task) => sum + (task.paymentType === 'fixed' ? task.fixedPay : 0),
      0
    );
    const pieceTasks = employeeTasks.filter((task) => task.paymentType === 'piece');
    const pieceUnits = pieceTasks.reduce((sum, task) => sum + (task.units ?? 0), 0);
    const piecePay = pieceTasks.reduce((sum, task) => sum + task.unitRate * (task.units ?? 0), 0);
    const commissionableSales = employeeSales.reduce((sum, sale) => sum + sale.netSalesAmount, 0);
    const commissionPay = employeeSales.reduce(
      (sum, sale) => sum + sale.netSalesAmount * sale.commissionRate / 100,
      0
    );
    if (pointsEarned > 0 && payrollSettings.payrollPointValue <= 0) {
      throw new ApiError(
        `Set the cash value per point in Settings before computing payroll for ${emp.employeeNo}.`,
        400
      );
    }
    if (commissionableSales > 0 && emp.payMethod !== 'commission' && emp.payMethod !== 'hybrid') {
      throw new ApiError(`Set ${emp.employeeNo} to Commission or Hybrid pay before computing commission sales.`, 409);
    }

    let calculation: ReturnType<typeof calculatePayroll>;
    try {
      calculation = calculatePayroll({
        totalHours: basePayMethod === null ? 0 : attendance.totalHours,
        overtimeHours: basePayMethod === null ? 0 : attendance.overtimeHours,
        ratePerDay: basePayMethod === 'time' ? emp.ratePerDay : 0,
        hourlyRate: basePayMethod === 'hourly' ? emp.hourlyRate : 0,
        basePayMethod: basePayMethod === 'hourly' ? 'hourly' : 'daily',
        hoursPerDay: payrollSettings.payrollHoursPerDay,
        overtimeEnabled: payrollSettings.payrollOvertimeEnabled,
        overtimeMultiplier: payrollSettings.payrollOvertimeMultiplier,
        sssEnabled: false,
        sssRate: 0,
        thirteenthEnabled: payrollSettings.payrollThirteenthEnabled,
        thirteenthRate: payrollSettings.payrollThirteenthRate,
        pointsEarned,
        pointValue: pointsEarned > 0 ? payrollSettings.payrollPointValue : 0,
        taskPay,
        piecePay,
        commissionPay,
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
        : detail.regularPay +
          (detail.pointPay ?? 0) +
          (detail.taskPay ?? 0) +
          (detail.piecePay ?? 0) +
          (detail.commissionPay ?? 0));
    }, 0);

    const currentBasicPay = calculation.basicPay;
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

    await claimCommissionSalesForRun(employeeSales, async (saleIds) => {
      const claimResult = await CommissionSale.updateMany(
        {
          _id: { $in: saleIds },
          status: 'Approved',
          payrollRun: null,
        },
        { $set: { payrollRun: run._id } }
      );
      return claimResult.modifiedCount;
    });

    await PayrollDetail.findOneAndUpdate(
      { run: run._id, employee: emp._id },
      {
        regularPay: calculation.regularPay,
        overtimePay: calculation.overtimePay,
        pointPay: calculation.pointPay,
        pointsEarned,
        pointValue: calculation.pointValue,
        taskPay: calculation.taskPay,
        piecePay: calculation.piecePay,
        pieceUnits,
        commissionPay: calculation.commissionPay,
        commissionableSales: roundMoney(commissionableSales),
        commissionRate: commissionableSales > 0
          ? roundMoney(calculation.commissionPay / commissionableSales * 100)
          : emp.commissionRate ?? 0,
        payMethod,
        hybridBasePayMethod: payMethod === 'hybrid' ? emp.hybridBasePayMethod : undefined,
        taskCount: employeeTasks.length,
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
        overtimeHours: basePayMethod === null ? 0 : calculation.overtimeHours,
        breakHours: basePayMethod === null ? 0 : attendance.breakHours,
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

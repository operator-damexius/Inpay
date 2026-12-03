'use client';

import { useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import { downloadDataSheetPdf } from '@/lib/datasheet-pdf';
import AttendanceWorkflowManager from '@/components/AttendanceWorkflowManager';
import {
  attendanceDataSheetSchema,
  employeeDataSheetSchema,
  type AttendanceDataSheetRow,
  type EmployeeDataSheetRow,
} from '@/lib/data-sheet-types';

type Attendance = AttendanceDataSheetRow;

export default function AttendancePage() {
  const [employees, setEmployees] = useState<EmployeeDataSheetRow[]>([]);
  const [records, setRecords] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [empId, setEmpId] = useState('');
  const [type, setType] = useState<'time_in' | 'time_out'>('time_in');

  useEffect(() => {
    const loadAttendance = async () => {
      try {
        const [employeeResponse, attendanceResponse] = await Promise.all([
          fetch('/api/payroll/employees'),
          fetch('/api/payroll/attendance'),
        ]);
        if (!employeeResponse.ok || !attendanceResponse.ok) {
          throw new Error('Could not load attendance data.');
        }
        const [employeeData, attendanceData]: [unknown, unknown] = await Promise.all([
          employeeResponse.json(),
          attendanceResponse.json(),
        ]);
        setEmployees(employeeDataSheetSchema.array().parse(employeeData));
        setRecords(attendanceDataSheetSchema.array().parse(attendanceData));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load attendance data.');
      } finally {
        setLoading(false);
      }
    };
    void loadAttendance();
  }, []);

  const downloadAttendance = () => {
    downloadDataSheetPdf<Attendance>({
      title: 'Attendance data sheet',
      subtitle: `${records.length} records currently shown`,
      filename: 'inpay-attendance.pdf',
      columns: [
        { header: 'Employee', value: (record) => record.employee
          ? `${record.employee.employeeNo} — ${record.employee.firstname} ${record.employee.lastname}`
          : 'Employee unavailable' },
        { header: 'Shift', value: (record) => record.employee?.shift ?? '—' },
        { header: 'Work date', value: (record) => new Date(record.workDate).toLocaleDateString('en-PH') },
        { header: 'Time in', value: (record) => record.timeIn ? new Date(record.timeIn).toLocaleTimeString('en-PH') : '—' },
        { header: 'Time out', value: (record) => record.timeOut ? new Date(record.timeOut).toLocaleTimeString('en-PH') : '—' },
        { header: 'Paid hours', value: (record) => record.totalHours.toFixed(2) },
        { header: 'Overtime', value: (record) => record.overtimeHours.toFixed(2) },
        { header: 'Break hours', value: (record) => (record.breakHours ?? 0).toFixed(2) },
      ],
      rows: records,
    });
  };

  const clock = async () => {
    const res = await fetch('/api/payroll/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employeeId: empId, type }),
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message);
      location.reload();
    } else {
      alert(data.error || 'Failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Attendance</h1>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <AttendanceWorkflowManager />

      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-semibold mb-4">Clock In / Out</h2>
        <form onSubmit={(e) => { e.preventDefault(); clock(); }} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="label">Employee</label>
            <select
              className="input"
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              required
            >
              <option value="">— Select —</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.employeeNo} - {e.firstname} {e.lastname} ({e.shift})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Action</label>
            <select
              className="input"
              value={type}
              onChange={(e) => setType(e.target.value as 'time_in' | 'time_out')}
              required
            >
              <option value="time_in">Time In</option>
              <option value="time_out">Time Out</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-1 flex gap-2">
            <button type="submit" className="btn-primary flex-1">
              Record
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow border border-gray-200">
        <div className="flex items-center justify-between border-b border-gray-200 p-4">
          <h2 className="text-lg font-semibold">Today&apos;s Attendance</h2>
          <button
            type="button"
            className="btn-ghost border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus:ring-gray-400"
            onClick={downloadAttendance}
            disabled={!records.length}
          >
            <FileDown size={17} /> Download PDF
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Shift</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th className="text-right">Paid Hrs</th>
                <th className="text-right">OT</th>
                <th className="text-right">Break</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-gray-600 text-center py-8">Loading...</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={7} className="text-gray-600 text-center py-8">No records yet.</td></tr>
              ) : (
                records.map((r) => (
                  <tr key={r._id}>
                    <td>{r.employee ? `${r.employee.firstname} ${r.employee.lastname}` : 'Employee unavailable'}</td>
                    <td>{r.employee?.shift ?? '—'}</td>
                    <td>{r.timeIn ? new Date(r.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td>{r.timeOut ? new Date(r.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="text-right">{r.totalHours.toFixed(2)}</td>
                    <td className="text-right">{r.overtimeHours.toFixed(2)}</td>
                    <td className="text-right">{r.breakHours?.toFixed(2) ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

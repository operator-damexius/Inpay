import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Attendance | Inpay',
  description: 'Employee self-service time in and time out.',
};

export default function AttendanceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

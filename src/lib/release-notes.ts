export type ReleaseNote = {
  version: string;
  date: string;
  iso: string;
  title: string;
  body: string;
  latest?: boolean;
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: 'v1.4.0',
    date: '03 Dec 2026',
    iso: '2026-12-03',
    title: 'One-tap attendance',
    body: 'Employees clock in and out with a single button and their 4-digit PIN. The kiosk shows paid hours, overtime and undertime, and keeps each person’s own records private.',
    latest: true,
  },
  {
    version: 'v1.3.0',
    date: '28 Nov 2026',
    iso: '2026-11-28',
    title: 'A simpler system',
    body: 'Point of sale and ledger screens were removed. Payroll and inventory now share one dashboard, and backups keep only the records the business still uses.',
  },
  {
    version: 'v1.2.0',
    date: '20 Nov 2026',
    iso: '2026-11-20',
    title: 'Stock by location',
    body: 'Items can be tracked across locations. Transfers and received purchases update balances in one step, with low-stock alerts on the inventory dashboard.',
  },
  {
    version: 'v1.1.0',
    date: '12 Nov 2026',
    iso: '2026-11-12',
    title: 'Safer access',
    body: 'Admin sessions are signed and expire after eight hours. Database backups, restore and recovery were added so business records can be brought back.',
  },
  {
    version: 'v1.0.0',
    date: '01 Nov 2026',
    iso: '2026-11-01',
    title: 'Inpay rebuild',
    body: 'The original encrypted system was rebuilt on Next.js and MongoDB with employees, attendance, payroll and inventory in one application.',
  },
];

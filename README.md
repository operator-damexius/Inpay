# Inpay

Inpay is a web-based payroll and inventory management application for managing
employees, attendance, payroll, stock, and purchasing. It is built with Next.js,
TypeScript, and MongoDB, and can be deployed to Vercel.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Requirements](#requirements)
- [Run locally](#run-locally)
- [Access and security](#access-and-security)
- [Inventory setup](#inventory-setup)
- [Backups](#backups)
- [Checks](#checks)
- [Deploy to Vercel](#deploy-to-vercel)
- [Project structure](#project-structure)

## Features

### Payroll and employees

- Manage employee records, pay methods, and employee PINs.
- Calculate pay from attendance using prorated daily or direct hourly rates.
- Support output-point, fixed-task, piece-rate, commission, and hybrid pay.
- Assign paid tasks to employees; managers review submissions and quantities
  before approved earnings can be included in payroll.
- Record and review commission sales. Each sale keeps the commission rate that
  was set when it was recorded.
- Compute payroll runs, review and approve results, and mark runs as paid.
- Configure overtime, point value, 13th-month accrual, and employee/employer
  contribution rates, bases, and monthly limits.
- Generate payroll reports and print-friendly payslips.
- Track employee account balances.

Approved point, task, piece-rate, and commission earnings are included in basic
pay and 13th-month accrual. The 13th-month amount is tracked separately from
take-home pay. Contribution settings are configurable values, not official
agency rate tables; verify current rates and rules before processing payroll.
Closed or paid payroll runs are not recalculated.

### Attendance and employee tasks

- Provide a public attendance kiosk at `/attendance`, separate from the
  administrator and manager areas.
- Let employees clock in or out using their employee number and PIN.
- Show an employee their own attendance confirmation and recent time records,
  including elapsed time, unpaid break, paid hours, overtime, and undertime.
- Let employees view assigned tasks and submit work or piece quantities for
  manager review.
- Let administrators review and correct attendance records.

### Inventory

- Manage items, SKUs, categories, units of measure, and locations.
- Review stock levels, reorder alerts, and stock value by location.
- Adjust stock, receive purchases, and transfer stock between locations.
- Run cycle counts and review counts before approval.
- Review recent adjustment, purchase, and transfer activity.

### Administration

- Separate system administrator, payroll manager, and inventory manager access.
- Configure business, fiscal, payroll, and access settings.
- Review sensitive account and settings activity.
- Export and restore database backups, and configure scheduled backups.
- View public release notes at `/release-notes`.

## Technology

- **Framework:** Next.js 16 App Router
- **Language:** TypeScript
- **Database:** MongoDB with Mongoose
- **Styling:** Tailwind CSS
- **Charts:** Recharts
- **Deployment:** Vercel

## Requirements

- Node.js **22.12 or later in the 22.x line, 24.x, or 26.x and later**.
- npm.
- A MongoDB database. MongoDB Atlas is recommended. Use a replica-set
  deployment for transaction-backed workflows such as receiving stock transfers.

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` in the project root:

   ```dotenv
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
   MONGODB_DB=Inpay
   ADMIN_SESSION_SECRET=<random-secret-at-least-32-characters>
   ADMIN_USERNAME=<initial-admin-username>
   ADMIN_PASSWORD=<initial-admin-password>
   CRON_SECRET=<random-secret-for-scheduled-backups>
   ```

   `MONGODB_DB` defaults to `Inpay`. `ADMIN_USERNAME` and `ADMIN_PASSWORD` are
   used to bootstrap the first system administrator and can be removed after
   changing the account password in Settings. Keep `ADMIN_SESSION_SECRET`
   configured. `CRON_SECRET` is needed to authorize scheduled backups; keep it
   configured if using that feature.

   Generate a random secret with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

Do not commit `.env` files or share secrets. Change the initial Settings PIN
(`0000`) after the first administrator sign-in.

## Access and security

- The dashboard and Settings are for system administrators.
- Payroll and inventory manager accounts have access only to their assigned
  area.
- The attendance kiosk and employee task portal use employee credentials rather
  than manager sessions.
- The initial administrator credentials are bootstrap-only. After first sign-in,
  change the account password in Settings and remove `ADMIN_USERNAME` and
  `ADMIN_PASSWORD` from the runtime environment.
- Keep `ADMIN_SESSION_SECRET` configured for signed sessions. Use a private,
  random value at least 32 characters long.
- Database backups contain business, payroll, and account data. Store downloaded
  backup files securely. Restore replaces application collections and saves a
  recovery copy first.

## Inventory setup

Before using location-specific stock balances, transfers, or adjustments with
existing item quantities, initialize balances from the current item records:

```bash
npm run migrate:stock-balances
```

The migration preserves existing location balances and adds only the remaining
quantity needed to match each item's aggregate on-hand stock at its assigned
location. It reports stock without an assigned location and cases where
location totals exceed aggregate stock for manual review. Assign locations to
unassigned items, review any reported discrepancies, then rerun the migration.
It is safe to rerun.

## Backups

Backups can be exported manually or scheduled from Settings. The Vercel Cron
configuration in `vercel.json` calls the backup endpoint daily at 18:00 UTC
(02:00 Manila time). Set `CRON_SECRET` in the deployment environment to
authorize the scheduled request. Scheduled backups are stored in MongoDB
GridFS and follow the configured retention limit.

## Checks

Run the project checks before submitting changes:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## Deploy to Vercel

1. Push the project to a Git repository and import it into Vercel.
2. Use a supported Node.js version listed in [Requirements](#requirements).
3. Add the required environment variables from [Run locally](#run-locally) to
   the Vercel project settings. `MONGODB_URI` and `ADMIN_SESSION_SECRET` are
   required. Add `CRON_SECRET` when using scheduled backups. Keep the bootstrap
   administrator credentials only until the initial account is set up.
4. Deploy the project.

Do not upload or commit local environment files. Configure Vercel Cron and
`CRON_SECRET` in the same deployment environment.

## Project structure

```text
src/
├── app/          Next.js pages and API routes
│   ├── api/      Server endpoints
│   ├── inventory/Inventory pages
│   ├── payroll/  Payroll pages
│   └── ...       Attendance, employee portal, settings, and legal pages
├── components/   Shared React components
├── hooks/        Shared React hooks
├── lib/          Database helpers, validation, and business logic
└── models/       Mongoose data models
scripts/          Maintenance and data migration scripts
vercel.json       Vercel deployment and scheduled task configuration
```

## Notes

Inpay was rebuilt as a Next.js and MongoDB application. The original
PHP/MySQL source was encrypted and could not be inspected.

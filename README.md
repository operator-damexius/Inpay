# Inpay

Payroll and Inventory system rebuilt for **Vercel + MongoDB**.

## Stack

- **Framework:** Next.js 16 (App Router)
- **Database:** MongoDB (MongoDB Atlas recommended)
- **Styling:** Tailwind CSS
- **Language:** TypeScript
- **Deploy:** Vercel

## Features

**Payroll**
- Employees (add, edit, delete)
- Time-in / time-out attendance
- Payroll runs (compute regular pay, overtime, SSS, 13th-month, net pay)
- Payslips & reports (print-friendly)
- Employee accounts for tracking balances owed to or by a worker

**Self-service attendance**
- Public kiosk at `/attendance` — no admin sign-in required, and no other part of the system is visible there
- Employees clock in/out with their employee ID and a 4-digit PIN; one smart button automatically acts as Time In or Time Out based on whether a shift is open
- PINs are salted-hashed; admin assigns them in Payroll → Employees, and employees can change their own PIN from the kiosk
- Kiosk shows only the signed-in employee's own confirmation and recent records, with elapsed time, unpaid break, paid hours, overtime, and undertime
- Admin attendance page stays available for review and corrections

**Inventory**
- Item master (SKU, name, price, stock, reorder level)
- Categories, units of measure, locations
- Stock status inquiry with low-stock alerts
- Stock adjustments (add / subtract / set)
- Stock balances by location and received stock transfers between locations
- Purchasing / purchase orders (receive to add stock)
- Inventory dashboard activity includes manual adjustments, received purchases and transfers

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` in the project root and set:
   ```bash
   MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/Inpay?retryWrites=true&w=majority
   MONGODB_DB=Inpay
   ADMIN_USERNAME=
   ADMIN_PASSWORD=
   ADMIN_SESSION_SECRET=
   CRON_SECRET=
   ```
   Use a private bootstrap username and password for the first admin sign-in. Generate the session secret with the command below and keep it at least 32 characters long.

3. Run the dev server:
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

### Admin settings and database tools

The dashboard and Settings pages require the system admin sign-in. Payroll and inventory can also be accessed with their role-limited manager accounts. MongoDB must be reachable for sign-in. The public `/attendance` kiosk is the exception: it uses employee ID + PIN instead of an admin session.

For the first admin sign-in, set `ADMIN_USERNAME` and `ADMIN_PASSWORD` as one-time bootstrap credentials, and keep `ADMIN_SESSION_SECRET` configured in `.env.local` or the deployment environment. The first successful login saves a salted password hash in the `systemaccounts` collection. After changing the system account password in Settings, `ADMIN_USERNAME` and `ADMIN_PASSWORD` can be removed; `ADMIN_SESSION_SECRET` must remain set for signed sessions. Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Keep credentials private and do not commit them. Admin settings, account changes, backup, restore, and reset APIs require the system admin session and Settings PIN. Database exports contain sensitive payroll, business, and hashed account records; store backup files securely.

Backups are versioned. New backups only include the collections currently in use. Older backups (which may include legacy point-of-sale or ledger collections) can still be restored, but those removed collections are discarded during restore.

### Initialize existing location stock

Before using transfers or location-specific stock adjustments, initialize existing item balances:

```bash
npm run migrate:stock-balances
```

The migration preserves existing location balances and adds only the remaining quantity needed to match each item's aggregate on-hand stock at its assigned location. It reports items with stock but no assigned location and items whose location totals exceed their aggregate stock; those require manual review. Assign a location to unassigned items, then run the migration again. The migration is safe to rerun.

Stock transfer receipt and other multi-document stock updates use MongoDB transactions, so use MongoDB Atlas or another replica-set deployment.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Go to [Vercel](https://vercel.com) → Add New Project → Import your repo.
3. Use Node.js **22.12+, 24.x, or 26+** and add these environment variables in the Vercel project settings:
   - `MONGODB_URI` — your MongoDB Atlas connection string
   - `MONGODB_DB` — database name (default: `Inpay`)
   - `ADMIN_SESSION_SECRET` — a private random secret of at least 32 characters; keep it configured
   - `CRON_SECRET` — a private random secret used to authorize scheduled backups
   - `ADMIN_USERNAME` and `ADMIN_PASSWORD` — temporary bootstrap credentials for the first admin sign-in; remove them after changing the account password in Settings
4. Click Deploy. Never upload `.env` files; the repository ignores them.

Scheduled backups are configured in Settings and run through the Vercel Cron job in
`vercel.json` at 2:00 AM Manila time. Set the same `CRON_SECRET` in the Vercel
environment variables; without it, the backup endpoint returns an error and does not
create a backup. Scheduled backups are stored in MongoDB GridFS and follow the
configured retention limit.

## Project Structure

```
Inpay/
├── src/
│   ├── app/              # Next.js App Router (pages + API routes)
│   │   ├── payroll/      # Payroll pages & API
│   │   ├── inventory/    # Inventory pages & API
│   │   └── page.tsx      # Dashboard
│   ├── components/       # Shared React components
│   ├── lib/              # MongoDB connection helpers and shared logic
│   └── models/           # Mongoose schemas
├── vercel.json           # Vercel config
├── package.json
├── tailwind.config.js
└── next.config.js
```

## Notes

- The original PHP/MySQL Bitpos source was ionCube-encrypted and could not be read. This Inpay version was rebuilt from scratch as a modern Next.js + MongoDB application.
- Public legal pages are revalidated hourly; authenticated business data is not cached by those pages.

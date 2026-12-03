'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Maximize2, X } from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'];
const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value);
const formatCompactCurrency = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
const CHART_TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#132A3D',
  border: '1px solid rgba(255, 255, 255, 0.15)',
  borderRadius: '8px',
  color: '#FFFFFF',
};
const CHART_TOOLTIP_LABEL_STYLE = { color: '#A6B9C7' };
const CHART_TOOLTIP_ITEM_STYLE = { color: '#FFFFFF' };

type Item = {
  _id: string;
  sku: string;
  name: string;
  price: number;
  stockOnHand: number;
  reorderLevel: number;
  category?: { name: string };
};

type CategorySummary = {
  name: string;
  value: number;
  itemCount: number;
  quantity: number;
};

type ItemWithStockValue = Item & { stockValue: number };

type PayrollOverview = {
  totalEmployees: number;
  presentToday: number;
  openRuns: number;
  latestRun: { netPay: number | null } | null;
};

function isPayrollOverview(value: unknown): value is PayrollOverview {
  if (typeof value !== 'object' || value === null) return false;
  if (
    !('totalEmployees' in value) ||
    typeof value.totalEmployees !== 'number' ||
    !Number.isFinite(value.totalEmployees) ||
    !('presentToday' in value) ||
    typeof value.presentToday !== 'number' ||
    !Number.isFinite(value.presentToday) ||
    !('openRuns' in value) ||
    typeof value.openRuns !== 'number' ||
    !Number.isFinite(value.openRuns) ||
    !('latestRun' in value)
  ) {
    return false;
  }

  const latestRun = value.latestRun;
  if (latestRun === null) return true;
  return typeof latestRun === 'object' &&
    latestRun !== null &&
    'netPay' in latestRun &&
    (latestRun.netPay === null ||
      (typeof latestRun.netPay === 'number' && Number.isFinite(latestRun.netPay)));
}

function TopItemsValueChart({
  items,
  expanded = false,
}: {
  items: ItemWithStockValue[];
  expanded?: boolean;
}) {
  return (
    <div
      className={`chart-dark ${expanded ? 'h-[60vh] min-h-96 w-full' : 'h-64 w-full'}`}
      role="img"
      aria-label="Bar chart of top items ranked by stock value. A data table follows."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 16, bottom: expanded ? 36 : 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: expanded ? 14 : 12 }}
            interval={0}
            angle={expanded ? -20 : -30}
            textAnchor="end"
          />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={formatCompactCurrency} />
          <Tooltip
            formatter={(value) => [formatCurrency(Number(value)), 'Stock value']}
            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          />
          <Bar dataKey="stockValue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function TopItemsDataTable({
  items,
  visuallyHidden = false,
}: {
  items: ItemWithStockValue[];
  visuallyHidden?: boolean;
}) {
  return (
    <div className={visuallyHidden ? 'sr-only' : 'mt-4 overflow-x-auto'}>
      <table className="min-w-full text-sm text-mist">
        <caption className="sr-only">Top items ranked by stock value</caption>
        <thead>
          <tr className="border-b border-white/10 text-left text-xs uppercase text-mist">
            <th className="py-2 pr-4">SKU</th>
            <th className="py-2 pr-4">Item</th>
            <th className="px-4 py-2 text-right">On Hand</th>
            <th className="px-4 py-2 text-right">Unit Price</th>
            <th className="py-2 pl-4 text-right">Stock Value</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-2">No item stock data to display.</td>
            </tr>
          ) : items.map((item) => (
            <tr key={item._id} className="border-b border-white/10">
              <td className="py-2 pr-4">{item.sku}</td>
              <td className="py-2 pr-4">{item.name}</td>
              <td className="px-4 py-2 text-right">{item.stockOnHand}</td>
              <td className="whitespace-nowrap px-4 py-2 text-right">{formatCurrency(item.price)}</td>
              <td className="whitespace-nowrap py-2 pl-4 text-right">{formatCurrency(item.stockValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartDialog({
  open,
  onClose,
  labelledBy,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className="m-auto max-h-[95vh] w-[calc(100vw-2rem)] max-w-7xl border-0 bg-transparent p-0 text-chalk shadow-none backdrop:bg-black/60"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}

function CategoryValueBreakdown({
  categories,
  categoryValue,
  totalItems,
  totalQuantity,
  expanded = false,
}: {
  categories: CategorySummary[];
  categoryValue: number;
  totalItems: number;
  totalQuantity: number;
  expanded?: boolean;
}) {
  return (
    <div className={`grid grid-cols-1 ${expanded ? 'xl:grid-cols-2' : '2xl:grid-cols-2'} gap-4 items-center`}>
      <div
        className={`chart-dark relative ${expanded ? 'h-[28rem] w-full' : 'h-64 w-full'}`}
        role={categories.length > 0 ? 'img' : undefined}
        aria-label={
          categories.length > 0
            ? `Donut chart showing stock value by category, totaling ${formatCurrency(categoryValue)}. The table lists each category and its share.`
            : undefined
        }
      >
        {categories.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-mist">
            No stock data to display.
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  cx="50%"
                  cy="50%"
                  innerRadius={expanded ? 90 : 55}
                  outerRadius={expanded ? 150 : 95}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {categories.map((category, index) => (
                    <Cell key={category.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                  contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                />
              </PieChart>
            </ResponsiveContainer>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="max-w-28 text-center">
                <p className="text-[11px] leading-tight text-mist">Total stock value</p>
                <p className="text-sm font-bold text-chalk">{formatCompactCurrency(categoryValue)}</p>
              </div>
            </div>
          </>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm text-mist">
          <caption className="sr-only">Stock value and quantity by category</caption>
          <thead>
            <tr className="border-b border-white/10 text-left text-xs uppercase text-mist">
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 px-2 text-right">Items</th>
              <th className="py-2 px-2 text-right">On Hand</th>
              <th className="py-2 pl-2 text-right">Stock Value</th>
              <th className="py-2 pl-2 text-right">Share</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category, index) => (
              <tr key={category.name} className="border-b border-white/10">
                <td className="py-2 pr-3">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  {category.name}
                </td>
                <td className="py-2 px-2 text-right">{category.itemCount}</td>
                <td className="py-2 px-2 text-right">{category.quantity}</td>
                <td className="py-2 pl-2 text-right whitespace-nowrap">{formatCurrency(category.value)}</td>
                <td className="py-2 pl-2 text-right">
                  {categoryValue > 0 ? `${((category.value / categoryValue) * 100).toFixed(1)}%` : '0.0%'}
                </td>
              </tr>
            ))}
            <tr className="font-semibold text-chalk">
              <td className="py-2 pr-3">Total</td>
              <td className="py-2 px-2 text-right">{totalItems}</td>
              <td className="py-2 px-2 text-right">{totalQuantity}</td>
              <td className="py-2 pl-2 text-right whitespace-nowrap">{formatCurrency(categoryValue)}</td>
              <td className="py-2 pl-2 text-right">{categoryValue > 0 ? '100%' : '0.0%'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [payrollOverview, setPayrollOverview] = useState<PayrollOverview | null>(null);
  const [payrollLoading, setPayrollLoading] = useState(true);
  const [payrollError, setPayrollError] = useState('');
  const [payrollRetryCount, setPayrollRetryCount] = useState(0);
  const [categoryExpanded, setCategoryExpanded] = useState(false);
  const [topItemsExpanded, setTopItemsExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const response = await fetch('/api/inventory/items');
        if (!response.ok) throw new Error('Inventory request failed.');
        const data: Item[] = await response.json();
        if (!Array.isArray(data)) throw new Error('Inventory response was invalid.');
        if (active) setItems(data);
      } catch {
        if (active) setLoadError('Could not load dashboard inventory. Check your connection and try again.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadItems();
    return () => {
      active = false;
    };
  }, [retryCount]);

  useEffect(() => {
    let active = true;
    const loadPayrollOverview = async () => {
      setPayrollLoading(true);
      setPayrollError('');
      try {
        const response = await fetch('/api/payroll/dashboard', { cache: 'no-store' });
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error('Could not load the payroll summary.');
        if (!isPayrollOverview(result)) throw new Error('Payroll summary data was invalid.');
        if (active) setPayrollOverview(result);
      } catch (error) {
        if (active) {
          setPayrollError(error instanceof Error ? error.message : 'Could not load the payroll summary.');
        }
      } finally {
        if (active) setPayrollLoading(false);
      }
    };

    void loadPayrollOverview();
    return () => {
      active = false;
    };
  }, [payrollRetryCount]);

  // Top 8 items by stock value
  const topItems = items
    .map((item) => ({ ...item, stockValue: item.price * item.stockOnHand }))
    .sort((a, b) => b.stockValue - a.stockValue)
    .slice(0, 8);

  // Category breakdown
  const categoryMap = new Map<string, { name: string; value: number; itemCount: number; quantity: number }>();
  items.forEach((i) => {
    const cat = i.category?.name || 'Uncategorized';
    const val = i.price * i.stockOnHand;
    const summary = categoryMap.get(cat) || { name: cat, value: 0, itemCount: 0, quantity: 0 };
    summary.value += val;
    summary.itemCount += 1;
    summary.quantity += i.stockOnHand;
    categoryMap.set(cat, summary);
  });
  const categoryData = Array.from(categoryMap.values()).sort((a, b) => b.value - a.value);

  const totalValue = items.reduce((sum, i) => sum + i.price * i.stockOnHand, 0);
  const categoryValue = categoryData.reduce((sum, category) => sum + category.value, 0);
  const totalItems = items.length;
  const lowStock = items.filter((item) => item.reorderLevel > 0 && item.stockOnHand <= item.reorderLevel).length;
  const totalQuantity = items.reduce((sum, item) => sum + item.stockOnHand, 0);

  if (loading) {
    return (
      <AppShell>
        <div className="flex min-h-[50vh] items-center justify-center">
          <div role="status" aria-live="polite" className="flex items-center gap-3 text-mist">
            <span aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-b-2 border-signal motion-reduce:animate-none" />
            <span>Loading dashboard data...</span>
          </div>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell>
        <section role="alert" className="rounded-2xl border border-red-400/30 bg-red-950/30 p-6 text-chalk">
          <h1 className="font-display text-2xl font-semibold">Dashboard data unavailable</h1>
          <p className="mt-2 text-mist">{loadError}</p>
          <button type="button" className="btn-primary mt-4" onClick={() => setRetryCount((count) => count + 1)}>
            Try again
          </button>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold text-chalk">Dashboard</h1>
            <p className="text-mist">Overview of your inventory and payroll.</p>
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <p className="text-xs font-semibold text-mist uppercase tracking-wider">Total Items</p>
            <p className="text-2xl font-bold text-chalk mt-1">{totalItems}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <p className="text-xs font-semibold text-mist uppercase tracking-wider">Total Stock Value</p>
            <p className="text-2xl font-bold text-chalk mt-1">{formatCurrency(totalValue)}</p>
          </div>
          {lowStock > 0 ? (
            <Link
              href="/inventory/stock"
              aria-label={`View ${lowStock} low-stock ${lowStock === 1 ? 'item' : 'items'} in stock status`}
              className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
            >
              <div className="h-full rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur transition-colors hover:border-red-400/40">
                <p className="text-xs font-semibold text-mist uppercase tracking-wider">Low Stock Alerts</p>
                <p className="mt-1 text-2xl font-bold text-red-400">{lowStock}</p>
                <p className="mt-1 text-xs text-mist">Review items at or below reorder level</p>
              </div>
            </Link>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
              <p className="text-xs font-semibold text-mist uppercase tracking-wider">Low Stock Alerts</p>
              <p className="mt-1 text-2xl font-bold text-mint">0</p>
              <p className="mt-1 text-xs text-mist">
                {totalItems > 0 ? 'No items below reorder level' : 'Add items to track stock alerts'}
              </p>
            </div>
          )}
        </div>

        <section
          className="mb-8 rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur"
          aria-labelledby="payroll-overview-title"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="payroll-overview-title" className="text-lg font-bold text-chalk">Payroll at a glance</h2>
              <p className="text-sm text-mist">A quick view of your team and recent payroll.</p>
            </div>
            <Link href="/payroll" className="btn-ghost">Open payroll</Link>
          </div>
          {payrollLoading ? (
            <p role="status" aria-live="polite" className="text-sm text-mist">Loading payroll summary...</p>
          ) : payrollError ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="alert" className="text-sm text-red-300">{payrollError}</p>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setPayrollRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          ) : payrollOverview && (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold text-mist">Total employees</dt>
                <dd className="mt-1 text-xl font-bold text-chalk">{payrollOverview.totalEmployees}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-mist">Present today</dt>
                <dd className="mt-1 text-xl font-bold text-chalk">{payrollOverview.presentToday}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-mist">Runs needing attention</dt>
                <dd className="mt-1 text-xl font-bold text-chalk">{payrollOverview.openRuns}</dd>
                {payrollOverview.openRuns > 0 && (
                  <Link href="/payroll/payroll" className="mt-1 inline-block text-sm font-medium text-signal hover:underline">
                    Review runs
                  </Link>
                )}
              </div>
              <div>
                <dt className="text-xs font-semibold text-mist">Latest net pay</dt>
                <dd className="mt-1 text-xl font-bold text-chalk">
                  {payrollOverview.latestRun
                    ? payrollOverview.latestRun.netPay === null
                      ? 'Not computed'
                      : formatCurrency(payrollOverview.latestRun.netPay)
                    : 'No processed run'}
                </dd>
              </div>
            </dl>
          )}
        </section>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-chalk">Top Items by Stock Value</h2>
              <button
                type="button"
                className="btn-ghost inline-flex h-11 w-11 items-center justify-center p-0"
                onClick={() => setTopItemsExpanded(true)}
                aria-label="Enlarge top items by stock value"
                title="Enlarge chart"
              >
                <Maximize2 size={16} />
                <span className="sr-only">Enlarge chart</span>
              </button>
            </div>
            <TopItemsValueChart items={topItems} />
            <TopItemsDataTable items={topItems} visuallyHidden />
          </div>

          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-chalk">Stock Value by Category</h2>
              <button
                type="button"
                className="btn-ghost inline-flex h-11 w-11 items-center justify-center p-0"
                onClick={() => setCategoryExpanded(true)}
                aria-label="Enlarge stock value by category"
                title="Enlarge chart"
              >
                <Maximize2 size={16} />
                <span className="sr-only">Enlarge chart</span>
              </button>
            </div>
            <CategoryValueBreakdown
              categories={categoryData}
              categoryValue={categoryValue}
              totalItems={totalItems}
              totalQuantity={totalQuantity}
            />
          </div>
        </div>

        <ChartDialog
          open={topItemsExpanded}
          onClose={() => setTopItemsExpanded(false)}
          labelledBy="expanded-top-items-title"
        >
          <div className="max-h-[95vh] overflow-y-auto rounded-2xl border border-white/10 bg-ink-800 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="expanded-top-items-title" className="text-xl font-bold text-chalk">
                Top Items by Stock Value
              </h2>
              <button
                type="button"
                className="btn-ghost px-3 py-2"
                onClick={() => setTopItemsExpanded(false)}
                aria-label="Close enlarged top items chart"
                title="Close"
                autoFocus
              >
                <X size={18} />
              </button>
            </div>
            <TopItemsValueChart items={topItems} expanded />
            <TopItemsDataTable items={topItems} />
          </div>
        </ChartDialog>

        <ChartDialog
          open={categoryExpanded}
          onClose={() => setCategoryExpanded(false)}
          labelledBy="expanded-category-title"
        >
          <div className="max-h-[95vh] overflow-y-auto rounded-2xl border border-white/10 bg-ink-800 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="expanded-category-title" className="text-xl font-bold text-chalk">
                Stock Value by Category
              </h2>
              <button
                type="button"
                className="btn-ghost px-3 py-2"
                onClick={() => setCategoryExpanded(false)}
                aria-label="Close enlarged chart"
                title="Close"
                autoFocus
              >
                <X size={18} />
              </button>
            </div>
            <CategoryValueBreakdown
              categories={categoryData}
              categoryValue={categoryValue}
              totalItems={totalItems}
              totalQuantity={totalQuantity}
              expanded
            />
          </div>
        </ChartDialog>

        {/* Quick actions */}
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <h2 className="text-lg font-bold text-chalk mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/inventory/items" className="btn-primary w-full">
              + Add Item
            </Link>
            <Link href="/inventory/stock" className="btn-ghost w-full">
              Stock Status
            </Link>
            <Link href="/payroll/employees" className="btn-ghost w-full">
              + Add Employee
            </Link>
            <Link href="/payroll/attendance" className="btn-ghost w-full">
              Record Attendance
            </Link>
          </div>
        </div>
    </AppShell>
  );
}

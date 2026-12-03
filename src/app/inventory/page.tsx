'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { ResponsiveContainer, Treemap } from 'recharts';

type DashboardItem = {
  _id: string;
  sku: string;
  name: string;
  price: number;
  stockOnHand: number;
  reorderLevel: number;
  location?: { _id: string; name: string } | null;
  unit?: { code: string } | null;
};

type DashboardStockBalance = {
  _id: string;
  item: DashboardItem;
  location: { _id: string; name: string };
  quantity: number;
};

type LocationStock = {
  id: string;
  name: string;
  stockValue: number;
  itemCount: number;
  fill: string;
};

type DashboardTransfer = {
  status: string;
};

type DashboardActivity = {
  id: string;
  kind: 'adjustment' | 'purchase' | 'transfer';
  title: string;
  description: string;
  quantityLabel: string;
  createdAt: string;
};

type InventorySummary = {
  totalItems: number;
  lowStock: number;
  lowStockItems: Array<{
    _id: string;
    sku: string;
    name: string;
    stockOnHand: number;
    reorderLevel: number;
    unitCode: string;
  }>;
  totalStockValue: number;
  pendingTransfers: number;
  recentActivity: DashboardActivity[];
};

const LOCATION_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#65a30d'];
const ACTIVITY_LABELS: Record<DashboardActivity['kind'], string> = {
  adjustment: 'Adjustment',
  purchase: 'Purchase',
  transfer: 'Transfer',
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value);

function LocationTreemapCell({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  name = '',
  stockValue = 0,
  itemCount = 0,
  fill = '#2563eb',
}: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  stockValue?: number;
  itemCount?: number;
  fill?: string;
}) {
  const labelLength = Math.max(1, Math.floor((width - 16) / 7));

  return (
    <g>
      <title>
        {`${name}: ${formatCurrency(stockValue)} · ${itemCount} item types`}
      </title>
      <rect x={x} y={y} width={width} height={height} fill={fill} stroke="#fff" strokeWidth={3} />
      {width > 65 && height > 28 && (
        <text x={x + 10} y={y + 22} fill="#fff" fontSize={13}>
          {name.length > labelLength ? `${name.slice(0, labelLength - 1)}…` : name}
        </text>
      )}
      {width > 125 && height > 58 && (
        <>
          <text x={x + 10} y={y + 43} fill="#fff" fontSize={12}>
            {formatCurrency(stockValue)}
          </text>
          {height > 76 && (
            <text x={x + 10} y={y + 62} fill="#fff" fontSize={11}>
              {itemCount} item types
            </text>
          )}
        </>
      )}
    </g>
  );
}

function LocationStockTreemap({
  locations,
  expanded = false,
}: {
  locations: LocationStock[];
  expanded?: boolean;
}) {
  return (
    <div className={expanded ? 'h-[60vh] min-h-96 w-full' : 'h-80 w-full'}>
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={locations}
          dataKey="stockValue"
          nameKey="name"
          aspectRatio={4 / 3}
          stroke="#fff"
          content={<LocationTreemapCell />}
          isAnimationActive={false}
        />
      </ResponsiveContainer>
    </div>
  );
}

function LocationStockTable({ locations }: { locations: LocationStock[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm text-mist">
        <caption className="sr-only">Stock value and item types by location</caption>
        <thead>
          <tr className="border-b border-white/10 text-left text-xs font-semibold text-mist">
            <th className="py-2 pr-4">Location</th>
            <th className="px-4 py-2 text-right">Item types</th>
            <th className="py-2 pl-4 text-right">Stock value</th>
          </tr>
        </thead>
        <tbody>
          {locations.map((location) => (
            <tr key={location.id} className="border-b border-white/10 last:border-b-0">
              <td className="py-2 pr-4">{location.name}</td>
              <td className="px-4 py-2 text-right">{location.itemCount}</td>
              <td className="whitespace-nowrap py-2 pl-4 text-right">{formatCurrency(location.stockValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function fetchArray<T>(url: string): Promise<T[]> {
  const response = await fetch(url);
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  if (!Array.isArray(data)) throw new Error(`Unexpected response from ${url}`);
  return data as T[];
}

export default function InventoryDashboard() {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [locationStock, setLocationStock] = useState<LocationStock[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const [locationExpanded, setLocationExpanded] = useState(false);
  const locationDialogRef = useRef<HTMLDivElement>(null);
  const locationExpandButtonRef = useRef<HTMLButtonElement>(null);
  const locationCloseButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!locationExpanded) return;

    const dialog = locationDialogRef.current;
    const expandButton = locationExpandButtonRef.current;
    const focusableElements = dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    locationCloseButtonRef.current?.focus();

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setLocationExpanded(false);
        return;
      }
      if (event.key !== 'Tab' || !focusableElements?.length) return;

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !dialog?.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || !dialog?.contains(activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown);
      expandButton?.focus();
    };
  }, [locationExpanded]);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [items, transfers, activity] = await Promise.all([
          fetchArray<DashboardItem>('/api/inventory/items'),
          fetchArray<DashboardTransfer>('/api/inventory/stock-transfers'),
          fetchArray<DashboardActivity>('/api/inventory/recent-activity'),
        ]);
        if (items.some((item) =>
          !Number.isFinite(item.price) ||
          !Number.isFinite(item.stockOnHand) ||
          !Number.isFinite(item.reorderLevel)
        )) {
          throw new Error('Inventory item values are invalid.');
        }

        setSummary({
          totalItems: items.length,
          lowStock: items.filter((item) => item.reorderLevel > 0 && item.stockOnHand <= item.reorderLevel).length,
          lowStockItems: items
            .filter((item) => item.reorderLevel > 0 && item.stockOnHand <= item.reorderLevel)
            .sort((a, b) => a.stockOnHand - b.stockOnHand)
            .slice(0, 5)
            .map(({ _id, sku, name, stockOnHand, reorderLevel, unit }) => ({
              _id,
              sku,
              name,
              stockOnHand,
              reorderLevel,
              unitCode: unit?.code || 'units',
            })),
          totalStockValue: items.reduce((total, item) => total + item.price * item.stockOnHand, 0),
          pendingTransfers: transfers.filter((transfer) => transfer.status === 'Pending').length,
          recentActivity: activity,
        });

        try {
          const balances = await fetchArray<DashboardStockBalance>('/api/inventory/stock-balances');
          const balancedItemIds = new Set(balances.map((balance) => balance.item._id));
          const totals = new Map<string, {
            name: string;
            stockValue: number;
            itemIds: Set<string>;
          }>();

          const addStock = (
            itemId: string,
            locationId: string,
            locationName: string,
            quantity: number,
            price: number,
          ) => {
            if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(price) || price < 0) {
              throw new Error('Location stock contains an invalid quantity or item price.');
            }
            const location = totals.get(locationId) ?? {
              name: locationName,
              stockValue: 0,
              itemIds: new Set<string>(),
            };
            location.stockValue += quantity * price;
            location.itemIds.add(itemId);
            totals.set(locationId, location);
          };

          balances.forEach((balance) => {
            addStock(
              balance.item._id,
              balance.location._id,
              balance.location.name,
              balance.quantity,
              balance.item.price,
            );
          });

          items
            .filter((item) => !balancedItemIds.has(item._id))
            .forEach((item) => {
              addStock(
                item._id,
                item.location?._id || 'unassigned',
                item.location?.name || 'Unassigned',
                item.stockOnHand,
                item.price,
              );
            });

          setLocationStock(
            Array.from(totals.entries())
              .filter(([, location]) => location.stockValue > 0)
              .sort(([, a], [, b]) => b.stockValue - a.stockValue)
              .map(([id, location], index) => ({
                id,
                name: location.name,
                stockValue: location.stockValue,
                itemCount: location.itemIds.size,
                fill: LOCATION_COLORS[index % LOCATION_COLORS.length],
              }))
          );
        } catch (error) {
          setLocationError(error instanceof Error ? error.message : 'Could not load location stock.');
        } finally {
          setLocationLoading(false);
        }
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'Could not load inventory dashboard.');
        setLocationError('Could not load location stock.');
        setLocationLoading(false);
      } finally {
        setLoading(false);
      }
    };

    void loadDashboard();
  }, []);

  const metric = (value: string | number) =>
    loading ? 'Loading...' : loadError || !summary ? '—' : value;
  const lowStockTone = loading || loadError || !summary
    ? 'text-chalk'
    : summary.lowStock > 0 ? 'text-red-400' : 'text-mint';

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-chalk">Inventory</h1>
          <p className="text-mist">Track stock, movement, and purchasing across your locations.</p>
        </div>
        <nav aria-label="Primary inventory actions" className="flex flex-wrap gap-2 lg:justify-end">
          <Link href="/inventory/stock" className="btn-primary min-h-11">View stock</Link>
          <Link href="/inventory/items" className="btn-ghost min-h-11">Add item</Link>
          <Link href="/inventory/adjustments" className="btn-ghost min-h-11">Adjust stock</Link>
          <Link href="/inventory/stocktakes" className="btn-ghost min-h-11">Start a cycle count</Link>
        </nav>
      </header>

      {loadError && <p className="text-red-400" role="alert">Could not load dashboard data: {loadError}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-sm font-medium text-mist">Item types</p>
          <p className="text-2xl font-bold text-chalk mt-1">{metric(summary?.totalItems ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-sm font-medium text-mist">Items at reorder level</p>
          <p className={`mt-1 text-2xl font-bold ${lowStockTone}`}>{metric(summary?.lowStock ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-sm font-medium text-mist">Total stock value</p>
          <p className="text-2xl font-bold text-chalk mt-1">
            {loading ? 'Loading...' : loadError || !summary ? '—' : formatCurrency(summary.totalStockValue)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <p className="text-sm font-medium text-mist">Pending transfers</p>
          <p className="text-2xl font-bold text-chalk mt-1">{metric(summary?.pendingTransfers ?? 0)}</p>
        </div>
      </div>

      {!loading && summary && summary.lowStockItems.length > 0 && (
        <section
          className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-5"
          aria-labelledby="low-stock-alert-title"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 id="low-stock-alert-title" className="font-semibold text-amber-100">
                {summary.lowStock} {summary.lowStock === 1 ? 'item is' : 'items are'} at or below reorder level
              </h2>
              <p className="mt-1 text-sm text-amber-100/75">
                Review the balances, reorder, or start a cycle count to confirm what is on hand.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link href="/inventory/stock" className="btn-ghost min-h-11 px-3 text-sm">
                Review stock
              </Link>
              <Link href="/inventory/stocktakes" className="btn-primary min-h-11 px-3 text-sm">
                Start a count
              </Link>
            </div>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {summary.lowStockItems.map((item) => (
              <li key={item._id} className="flex min-w-0 items-center justify-between gap-3 border-t border-amber-200/15 pt-2 text-sm">
                <span className="truncate text-amber-50">{item.sku} · {item.name}</span>
                <span className="shrink-0 text-amber-100/75">
                  {item.stockOnHand} {item.unitCode} on hand / reorder at {item.reorderLevel} {item.unitCode}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
        <div className="mb-3 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-chalk">Stock value by location</h2>
            <p className="text-sm text-mist">
              {locationStock.length > 1
                ? 'Tile size represents stock value. A table below lists exact totals.'
                : locationStock.length === 1
                  ? 'One location currently has positive stock value.'
                  : 'Compare the value of stock held at each location.'}
            </p>
          </div>
          {locationStock.length > 1 && (
            <button
              ref={locationExpandButtonRef}
              type="button"
              className="btn-ghost min-h-11 min-w-11 justify-center px-3 py-2"
              onClick={() => setLocationExpanded(true)}
              disabled={locationLoading || Boolean(locationError)}
              aria-label="Enlarge stock value by location"
              title="Enlarge chart"
            >
              <Maximize2 size={16} />
              <span className="sr-only">Enlarge chart</span>
            </button>
          )}
        </div>
        {locationLoading ? (
          <p className="py-8 text-center text-sm text-mist">Loading location stock...</p>
        ) : locationError ? (
          <p className="py-8 text-center text-sm text-red-400" role="alert">{locationError}</p>
        ) : locationStock.length === 0 ? (
          <p className="py-8 text-center text-sm text-mist">
            No positive stock value to chart. Items with zero stock value are omitted.
          </p>
        ) : locationStock.length === 1 ? (
          <LocationStockTable locations={locationStock} />
        ) : (
          <>
            <LocationStockTreemap locations={locationStock} />
            <div className="mt-2 border-t border-white/10 pt-3">
              <LocationStockTable locations={locationStock} />
            </div>
          </>
        )}
      </section>

      {locationExpanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expanded-location-treemap-title"
          ref={locationDialogRef}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLocationExpanded(false);
          }}
        >
          <div className="max-h-[95vh] w-full max-w-7xl overflow-y-auto rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 id="expanded-location-treemap-title" className="font-display text-xl font-bold text-chalk">
                  Stock value by location
                </h2>
                <p className="text-sm text-mist">Use the table for exact stock values and item types.</p>
              </div>
              <button
                ref={locationCloseButtonRef}
                type="button"
                className="btn-ghost min-h-11 min-w-11 justify-center px-3 py-2"
                onClick={() => setLocationExpanded(false)}
                aria-label="Close enlarged location treemap"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
            <LocationStockTreemap locations={locationStock} expanded />
            <LocationStockTable locations={locationStock} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-chalk">Recent stock activity</h2>
              <Link href="/inventory/adjustments" className="btn-ghost min-h-11 px-3 text-sm">
                Manage adjustments
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-mist">Loading stock activity...</p>
            ) : loadError || !summary ? (
              <p className="text-sm text-mist">Stock activity unavailable.</p>
            ) : summary.recentActivity.length === 0 ? (
              <div className="py-2">
                <p className="text-sm font-medium text-chalk">No stock activity yet.</p>
                <p className="mt-1 text-sm text-mist">
                  Activity appears after stock is adjusted, purchased, or transferred.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/inventory/items" className="btn-ghost min-h-11">Add an item</Link>
                  <Link href="/inventory/purchasing" className="btn-ghost min-h-11">Open purchasing</Link>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {summary.recentActivity.map((activity) => (
                  <li key={activity.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-chalk">{activity.title}</p>
                      <p className="text-xs text-mist">
                        {activity.description} · {new Date(activity.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`badge ${
                        activity.kind === 'purchase' ? 'badge-ok'
                          : activity.kind === 'transfer' ? 'badge-warn' : ''
                      }`}>
                        {ACTIVITY_LABELS[activity.kind]}
                      </span>
                      <p className="text-sm font-medium text-chalk">
                        {activity.quantityLabel}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <h2 className="mb-4 font-display text-lg font-semibold text-chalk">More inventory tools</h2>
          <div className="space-y-4">
            <section aria-labelledby="stock-workflows-heading">
              <h3 id="stock-workflows-heading" className="mb-2 text-sm font-medium text-mist">
                Stock workflows
              </h3>
              <div className="space-y-2">
                <Link href="/inventory/transfers" className="btn-ghost min-h-11 w-full justify-start">Transfers</Link>
                <Link href="/inventory/purchasing" className="btn-ghost min-h-11 w-full justify-start">Purchasing</Link>
              </div>
            </section>
            <section aria-labelledby="catalog-setup-heading">
              <h3 id="catalog-setup-heading" className="mb-2 text-sm font-medium text-mist">
                Catalog setup
              </h3>
              <div className="space-y-2">
                <Link href="/inventory/categories" className="btn-ghost min-h-11 w-full justify-start">Categories</Link>
                <Link href="/inventory/units" className="btn-ghost min-h-11 w-full justify-start">Units</Link>
                <Link href="/inventory/locations" className="btn-ghost min-h-11 w-full justify-start">Locations</Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ScanBarcode } from 'lucide-react';
import { matchesStocktakeCode } from '@/lib/stocktake-utils';

type StocktakeStatus = 'InProgress' | 'Submitted' | 'Approved';
type StocktakeEntry = {
  _id: string;
  item: string;
  sku: string;
  barcode?: string;
  itemName: string;
  unitLabel: string;
  expectedQty: number;
  countedQty?: number;
};
type Stocktake = {
  _id: string;
  reference: string;
  location: { name: string };
  status: StocktakeStatus;
  entries: StocktakeEntry[];
  createdBy: string;
  createdAt: string;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  adjustmentsApplied: number;
};

async function fetchStocktakeData(id: string): Promise<Stocktake> {
  const response = await fetch(`/api/inventory/stocktakes/${id}`, { cache: 'no-store' });
  const result: unknown = await response.json();
  if (!response.ok || !result || typeof result !== 'object' || !('entries' in result) || !Array.isArray(result.entries)) {
    const message =
      result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
        ? result.error
        : 'Could not load this stocktake.';
    throw new Error(message);
  }
  return result as Stocktake;
}

function statusLabel(status: StocktakeStatus) {
  if (status === 'InProgress') return 'In progress';
  if (status === 'Submitted') return 'Submitted for review';
  return 'Approved';
}

export default function StocktakeDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <StocktakeDetail id={id} />;
}

function StocktakeDetail({ id }: { id: string }) {
  const [stocktake, setStocktake] = useState<Stocktake | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [scannerCode, setScannerCode] = useState('');
  const [filterText, setFilterText] = useState('');
  const [activeItem, setActiveItem] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingItem, setSavingItem] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const scannerRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const data = await fetchStocktakeData(id);
      setLoadError('');
      setStocktake(data);
      setDrafts(Object.fromEntries(data.entries.map((entry) => [
        entry.item,
        entry.countedQty === undefined ? '' : String(entry.countedQty),
      ])));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load this stocktake.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchStocktakeData(id)
      .then((data) => {
        if (!active) return;
        setLoadError('');
        setStocktake(data);
        setDrafts(Object.fromEntries(data.entries.map((entry) => [
          entry.item,
          entry.countedQty === undefined ? '' : String(entry.countedQty),
        ])));
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load this stocktake.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  const filteredEntries = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    if (!query) return stocktake?.entries || [];
    return (stocktake?.entries || []).filter((entry) =>
      entry.sku.toLowerCase().includes(query) ||
      entry.barcode?.toLowerCase().includes(query) ||
      entry.itemName.toLowerCase().includes(query)
    );
  }, [filterText, stocktake]);

  const incompleteCount = stocktake?.entries.filter((entry) => entry.countedQty === undefined).length ?? 0;
  const differences = stocktake?.entries.filter((entry) =>
    entry.countedQty !== undefined && entry.countedQty !== entry.expectedQty
  ) ?? [];

  const saveCount = async (entry: StocktakeEntry) => {
    const rawCount = drafts[entry.item] ?? '';
    const countedQty = Number(rawCount);
    if (rawCount.trim() === '' || !Number.isInteger(countedQty) || countedQty < 0) {
      setActionError('Enter a non-negative whole-number count.');
      return;
    }

    setActionError('');
    setSavingItem(entry.item);
    try {
      const response = await fetch(`/api/inventory/stocktakes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'count', itemId: entry.item, countedQty }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
          ? result.error
          : 'Could not save this count.';
        throw new Error(message);
      }
      await load();
      setScannerCode('');
      setFilterText('');
      setActiveItem('');
      scannerRef.current?.focus();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not save this count.');
    } finally {
      setSavingItem('');
    }
  };

  const selectScannedItem = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    const scannedCode = scannerCode.trim().toLowerCase();
    if (!scannedCode) return;
    const match = stocktake?.entries.find((entry) => matchesStocktakeCode(entry, scannedCode));
    if (!match) {
      setActionError('No item matches that SKU. Check the code or search by item name.');
      return;
    }
    event.preventDefault();
    setActionError('');
    setActiveItem(match.item);
    setFilterText(match.sku);
    requestAnimationFrame(() => {
      const input = document.getElementById(`count-${match.item}`) as HTMLInputElement | null;
      input?.focus();
      input?.select();
    });
  };

  const submitForReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError('');
    setSubmitting(true);
    try {
      const response = await fetch(`/api/inventory/stocktakes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit' }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
          ? result.error
          : 'Could not submit the stocktake.';
        throw new Error(message);
      }
      await load();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not submit the stocktake.');
    } finally {
      setSubmitting(false);
    }
  };

  const approveDifferences = async () => {
    setActionError('');
    setApproving(true);
    try {
      const response = await fetch(`/api/inventory/stocktakes/${id}/approve`, { method: 'POST' });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
          ? result.error
          : 'Could not apply the stocktake.';
        throw new Error(message);
      }
      await load();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not apply the stocktake.');
    } finally {
      setApproving(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-mist">Loading stocktake…</div>;
  if (loadError || !stocktake) {
    return (
      <div className="space-y-4">
        <Link href="/inventory/stocktakes" className="inline-flex items-center gap-2 text-sm text-signal hover:underline">
          <ArrowLeft size={16} /> All stocktakes
        </Link>
        <p className="text-red-400" role="alert">{loadError || 'Stocktake not found.'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link href="/inventory/stocktakes" className="mb-3 inline-flex items-center gap-2 text-sm text-signal hover:underline">
            <ArrowLeft size={16} /> All stocktakes
          </Link>
          <h1 className="font-display text-3xl font-semibold text-chalk">{stocktake.reference}</h1>
          <p className="mt-1 text-sm text-mist">
            {stocktake.location?.name || 'Location removed'} · Started by {stocktake.createdBy} · {new Date(stocktake.createdAt).toLocaleDateString()}
          </p>
        </div>
        <span className={`badge self-start ${
          stocktake.status === 'Approved' ? 'badge-ok' : 'badge-warn'
        }`}>
          {statusLabel(stocktake.status)}
        </span>
      </header>

      {actionError && <p className="text-sm text-red-400" role="alert">{actionError}</p>}

      {stocktake.status === 'InProgress' ? (
        <section className="rounded-xl border border-signal/30 bg-ink-800/90 p-5">
          <div className="mb-3 flex items-start gap-3">
            <ScanBarcode className="mt-0.5 shrink-0 text-signal" size={20} />
            <div>
              <label htmlFor="stocktake-scanner" className="font-medium text-chalk">
                Scan a barcode or search by SKU / item
              </label>
              <p className="mt-1 text-xs text-mist">
                A keyboard-wedge scanner works in this field like a keyboard. Scan a barcode or SKU and press Enter to jump to its count.
              </p>
            </div>
          </div>
          <input
            ref={scannerRef}
            id="stocktake-scanner"
            className="input w-full"
            type="text"
            autoComplete="off"
            placeholder="Scan barcode or type SKU / item name"
            value={scannerCode}
            onChange={(event) => {
              setScannerCode(event.target.value);
              setActionError('');
            }}
            onKeyDown={selectScannedItem}
            autoFocus
          />
        </section>
      ) : (
        <section className="grid gap-3 rounded-xl border border-white/10 bg-ink-800/90 p-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-mist">Items counted</p>
            <p className="mt-1 font-semibold text-chalk">
              {stocktake.entries.length - incompleteCount} / {stocktake.entries.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-mist">Count differences</p>
            <p className="mt-1 font-semibold text-chalk">{differences.length}</p>
          </div>
          <div>
            <p className="text-xs text-mist">Adjustments posted</p>
            <p className="mt-1 font-semibold text-chalk">{stocktake.adjustmentsApplied}</p>
          </div>
        </section>
      )}

      {stocktake.status !== 'InProgress' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-mist">
            {stocktake.status === 'Submitted'
              ? `Submitted by ${stocktake.submittedBy || 'manager'}${stocktake.submittedAt ? ` on ${new Date(stocktake.submittedAt).toLocaleDateString()}` : ''}. Review each variance before approval.`
              : `Approved by ${stocktake.approvedBy || 'manager'}${stocktake.approvedAt ? ` on ${new Date(stocktake.approvedAt).toLocaleDateString()}` : ''}.`}
          </p>
          {stocktake.status === 'Submitted' && (
            <button type="button" className="btn-primary shrink-0" onClick={approveDifferences} disabled={approving}>
              <Check size={17} />
              {approving ? 'Applying…' : `Approve ${differences.length} adjustment${differences.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-white/10 bg-ink-800/90">
        <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-chalk">Count sheet</h2>
            <p className="mt-1 text-xs text-mist">
              {stocktake.status === 'InProgress'
                ? `${incompleteCount} item${incompleteCount === 1 ? '' : 's'} still need a count.`
                : 'Differences are shown against the recorded quantity at the time counting began.'}
            </p>
          </div>
          {stocktake.status === 'InProgress' && (
            <input
              className="input w-full sm:max-w-xs"
              type="search"
              placeholder="Filter visible items"
              value={filterText}
              onChange={(event) => setFilterText(event.target.value)}
              aria-label="Filter stocktake items"
            />
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-mist">
                <th className="px-5 py-3 font-medium">SKU</th>
                <th className="px-5 py-3 font-medium">Item</th>
                <th className="px-5 py-3 text-right font-medium">Expected</th>
                <th className="px-5 py-3 text-right font-medium">Counted</th>
                <th className="px-5 py-3 text-right font-medium">Difference</th>
                {stocktake.status === 'InProgress' && <th className="px-5 py-3 text-right font-medium">Save</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredEntries.length === 0 ? (
                <tr><td colSpan={stocktake.status === 'InProgress' ? 6 : 5} className="px-5 py-10 text-center text-mist">
                  No items match this search.
                </td></tr>
              ) : filteredEntries.map((entry) => {
                const difference = entry.countedQty === undefined ? undefined : entry.countedQty - entry.expectedQty;
                const changed = entry.countedQty !== undefined && entry.countedQty !== entry.expectedQty;
                return (
                  <tr key={entry.item} className={entry.item === activeItem ? 'bg-signal/10' : ''}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-chalk">{entry.sku}</td>
                    <td className="min-w-48 px-5 py-3 text-mist">
                      {entry.itemName}
                      {entry.barcode && <span className="ml-1 text-xs text-mist/70">Barcode: {entry.barcode}</span>}
                      {entry.unitLabel && <span className="ml-1 text-xs text-mist/70">({entry.unitLabel})</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-mist">{entry.expectedQty}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {stocktake.status === 'InProgress' ? (
                        <input
                          id={`count-${entry.item}`}
                          className="input w-24 text-right"
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          aria-label={`Counted quantity for ${entry.sku} ${entry.itemName}`}
                          value={drafts[entry.item] ?? ''}
                          onChange={(event) => setDrafts((current) => ({ ...current, [entry.item]: event.target.value }))}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              void saveCount(entry);
                            }
                          }}
                        />
                      ) : (
                        <span className={changed ? 'font-semibold text-amber-300' : 'text-mist'}>
                          {entry.countedQty ?? '—'}
                        </span>
                      )}
                    </td>
                    <td className={`whitespace-nowrap px-5 py-3 text-right font-medium ${
                      difference === undefined || difference === 0 ? 'text-mist' : difference > 0 ? 'text-emerald-300' : 'text-amber-300'
                    }`}>
                      {difference === undefined ? '—' : difference > 0 ? `+${difference}` : difference}
                    </td>
                    {stocktake.status === 'InProgress' && (
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <button
                          type="button"
                          className="btn-ghost px-3 py-1.5 text-xs"
                          onClick={() => void saveCount(entry)}
                          disabled={savingItem === entry.item}
                        >
                          {savingItem === entry.item ? 'Saving…' : entry.countedQty === undefined ? 'Save count' : 'Update'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {stocktake.status === 'InProgress' && (
        <form onSubmit={submitForReview} className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="max-w-2xl text-xs text-mist">
            Submission locks these counts for review. Approval applies each difference as a separate stock adjustment.
          </p>
          <button
            type="submit"
            className="btn-primary shrink-0"
            disabled={submitting || incompleteCount > 0}
          >
            {submitting ? 'Submitting…' : 'Submit for review'}
          </button>
        </form>
      )}

      {stocktake.status === 'Approved' && stocktake.adjustmentsApplied === 0 && (
        <p className="rounded-lg border border-emerald-300/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
          No differences were found. The stock balances were left unchanged.
        </p>
      )}
    </div>
  );
}

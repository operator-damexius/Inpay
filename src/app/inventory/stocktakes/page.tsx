'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ClipboardCheck, Plus } from 'lucide-react';

type Location = { _id: string; name: string };
type Stocktake = {
  _id: string;
  reference: string;
  location: Location;
  status: 'InProgress' | 'Submitted' | 'Approved';
  entries: Array<{ countedQty?: number }>;
  createdAt: string;
  createdBy: string;
};

function statusLabel(status: Stocktake['status']) {
  if (status === 'InProgress') return 'In progress';
  if (status === 'Submitted') return 'Needs review';
  return 'Approved';
}

function statusClass(status: Stocktake['status']) {
  if (status !== 'Approved') return 'badge-warn';
  return 'badge-ok';
}

export default function StocktakesPage() {
  const router = useRouter();
  const [stocktakes, setStocktakes] = useState<Stocktake[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationId, setLocationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [showStartForm, setShowStartForm] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [stocktakeResponse, locationResponse] = await Promise.all([
          fetch('/api/inventory/stocktakes', { cache: 'no-store' }),
          fetch('/api/inventory/locations', { cache: 'no-store' }),
        ]);
        const [stocktakeData, locationData]: [unknown, unknown] = await Promise.all([
          stocktakeResponse.json(),
          locationResponse.json(),
        ]);
        if (!stocktakeResponse.ok || !Array.isArray(stocktakeData)) {
          throw new Error('Could not load stocktakes.');
        }
        if (!locationResponse.ok || !Array.isArray(locationData)) {
          throw new Error('Could not load stock locations.');
        }
        if (active) {
          setStocktakes(stocktakeData);
          setLocations(locationData);
          if (locationData[0]?._id) setLocationId(locationData[0]._id);
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load stocktakes.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const startStocktake = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError('');
    setStarting(true);
    try {
      const response = await fetch('/api/inventory/stocktakes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationId }),
      });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== 'object' || !('_id' in result) || typeof result._id !== 'string') {
        const message =
          result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
            ? result.error
            : 'Could not start the stocktake.';
        throw new Error(message);
      }
      router.push(`/inventory/stocktakes/${result._id}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not start the stocktake.');
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-chalk">Cycle counts</h1>
          <p className="mt-1 max-w-2xl text-sm text-mist">
            Count what is on the shelf, compare it with the recorded balance, then review adjustments before they post.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary shrink-0"
          onClick={() => {
            setShowStartForm((open) => !open);
            setActionError('');
          }}
          disabled={locations.length === 0}
        >
          <Plus size={18} />
          Start stocktake
        </button>
      </header>

      {actionError && <p className="text-sm text-red-400" role="alert">{actionError}</p>}
      {loadError && <p className="text-sm text-red-400" role="alert">{loadError}</p>}

      {showStartForm && (
        <form
          onSubmit={startStocktake}
          className="flex flex-col gap-3 rounded-xl border border-white/10 bg-ink-800/90 p-5 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="stocktake-location" className="mb-1 block text-sm font-medium text-chalk">
              Location to count
            </label>
            <select
              id="stocktake-location"
              className="input w-full"
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              required
            >
              {locations.map((location) => (
                <option key={location._id} value={location._id}>{location.name}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-mist">
              The count includes every active item. Record zero for items not found at this location.
            </p>
          </div>
          <button type="submit" className="btn-primary shrink-0" disabled={starting || !locationId}>
            <ClipboardCheck size={17} />
            {starting ? 'Starting…' : 'Create count sheet'}
          </button>
        </form>
      )}

      {locations.length === 0 && !loading && (
        <p className="rounded-lg border border-amber-300/30 bg-amber-400/10 p-4 text-sm text-amber-200">
          Add an inventory location before starting a stocktake.
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-white/10 bg-ink-800/90">
        <div className="border-b border-white/10 px-5 py-4">
          <h2 className="font-semibold text-chalk">Stocktake history</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-mist">
                <th className="px-5 py-3 font-medium">Reference</th>
                <th className="px-5 py-3 font-medium">Location</th>
                <th className="px-5 py-3 font-medium">Progress</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Started</th>
                <th className="px-5 py-3 font-medium">By</th>
                <th className="px-5 py-3 text-right font-medium">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-mist">Loading stocktakes…</td></tr>
              ) : loadError ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-red-400">{loadError}</td></tr>
              ) : stocktakes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-mist">
                    No counts yet. Start one to compare shelf quantities with recorded stock.
                  </td>
                </tr>
              ) : stocktakes.map((stocktake) => {
                const counted = stocktake.entries.filter((entry) => entry.countedQty !== undefined).length;
                return (
                  <tr key={stocktake._id}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-chalk">{stocktake.reference}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-mist">{stocktake.location?.name || 'Location removed'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-mist">{counted} / {stocktake.entries.length} items</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`badge ${statusClass(stocktake.status)}`}>{statusLabel(stocktake.status)}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-mist">
                      {new Date(stocktake.createdAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-mist">{stocktake.createdBy}</td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/inventory/stocktakes/${stocktake._id}`}
                        className="font-medium text-signal underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
                      >
                        {stocktake.status === 'Submitted' ? 'Review' : 'Open'}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

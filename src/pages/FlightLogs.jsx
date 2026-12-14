import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { getFlightLogs } from '../api/fleetApi';
import LogFlightModal from '../components/fleet/LogFlightModal';

const PAGE_LIMIT = 10;

function formatHours(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return '0.0';
  return num.toFixed(1);
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export default function FlightLogs() {
  const [flights, setFlights] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalRecords: 0,
    totalPages: 1
  });

  const [tailInput, setTailInput] = useState('');
  const [routeInput, setRouteInput] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({ tailNumber: '', route: '' });
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);

  const controllerRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchFlights = useCallback(async () => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const currentId = ++requestIdRef.current;

    try {
      const res = await getFlightLogs(
        {
          page,
          limit: PAGE_LIMIT,
          tailNumber: appliedFilters.tailNumber,
          route: appliedFilters.route
        },
        controller.signal
      );

      if (controller.signal.aborted || currentId !== requestIdRef.current) return;

      setFlights(Array.isArray(res?.data) ? res.data : []);
      const p = res?.pagination || {};
      const totalRecords = Number.isInteger(p.totalRecords) && p.totalRecords >= 0 ? p.totalRecords : 0;
      const totalPages = Number.isInteger(p.totalPages) && p.totalPages >= 1 ? p.totalPages : 1;
      const syncedPage = Number.isInteger(p.page) && p.page >= 1 ? Math.min(p.page, totalPages) : 1;

      setPagination({ page: syncedPage, limit: PAGE_LIMIT, totalRecords, totalPages });
      if (syncedPage !== page) setPage(syncedPage);
    } catch (err) {
      if (
        err.name === 'CanceledError' ||
        err.code === 'ERR_CANCELED' ||
        controller.signal.aborted ||
        currentId !== requestIdRef.current
      ) {
        return;
      }
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to load flight history.';
      setErrorMessage(msg);
    } finally {
      if (!controller.signal.aborted && currentId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [page, appliedFilters]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchFlights();
    });
    return () => {
      cancelled = true;
      if (controllerRef.current) controllerRef.current.abort();
    };
  }, [fetchFlights]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setPage(1);
    setAppliedFilters({
      tailNumber: tailInput.trim().toUpperCase(),
      route: routeInput.trim().toUpperCase()
    });
  };

  const handleClearFilters = () => {
    setTailInput('');
    setRouteInput('');
    setLoading(true);
    setErrorMessage('');
    setPage(1);
    setAppliedFilters({ tailNumber: '', route: '' });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    setErrorMessage('');
    fetchFlights();
  };

  const handlePageChange = (nextPage) => {
    if (nextPage === page) return;
    setLoading(true);
    setErrorMessage('');
    setPage(nextPage);
  };

  const handleFlightLogged = (result) => {
    const tail = result?.aircraft?.tailNumber || 'Aircraft';
    const autoWos = Array.isArray(result?.autoWorkOrders) ? result.autoWorkOrders : [];
    const failedWos = autoWos.filter((w) => w.syncStatus === 'FAILED');
    const createdWos = autoWos.filter((w) => w.workOrderNumber);

    if (failedWos.length > 0) {
      setFeedback({
        type: 'warn',
        text: `Flight logged for ${tail}, but automatic work-order sync failed (${failedWos.length} check).`
      });
    } else if (createdWos.length > 0) {
      const woNums = createdWos.map((w) => w.workOrderNumber).join(', ');
      setFeedback({
        type: 'success',
        text: `Flight logged for ${tail}. Maintenance threshold triggered work order: ${woNums}.`
      });
    } else {
      setFeedback({
        type: 'success',
        text: `Flight logged successfully for ${tail}.`
      });
    }

    setRefreshing(true);
    setErrorMessage('');
    if (page !== 1) {
      setPage(1);
    } else {
      fetchFlights();
    }
  };

  const isBusy = loading || refreshing;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">
            Flight Logs &amp; Utilization
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track completed flight legs, cumulative airframe hours, and maintenance triggers.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-surface-card hover:bg-surface-elevated border border-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setIsLogModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Log Flight</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'warn'
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-400'
              : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'warn' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-80 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-sm text-rose-400"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isBusy}
            className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      <form
        onSubmit={handleSearchSubmit}
        className="bg-surface-card border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
      >
        <div className="flex-1">
          <label htmlFor="filter-tail" className="block text-xs font-medium text-slate-400 mb-1">
            Filter by Tail Number
          </label>
          <input
            id="filter-tail"
            type="text"
            value={tailInput}
            onChange={(e) => setTailInput(e.target.value.toUpperCase())}
            placeholder="VT-IND-101"
            className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-1.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex-1">
          <label htmlFor="filter-route" className="block text-xs font-medium text-slate-400 mb-1">
            Filter by Route
          </label>
          <input
            id="filter-route"
            type="text"
            value={routeInput}
            onChange={(e) => setRouteInput(e.target.value.toUpperCase())}
            placeholder="DEL-BOM"
            className="w-full bg-surface-canvas border border-slate-800 rounded-md px-3 py-1.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Filter</span>
          </button>
          {(appliedFilters.tailNumber || appliedFilters.route) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3 py-2 text-xs font-medium text-slate-300 bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      <div className="bg-surface-card border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Flight History</h2>
            <span className="font-mono text-xs text-slate-500">({pagination.totalRecords})</span>
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 rounded-md bg-surface-elevated animate-pulse" />
            ))}
          </div>
        ) : flights.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-300">No flight logs found</p>
            <p className="text-xs text-slate-500 mt-1">
              Log a new flight leg or clear your active search filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-elevated/60 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Tail Number</th>
                  <th className="py-3 px-4 font-medium">Flight #</th>
                  <th className="py-3 px-4 font-medium">Route</th>
                  <th className="py-3 px-4 font-medium text-right">Flight Hours</th>
                  <th className="py-3 px-4 font-medium text-right">Cycles</th>
                  <th className="py-3 px-4 font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {flights.map((f) => {
                  const tail = f.aircraft?.tailNumber;
                  return (
                    <tr key={f.id} className="hover:bg-surface-elevated/40 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {formatDate(f.flightDate)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        {tail ? (
                          <Link
                            to={`/aircraft/${encodeURIComponent(tail)}`}
                            className="text-sky-400 hover:text-sky-300 hover:underline"
                          >
                            {tail}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-200 whitespace-nowrap">
                        {f.flightNumber || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-sky-400 whitespace-nowrap">
                        {f.route}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-200 text-right whitespace-nowrap">
                        {formatHours(f.flightHours)} FH
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300 text-right whitespace-nowrap">
                        {f.cycles ?? 1}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                        {f.source || 'MANUAL'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Page <span className="font-mono text-slate-200">{pagination.page}</span> of{' '}
              <span className="font-mono text-slate-200">{pagination.totalPages}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(Math.max(1, pagination.page - 1))}
                disabled={pagination.page <= 1 || isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-elevated border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(Math.min(pagination.totalPages, pagination.page + 1))}
                disabled={pagination.page >= pagination.totalPages || isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-elevated border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}
      </div>

      <LogFlightModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        onSuccess={handleFlightLogged}
      />
    </div>
  );
}